import { G, save, saveGame, pick, stat, rand } from '../state.js';
import { DUSTIN, POOLS, DIVA, THEORY, THEORY_THREAD, MEETING, MEETING_CALLOUT, MEETING_COFFEE, MEETING_STRIKE, MEETING_STRUCK, MEETING_UNIVERSE } from '../data/cast.js';
import { prereads } from './prereads.js';
import { POINTS, ZONES, inRect } from '../world/map.js';
import { llm } from './llm.js';
import { addScore, addRage, achieve, completeTask, dustinSays } from './rules.js';
import { errands } from './errands.js';
import { story } from './story.js';
import { threads } from './threads.js';

// Talking back. Mostly futile.
//
// How a conversation goes: they say a line; Dustin picks one of the answers
// written for that line (or a flat no, which always fits); they come back
// with the answer written for that reply. Then he can ask if there was
// anything else, which gets their next line, or walk away. Every turn is a
// reply to the turn before it.

let cur = null; // { npc, rounds, busy }

export function dialogOpen() {
  return !!cur;
}

/** Someone is still talking: the choices wait. For the smoke run. */
export const dialogBusy = () => !!cur && cur.busy;

export function begin(npc) {
  cur = { npc, rounds: 0, busy: false };
  G.mode = 'dialogue';
  G.player.locked = true;
  G.input.releaseLock();
  if (npc) {
    if (npc.id === 'marge') stat('talk_marge'); // the stage manager knows his cues: see the blackout in wanted.js
    npc.prevState = npc.state;
    npc.state = 'scripted';
  }
}

export function closeDialog(release = true) {
  if (!cur) return;
  const npc = cur.npc;
  cur = null;
  G.ui.dialog(null);
  G.player.locked = false;
  if (G.mode === 'dialogue') G.mode = 'play';
  if (npc && npc.state === 'scripted' && release) npc.release(rand(25, 45));
  G.input.requestLock({ watch: true }); // often from a line finishing, not a key press: the browser may say no
}

export function show(text, options, onPick, typed) {
  if (!cur) return;
  const npc = cur.npc;
  G.ui.dialog({
    who: npc.name,
    role: npc.def.role,
    text,
    options,
    onPick: (i) => { if (cur && !cur.busy) onPick(i); },
    onType: typed && llm.enabled ? (t) => { if (cur && !cur.busy) typed(t); } : null,
  });
}

// ponytail: identity of the object begin() makes is the whole token. begin() never
// reuses one, so a counter or id would say nothing more; it would if a
// conversation were ever reopened in place.
/**
 * A check that this conversation, the one open now, is still the one open.
 * Anything that comes back later (a line finishing, an improvised answer)
 * asks it first: once he has walked away, what was coming is dropped, even if
 * he has started another conversation since, with the same person or not.
 */
export function still() {
  const c = cur;
  return () => !!c && cur === c;
}

// ponytail: one array on G is the test hook, not a timer API. Something richer
// is for when a smoke check needs to hold one kind of continuation and not another.
/**
 * Runs fn after `sec`, if this conversation is still open then. While the
 * smoke run holds them (`G.dlgHold`, an array), the ones that come due wait
 * there until it lets them go, and are checked when they do run.
 */
function later(sec, fn) {
  const on = still();
  G.after(sec, () => {
    const go = () => { if (on()) fn(); };
    if (G.dlgHold) G.dlgHold.push(go);
    else go();
  });
}

/** Dustin speaks, then fn runs once he is done. */
export function dustinThen(text, fn) {
  const c = cur;
  c.busy = true;
  const d = dustinSays(text);
  later(d * 0.75 + 0.2, () => {
    c.busy = false;
    fn();
  });
}

export function npcThen(npc, line, fn, opts) {
  const c = cur;
  c.busy = true;
  const d = npc.say(line, opts);
  later(d * 0.8 + 0.2, () => {
    c.busy = false;
    fn();
  });
}

/**
 * A scene from somebody's thread: they say `beat.say`, Dustin picks one of
 * `beat.opts` ([what he says, what they answer]), they answer, and `done(i)`
 * takes it from there (it closes the dialog). Written lines only: nothing here
 * is improvised, and nothing can be typed.
 */
