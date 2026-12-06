import * as THREE from 'three';
import { G, save, saveGame, pick } from '../state.js';
import { INBOX, EMAILS, ERRANDS, STORY_MAIL, DOG_THREAD, TRIAGE, FUSE } from '../data/missions.js';
import { story } from './story.js';
import { inRect } from '../world/map.js';
import { addRage, achieve, completeTask, dustinSays } from './rules.js';
import { errands } from './errands.js';
import { begin, closeDialog } from './dialogue.js';
import { fuses } from './fuses.js';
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
  last: null, // the last choice made, for the smoke run: { id, pick, rose, fell }
  spared: 0, // exits that cost nothing because it was HR he was leaving, for the smoke run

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
    // an act opening brings more of it
    fuses.init(); // before the monitor listens, so the count it draws is the one after the act has moved the threads on
    if (!this.hooked) { this.hooked = true; (G.hooks.act || (G.hooks.act = [])).push(() => this.draw()); }
    this.draw();
  },

  get unread() { return save.inbox; },

  /** The next of the story's emails that has arrived and not been read, or null. */
  due() {
    const d = { flag: (id) => story.get(id), job: (id) => !!save.tasks[id], done: (id) => errands.state(id).st === 2, act: story.act };
    return STORY_MAIL.find((x) => (x.act || 0) <= story.act && !story.mail[x.id] && (!x.needs || x.needs(d))) || null;
  },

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
      answered: a.length > 0 && a.every((x) => story.get(key(x)) === 'replied' || story.get(key(x)) === 'met'),
      all: a.filter((x) => story.get(key(x)) === 'all').length,
    };
  },

  /** The sender has something to say about it, once, the next time he meets them. */
  lineFor(npc) {
    const says = (m) => ({ replied: m.line && { t: m.line, s: 0 }, all: m.saw && { t: m.saw, s: 6 }, od: { t: m.thanks || FUSE.thanks, s: 8 } })[story.get(key(m))];
    const x = arrived().find((m) => m.who === npc.id && says(m) && !story.has('said:' + m.id));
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
      // order; the next that wants an answer; then anybody whose errand starts with one
      const open = this.open();
      const again = fuses.burning().find((x) => !this.passed[x.id]);
      if (again) return this.triage(again);
      const s = this.due(), fresh = s ? null : open.find((x) => !story.get(key(x)));
      if (fresh) return this.triage(fresh);
      const e = s ? null : ERRANDS.find((x) => x.mail && errands.state(x.id).st === 0 && errands.available(x));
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
    if (this.sitting % 4 === 0 && Math.random() < 0.7) dustinSays(pick(SAYS));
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
    const subj = bumped ? `${x.bump || FUSE.bump}\n> ${x.subj}` : x.subj;
    const dlg = (text, options, onPick) => G.ui.dialog({ who: 'From: ' + x.from, role: bumped ? FUSE.role : TRIAGE.role, text, options, onPick, onType: null });
    // how far the meter moved each way, measured across the two moments it moves
    const moved = { rose: 0, fell: 0 };
    const move = (n) => { const r = G.rage; addRage(n); moved[n > 0 ? 'rose' : 'fell'] += Math.abs(G.rage - r); };
    const done = (how) => { this.last = { id: x.id, pick: how, ...moved }; this.read(); };
    dlg(subj, TRIAGE.opts.map((label, i) => ({ label, leave: i === 1 })), (i) => {
      if (i === 0) {
        // open it, and pay for that; then answer it, and get a little back
        story.set(key(x), 'replied');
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
        story.set(key(x), 'all');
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

  update() {
    const p = G.player.pos;
    const inside = inRect(ROOM, p.x, p.z) && p.y < 4;
    if (this.inside && !inside) {
      this.sitting = 0;
      this.passed = {}; // the ones he ignored are first in line when he sits down again
      if (!this.training()) {
        // he looked away
        const [a, b] = INBOX.more, add = a + Math.floor(Math.random() * (b - a + 1));
        save.inbox += add;
        saveGame();
        this.lastAdd = add;
        G.ui.toast(`+${add} new emails.`, `${save.inbox} unread. They come in when you leave your office.`);
        fuses.burn(); // and everything he has ignored burns a notch
      }
      this.draw();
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
