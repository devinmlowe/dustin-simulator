import * as THREE from 'three';
import { G, save, saveGame, pick } from '../state.js';
import { INBOX, EMAILS, ERRANDS, STORY_MAIL, DOG_THREAD, TRIAGE, FUSE, ZERO, ARCHIVE, OOO, PREREAD } from '../data/missions.js';
import { story } from './story.js';
import { inRect } from '../world/map.js';
import { addRage, addScore, achieve, completeTask, dustinSays } from './rules.js';
import { errands } from './errands.js';
import { begin, closeDialog } from './dialogue.js';
import { fuses } from './fuses.js';
import { outbox } from './outbox.js';
import { prereads } from './prereads.js';
import { HR } from '../data/cast.js';

// Dustin's office: the monitor with the number on it. Reading an email takes
// the number down by one. Leaving the room puts it up by a great deal more.
//
// Most email is one press. The ones in IMPORTANT (src/data/missions.js) want
// an answer, and come up as a sender and a subject with a choice: reply (open
// it and pay for that, then get a little back), ignore (free, and it is first
// in line the next time he sits down), or reply all (a lot back, a batch of
// junk gone, and a mark on the HR file that stays until the act changes).
// An ignored one burns, and comes back (fuses.js): the monitor counts those.
//   flags  imp:<id>    open | replied | all, and how else one can end (fuses.js)
//          said:<id>   its sender has mentioned it in person
//          allFloor    marks held on the HR file by replying all (wanted.js)
//          hrPass      HR has had him: the next walk out of the office brings no
//                      email (1, or 2 once he has been told so)
//
// Inbox zero can be reached, and lasts until he leaves the room. Two things
// in the office help, and each costs something:
//   the big red key on his keyboard (archive) takes all the junk at once, and
//     everything that wants an answer with it. Those go dark (fuses.js): the
//     monitor stops counting them, and they go on burning.
//   the sign on the outside of his door (sign): while it says OUT, leaving
//     brings nothing. It waits, and arrives when the sign comes down, which it
//     does by itself when the act changes. Fuses burn all the same, and HR
//     reads the sign: a mark, held until the act changes (wanted.hold).
//   flags  zero        he reached it today: true, or how many dark threads
//                      were still burning when he did (the ending cards)
//          zeroAct     the act (+1) whose calm and score he has had
//          ooo         the sign is up
//          oooHeld     what is waiting behind it: { junk, mail: [thread defs] }
//          oooUses     times he has hung it today
//          dark:<id>   see fuses.js
//
// A pre-read (prereads.js) comes up after the story's email, with two choices:
// read it, for the help it is, or skip it. It wants no answer and never burns.
//
// He can send email too (F at the computer: outbox.js). Every one sent is
// answered, and the answer arrives with the email the next walk out brings.
// An answer can be a thread to read (`pages`): while it burns where he can see
// it, each E reads the next email in it, ahead of everything else, and no
// choice comes up. Its follow-up arrives as a toast with the next one read.
//
// Leaving brings email, except when it is HR's training he is leaving: a walk
// out of the room while HR has him, and the first one after, cost nothing and
// burn nothing. Sitting through the slides is what costs email (wanted.js).

const ROOM = [-20, -22, -12, -14];
const key = (x) => 'imp:' + x.id;
const closed = (x) => !!story.get(key(x)) && story.get(key(x)) !== 'open';
/** The important email the day has sent so far, in the order it arrived. */
const arrived = () => fuses.threads();
const SAYS = ['Why do I look.', 'Delete. Delete. Delete.', 'None of these are for me.', 'I am going to answer exactly none of these.', 'Reply all. Who does that.'];