export function openBeat(npc, beat, done) {
  begin(npc);
  npcThen(npc, { t: beat.say, s: beat.s ?? 6 }, () => {
    show(beat.say, beat.opts.map((o) => ({ label: o[0] })).concat([{ label: 'Walk away.', leave: true }]), (i) => {
      if (i >= beat.opts.length) return closeDialog();
      const [say, answer] = beat.opts[i];
      npc.remember(`Dustin said: "${say}"`);
      dustinThen(say, () => npcThen(npc, { t: answer, s: 0 }, () => done(i)));
    }, null);
  });
}

// --------------------------------------------------------- ordinary NPCs ---

export function openReply(npc) {
  if (npc.def.id === 'diva' && divaPending()) return openDiva(npc);
  if (threads.talk(npc)) return;
  begin(npc);
  const ask = errands.opener(npc.id);
  // answer what they just said, if they only just said it. Otherwise he started it, and they will finish it.
  const l = npc.lastLine;
  const fresh = l && l.r && l.r.length && (npc.talkT > 0 || G.time - (npc.lineAt ?? -99) < 14);
  if (ask) npc.say({ t: ask, s: 6, ask: true });
  else if (!fresh) npc.say(npc.nextLine());
  renderReply();
}

function specials(npc) {
  const id = npc.def.id;
  if (id === 'skye' && !save.tasks.coffee) return ['Large black coffee. Name: Dustin. D-U-S-T-I-N.', orderCoffee];
  if (id === 'skye') return ['Another coffee. Same name. Try your best.', orderCoffee];
  if (id === 'lou') return ['The usual.', theUsual];
  if (id === 'hank') return ['I need GAFF tape. Not duct tape. Gaff.', askGaff];
  return null;
}

/** What they come back with when no answer was written for what he said. */
function backLine(npc) {
  return pick(npc.def.back && npc.def.back.length ? npc.def.back : npc.def.calming ? ['Mm.', 'Yep.', 'I hear you.'] : POOLS.doubledown);
}

/** Their line, and what Dustin can say to it. */
function renderReply() {
  const npc = cur.npc, line = npc.lastLine || { t: '...' };
  const opts = [];
  // something he came here to do
  for (const o of errands.optionsFor(npc.id)) opts.push({ label: o.label, fn: () => runErrand(npc, o) });
  const sp = specials(npc);
  if (sp) opts.push({ label: sp[0], fn: sp[1] });
  // the theory, once it is ready to be presented (src/game/theory.js): he goes and gets the board
  if (npc.id === 'lou' && G.hooks.theory && G.hooks.theory.ready()) opts.push({ label: THEORY.ask, fn: () => dustinThen(THEORY.ask, () => G.hooks.theory.present()) });
  // and while it is open, it can be dropped for the day (src/game/evidence.js)
  if (npc.id === 'lou' && G.evidence && G.evidence.canDrop()) opts.push({ label: THEORY_THREAD.forget[0], fn: forgetTheory });
  // the answers written for this line. One with a tag (a third element) is a door into something: offered when that says so
  const ev = G.evidence;
  const pairs = (line.r && line.r.length ? line.r : []).filter((p) => !p[2] || (ev && ev.replyOk(p[2])));
  for (const [say, answer, tag] of pairs.slice(0, 3)) opts.push({ label: say, fn: () => { if (tag && ev) ev.replied(tag, npc); sayReply(say, answer, true); } });
  // a line nobody wrote answers for (an improvised one): something general, and they improvise back
  if (!pairs.length && line.fresh) for (const r of [...DUSTIN.replies].sort(() => Math.random() - 0.5).slice(0, 2)) opts.push({ label: r, fn: () => sayReply(r, null) });
  // a flat no always fits, and everybody has an answer to it
  if (opts.length < 4) {
    const no = pick(line.ask ? DUSTIN.later : DUSTIN.flat);
    opts.push({ label: no, fn: () => sayReply(no, backLine(npc)) });
  }
  opts.push({ label: 'Walk away.', leave: true, fn: () => closeDialog() });
  show(line.t, opts.map((o) => ({ label: o.label, leave: o.leave })), (i) => opts[i].fn(), typedReply);
}

