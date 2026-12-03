import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// World geometry is described as boxes/walls/ramps, each of which becomes both
// a static physics collider and a chunk of render geometry. Render geometry is
// merged per material so the whole town is a handful of draw calls.

const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _n = new THREE.Vector3();

function scaleBoxUV(geo, w, h, d, tile, vBase = 0) {
  const uv = geo.attributes.uv;
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (4 verts each)
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) {
    const [su, sv] = dims[f];
    const side = f !== 2 && f !== 3;
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      uv.setXY(k, (uv.getX(k) * su) / tile, (uv.getY(k) * sv + (side ? vBase : 0)) / tile);
    }
  }
}

// Vertex colours do the lighting a 1998 console could not: every wall is
// darker where it meets the floor and comes up to full brightness about a
// storey up. GRIME is how dark the foot of a wall gets, BAND how tall the fade.
const GRIME = 0.58, BAND = 3.2;

/** tint: number or [r, g, b]. fade: null, or the world height the fade starts from (call after translating). */
function tintGeo(geo, tint, fade = null) {
  const pos = geo.attributes.position;
  const n = pos.count;
  const arr = new Float32Array(n * 3);
  const c = Array.isArray(tint) ? tint : [tint, tint, tint];
  for (let i = 0; i < n; i++) {
    let k = 1;
    if (fade !== null) k = GRIME + (1 - GRIME) * Math.min(1, Math.max(0, (pos.getY(i) - fade) / BAND));
    arr[i * 3] = c[0] * k;
    arr[i * 3 + 1] = c[1] * k;
    arr[i * 3 + 2] = c[2] * k;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
}

export class Builder {
  constructor(scene, phys) {
    this.scene = scene;
    this.phys = phys;
    this.buckets = new Map();
    this.doors = []; // head-bonk zones
    this.meshes = [];
  }

  _add(mat, geo) {
    if (!this.buckets.has(mat)) this.buckets.set(mat, []);
    this.buckets.get(mat).push(geo);
  }

  /** Axis-aligned box from min corner to max corner. o: { tint, ghost } */
  box(mat, x0, y0, z0, x1, y1, z1, o = {}) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    if (w <= 0 || h <= 0 || d <= 0) return;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    if (!o.invisible) {
      // anything wall-sized fades up from its foot (or from the foot of the wall it is a piece of);
      // a box that crosses the top of the fade is drawn as two, since a box only has corners to colour
      const fade = o.fade === false ? null : o.fadeFrom !== undefined ? o.fadeFrom : h >= 1.2 && !o.flat ? y0 : null;
      const cut = fade === null ? null : fade + BAND;
      const spans = cut !== null && y0 < cut - 0.05 && y1 > cut + 0.05 ? [[y0, cut], [cut, y1]] : [[y0, y1]];
      for (const [ya, yb] of spans) {
        const g = new THREE.BoxGeometry(w, yb - ya, d);
        scaleBoxUV(g, w, yb - ya, d, mat.userData.tile || 2, ya - y0);
        g.translate(cx, (ya + yb) / 2, cz);
        tintGeo(g, o.tint ?? 1, fade);
        this._add(mat, g);
      }
    }
    if (!o.ghost) this.phys.staticBox(cx, cy, cz, w / 2, h / 2, d / 2);
  }

  /** Any pre-positioned geometry (cylinders, cones). No collider. */
  geo(mat, geometry, tint = 1, fadeFrom = null) {
    tintGeo(geometry, tint, fadeFrom);
    this._add(mat, geometry);
  }

  /** Sloped slab. dir is the direction of ascent: '+x' | '-x' | '+z' | '-z'. */
  ramp(mat, x0, z0, x1, z1, yLow, yHigh, dir, o = {}) {
    const alongX = dir[1] === 'x';
    const run = alongX ? x1 - x0 : z1 - z0;
    const width = alongX ? z1 - z0 : x1 - x0;
    const rise = yHigh - yLow;
    const len = Math.hypot(run, rise);
    const a = Math.atan2(rise, run);
    const th = 0.2;
    const s = dir[0] === '+' ? 1 : -1;
    const dx = alongX ? s : 0, dz = alongX ? 0 : s;
    _e.set(0, Math.atan2(-dz, dx), a, 'YXZ');
    _q.setFromEuler(_e);
    _n.set(0, 1, 0).applyQuaternion(_q);
    const cx = (x0 + x1) / 2 - (_n.x * th) / 2;
    const cy = (yLow + yHigh) / 2 - (_n.y * th) / 2;
    const cz = (z0 + z1) / 2 - (_n.z * th) / 2;
    const g = new THREE.BoxGeometry(len, th, width);
    scaleBoxUV(g, len, th, width, mat.userData.tile || 2);
    tintGeo(g, o.tint ?? 1);
    g.applyQuaternion(_q);
    g.translate(cx, cy, cz);
    this._add(mat, g);
    this.phys.staticBox(cx, cy, cz, len / 2, th / 2, width / 2, { x: _q.x, y: _q.y, z: _q.z, w: _q.w });
  }

  /**
   * Wall with openings. axis 'x': runs along x at z = c. axis 'z': runs along z at x = c.
   * openings: [{ a, b, h (top of opening), y0 (bottom, default wall bottom), door: false to skip bonk }]
   */
  wall(mat, axis, c, a, b, y0, y1, openings = [], o = {}) {
    const t = (o.t ?? 0.3) / 2;
    o = { fadeFrom: y0, ...o }; // every piece of this wall shades as one wall
    const seg = (s0, s1, ya, yb) => {
      if (s1 - s0 < 0.01 || yb - ya < 0.01) return;
      if (axis === 'x') this.box(mat, s0, ya, c - t, s1, yb, c + t, o);
      else this.box(mat, c - t, ya, s0, c + t, yb, s1, o);
    };
    let cur = a;
    for (const op of [...openings].sort((p, q) => p.a - q.a)) {
      const oy0 = op.y0 ?? y0;
      seg(cur, op.a, y0, y1);
      seg(op.a, op.b, op.h, y1);
      seg(op.a, op.b, y0, oy0);
      if (op.door !== false && op.h - oy0 < 2.2) {
        this.doors.push(
          axis === 'x'
            ? { x0: op.a, x1: op.b, z0: c - 0.55, z1: c + 0.55, y: oy0 }
            : { x0: c - 0.55, x1: c + 0.55, z0: op.a, z1: op.b, y: oy0 },
        );
      }
      cur = op.b;
    }
    seg(cur, b, y0, y1);
  }

  /** Free-standing flat sign (not merged). rotY: 0 faces +z. */
  sign(material, x, y, z, w, h, rotY = 0) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    this.scene.add(m);
    return m;
  }

  finish() {
    for (const [mat, geos] of this.buckets) {
      const merged = mergeGeometries(geos, false);
      const mesh = new THREE.Mesh(merged, mat);
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      this.scene.add(mesh);
      this.meshes.push(mesh);
      for (const g of geos) g.dispose();
    }
    this.buckets.clear();
  }
}
