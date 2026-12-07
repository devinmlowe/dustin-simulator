import { G, save, saveGame } from '../state.js';
import { THEORY_THREAD as TT } from '../data/cast.js';
import { BRAND } from '../assets/brand.js';
import { inRect } from '../world/map.js';
import { story } from './story.js';
import { theory } from './theory.js';
import { dustinSays } from './rules.js';

// THE THEORY: the thread that leads to the presentation (src/game/theory.js).
// The words are THEORY_THREAD in src/data/cast.js; this file opens it, writes
// the evidence down, and keeps the board in his office up to date.
//
// It opens only when Dustin picks the reply on Kyle's line (the poem on a
// first day, the line Kyle has already asked on a later one), or, after a
// reload, at a rat spelled differently from the last load's. Never picked,
// none of it exists: no page, no lines, no board. Once it is open, things the
// game already does are evidence, each written once, and it can be done in one
// day: six pieces of the thirteen make it ready to present. (One of them, the
// build server's email, only arrives at stage 3: office.js writes it.) From
// stage 3 the world thins a little too: the marquee changes its headliner while
// he is inside (src/game/rebill.js), Marge's report has a page 95
// (src/game/threads.js), and a meltdown can wake him under the stage
// (src/game/meltdown.js).
//
// No arrow and no marker, unless the player picks THE THEORY in the notebook
// (E, or a tap, on the notebook page): then the top of the screen follows it,
// to the nearest piece he has not found, or at stage 4 to Lou. "Forget the
// theory." to Lou drops it for the day: nothing is written and nobody mentions
// it until the notebook page is picked again.
//
// save.story.theory (carried from day to day, like `seen`):
//   open       1 once it has been opened
//   first      the page's first line (how it was opened)
//   stage      1 to 4 (THEORY_THREAD.need)
//   evidence   the pieces found, in order: ids of THEORY_THREAD.evidence
//   script     'live' | 'reused': which of the script's lines he wrote
//   marquee    [her name before, her name after]: for the marquee's line
//   doors      doorframes hit since it opened (the third is evidence)
//   brand      the publisher's spelling on the last load: a different one is the rat's
//   ended      the endings the presentation has had (theory.js, at the bar or to the ghost light): the conclusion is the last
//   dropped    today only: "Forget the theory."
//   end        today only: how the presentation went (theory.js)
//   archived   today only: Other Dustin said YES to the build server's archive (missions.js)
//   hrSlide    1 once HR's slide has been in a presentation (wanted.deck): after that it comes by chance
// Today's flags: kyleSeed (Kyle's poem has been offered), th:<id>
// (one of the people has said theirs), kyleString, hrWall, kyleWall (he has
// come through a wall: 'due', then said), rebilled (the marquee's new name).

const OFFICE = [-20, -22, -12, -14];
const DRESSING = [-20.5, -14.5, -11.5, -1.5]; // where the mirror is visible
const MIRROR = { x: -19.4, y: 2.2, z: -8 };
const ROOF = { x: 16, y: 5.6, z: -2.2 }; // where the far hills are best seen from
const TRUCK = { x: 5, y: 3.2, z: -34.5 };
const MARQUEE = { x: 0, y: 5.2, z: 22.4 }; // out front: from stage 3 it is evidence, once he has been in and out
const HILLS = 2; // seconds, looking out from the roof
const STAGE_AT = TT.need;

const who = (id) => G.npcs.find((n) => n.id === id);
const at = (n, label) => (n && !n.gone ? { x: n.pos.x, y: n.pos.y + (n.height ? n.height + 0.9 : 2.3), z: n.pos.z, label } : null);

