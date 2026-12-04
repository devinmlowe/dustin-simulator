import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { lightAt, SUN_DIR, NOW } from './light.js';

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

// Vertex colours do all the lighting (see light.js), plus one extra touch:
// every wall is darker where it meets the floor and comes up to full
// brightness about a storey up. GRIME is how dark the foot of a wall gets,
// BAND how tall the fade.
const GRIME = 0.62, BAND = 3.0;
const QUAD = 2.6; // metres between vertices on big surfaces: the resolution of the baked light
const segs = (len, cap = 48) => Math.min(cap, Math.max(1, Math.ceil(len / QUAD)));

/** Texture coordinates straight from world position, so a wall built from several boxes reads as one wall. */
function worldUV(geo, tile) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i));
    if (ay > 0.5) uv.setXY(i, pos.getX(i) / tile, pos.getZ(i) / tile);
    else if (ax > 0.5) uv.setXY(i, pos.getZ(i) / tile, pos.getY(i) / tile);
    else uv.setXY(i, pos.getX(i) / tile, pos.getY(i) / tile);
  }
}

/**
 * Bake light into vertex colours. tint: number or [r, g, b]. fade: null, or
 * the world height a wall's grime starts from. lit: false leaves the tint alone
 * (things that glow). Call after the geometry is in its final place.
 */
function tintGeo(geo, tint, fade = null, lit = true) {
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const n = pos.count;
  const arr = new Float32Array(n * 3);
  // what it was before the light got to it, and whether the light does: the bake can be done again (rebake)
  const base = new Float32Array(n * 4);
  const c = Array.isArray(tint) ? tint : [tint, tint, tint];
  for (let i = 0; i < n; i++) {
    let k = 1;
    if (fade !== null) k = GRIME + (1 - GRIME) * Math.min(1, Math.max(0, (pos.getY(i) - fade) / BAND));
    let L = ONE;
    if (lit && nor) L = lightAt(pos.getX(i), pos.getY(i), pos.getZ(i), nor.getX(i), nor.getY(i), nor.getZ(i));
    base[i * 4] = c[0] * k; base[i * 4 + 1] = c[1] * k; base[i * 4 + 2] = c[2] * k; base[i * 4 + 3] = lit && nor ? 1 : 0;
    arr[i * 3] = c[0] * k * L[0];
    arr[i * 3 + 1] = c[1] * k * L[1];
    arr[i * 3 + 2] = c[2] * k * L[2];
  }
  geo.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  geo.setAttribute('base', new THREE.BufferAttribute(base, 4));
}
const ONE = [1, 1, 1];

export class Builder {
  constructor(scene, phys) {
    this.scene = scene;
    this.phys = phys;
    this.buckets = new Map();
    this.doors = []; // head-bonk zones
    this.meshes = [];
    this.signs = []; // free-standing, each lit as one thing
    this.blobs = []; // the patches of shadow on the ground: [x, z, rx, rz]
  }