/** An errand moves: he says the thing, they answer, and that is that. */
function runErrand(npc, o) {
  npc.remember(`Dustin said: "${o.say}"`);
  dustinThen(o.say, () => {
    npcThen(npc, { t: o.answer, s: 0 }, () => {
      o.then();
      closeDialog();
    }, { stupid: false });
  });
}

function sayReply(text, answer, written = false) {
  // ponytail: bound once, while it is the open one. What runs later uses `c`, and
  // what runs after the AI answers asks `on()` first, so nothing here can reach
  // a conversation opened since.
  const c = cur, on = still(), npc = c.npc;
  npc.remember(`Dustin replied: "${text}"`);
  dustinThen(text, () => {
    c.rounds++;
    // now and then it lands: they have nothing left, and wander off to think about it
    const success = !npc.def.calming && Math.random() > (npc.def.oblivious ?? 0.8) * 0.85;
    const wither = () => {
      npc.deflate();
      addScore(60, 'Withering.');
      addRage(-12);
      if (stat('sarcasm') >= 10) achieve('sarcasm');
      closeDialog(false);
    };
    // an answer somebody wrote is always given, so that a question gets its answer; then it sinks in
    if (success && !written) return wither();
    const finish = (line) => npcThen(npc, { t: line, s: npc.def.calming || success ? 0 : 5 }, success ? wither : afterAnswer, success ? { stupid: false } : undefined);
    if (!answer && llm.enabled) {
      c.busy = true;
      llm.reply(npc, text).then((t) => {
        if (!on()) return;
        c.busy = false;
        finish(t || backLine(npc));
      });
    } else finish(answer || backLine(npc));
  });
}

/** They have had the last word. He can ask for more, or go. */
function afterAnswer() {
  const npc = cur.npc;
  if (cur.rounds >= 3) {
    addScore(15, 'You tried.');
    return closeDialog();
  }
  const more = pick(DUSTIN.more);
  show(npc.lastLine ? npc.lastLine.t : '...', [{ label: more }, { label: 'Walk away.', leave: true }], (i) => {
    if (i) return closeDialog();
    dustinThen(more, () => npcThen(npc, npc.nextLine(), renderReply));
  }, typedReply);
}

function typedReply(text) {
  // ponytail: bound once, as in sayReply
  const c = cur, on = still(), npc = c.npc;
  npc.remember(`Dustin said: "${text.slice(0, 120)}"`);
  dustinThen(text, () => {
    c.busy = true;
    show('…', [], () => {}, null);
    llm.reply(npc, text).then((t) => {
      if (!on()) return;
      c.busy = false;
      c.rounds++;
      npcThen(npc, { t: t || backLine(npc), s: npc.def.calming ? 0 : 4 }, afterAnswer);
    });
  });
}

/** "Forget the theory." Lou is glad. */
function forgetTheory() {
  const npc = cur.npc, [say, answer] = THEORY_THREAD.forget;
  npc.remember(`Dustin said: "${say}"`);
  dustinThen(say, () => npcThen(npc, { t: answer, s: 0 }, () => {
    if (G.evidence) G.evidence.drop();
    closeDialog();
  }, { stupid: false }));
}

function orderCoffee() {
  const npc = cur.npc;
  dustinThen('Large black coffee. Name is Dustin.', () => {
    npcThen(npc, { t: pick(['One oat mist for... Justin!', 'Large something for Destiny!', "I have a 'Tall' for 'Tall'?"]), s: 6 }, () => {
      G.coffee = 45;
      addRage(-28);
      G.sound.sfx('sip');
      G.ui.toast('Dustin drinks it.', "It's fine. He walks faster for a while.");
      completeTask('coffee');
      closeDialog();
    });
  });
}

