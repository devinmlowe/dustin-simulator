import RAPIER from '@dimforge/rapier3d-compat';

// Collision groups: who am I (membership) and who do I hit (filter).
export const GR = { WORLD: 1, PLAYER: 2, PROP: 4, NPC: 8, RAG: 16 };
export const groups = (member, filter) => ((member << 16) | filter) >>> 0;
export const G_WORLD = groups(GR.WORLD, 0xffff);
export const G_PLAYER = groups(GR.PLAYER, GR.WORLD | GR.PROP | GR.NPC);
export const G_PROP = groups(GR.PROP, GR.WORLD | GR.PLAYER | GR.PROP | GR.NPC | GR.RAG);
export const G_NPC = groups(GR.NPC, GR.PLAYER | GR.PROP);
export const G_RAG = groups(GR.RAG, GR.WORLD | GR.PROP);
const RAY_WORLD = groups(0xffff, GR.WORLD);

export const GRAVITY = -18;

export class Phys {
  static async create() {
    await RAPIER.init();
    return new Phys();
  }

  constructor() {
    this.R = RAPIER;
    this.world = new RAPIER.World({ x: 0, y: GRAVITY, z: 0 });
    this.world.timestep = 1 / 60;
    this.acc = 0;
    this._ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 });
  }

  step(dt) {
    this.acc = Math.min(this.acc + dt, 0.1);
    while (this.acc >= 1 / 60) {
      this.world.step();
      this.acc -= 1 / 60;
    }
  }

  setGravity(x, y, z) {
    this.world.gravity = { x, y, z };
  }

  staticBox(cx, cy, cz, hx, hy, hz, quat) {
    const d = RAPIER.ColliderDesc.cuboid(Math.max(hx, 0.01), Math.max(hy, 0.01), Math.max(hz, 0.01))
      .setTranslation(cx, cy, cz)
      .setCollisionGroups(G_WORLD);
    if (quat) d.setRotation(quat);
    return this.world.createCollider(d);
  }

  /** Dynamic body with one collider. shape: {box:[hx,hy,hz]} | {cyl:[halfH, r]} | {ball:r} */
  dynamic(shape, pos, { mass = 1, group = G_PROP, friction = 0.8, restitution = 0.25, angDamp = 0.4, linDamp = 0.05 } = {}) {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x, pos.y, pos.z).setAngularDamping(angDamp).setLinearDamping(linDamp),
    );
    let cd;
    if (shape.box) cd = RAPIER.ColliderDesc.cuboid(shape.box[0], shape.box[1], shape.box[2]);
    else if (shape.cyl) cd = RAPIER.ColliderDesc.cylinder(shape.cyl[0], shape.cyl[1]);
    else cd = RAPIER.ColliderDesc.ball(shape.ball);
    cd.setMass(mass).setFriction(friction).setRestitution(restitution).setCollisionGroups(group);
    if (shape.offset) cd.setTranslation(shape.offset[0], shape.offset[1], shape.offset[2]);
    const collider = this.world.createCollider(cd, body);
    return { body, collider };
  }

  /** Ray against static world only. Returns distance or -1. */
  ray(ox, oy, oz, dx, dy, dz, max) {
    const r = this._ray;
    r.origin.x = ox; r.origin.y = oy; r.origin.z = oz;
    r.dir.x = dx; r.dir.y = dy; r.dir.z = dz;
    const hit = this.world.castRay(r, max, true, undefined, RAY_WORLD);
    if (!hit) return -1;
    return hit.timeOfImpact ?? hit.toi ?? -1;
  }

  /** Height of the floor under a point (searching from y+up downward), or null. */
  groundY(x, y, z, up = 1.0, down = 4) {
    const d = this.ray(x, y + up, z, 0, -1, 0, up + down);
    return d < 0 ? null : y + up - d;
  }
}