  _add(mat, geo) {
    if (!geo.index) geo.setIndex(Array.from({ length: geo.attributes.position.count }, (_, i) => i)); // merging needs all-indexed
    for (const k of Object.keys(geo.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv' && k !== 'color' && k !== 'base') geo.deleteAttribute(k);
    if (!this.buckets.has(mat)) this.buckets.set(mat, []);
    this.buckets.get(mat).push(geo);
  }

  /** Axis-aligned box from min corner to max corner. o: { tint, ghost } */
  box(mat, x0, y0, z0, x1, y1, z1, o = {}) {
    const w = x1 - x0, h = y1 - y0, d = z1 - z0;
    if (w <= 0 || h <= 0 || d <= 0) return;
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, cz = (z0 + z1) / 2;
    if (!o.invisible) {
      // anything wall-sized fades up from its foot (or from the foot of the wall it is a piece of)
      const fade = o.fade === false ? null : o.fadeFrom !== undefined ? o.fadeFrom : h >= 1.2 && !o.flat ? y0 : null;
      const g = new THREE.BoxGeometry(w, h, d, segs(w), fade !== null ? Math.max(segs(h), Math.min(4, Math.ceil(h / 1.5))) : segs(h), segs(d));
      g.translate(cx, cy, cz);
      worldUV(g, mat.userData.tile || 2);
      tintGeo(g, o.tint ?? 1, fade, mat.userData.lit !== false);
      this._add(mat, g);
    }
    if (!o.ghost) this.phys.staticBox(cx, cy, cz, w / 2, h / 2, d / 2);
  }

  /** Any pre-positioned geometry (cylinders, cones). No collider. */
  geo(mat, geometry, tint = 1, fadeFrom = null) {
    tintGeo(geometry, tint, fadeFrom, mat.userData.lit !== false);
    this._add(mat, geometry);
  }

  /** Something that gives off light: drawn in its own colour, untouched by the bake. */
  glow(geometry, color) {
    tintGeo(geometry, color, null, false);
    this._add(this.plain, geometry);
  }

  /**
   * A flat four-cornered panel (roof slope, awning, car window). Corners go
   * anticlockwise as seen from the lit side. o: { tint, both: draw the back too, tile }
   */
  quad(mat, p0, p1, p2, p3, o = {}) {
    const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1), c = new THREE.Vector3(...p2), d = new THREE.Vector3(...p3);
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a)).normalize();
    const tile = o.tile || mat.userData.tile || 2;
    const u1 = a.distanceTo(b) / tile, v1 = a.distanceTo(d) / tile;
    const make = (flip) => {
      const g = new THREE.BufferGeometry();
      const P = flip ? [a, d, c, b] : [a, b, c, d];
      const m = flip ? -1 : 1;
      g.setAttribute('position', new THREE.Float32BufferAttribute(P.flatMap((q) => [q.x, q.y, q.z]), 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 2, 3].flatMap(() => [n.x * m, n.y * m, n.z * m]), 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(flip ? [0, 0, 0, v1, u1, v1, u1, 0] : [0, 0, u1, 0, u1, v1, 0, v1], 2));
      g.setIndex([0, 1, 2, 0, 2, 3]);
      tintGeo(g, o.tint ?? 1, null, mat.userData.lit !== false);
      this._add(mat, g);
    };
    make(false);
    if (o.both) make(true);
  }

  /** A triangle, same rules as quad. */
  tri(mat, p0, p1, p2, o = {}) {
    const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1), c = new THREE.Vector3(...p2);
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
    const tile = o.tile || mat.userData.tile || 2;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([a, b, c].flatMap((q) => [q.x, q.y, q.z]), 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 2].flatMap(() => [n.x, n.y, n.z]), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([a, b, c].flatMap((q) => [(Math.abs(n.x) > 0.5 ? q.z : q.x) / tile, q.y / tile]), 2));
    g.setIndex([0, 1, 2]);
    tintGeo(g, o.tint ?? 1, null, mat.userData.lit !== false);
    this._add(mat, g);
  }

  /**
   * A pitched roof over a rectangle, ridge running along x. Shingled slopes
   * that overhang the walls, and the two triangles of wall under the ridge.
   */
  gable(roofMat, wallMat, x0, z0, x1, z1, y, rise, o = {}) {
    const ov = o.over ?? 0.55, zc = (z0 + z1) / 2, drop = (ov * rise) / ((z1 - z0) / 2);
    const xa = x0 - ov * 0.6, xb = x1 + ov * 0.6;
    this.quad(roofMat, [xa, y - drop, z1 + ov], [xb, y - drop, z1 + ov], [xb, y + rise, zc], [xa, y + rise, zc], { tint: o.tint, both: true });
    this.quad(roofMat, [xb, y - drop, z0 - ov], [xa, y - drop, z0 - ov], [xa, y + rise, zc], [xb, y + rise, zc], { tint: o.tint, both: true });
    this.tri(wallMat, [x0, y, z0], [x0, y, z1], [x0, y + rise, zc], { tint: o.wallTint });
    this.tri(wallMat, [x1, y, z1], [x1, y, z0], [x1, y + rise, zc], { tint: o.wallTint });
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
    g.applyQuaternion(_q);
    g.translate(cx, cy, cz);
    tintGeo(g, o.tint ?? 1);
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
      if (o.frame !== false && this.trim && op.b - op.a <= 4.2 && op.h - oy0 <= 3.2) {
        // every doorway gets a wooden frame
        const ft = t + 0.045, fo = { ghost: true, tint: o.frameTint || [0.5, 0.36, 0.24], fadeFrom: y0 };
        const fb = (s0, s1, ya, yb) => (axis === 'x' ? this.box(this.trim, s0, ya, c - ft, s1, yb, c + ft, fo) : this.box(this.trim, c - ft, ya, s0, c + ft, yb, s1, fo));
        fb(op.a - 0.11, op.a + 0.03, oy0, op.h);
        fb(op.b - 0.03, op.b + 0.11, oy0, op.h);
        fb(op.a - 0.11, op.b + 0.11, op.h - 0.03, op.h + 0.15);
      }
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
  sign(material, x, y, z, w, h, rotY = 0, glow = 0) {
    // a sign takes the light of the spot it hangs in (glow: how much of its own it gives off)
    const night = material.userData.night || 0; // what it gives off after dark (a lit window, the marquee)
    material = material.clone();
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    this.scene.add(m);
    const s = { m, x, y, z, rotY, glow, night };
    this.signs.push(s);
    this.lightSign(s);
    return m;
  }

  lightSign(s) {
    const L = lightAt(s.x, s.y, s.z, Math.sin(s.rotY), 0, Math.cos(s.rotY)), g = s.glow + s.night * NOW.street;
    s.m.material.color.setRGB(Math.min(1.25, L[0] * 1.05 + g), Math.min(1.25, L[1] * 1.05 + g), Math.min(1.25, L[2] * 1.05 + g));
  }

  /** A soft dark patch on the ground under something: its shadow, nudged away from the sun. */
  blob(mat, x, z, rx, rz) {
    this.blobMat = mat;
    this.blobs.push([x, z, rx, rz]);
  }

  /** The patches go where the sun says, and nowhere once it has set. */
  layBlobs() {
    if (!this.blobs.length) return;
    const geos = this.blobs.map(([x, z, rx, rz]) => {
      const g = new THREE.CircleGeometry(1, 10).rotateX(-Math.PI / 2).scale(rx, 1, rz).translate(x - SUN_DIR[0] * rx * 0.5, 0.045, z - SUN_DIR[2] * rz * 0.5);
      for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
      return g;
    });
    const merged = mergeGeometries(geos, false);
    for (const g of geos) g.dispose();
    if (this.blobMesh) { this.blobMesh.geometry.dispose(); this.blobMesh.geometry = merged; }
    else {
      this.blobMesh = new THREE.Mesh(merged, this.blobMat);
      this.blobMesh.matrixAutoUpdate = false;
      this.blobMesh.frustumCulled = false;
      this.scene.add(this.blobMesh);
    }
    this.blobMesh.visible = NOW.shadow > 0;
  }

  /**
   * The time of day has changed (light.js setTimeOfDay): light everything
   * again from what it was before it was lit. Returns how long it took, in ms.
   */
  rebake() {
    const t0 = performance.now();
    for (const mesh of this.meshes) {
      const a = mesh.geometry.attributes;
      if (!a.base || !a.normal) continue;
      const pos = a.position.array, nor = a.normal.array, base = a.base.array, col = a.color.array;
      for (let i = 0, n = a.position.count; i < n; i++) {
        if (!base[i * 4 + 3]) continue;
        const j = i * 3, L = lightAt(pos[j], pos[j + 1], pos[j + 2], nor[j], nor[j + 1], nor[j + 2]);
        col[j] = base[i * 4] * L[0]; col[j + 1] = base[i * 4 + 1] * L[1]; col[j + 2] = base[i * 4 + 2] * L[2];
      }
      a.color.needsUpdate = true;
    }
    for (const s of this.signs) this.lightSign(s);
    this.layBlobs();
    return performance.now() - t0;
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
    this.layBlobs();
  }
}