function theUsual() {
  const npc = cur.npc;
  dustinThen('The usual.', () => {
    const ok = (G.time - (G.louAt || -999)) > 45;
    npcThen(npc, { t: ok ? 'On the house. You look like you earned it.' : "Give it a minute. It's not the drink you need, it's the quiet.", s: 0 }, () => {
      if (ok) {
        G.louAt = G.time;
        addRage(-40);
        G.sound.sfx('sip');
        achieve('lou');
      }
      closeDialog();
    });
  }, { stupid: false });
}

function askGaff() {
  const npc = cur.npc;
  G.hankAsks = (G.hankAsks || 0) + 1;
  dustinThen('I need gaff tape. Not duct tape. Gaff.', () => {
    const line = G.hankAsks < 3 ? pick(["It's the same thing. It's tape.", 'Duct tape. Aisle three. Like I said.', 'Gaff. Duct. You say tomato.'])
      : "Fine. The fancy tape's on the back shelf, under the sign. It's duct tape with a college degree.";
    npcThen(npc, { t: line, s: G.hankAsks < 3 ? 12 : 4 }, () => (G.hankAsks < 3 ? renderReply() : closeDialog()));
  });
}

// ------------------------------------------------------------- the diva ---

// She comes back to it once in each act, in order: the morning's argument
// (DIVA.rounds, then DIVA.final), then DIVA.later. `divaStage` in the day's
// flags is how many of the three he has answered. What he did about it is
// `casino`: see src/game/casino.js.
const divaStage = () => story.get('divaStage') || 0;

/** She has something to settle with him now. */
export function divaPending() {
  const n = divaStage();
  if (save.tasks.diva && !story.get('casino')) return false; // settled before any of this was kept
  return n < 3 && story.act >= n;
}

export function openDiva(npc) {
  begin(npc);
  if (divaStage() > 0) return divaLater();
  G.divaRound = G.divaRound || 0;
  divaRound();
}

/** He has answered this act's question: 'hold', 'fold', or neither (and she asks again). */
function divaAnswered(npc, kind) {
  const n = divaStage(), house = story.get('casino') === 'house';
  if (!kind) return false;
  story.set('divaStage', n + 1);
  if (kind === 'fold' && !house) {
    story.set('casino', 'house');
    story.set('foldAct', story.act);
    G.ui.toast(DIVA.folded[0], DIVA.folded[1], 'bad');
    completeTask('diva');
    achieve('diva');
    G.sound.sfx('jazz');
    sendDivaToStage(npc);
  } else if (kind === 'hold' && !house) {
    // the truth costs the same on any day
    addRage(DIVA.hold[n]);
    (G.divaHeld = G.divaHeld || []).push(DIVA.hold[n]);
    if (n === 2) {
      story.set('casino', 'theatre');
      G.ui.toast(DIVA.held[0], DIVA.held[1], 'lead');
      completeTask('diva');
      achieve('front');
      sendDivaToStage(npc);
    }
  }
  saveGame();
  return true;
}

/** The afternoon's and the evening's: one question each. */
function divaLater() {
  const npc = cur.npc;
  const r = DIVA.later[divaStage() - 1];
  if (!r) return closeDialog();
  const render = () => {
    show(r.say, r.opts.map((o) => ({ label: o[0] })).concat([{ label: 'Walk away. (She will still be here.)', leave: true }]), (i) => {
      if (i >= r.opts.length) return closeDialog();
      const [say, answer, kind] = r.opts[i];
      npc.remember(`Dustin said: "${say}"`);
      dustinThen(say, () => {
        npcThen(npc, { t: answer, s: 0 }, () => {
          if (divaAnswered(npc, kind)) closeDialog(false);
          else render();
        });
      });
    }, null);
  };
  npcThen(npc, { t: r.say, s: 6 }, render);
}

function divaRound() {
  const npc = cur.npc;
  const r = DIVA.rounds[G.divaRound];
  if (!r) return divaFinal(true);
  npcThen(npc, { t: r.say, s: 8 }, () => {
    show(r.say, r.opts.map((o) => ({ label: o[0] })).concat([{ label: 'Walk away. (She will still be here.)', leave: true }]), (i) => {
      if (i >= r.opts.length) return closeDialog();
      const [say, answer] = r.opts[i];
      npc.remember(`Dustin insisted: "${say}"`);
      dustinThen(say, () => {
        npcThen(npc, { t: answer, s: 12 }, () => {
          G.divaRound++;
          addScore(20);
          divaRound();
        });
      });
    }, divaTyped);
  });
}

