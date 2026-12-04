import * as THREE from 'three';
import { G, save, saveGame, pick } from '../state.js';
import { INBOX, EMAILS, ERRANDS, STORY_MAIL, DOG_THREAD } from '../data/missions.js';
import { story } from './story.js';
import { inRect } from '../world/map.js';
import { addRage, achieve, completeTask, dustinSays } from './rules.js';
import { errands } from './errands.js';

// Dustin's office: the monitor with the number on it. Reading an email takes
// the number down by one. Leaving the room puts it up by a great deal more.

const ROOM = [-20, -22, -12, -14];
const SAYS = ['Why do I look.', 'Delete. Delete. Delete.', 'None of these are for me.', 'I am going to answer exactly none of these.', 'Reply all. Who does that.'];

export const office = {
  inside: false,
  sitting: 0, // read without leaving the room
  deck: [],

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
    g.font = 'bold 30px Arial, sans-serif';
    g.fillText(String(save.inbox), 64, 34);
    g.font = 'bold 11px Arial, sans-serif';
    g.fillText('UNREAD', 64, 55);
    this.tex.needsUpdate = true;
  },

  /** E on the computer: read the next one. */
  check(f) {
    save.inbox = Math.max(0, save.inbox - 1);
    save.mailI = (save.mailI || 0) + 1;
    this.sitting++;
    const left = `${save.inbox} unread.`;
    // an errand that ends here; or every third one is somebody wanting something; or it is just email
    let m = null;
    const D = G.dogs, beat = save.pack ? save.pack.beat : 0;
    if (errands.useFixture(f)) m = { quiet: true };
    else if (D && D.showReady() && this.dogMail !== 'show') {
      this.dogMail = 'show';
      G.ui.toast('From: ' + DOG_THREAD.mailFrom, DOG_THREAD.showMail + '  ·  ' + left, 'lead');
      G.sound.sfx('bark');
      m = { quiet: true };
    } else if (D && D.beatReady() && !D.hunting && this.dogMail !== beat) {
      // the pack is waiting for him and has found the keyboard
      this.dogMail = beat;
      G.ui.toast('From: ' + DOG_THREAD.mailFrom, DOG_THREAD.mail[Math.min(beat, DOG_THREAD.mail.length - 1)] + '  ·  ' + left, 'lead');
      G.sound.sfx('bark');
      m = { quiet: true };
    }
    else if (save.mailI > 1) {
      // after the first one, whatever the day has sent comes ahead of the junk:
      // the story's email in order, then anybody whose errand starts with one
      const s = this.due(), e = s ? null : ERRANDS.find((x) => x.mail && errands.state(x.id).st === 0 && errands.available(x));
      if (s) {
        story.mail[s.id] = 1;
        const hurts = s.s ?? 5;
        G.ui.toast('From: ' + s.from, s.subj + '  ·  ' + left, s.note ? 'lead' : hurts > 0 ? 'bad' : 'ach');
        G.sound.sfx(s.note ? 'select' : hurts > 0 ? 'error' : 'sip');
        addRage(hurts);
        if (s.flag) story.set(s.flag);
        if (s.note) errands.note(s.note);
        m = { quiet: true };
      } else if (e) {
        G.ui.toast('From: ' + e.mail.from, e.mail.subj + '  ·  ' + left, 'lead');
        G.sound.sfx('select');
        errands.start(e);
        m = { quiet: true };
      }
    }
    if (!m) {
      if (!this.deck.length) this.deck = [...EMAILS].sort(() => Math.random() - 0.5);
      m = save.mailI === 1 ? EMAILS[0] : this.deck.pop();
      G.ui.toast('From: ' + m.from, m.subj + '  ·  ' + left, m.s > 0 ? 'bad' : 'ach');
      G.sound.sfx(m.s > 0 ? 'error' : 'sip');
      addRage(m.s);
    }
    // the pack has a drum circle going about a metre behind his chair
    if (G.packLoud) { addRage(3); if (Math.random() < 0.5) dustinSays('I cannot read with the howling.'); }
    saveGame();
    this.draw(true);
    G.after(0.15, () => this.draw());
    completeTask('email');
    achieve('inbox');
    if (this.sitting >= 10) achieve('triage');
    if (this.sitting % 4 === 0 && Math.random() < 0.7) dustinSays(pick(SAYS));
  },

  update() {
    const p = G.player.pos;
    const inside = inRect(ROOM, p.x, p.z) && p.y < 4;
    if (this.inside && !inside) {
      // he looked away
      const [a, b] = INBOX.more, add = a + Math.floor(Math.random() * (b - a + 1));
      save.inbox += add;
      saveGame();
      this.sitting = 0;
      this.draw();
      this.lastAdd = add;
      G.ui.toast(`+${add} new emails.`, `${save.inbox} unread. They come in when you leave your office.`);
    }
    this.inside = inside;
  },
};