export const evidence = {
  heard: new Set(), // the written lines he has heard today, for the script
  hillsT: 0,
  t: 0,

  get s() { return story.theory; },
  /** There is a page in the notebook. */
  page() { return !!this.s.open; },
  /** It is open, and not dropped for the day: evidence is written, people mention it. */
  live() { const s = this.s; return !!s.open && !s.dropped; },
  /**
   * It has reached the office (stage 3, live): the build server's email (IMPORTANT `build`), HR's slide
   * (wanted.deck) and "Re: the universe" to Marge (OUTBOX `universe`), all in src/data/missions.js and cast.js.
   */
  office() { return this.live() && (this.s.stage || 0) >= 3; },

  /** Stage 3 or more, and live: the marquee, page 95, and somewhere new to wake up. */
  thin() { return this.live() && (this.s.stage || 0) >= 3; },
  /** On load: what the publisher was called last time (the rat's second door), and the board where it belongs. */
  init(boot = true) {
    const s = this.s;
    this.prevBrand = boot ? s.brand || null : null;
    s.brand = BRAND.name;
    saveGame();
    this.heard.clear();
    this.taxiDir = null;
    theory.home();
    this.fixture();
  },

  newDay() {
    this.heard.clear();
    this.hillsT = 0;
    this.fixture();
  },

  // ---------------------------------------------------------- opening ---

  /** Opened: how ('poem' | 'asked' | 'rat'). Nothing if it is open already. */
  seed(how) {
    const s = this.s;
    if (s.open) return false;
    s.open = 1;
    s.first = TT.opened[how];
    s.stage = Math.max(1, s.stage || 0);
    if (!s.evidence) s.evidence = [];
    s.doors = 0;
    saveGame();
    theory.home();
    G.sound.sfx('task');
    G.ui.toast(TT.title, TT.page, 'lead');
    G.after(2.5, () => G.ui.toast(TT.title, s.first));
    this.restage(true);
    this.refresh();
    return true;
  },

  /** A reply with a tag (a third element in its pair) is offered only when this says so. */
  replyOk(tag) { return tag === 'theory' ? !this.s.open : true; },
  /** And picked: Kyle's poem, or the question he has already asked. */
  replied(tag, npc) {
    if (tag !== 'theory') return;
    const l = npc && npc.lastLine;
    G.after(4, () => this.seed(l && l.t === TT.seed.t ? 'poem' : 'asked'));
  },

  // --------------------------------------------------------- evidence ---

  /** The stage follows the evidence, and never goes back. `quiet`: opening says so itself. */
  restage(quiet = false) {
    const s = this.s, n = (s.evidence || []).length;
    let st = 1;
    for (let i = 1; i < STAGE_AT.length; i++) if (n >= STAGE_AT[i]) st = i;
    if (st > (s.stage || 0)) {
      s.stage = st;
      saveGame();
      if (!quiet) G.after(3, () => { G.sound.sfx('achieve'); G.ui.toast(TT.title, TT.stages[st], 'ach'); });
    }
    theory.dress();
  },

  /** Something he noticed. Written down once, while it is open. `how`: which of the script's two lines. */
  found(id, how) {
    if (!this.live()) return false;
    const s = this.s;
    if (!s.evidence) s.evidence = [];
    if (s.evidence.includes(id)) return false;
    s.evidence.push(id);
    if (id === 'script') s.script = how || 'reused';
    saveGame();
    G.sound.sfx('select');
    G.ui.toast(TT.title, this.line(id), 'lead');
    this.restage();
    this.refresh();
    return true;
  },

  /** The notebook line a piece of evidence wrote. */
  line(id) {
    const e = TT.evidence[id];
    if (id === 'marquee') { const [a, b] = this.s.marquee || ['her', 'somebody else']; return e.replace('{old}', a).replace('{new}', b); }
    return typeof e === 'string' ? e : e[this.s.script || 'reused'];
  },

  /** Marge's report, read to the end (src/game/threads.js). From stage 3 it goes on to a page 95: true if it did. */
  page95() {
    if (!this.thin()) return false;
    G.sound.sfx('blip');
    G.ui.toast(TT.page95[0], TT.page95[1]);
    G.after(2.5, () => this.found('page95'));
    return true;
  },

  /** Kyle has come through a wall (src/game/rules.js): the first time, while it is open, he has something to say. */
  kyleWall() {
    if (this.live() && !story.has('kyleWall')) story.set('kyleWall', 'due');
    this.found('kyle');
  },

  /** A doorframe. The third since it opened. */
  door() {
    if (!this.live() || this.s.evidence.includes('doors')) return;
    const s = this.s;
    s.doors = (s.doors || 0) + 1;
    saveGame();
    if (s.doors >= 3) this.found('doors');
  },

  /** Somebody said something within earshot. An improvised line; or, with the improviser off, a written one twice. */
  hear(npc, line) {
    if (!line || !line.t) return;
    if (line.fresh) return this.found('script', 'live');
    if (this.heard.has(line.t) && !(G.llm && G.llm.enabled)) this.found('script', 'reused');
    this.heard.add(line.t);
  },

  /** A rat. Spelled differently from the last load's: the second door, or once it is open, evidence. */
  rat() {
    if (!this.prevBrand || this.prevBrand === BRAND.name) return;
    if (!this.s.open) {
      // (a beat after the rat's own toast)
      G.after(1.5, () => this.seed('rat'));
      return;
    }
    this.found('rat');
  },

  /** A reply to any dog, while it is open: [what he says, what the dog says], and it is evidence. */
  dogReply() {
    return this.live() ? { say: TT.dog[0], answer: TT.dog[1], then: () => this.found('dogs') } : null;
  },

  /** Polled: the things that are noticed by looking, standing or waiting. */
  /**
   * Every frame, whatever the mode (main.js, after the taxi moves): the taxi, seen turning at the end of Main
   * Street. Its direction is followed all the time, so a turn made while he was in a conversation, a minigame or
   * the night before is never taken for one he saw.
   */
  taxi() {
    const tr = G.traffic;
    if (!tr) return;
    const turned = this.taxiDir !== null && tr.dir !== this.taxiDir;
    this.taxiDir = tr.dir;
    if (turned && this.live() && G.mode === 'play' && G.meltdown <= 0 && this.sees(tr.mesh.position)) this.found('taxi');
  },

  update(dt) {
    if (!this.live() || G.mode !== 'play' || G.meltdown > 0) { this.hillsT = 0; return; }
    const P = G.player, p = P.pos, ev = this.s.evidence;
    // the hills: from the roof, looking out at the horizon
    if (!ev.includes('hills') && G.onRoof && Math.abs(P.pitch) < 0.3) {
      this.hillsT += dt;
      if (this.hillsT >= HILLS) this.found('hills');
    } else this.hillsT = 0;
    this.t -= dt;
    if (this.t > 0) return;
    this.t = 0.25;
    // the mirror: standing at it, facing it; or himself from outside, in third person
    if (!ev.includes('mirror') && (P.third || (inRect(DRESSING, p.x, p.z) && p.x < -16.5 && Math.sin(P.yaw) > 0.6))) this.found('mirror');
    // the truck, on a later day: the same one
    if (!ev.includes('truck') && save.endings > 0 && Math.hypot(p.x - TRUCK.x, p.z - TRUCK.z) < 5.5) this.found('truck');
    this.fixture();
  },

  /** Is that in front of him, and not too far? */
  sees(pt) {
    const P = G.player, p = P.pos;
    const dx = pt.x - p.x, dz = pt.z - p.z, d = Math.hypot(dx, dz);
    if (d > 70) return false;
    const fx = -Math.sin(P.yaw), fz = -Math.cos(P.yaw);
    return d < 4 || (dx * fx + dz * fz) / d > 0.55;
  },

  // ----------------------------------------------------------- people ---

  /** A written line ahead of their own, once. Kyle's poem on a first day; the rest only while it is open. */
  lineFor(npc) {
    const s = this.s, id = npc.id;
    if (id === 'kyle' && !s.open && !save.endings && story.act === 0 && !story.has('kyleSeed')) {
      story.set('kyleSeed'); // a morning line, once (after his line about the noise)
      return TT.seed;
    }
    if (!this.live()) return null;
    if (id === 'kyle' && story.get('kyleWall') === 'due') {
      story.set('kyleWall', 'said');
      return TT.wall;
    }
    if (id === 'kyle' && theory.where === 'office' && !story.has('kyleString') && inRect(OFFICE, npc.pos.x, npc.pos.z)) {
      story.set('kyleString');
      return TT.string;
    }
    if ((s.stage || 0) >= 2 && TT.people[id] && !story.has('th:' + id)) {
      story.set('th:' + id);
      return TT.people[id];
    }
    return null;
  },

  /** HR, presenting in the office with the board up: once. */
  hrWall() {
    if (!this.live() || theory.where !== 'office' || story.has('hrWall')) return null;
    story.set('hrWall');
    return TT.hr;
  },

  /** The sighs he has while it is open. */
  sighs() { return this.live() ? TT.sighs : null; },

  /** Lou: "Forget the theory." */
  canDrop() { return this.live(); },
  drop() {
    const s = this.s;
    if (!this.live()) return;
    s.dropped = 1;
    if (save.track === 'theory') save.track = null;
    saveGame();
    G.after(1, () => G.ui.toast(TT.dropped[0], TT.dropped[1]));
    this.fixture();
    this.refresh();
  },

  // --------------------------------------------------------- notebook ---

  /** Picked in the notebook: back on if it was dropped, and followed; or, followed already, not. */
  follow() {
    const s = this.s;
    if (!s.open) return false;
    let t;
    if (s.dropped) { delete s.dropped; save.track = 'theory'; t = TT.back; }
    else if (save.track === 'theory') { save.track = null; t = TT.unfollow; }
    else { save.track = 'theory'; t = TT.follow; }
    saveGame();
    G.sound.sfx('select');
    G.ui.toast(t[0], t[1], 'lead');
    this.fixture();
    this.refresh();
    return true;
  },

  /** Everything on the page, in order: how it opened, the to-do line, the evidence, and how it ended. */
  lines() {
    const s = this.s, out = [];
    if (s.first) out.push(s.first);
    if ((s.stage || 0) >= 2) out.push(TT.todo);
    for (const id of s.evidence || []) out.push(this.line(id));
    const end = (s.ended || [])[(s.ended || []).length - 1];
    if (end) out.push(TT.conclusion[end]);
    return out;
  },

  /** The newest line: what the board reads out. */
  newest() {
    const l = this.lines().filter((x) => x !== TT.todo);
    return l[l.length - 1] || '';
  },

  /** For the notebook beside the map. */
  entry() {
    const s = this.s;
    if (!s.open) return null;
    const head = TT.stages[Math.max(1, Math.min(4, s.stage || 1))];
    return { id: 'theory', title: TT.title, text: s.dropped ? head + ' (Dropped for today.)' : head, lines: this.lines(), on: save.track === 'theory' && !s.dropped, follow: true };
  },

  /** At the top of the screen, while he follows it. */
  tracked() {
    if (save.track !== 'theory' || !this.live()) return null;
    const s = this.s, n = (s.evidence || []).length;
    if ((s.stage || 0) >= 4 && !s.end) return { title: TT.title, text: TT.track.ready, target: at(who('lou'), 'LOU') };
    return { title: TT.title, text: TT.track.more.replace('{n}', Math.min(n, 6)), target: this.nearest() };
  },

  /** The nearest piece he has not found that is somewhere: a door, Kyle, the roof, the mirror, a dog, the taxi, the truck, the marquee. */
  nearest() {
    const s = this.s, ev = s.evidence || [], p = G.player.pos, out = [];
    if (!ev.includes('doors')) for (const d of G.player.doors || []) if (Math.abs(d.y - p.y) < 2) out.push({ x: (d.x0 + d.x1) / 2, y: d.y + 2.4, z: (d.z0 + d.z1) / 2, label: 'DOOR' });
    if (!ev.includes('kyle')) { const k = at(who('kyle'), 'KYLE'); if (k) out.push(k); }
    if (!ev.includes('hills')) out.push({ ...ROOF, label: 'ROOF' });
    if (!ev.includes('mirror')) out.push({ ...MIRROR, label: 'MIRROR' });
    if (!ev.includes('dogs') && G.dogs) for (const d of G.dogs.list) out.push({ x: d.pos.x, y: d.pos.y + d.height + 0.9, z: d.pos.z, label: '' });
    if (!ev.includes('taxi') && G.traffic) { const t = G.traffic.mesh.position; out.push({ x: t.x, y: 2.6, z: t.z, label: 'TAXI' }); }
    if (!ev.includes('truck') && save.endings > 0) out.push({ ...TRUCK, label: 'TRUCK' });
    if (!ev.includes('marquee') && (s.stage || 0) >= 3) out.push({ ...MARQUEE, label: 'MARQUEE' });
    let best = null, bd = 1e9;
    for (const o of out) {
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  },

  // ------------------------------------------------------------ board ---

  /** E on the board: he reads out the newest line. A fixture only while it stands and the theory is live. */
  fixture() {
    const list = G.world && G.world.fixtures;
    if (!list) return;
    let f = this.fx;
    const b = theory.board, up = this.live() && !!b && b.visible && !theory.on && !!theory.where;
    if (!up) {
      if (f && list.includes(f)) list.splice(list.indexOf(f), 1);
      return;
    }
    if (!f) f = this.fx = { id: 'theoryboard', label: TT.board, r: 2.2, quiet: true };
    // in front of the middle of it, at eye height
    const yaw = b.rotation.y;
    f.x = b.position.x + Math.sin(yaw) * 0.25;
    f.z = b.position.z + Math.cos(yaw) * 0.25;
    f.y = 1.6;
    if (!list.includes(f)) list.push(f);
  },

  useBoard() {
    G.sound.sfx('select');
    dustinSays(this.newest());
  },

  refresh() {
    if (G.errands) G.errands.refresh();
  },
};