function divaTyped(text) {
  const npc = cur.npc;
  npc.remember(`Dustin said: "${text.slice(0, 120)}"`);
  // the argument is the story's, so it is answered from the script whatever he types
  dustinThen(text, () => npcThen(npc, { t: pick(DIVA.back), s: 10 }, divaRound));
}

function divaFinal(speak) {
  const npc = cur.npc;
  const f = DIVA.final;
  const render = () => {
    const opts = [f.giveUp, ...f.insist];
    show(f.say, opts.map((o) => ({ label: o[0] })), (i) => {
      const [say, answer] = opts[i];
      dustinThen(say, () => {
        // giving up settles it for the day; insisting settles it for the morning
        npcThen(npc, { t: answer, s: i === 0 ? 6 : 0 }, () => {
          divaAnswered(npc, i === 0 ? 'fold' : 'hold');
          closeDialog(false);
        });
      });
    }, divaTyped);
  };
  if (speak) npcThen(npc, { t: f.say, s: 8 }, render);
  else render();
}

export function sendDivaToStage(npc) {
  npc.target = { x: POINTS.stageCenter.x, y: 1, z: POINTS.stageCenter.z + 1.5 };
  npc.state = 'goto';
  npc.afterGoto = 'perform';
  npc.baseState = 'perform';
  npc.home = ZONES.stage;
  npc.gotoT = 0;
  npc.def.onStage = DIVA.onStage;
}

// ---------------------------------------------------- production meeting ---
// A set piece at one difficulty, whatever day it is: each line lands a fixed
// amount (the day's multiplier does not apply), the quiet between lines drains
// as quiet does anywhere, and Dustin has three sips of coffee to spend. A sip
// in a gap takes the edge off; a sip while somebody is talking gets him called
// out, which costs rage and another line. From empty, doing nothing melts him
// down by the end; spending every sip well gets him out at about three quarters.
export const MEET = { line: 13, gap: 2.2, sips: 3, sip: 12, called: 12, lock: 1.2 };

export function startMeeting() {
  if (G.meeting) return;
  const seats = [[-17.6, 1.6], [-13.8, 1.6], [-17.6, 3], [-13.8, 3], [-15.7, 0.5]];
  const who = [...new Set(MEETING.map((m) => m[0]))];
  const people = [];
  who.forEach((id, i) => {
    const n = G.npcs.find((x) => x.id === id);
    if (!n || n.rag) return;
    n.prevHome = { x: n.pos.x, y: n.pos.y, z: n.pos.z };
    n.pos.set(seats[i][0], 0.05, seats[i][1]); // everyone is simply here now. Meetings do that.
    n.state = 'scripted';
    people.push(n);
  });
  const taken = G.wanted ? G.wanted.coffee : 0; // a write-up costs him a coffee (src/game/wanted.js)
  // `said`: the lines that have landed on him. `struck`: he read the agenda, and one of them will not (prereads.js).
  // `universe`: he answered Marge about it (OUTBOX `universe`, missions.js), so there is an eighth item; `u`, how
  // far through its three lines it is, and `items`, the items the meeting has had
  G.meeting = { i: 0, t: 1.2, people, sips: Math.max(0, MEET.sips - taken), lock: 0, gap: true, callout: false, said: 0, struck: prereads.meeting(), marge: false, free: null, universe: story.get('universe') === 'answered', u: 0, items: 0, eighth: null };
  G.ui.toast('Production meeting.', taken ? MEETING_COFFEE : 'Stay in the green room until it ends. Or do not.');
}

// nobody at the table is talking: the only safe moment for coffee
const quietTable = (m) => m.people.every((x) => x.rag || !x.talking);

export function updateMeeting(dt) {
  const m = G.meeting;
  if (!m) return;
  stepMeeting(m, dt);
  if (G.meeting === m) m.gap = quietTable(m); // after this frame's line, if one started
}