export const office = {
  inside: false,
  sitting: 0, // read without leaving the room
  deck: [],
  passed: {}, // important email already offered since he sat down: { id: 1 }
  bumped: {}, // threads to read whose follow-up he has been shown: { id: 1 }
  last: null, // the last choice made, for the smoke run: { id, pick, rose, fell }
  spared: 0, // exits that cost nothing because it was HR he was leaving, for the smoke run
  wasZero: false, // it was inbox zero the last time anybody looked: the moment comes once each time he gets there
  zeros: 0, // times he has got there, for the smoke run

  init(scene) {
    if (typeof save.inbox !== 'number') save.inbox = INBOX.start;
    const c = this.canvas = document.createElement('canvas');
    c.width = 128; c.height = 64;
    this.tex = new THREE.CanvasTexture(c);
    this.tex.colorSpace = THREE.SRGBColorSpace;
    this.tex.magFilter = THREE.NearestFilter;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.42), new THREE.MeshBasicMaterial({ map: this.tex }));
    m.position.set(-18.15, 1.08, -18.74);
    scene.add(m);
    this.passed = {};
    this.bumped = {};
    this.door = G.world.fixtures.find((f) => f.id === 'ooo');
    if (!this.signTex) {
      // the sign, on the outside of the door: his name, and whether he is in
      const sc = this.signCanvas = document.createElement('canvas');
      sc.width = 96; sc.height = 64;
      this.signTex = new THREE.CanvasTexture(sc);
      this.signTex.colorSpace = THREE.SRGBColorSpace;
      this.signTex.magFilter = THREE.NearestFilter;
      const sm = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.28), new THREE.MeshBasicMaterial({ map: this.signTex }));
      sm.position.set(this.door.x, this.door.y, -13.84);
      scene.add(sm);
    }
    // an act opening brings more of it
    fuses.init(); // before the monitor listens, so the count it draws is the one after the act has moved the threads on
    outbox.init(); // after the fuses: what arrives with an act opening is not moved on by it
    if (!this.hooked) {
      this.hooked = true;
      (G.hooks.act || (G.hooks.act = [])).push(() => {
        // the sign lasts as long as the act does (and a new day has taken it down already, with what was behind it)
        if (story.get('ooo')) this.signDown();
        this.drawSign();
        this.draw();
        this.wasZero = this.isZero();
      });
    }
    this.draw();
    this.drawSign();
    this.wasZero = this.isZero();
  },

  get unread() { return save.inbox; },

  /** The next of the story's emails that has arrived and not been read, or null. */
  due() { return this.dueAll()[0] || null; },
  dueAll() {
    const d = { flag: (id) => story.get(id), job: (id) => !!save.tasks[id], done: (id) => errands.state(id).st === 2, act: story.act };
    return STORY_MAIL.filter((x) => (x.act || 0) <= story.act && !story.mail[x.id] && (!x.needs || x.needs(d)));
  },
  /** Errands that start with an email he has not read yet. */
  errandMail() { return ERRANDS.filter((x) => x.mail && errands.state(x.id).st === 0 && errands.available(x)); },
  /** How much of the story's and the errands' email, and the pre-reads, is still waiting to come up: what the big red key leaves. */
  waiting() { return this.dueAll().length + prereads.waiting().length + this.errandMail().length; },

  draw(flash = false) {
    const g = this.canvas.getContext('2d');
    g.fillStyle = flash ? '#3a70f0' : '#1040c0';
    g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#0a2a8a';
    g.fillRect(0, 0, 128, 12);
    g.fillStyle = '#fff';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 9px Arial, sans-serif';
    g.fillText('INBOX', 64, 7);
    // the ones he has ignored, in red under the number: that they are burning, never how far
    const n = fuses.burning().length;
    this.shown = n; // what the monitor says is burning, for the smoke run
    this.unreadShown = save.inbox; // and how many it says are unread
    g.font = 'bold 30px Arial, sans-serif';
    g.fillText(String(save.inbox), 64, n ? 29 : 34);
    g.font = n ? 'bold 9px Arial, sans-serif' : 'bold 11px Arial, sans-serif';
    g.fillText('UNREAD', 64, n ? 46 : 55);
    if (n) {
      g.fillStyle = '#d01818';
      g.fillRect(0, 52, 128, 12);
      g.fillStyle = '#fff';
      g.font = 'bold 9px Arial, sans-serif';
      g.fillText(`${n} BURNING`, 64, 58.5);
    }
    this.tex.needsUpdate = true;
  },

  /** Important email that has arrived and has not been answered, oldest first. */
  open() { return arrived().filter((x) => !closed(x)); },

  /** For the ending: was every one that arrived answered, and how many went to everybody. */
  tally() {
    const a = arrived();
    return {
      answered: a.length > 0 && a.every((x) => ['replied', 'met', 'read'].includes(story.get(key(x)))),
      all: a.filter((x) => story.get(key(x)) === 'all').length,
    };
  },

  /** The sender has something to say about it, once, the next time he meets them. */
  lineFor(npc) {
    const says = (m) => ({ replied: m.line && { t: m.line, s: 0 }, all: m.saw && { t: m.saw, s: 6 }, od: { t: m.thanks || FUSE.thanks, s: 8 } })[story.get(key(m))];
    // (a reply all to a sender nobody can meet is somebody else's to mention: `sawBy`)
    const by = (m) => (story.get(key(m)) === 'all' && m.sawBy) || m.who;
    const x = arrived().find((m) => by(m) === npc.id && says(m) && !story.has('said:' + m.id));
    if (!x) return null;
    story.set('said:' + x.id);
    return says(x);
  },

  /** One email read: the number goes down. Returns what is left, for the toast. */
  count() {
    save.inbox = Math.max(0, save.inbox - 1);
    save.mailI = (save.mailI || 0) + 1;
    this.sitting++;
    return `${save.inbox} unread.`;
  },

  /** E on the computer: the next one. */
  check(f) {
    // an errand that ends here; or the dogs; or whatever the day has sent; or it is just email
    let m = null;
    // Is this the first email he has ever read? Asked here, before any branch
    // below counts this one (count() moves save.mailI on).
    const first = save.mailI === 0;
    const D = G.dogs, beat = save.pack ? save.pack.beat : 0;
    if (errands.useFixture(f)) { this.count(); m = { quiet: true }; }
    else if (D && D.showReady() && this.dogMail !== 'show') {
      this.dogMail = 'show';
      G.ui.toast('From: ' + DOG_THREAD.mailFrom, DOG_THREAD.showMail + '  ·  ' + this.count(), 'lead');
      G.sound.sfx('bark');
      m = { quiet: true };
    } else if (D && D.beatReady() && !D.hunting && this.dogMail !== beat) {
      // the pack is waiting for him and has found the keyboard
      this.dogMail = beat;
      G.ui.toast('From: ' + DOG_THREAD.mailFrom, DOG_THREAD.mail[Math.min(beat, DOG_THREAD.mail.length - 1)] + '  ·  ' + this.count(), 'lead');
      G.sound.sfx('bark');
      m = { quiet: true };
    }
    else if (!first) {
      // after the first one, whatever the day has sent comes ahead of the junk:
      // the ones he ignored, once each time he sits down; the story's email in
      // order; a pre-read, while it can still help; the next that wants an answer; then
      // anybody whose errand starts with one
      const open = this.open();
      const again = fuses.burning().find((x) => x.pages || !this.passed[x.id]);
      if (again) return again.pages ? this.page(again) : this.triage(again);
      const s = this.due(), pre = s ? null : prereads.waiting()[0];
      if (pre) return this.preread(pre);
      const fresh = s ? null : open.find((x) => !story.get(key(x)));
      if (fresh) return this.triage(fresh);
      const e = s ? null : this.errandMail()[0];
      if (s) {
        story.mail[s.id] = 1;
        const hurts = s.s ?? 5;
        G.ui.toast('From: ' + s.from, s.subj + '  ·  ' + this.count(), s.note ? 'lead' : hurts > 0 ? 'bad' : 'ach');
        G.sound.sfx(s.note ? 'select' : hurts > 0 ? 'error' : 'sip');
        addRage(hurts);
        if (s.flag) story.set(s.flag);
        if (s.note) errands.note(s.note);
        m = { quiet: true };
      } else if (e) {
        G.ui.toast('From: ' + e.mail.from, e.mail.subj + '  ·  ' + this.count(), 'lead');
        G.sound.sfx('select');
        errands.start(e);
        m = { quiet: true };
      }
    }
    if (!m && !first && save.inbox === 0) {
      // there is no junk left to read
      G.sound.sfx('blip');
      G.ui.toast(ZERO.none[0], ZERO.none[1]);
      this.draw();
      this.zeroCheck();
      return;
    }
    if (!m) {
      if (!this.deck.length) this.deck = [...EMAILS].sort(() => Math.random() - 0.5);
      m = first ? EMAILS[0] : this.deck.pop(); // the first ever is always Marge's "Per my last email"
      G.ui.toast('From: ' + m.from, m.subj + '  ·  ' + this.count(), m.s > 0 ? 'bad' : 'ach');
      G.sound.sfx(m.s > 0 ? 'error' : 'sip');
      addRage(m.s);
    }
    this.read();
  },

  /** What follows any email that has been dealt with. */
  read() {
    // the pack has a drum circle going about a metre behind his chair
    if (G.packLoud) { addRage(3); if (Math.random() < 0.5) dustinSays('I cannot read with the howling.'); }
    saveGame();
    this.draw(true);
    G.after(0.15, () => this.draw());
    completeTask('email');
    achieve('inbox');
    if (this.isZero()) this.zeroCheck();
    else {
      this.wasZero = false;
      if (this.sitting % 4 === 0 && Math.random() < 0.7) dustinSays(pick(SAYS));
    }
  },

  // ------------------------------------------------------------- zero ---

  /** No unread email, nothing waiting to come up, and nothing burning that he can see. */
  isZero() {
    return save.inbox === 0 && !this.waiting() && !fuses.burning().length && !this.open().some((x) => !story.get(key(x)));
  },

  /** Has he just got there? The moment comes once each time he does. */
  zeroCheck() {
    const z = this.isZero();
    if (z && !this.wasZero) this.zero();
    this.wasZero = z;
  },

  /**
   * Inbox zero. The monitor flashes and he says so, every time. The calm and
   * the score come once an act, or archive, zero, leave, come back would empty
   * the meter on every visit. The day remembers it, however long it lasts.
   */
  zero() {
    const dark = fuses.dark().length, had = story.get('zero');
    this.zeros++;
    story.set('zero', dark || (typeof had === 'number' ? had : true));
    for (let i = 0; i < 3; i++) {
      G.after(i * 0.3, () => this.draw(true));
      G.after(i * 0.3 + 0.15, () => this.draw());
    }
    G.sound.sfx('task');
    dustinSays(ZERO.says[0]);
    G.after(1.6, () => { if (this.isZero()) dustinSays(ZERO.says[1]); });
    if (story.get('zeroAct') !== story.act + 1) {
      story.set('zeroAct', story.act + 1);
      G.rage = 0;
      addScore(ZERO.score, ZERO.why);
    }
    achieve('zero');
  },

  // ---------------------------------------------------- the big red key ---

  /**
   * Archive everything. The junk goes, all of it, unread: no patience either
   * way. The story's and the errands' email stays. What wanted an answer goes
   * too, and goes dark.
   */
  archive() {
    const n = Math.max(0, save.inbox - this.waiting()), dark = fuses.darken();
    this.lastArchive = { junk: n, dark }; // for the smoke run
    if (!n && !dark) {
      G.sound.sfx('blip');
      G.ui.toast(ARCHIVE.none[0], ARCHIVE.none[1]);
      return;
    }
    save.inbox -= n;
    saveGame();
    G.sound.sfx('task');
    G.ui.toast(...ARCHIVE.done(n || dark)); // what the number on the monitor fell by (or, with no junk, what went dark)
    this.draw(true);
    G.after(0.15, () => this.draw());
    this.zeroCheck();
  },

  // ------------------------------------------------- the sign on the door ---

  /** E on the sign: hang it, or take it down. */
  sign() {
    if (story.get('ooo')) return this.signDown();
    const uses = story.get('oooUses') || 0;
    story.set('ooo');
    story.set('oooUses', uses + 1);
    this.drawSign();
    G.sound.sfx('select');
    G.ui.toast(OOO.up[0], OOO.up[1], 'bad');
    G.wanted.hold(OOO.marks[Math.min(uses, OOO.marks.length - 1)], 'out of office');
  },

  /** The sign comes down, by hand or because the act has changed, and everything behind it arrives at once. */
  signDown() {
    const held = story.get('oooHeld') || { junk: 0, mail: [] };
    story.clear('ooo');
    story.clear('oooHeld');
    save.inbox += held.junk;
    for (const def of held.mail) fuses.create(fuses.def(def.id) || def); // with the functions it came with, if it was made today
    this.lastDown = { junk: held.junk, mail: held.mail.length }; // for the smoke run
    saveGame();
    G.sound.sfx(held.junk ? 'error' : 'blip');
    G.ui.toast(...OOO.down(held.junk, save.inbox));
    this.drawSign();
    this.draw();
    this.wasZero = this.isZero();
  },

  /** `n` more email: true if it arrived, false if it is waiting behind the sign. */
  arrive(n) {
    if (!story.get('ooo')) { save.inbox += n; return true; }
    const h = story.get('oooHeld') || { junk: 0, mail: [] };
    story.set('oooHeld', { ...h, junk: h.junk + n });
    return false;
  },

  /** A new thread (fuses.create): true if the sign is up and it is waiting behind it instead. */
  keep(def) {
    if (!story.get('ooo')) return false;
    const h = story.get('oooHeld') || { junk: 0, mail: [] };
    const plain = Object.fromEntries(Object.entries(def).filter(([, v]) => typeof v !== 'function'));
    story.set('oooHeld', { ...h, mail: [...h.mail.filter((m) => m.id !== def.id), plain] });
    return true;
  },

  drawSign() {
    const up = !!story.get('ooo'), g = this.signCanvas.getContext('2d'), F = OOO.face;
    this.signShown = up ? F.out : F.in; // what the sign says, for the smoke run
    if (this.door) this.door.label = up ? OOO.take : OOO.hang;
    g.fillStyle = '#d8d0b8';
    g.fillRect(0, 0, 96, 64);
    g.fillStyle = '#3a2a1a';
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = 'bold 12px Arial, sans-serif';
    g.fillText(F.name, 48, 10);
    g.font = 'bold 7px Arial, sans-serif';
    g.fillText(F.role, 48, 21);
    g.fillStyle = up ? '#c01818' : '#1a6a2a';
    g.fillRect(6, 28, 84, 32);
    g.fillStyle = '#fff';
    g.font = up ? 'bold 19px Arial, sans-serif' : 'bold 24px Arial, sans-serif';
    g.fillText(up ? F.out : F.in, 48, up ? 39 : 45);
    if (up) { g.font = 'bold 9px Arial, sans-serif'; g.fillText(F.sub, 48, 53); }
    this.signTex.needsUpdate = true;
  },

  /**
   * An email that wants an answer: who it is from and what it says it is
   * about, and three things to do with it. Nothing has been read yet, so
   * nothing is counted until he picks; walking off is ignoring it.
   */
  triage(x) {
    story.set(key(x), 'open'); // from here on it burns
    this.passed[x.id] = 1;
    this.draw();
    begin(null);
    G.sound.sfx('select');
    // one that has been ignored long enough comes back as its follow-up: the one warning
    const bumped = fuses.at(x.id).step >= 1;
    // (the build server's shows its body: the one email that does)
    const subj = (bumped ? `${x.bump || FUSE.bump}\n> ${x.subj}` : x.subj) + (x.body ? `\n\n${x.body}` : '');
    // and its coming up is a piece of THE THEORY, whatever he then picks (src/game/evidence.js)
    if (x.evidence && G.evidence) G.evidence.found(x.evidence);
    const dlg = (text, options, onPick) => G.ui.dialog({ who: 'From: ' + x.from, role: bumped ? FUSE.role : TRIAGE.role, text, options, onPick, onType: null });
    // how far the meter moved each way, measured across the two moments it moves
    const moved = { rose: 0, fell: 0 };
    const move = (n) => { const r = G.rage; addRage(n); moved[n > 0 ? 'rose' : 'fell'] += Math.abs(G.rage - r); };
    const done = (how) => { this.last = { id: x.id, pick: how, ...moved }; this.read(); };
    dlg(subj, TRIAGE.opts.map((label, i) => ({ label, leave: i === 1 })), (i) => {
      if (i === 0) {
        // open it, and pay for that; then answer it, and get a little back
        fuses.close(x.id, 'replied');
        const left = this.count();
        move(x.s);
        G.sound.sfx('error');
        dlg(TRIAGE.opened, [], () => {});
        G.after(0.6, () => {
          move(-TRIAGE.relief);
          if (G.ui._dlg && G.ui._dlg.text === TRIAGE.opened) closeDialog();
          G.sound.sfx('sip');
          G.ui.toast('From: ' + x.from, x.back + '  ·  ' + left, 'ach');
          done('reply');
        });
      } else if (i === 2) {
        // without opening it: everybody gets his answer, and a batch of junk goes with it
        const [a, b] = TRIAGE.junk, junk = a + Math.floor(Math.random() * (b - a + 1));
        fuses.close(x.id, 'all');
        this.count();
        save.inbox = Math.max(0, save.inbox - junk);
        move(-TRIAGE.all);
        closeDialog();
        G.sound.sfx('task');
        G.ui.toast(x.all, `${TRIAGE.saw}  ·  ${save.inbox} unread.`, 'bad');
        G.wanted.hold(TRIAGE.mark, 'replied all');
        achieve('triage');
        done('all');
      } else {
        closeDialog();
        G.sound.sfx('blip');
        G.ui.toast(TRIAGE.ignored[0], TRIAGE.ignored[1]);
        this.last = { id: x.id, pick: 'ignore', ...moved };
      }
    });
  },

  /**
   * A thread to read (outbox.js: `pages`): the next email in it. One press, as
   * junk is, and it costs what reading costs. The last one closes the thread.
   */
  page(x) {
    const m = outbox.page(x);
    if (!m) { fuses.close(x.id); return this.read(); } // nothing in it to read (its email is gone): it is done with
    if (fuses.at(x.id).step >= 1 && !this.bumped[x.id]) {
      // ignored long enough: the follow-up, the one warning, on top of the one he is reading
      this.bumped[x.id] = 1;
      G.ui.toast('From: ' + x.from, x.bump || FUSE.bump, 'bad');
    }
    const r = G.rage;
    addRage(m.s);
    const done = outbox.turn(x);
    G.ui.toast(`From: ${m.from}  ·  ${m.subj}`, `${m.text}  ·  ${this.count()}`, m.s > 0 ? 'bad' : 'ach');
    G.sound.sfx(m.s > 0 ? 'error' : 'sip');
    this.last = { id: x.id, pick: 'page', page: m.i + 1, of: m.of, done, rose: G.rage - r, fell: 0 };
    this.read();
  },

  /**
   * A pre-read: something to read before a scene, or not. Reading it costs
   * patience and buys the help (prereads.js); skipping it is free, and it is
   * gone. Walking off decides nothing: it is still next.
   */
  preread(x) {
    begin(null);
    G.sound.sfx('select');
    G.ui.dialog({
      who: 'From: ' + x.from, role: PREREAD.role, text: x.subj, onType: null,
      options: PREREAD.opts.map((label) => ({ label })),
      onPick: (i) => {
        const r = G.rage;
        closeDialog();
        if (i === 0) {
          prereads.read(x);
          this.count();
          addRage(PREREAD.rage);
          G.sound.sfx('error');
          G.ui.toast(x.subj, PREREAD.read, 'lead');
          this.last = { id: x.id, pick: 'read', rose: G.rage - r, fell: 0 };
          return this.read();
        }
        // out of the queue, unread: nothing was read, so nothing that follows a read follows
        prereads.skip(x);
        save.inbox = Math.max(0, save.inbox - 1);
        saveGame();
        G.sound.sfx('blip');
        G.ui.toast(PREREAD.skipped[0], PREREAD.skipped[1]);
        this.last = { id: x.id, pick: 'skip', rose: 0, fell: 0 };
        this.draw();
        this.zeroCheck();
      },
    });
  },

  update() {
    const p = G.player.pos;
    const inside = inRect(ROOM, p.x, p.z) && p.y < 4;
    if (this.inside && !inside) {
      this.sitting = 0;
      this.passed = {}; // the ones he ignored are first in line when he sits down again
      if (!this.training()) {
        // he looked away
        const [a, b] = INBOX.more, add = a + Math.floor(Math.random() * (b - a + 1));
        const came = this.arrive(add); // unless the sign is on the door: then it waits
        saveGame();
        this.lastAdd = came ? add : 0;
        this.lastHeld = came ? 0 : add;
        if (came) G.ui.toast(`+${add} new emails.`, `${save.inbox} unread. They come in when you leave your office.`);
        else G.ui.toast(OOO.left[0], OOO.left[1]);
        fuses.burn(); // and everything he has ignored burns a notch, sign or no sign
        outbox.deliver(); // what he sent has been answered (outbox.js): the replies arrive with the rest, and start burning now
      }
      this.draw();
      this.wasZero = this.isZero();
    }
    this.inside = inside;
  },

  /**
   * Is it HR's training he has just walked out of? While HR has him, and the
   * first time out of the door after (the blackout and the fly crew take him
   * out of the room themselves: the walk out that follows is still the
   * escape). Nothing arrives and nothing burns, and he is told so once a visit.
   */
  training() {
    const s = G.wanted && G.wanted.scene, pass = story.get('hrPass');
    if (!s && !pass) return false;
    this.lastAdd = 0;
    this.spared++;
    // HR putting him back in his chair is not leaving; neither is a meltdown throwing him through the wall
    const left = s ? s.phase !== 'talk' : G.meltdown <= 0;
    if (left && !(s ? s.told : pass === 2)) G.ui.toast(HR.left[0], HR.left[1]);
    if (s) s.told = s.told || left;
    else if (left) story.clear('hrPass');
    return true;
  },
};