function stepMeeting(m, dt) {
  const p = G.player.pos;
  const here = inRect([-20, -2, -12, 10], p.x, p.z);
  const end = (ok) => {
    G.meeting = null;
    G.met = { sat: ok, said: m.said, struck: m.struck, marge: m.marge, items: m.items, eighth: m.eighth }; // how the last one went, for the smoke run
    for (const n of m.people) {
      if (n.rag) continue;
      n.pos.set(n.prevHome.x, n.prevHome.y, n.prevHome.z);
      n.release(rand(20, 40));
    }
    if (ok) { completeTask('meeting'); story.clear('walkout'); story.set('metSat'); }
  };
  if (G.meltdown > 0) return end(false);
  if (!here) {
    achieve('walkout');
    story.set('walkout');
    G.ui.toast('You walked out.', 'They did not notice.', 'bad');
    return end(false);
  }
  m.lock -= dt;
  m.t -= dt;
  if (m.t > 0) return;
  if (m.callout) {
    m.callout = false;
    const c = m.people.find((x) => x.id === 'director' && !x.rag) || m.people.find((x) => !x.rag);
    if (c) {
      m.t = c.say({ t: pick(MEETING_CALLOUT), s: 6, rage: MEET.called }) + MEET.gap;
      return;
    }
  }
  if (m.i >= MEETING.length) return m.universe && m.u < 3 ? universeItem(m) : end(true);
  m.items++;
  if (m.struck && m.i === MEETING_STRIKE) {
    // the item Dustin moved to strike: Marge says so instead, and that costs him nothing
    m.i++;
    const marge = m.people.find((x) => x.id === 'marge');
    m.marge = !!marge && !marge.rag;
    m.t = m.marge ? marge.say({ t: MEETING_STRUCK, s: 0, rage: 0 }) + MEET.gap : 0.3;
    m.free = m.marge ? marge : null; // not even what being talked at costs (rules.js), until the next line
    return;
  }
  const [id, line] = MEETING[m.i++];
  const n = m.people.find((x) => x.id === id);
  m.said++;
  m.free = null;
  m.t = n && !n.rag ? n.say({ t: line, s: 11, rage: MEET.line }) + MEET.gap : 0.3;
}

/**
 * Item eight: the universe. Marge brings it up, Dustin says it, Marge parks it. The one item that costs him
 * nothing, not even what being talked at costs, and it gives patience back. Its three lines, one a call.
 */
function universeItem(m) {
  const U = MEETING_UNIVERSE, marge = m.people.find((x) => x.id === 'marge' && !x.rag), step = m.u++;
  if (step === 0) {
    m.items++;
    m.eighth = { rose: 0, rage: G.rage };
  }
  if (step === 1) {
    m.free = null;
    m.t = dustinSays(U.dustin) + MEET.gap;
    return;
  }
  m.free = marge || null;
  m.t = marge ? marge.say({ t: step === 0 ? U.item : U.parking, s: 0, rage: 0 }) + MEET.gap : 0.3;
  if (step === 2) {
    m.eighth.rose = Math.max(0, G.rage - m.eighth.rage); // what it cost him, for the smoke run: nothing
    addRage(-U.back);
    m.eighth.back = U.back;
  }
}

/** E during the meeting. Returns false when there is no sip to take. */
export function meetingSip() {
  const m = G.meeting;
  if (!m || m.sips <= 0 || m.lock > 0) return false;
  m.sips--;
  m.lock = MEET.lock;
  G.sound.sfx('sip');
  if (quietTable(m)) {
    addRage(-MEET.sip);
    G.ui.toast('A sip of coffee.', m.sips ? `${m.sips} left. Nobody noticed.` : 'That was the last of it.');
  } else {
    m.callout = true; // whoever has the floor finishes, then it is about Dustin
    G.ui.toast('Slurp.', 'Mid-sentence. Everybody heard.', 'bad');
  }
  return true;
}

// ------------------------------------------------------------- the diva's
// entourage and shove handling live in main.js; lines are exported here.
export const divaGuardLine = () => pick(DIVA.guard);
export const divaTwirlLine = () => pick(DIVA.twirl);
