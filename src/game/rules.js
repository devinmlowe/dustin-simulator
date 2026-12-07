import { G, save, saveGame, stat, clamp, pick } from '../state.js';
import { QUIET, AREAS, ZONES, POINTS, inRect } from '../world/map.js';
import { DUSTIN, ACTS, ACT_AGAIN, ACT_GATE, ACT_EARLY, STUPID_DAYS } from '../data/cast.js';
import { story } from './story.js';
import { BRAND } from '../assets/brand.js';
import { BILL } from '../data/marquee.js';

// Score, rage, the to-do list and achievements.

// `act`: 0 morning, 1 afternoon, 2 evening (ACTS in cast.js). The list shows a job
// once its act has opened. One done before that is remembered quietly, and
// ticks itself off when the list catches up.
// `at`: where it happens, as [x, z] points for the map (a function when it moves).
// `where`: what the list says about where, as [area names, words]. Each one is
// only written on the list once Dustin has been in one of its areas: the pins
// on the map are there from the start, but the list leaves him to find out what
// a place is called by going there. A job in two places lists the ones he knows.
// `text` gets those words (or nothing) when it needs to put them somewhere other
// than the end.
export const TASKS = [
  { id: 'coffee', act: 0, text: 'Get a coffee', where: [[['Grounds For Dismissal'], 'Grounds For Dismissal']], at: [[-1, 39]] },
  { id: 'wrench', act: 0, text: 'Find your C-wrench. It is "somewhere".' },
  { id: 'gaff', act: 0, text: 'Buy gaff tape. NOT duct tape.', where: [[['Nuts & Bolts Hardware'], 'hardware store']], at: [[-18, 39]] },
  { id: 'email', act: 0, text: (w) => `Check your email (${w ? w + ': ' : ''}${save.inbox ?? 247} unread)`, where: [[["Dustin's Office"], 'your office']], at: [[-17.4, -18]] },
  { id: 'meeting', act: 1, text: 'Survive the production meeting', where: [[['Green Room'], 'green room']], at: [[-15.7, 2.6]] },
  { id: 'ghost', act: 1, text: 'Put the ghost light centre stage', where: [[['Dimmer Room'], 'it is in the dimmer room']], at: [[16, -14]] },
  { id: 'focus', act: 1, text: 'Focus the front light', where: [[['The House', 'Catwalk'], 'catwalk: ladder in the house']], at: [[-9.4, 0.8]] },
  { id: 'cable', act: 1, text: 'Coil the cable properly', where: [[['Stage'], 'stage right, by the yellow sign']], at: [[-9.2, -16.6]] },
  { id: 'pigeons', act: 0, text: () => `Evict the catwalk pigeons (${G.pigeonsOut || 0}/3)`, at: [[3.5, 0.8]] },
  { id: 'actors', act: 2, text: 'Clear every actor off the stage at once', at: [[0, -13]] },
  { id: 'diva', act: 2, text: `Deal with Ms. ${BILL.last}`, where: [[['Lobby'], 'lobby']], at: () => (G.diva ? [[G.diva.pos.x, G.diva.pos.z]] : [[0, 15.5]]) },
  { id: 'break', act: 1, text: 'Take a 15-second break. Uninterrupted.', where: [[['Loading Dock'], 'loading dock']], at: [[-14, -34.5]] },
  { id: 'cat', act: 2, text: 'Pet the cat', at: () => { const c = G.catPos && G.catPos(); return c ? [[c.x, c.z]] : []; } },
  { id: 'arcade', act: 2, text: 'Score 1500 on LOAD-IN!', where: [[['Green Room'], 'green room'], [['The Dead Mic'], 'the bar']], at: [[-14.2, 8], [21.8, 38]] },
  { id: 'rats', act: 2, text: () => `Find the ${BRAND.name} rats (${Object.keys(save.rats).length}/7)` },
];
export const TASKS_FOR_ENDING = 10;

export const ACH = [
  { id: 'bonk1', name: 'Door 1, Dustin 0', sub: 'Hit your head on a doorframe.' },
  { id: 'bonk25', name: 'Concussion Protocol', sub: 'Hit your head 25 times.' },
  { id: 'duck10', name: 'Learned Behaviour', sub: 'Duck under 10 doors.' },
  { id: 'shove1', name: 'Conflict Resolution', sub: 'Shove someone.' },
  { id: 'shove25', name: 'HR Would Like A Word', sub: 'Shove 25 people.' },
  { id: 'shoved', name: 'Equal And Opposite', sub: 'Shove someone who shoves back.' },
  { id: 'air', name: 'Fly Loft', sub: 'Launch someone more than 7 metres up.' },
  { id: 'melt', name: 'Stupidity Overflow', sub: 'Have a meltdown.' },
  { id: 'sarcasm', name: 'Withering', sub: 'Deflate 10 people with words alone.' },
  { id: 'sigh', name: 'The Long Exhale', sub: 'Sigh 40 times.' },
  { id: 'kyle', name: 'Kyle Is Behind You', sub: 'Kyle ignored a wall.' },
  { id: 'walkout', name: 'This Could Have Been An Email', sub: 'Walk out of a production meeting.' },
  { id: 'duct', name: "It's The Same Thing", sub: 'Throw duct tape at Hank.' },
  { id: 'cupcake', name: 'Booth Snacks', sub: 'Hit someone with a cupcake.' },
  { id: 'diva', name: 'The House Always Wins', sub: 'Lose an argument about a casino.' },
  { id: 'front', name: 'Front Of House', sub: 'Tell her the truth three times.' },
  { id: 'go', name: 'Go.', sub: 'Call a clean show.' },
  { id: 'seen', name: 'Seen', sub: 'Be thanked by everyone who noticed.', hidden: true },
  { id: 'car', name: 'Right Of Way', sub: 'Get hit by the only car in town.' },
  { id: 'roof', name: 'Because It Was There', sub: 'Stand on the roof.' },
  { id: 'lou', name: 'The Usual', sub: 'Have a quiet one at The Dead Mic.' },
  { id: 'rats', name: BRAND.first + '.', sub: `Find every ${BRAND.name} rat.` },
  { id: 'inbox', name: 'Inbox Two Hundred Forty-Seven', sub: 'Check your email.' },
  { id: 'ending', name: 'Fine.', sub: 'Get through the day.' },
  { id: 'raulk', name: 'Corner Office', sub: 'Win a game of Raulk.' },
  { id: 'triage', name: 'Reply All', sub: 'Reply all to an email.' },
  { id: 'zero', name: 'Inbox Zero', sub: 'Read, answer or lose every email.' },
  { id: 'sent', name: 'Per My Last Email', sub: 'Send an email.' },
  { id: 'errand1', name: 'Handled', sub: 'See an errand through.' },
  { id: 'errands', name: 'Other Duties As Assigned', sub: 'See every errand through.' },
  { id: 'hoops', name: 'Nothing But Dumpster', sub: 'From the roof. Into the dumpster.' },
  { id: 'hrsat', name: 'Thank You For Your Attention', sub: 'Sit through a whole HR presentation.' },
  { id: 'hresc', name: 'Renegade Exit', sub: 'Leave an HR presentation early.' },
  { id: 'writeup', name: 'See Me After', sub: 'Get written up.' },
  // hidden: these do not appear in the list, or in its count, until earned
  { id: 'dogs', name: 'Pack Leader', sub: 'Collect six dogs.', hidden: true },
  { id: 'steal', name: 'Technically A Felony', sub: "Take somebody else's dog.", hidden: true },
  { id: 'alldogs', name: 'No Dog Left Behind', sub: 'Collect every dog in town.', hidden: true },
  { id: 'fleas', name: 'Lord Of The Fleas', sub: 'Be the adult in your own office.', hidden: true },
  { id: 'bit', name: 'Over Commits To The Bit', sub: 'Finish the quote.', hidden: true },
  { id: 'horizon', name: 'Event Horizon', sub: 'Stop at the cosmic landfill.', hidden: true },
  { id: 'struck', name: 'The Set Remembers', sub: 'Present the theory to the ghost light.', hidden: true },
];

export function addScore(n, why) {
  save.score = Math.max(0, (save.score || 0) + Math.round(n));
  G.ui.setScore(save.score);
  if (why) G.ui.toast(`+${Math.round(n)}  ${why}`);
}

export function addRage(n) {
  G.rage = clamp(G.rage + n, 0, 100);
}

export function achieve(id) {
  if (save.achievements[id]) return;
  const a = ACH.find((x) => x.id === id);
  if (!a) return;
  save.achievements[id] = 1;
  saveGame();
  G.ui.toast('🏆 ' + a.name, a.sub, 'ach');
  G.sound.sfx('achieve');
  addScore(100);
}

/**
 * A job is done. `by`: somebody else did it for him (their name). It is ticked
 * all the same, the toast says who, and there are no points in it for Dustin.
 */
export function completeTask(id, by) {
  if (save.tasks[id]) return false;
  const t = TASKS.find((x) => x.id === id);
  if (!t) return false;
  save.tasks[id] = 1;
  if (!taskOpen(t)) {
    // not on the list yet: nothing is said until its act opens
    story.early[id] = 1;
    saveGame();
    return true;
  }
  saveGame();
  if (by) G.ui.toast(`${jobName(t)} ☑ (by ${by})`, '', 'bad');
  else G.ui.toast('☑ Done: ' + jobName(t), '', 'ach');
  G.sound.sfx(by ? 'error' : 'task');
  if (!by) addScore(250);
  toldPlaces();
  refreshTasks();
  return true;
}

const jobName = (t) => taskText(t, null).replace(/\s*\(.*\)$/, '');
const taskOpen = (t) => (t.act || 0) <= story.act;
/** Is this job on the list yet? (Gold arrows and map pins follow the list.) */
export const taskListed = (id) => { const t = TASKS.find((x) => x.id === id); return !t || taskOpen(t); };
/** Jobs done, of the ones the list has shown so far. */
export const tasksDone = () => TASKS.filter((t) => taskOpen(t) && save.tasks[t.id]).length;
/** Places can be called: it is the evening, and enough is done. */
export const canCallPlaces = () => story.act >= ACTS.length - 1 && tasksDone() >= TASKS_FOR_ENDING;

function toldPlaces() {
  if (G.toldPlaces || !canCallPlaces()) return;
  G.toldPlaces = true;
  G.ui.toast('Enough done to call it a day.', "Marge's desk, stage left: call places.");
}

/** How much more stupid everybody is than on the first day. It stops getting worse. */
export function stupidity() {
  return 1 + Math.min(save.endings || 0, STUPID_DAYS) * 0.25;
}

/** The time of day, on a card. */
export function actCard(n = story.act) {
  const a = n === 0 && save.endings > 0 ? { ...ACTS[0], ...ACT_AGAIN } : ACTS[n];
  G.ui.card(`${a.time}. ${a.name}.`, a.sub);
}

/** Enough of this act is done: the next one opens, and anything in it he has already done ticks itself. */
function checkAct(dt) {
  G.actT = Math.max(0, (G.actT || 0) - dt);
  const n = story.act;
  if (G.actT > 0 || n >= ACTS.length - 1 || G.mode !== 'play' || G.meltdown > 0) return;
  if (TASKS.filter((t) => t.act === n && save.tasks[t.id]).length < ACT_GATE) return;
  G.actT = 7; // one card at a time
  story.setAct(n + 1);
  actCard();
  G.sound.sfx('task');
  if (ACTS[n + 1].say) G.after(1.6, () => dustinSays(ACTS[n + 1].say));
  for (const t of TASKS) {
    if (t.act !== n + 1 || !story.early[t.id]) continue;
    delete story.early[t.id];
    G.ui.toast(ACT_EARLY[0].replace('{job}', jobName(t)), ACT_EARLY[1], 'ach');
    addScore(250);
  }
  saveGame();
  toldPlaces();
  refreshTasks();
}

/** The words the list has for where a job is, from the places Dustin has been. Null if none yet. */
export function taskWhere(t) {
  const been = save.been || {};
  const known = (t.where || []).filter(([areas]) => areas.some((a) => been[a])).map(([, words]) => words);
  return known.length ? known.join(' or ') : null;
}

function taskText(t, w) {
  if (typeof t.text === 'function') return t.text(w);
  return w ? `${t.text} (${w})` : t.text;
}

export function taskList() {
  const list = TASKS.map((t, i) => {
    if (!taskOpen(t)) return null;
    const w = taskWhere(t);
    let text = taskText(t, w);
    // a function that has no use for the words still gets them on the end
    if (w && typeof t.text === 'function' && !text.includes(w)) text += ` (${w})`;
    return {
      n: i + 1, id: t.id, done: !!save.tasks[t.id], text, where: w,
      at: typeof t.at === 'function' ? t.at() : t.at || [],
    };
  }).filter(Boolean);
  list.later = TASKS.length - list.length; // still to come: a number, and nothing else
  return list;
}

/** Dustin has walked into somewhere. The list learns what it is called. */
function beenIn(name) {
  if (!save.been) save.been = {};
  if (save.been[name]) return;
  save.been[name] = 1;
  saveGame();
  if (G.showTasks) refreshTasks();
}

export function refreshTasks() {
  G.ui.renderTasks(taskList(), !!G.showTasks, G.showTasks && G.hooks.journal ? G.hooks.journal() : null, TASKS_FOR_ENDING);
}

export function dustinSays(text, quiet = false) {
  return G.voice.say({ who: 'Dustin', text, pitch: 0.3, rate: 0.9, color: '#ff9a6a', seed: 3, quiet });
}

export function inQuiet(p) {
  for (const q of QUIET) {
    if (inRect(q.r, p.x, p.z) && p.y >= q.yMin) return q;
  }
  return null;
}

export function initRules() {
  G.hooks.dustinSays = (t) => dustinSays(t);

  // someone said something
  G.hooks.heard = (npc, line) => {
    const p = G.player.pos;
    const d = npc.distTo(p);
    if (d > 11 || Math.abs(p.y - npc.pos.y) > 4) return;
    if (G.evidence) G.evidence.hear(npc, line); // THE THEORY: who is writing this (src/game/evidence.js)
    if (npc.def.calming) {
      addRage(-7);
      return;
    }
    const mult = stupidity() * (d < 5 ? 1 : 0.5), cost = line.rage ?? (line.s ?? 8) * 0.55 * mult;
    addRage(cost); // rage: a fixed amount, for set pieces tuned to one difficulty
    // who last cost him patience today: who he can name to HR (OUTBOX `hr`). Never HR.
    if (cost > 0 && !npc.def.hr) story.set('hrLast', npc.id);
    stat('heard');
    if (line.s) addScore(line.s);
    G.breakT = 0;
  };

  G.hooks.onBonk = (hard, door) => {
    addRage(hard ? 9 : 5);
    const n = stat('bonks');
    if (door && G.evidence) G.evidence.door();
    if (door && stat('doorBonks') === 1) G.ui.toast('Doorframes are lower than Dustin.', document.body.classList.contains('touch') ? 'Hold DUCK to get under them.' : 'Hold C or Ctrl to duck under them.');
    achieve('bonk1');
    if (n >= 25) achieve('bonk25');
    addScore(5);
  };

  G.hooks.landed = (npc, air) => {
    if (air > 7) achieve('air');
    if (air > 3) addScore(Math.round(air * 10), `${npc.name}: ${air.toFixed(1)} m of air`);
  };

  G.hooks.kylePop = () => { achieve('kyle'); if (G.evidence) G.evidence.kyleWall(); };
}

export function updateRules(dt) {
  const player = G.player;
  const p = player.pos;

  // where are we
  let area = null;
  for (const a of AREAS) {
    if (inRect(a.r, p.x, p.z) && (a.yMin === undefined || p.y >= a.yMin)) { area = a; break; }
  }
  // upstairs is not the roof: the booth and its stairwell sit under their own lid at 7.7
  const upstairs = p.y < 7.6 && inRect([-6.3, 9.8, 15.3, 14.2], p.x, p.z);
  const onRoof = (p.y > 4.4 && !upstairs && !(area && area.yMin !== undefined) && inRect([-20.5, -30.5, 20.5, 20.5], p.x, p.z) && !inRect([-12, -8, 12, 10], p.x, p.z)) || p.y > 9;
  G.onRoof = onRoof;
  G.areaName = onRoof ? 'The Roof (not allowed)' : area ? area.name : 'Town';
  if (area) beenIn(area.name);
  G.ui.setArea(G.areaName);
  if (onRoof) achieve('roof');
  G.sound.playSong(G.meltdown > 0 ? 'town' : area ? area.song : 'town');

  // rage: rises while people are talking at you, drains in the quiet
  let talkers = 0, nearTalk = false;
  for (const n of G.npcs) {
    if (n.state === 'talk' || n.state === 'accost') talkers++;
    if (n.talking && !n.def.calming && !(G.meeting && G.meeting.free === n) && n.distTo(p) < 5 && Math.abs(n.pos.y - p.y) < 3) nearTalk = true;
  }
  G.talkers = talkers;
  // (not in the middle of an HR presentation: there the meter is HR's, see wanted.js)
  if (G.meltdown <= 0 && G.mode !== 'minigame' && !(G.wanted && G.wanted.dripping)) {
    const quiet = inQuiet(p);
    if (nearTalk) addRage(1.1 * dt);
    else addRage(-(quiet ? 6 : 1.5) * dt - (G.coffee > 0 ? 0.8 * dt : 0));
    G.quiet = quiet;
  }
  if (G.coffee > 0) G.coffee -= dt;

  // polled tasks
  G.pollT = (G.pollT || 0) - dt;
  if (G.pollT <= 0) {
    G.pollT = 0.4;
    pollTasks();
    checkAct(0.4);
  }

  // the break: fifteen seconds of not being perceived
  if (!save.tasks.break) {
    const inSpot = Math.hypot(p.x - POINTS.breakSpot.x, p.z - POINTS.breakSpot.z) < 3.2;
    let bothered = false;
    for (const n of G.npcs) if ((n.state === 'talk' || n.state === 'accost' || n.state === 'wait') && n.distTo(p) < 9) bothered = true;
    if (inSpot && !bothered) {
      if (!G.breakT) G.ui.toast('Break started.', 'Fifteen seconds. Do not be perceived.');
      G.breakT = (G.breakT || 0) + dt;
      if (G.breakT >= 15) completeTask('break');
    } else if (G.breakT > 1) {
      G.breakT = 0;
      G.ui.toast('Break over.', bothered ? 'Somebody had a question.' : 'You wandered off.', 'bad');
    } else G.breakT = 0;
  }
}

function pollTasks() {
  const held = G.player.held;
  if (held && held.id === 'wrench') completeTask('wrench');
  if (held && held.id === 'gaff') completeTask('gaff');

  if (!save.tasks.ghost) {
    const gl = G.props.list.find((x) => x.id === 'ghostlight');
    if (gl && !gl.held) {
      const t = gl.body.translation();
      if (Math.hypot(t.x - POINTS.stageCenter.x, t.z - POINTS.stageCenter.z) < 2.6 && t.y > 0.9 && t.y < 3) {
        completeTask('ghost');
        G.flags.ghostLit = true;
      }
    }
  }
  if (!save.tasks.actors) {
    const r = [-11.8, -20, 11.8, -6.5];
    let on = 0, n = 0;
    for (const a of G.npcs) {
      if (!a.def.actor) continue;
      n++;
      const c = a.center();
      if (inRect(r, c.x, c.z) && c.y > 0.9 && c.y < 8) on++;
    }
    if (n && on === 0) completeTask('actors');
  }
  if (!save.tasks.pigeons && (G.pigeonsOut || 0) >= 3) completeTask('pigeons');
  if (!save.tasks.rats && Object.keys(save.rats).length >= 7) { completeTask('rats'); achieve('rats'); }
  if ((save.stats.ducks || 0) >= 10) achieve('duck10');
  if (G.showTasks) refreshTasks();
}

export function sighAt() {
  const n = stat('sighs');
  if (n >= 40) achieve('sigh');
  addRage(-3);
  G.sound.sfx('sigh');
  // with THE THEORY open, now and then one of its own
  const extra = G.evidence && G.evidence.sighs();
  dustinSays(pick(extra && Math.random() < 0.4 ? extra : DUSTIN.sighs), true);
}

export { ZONES };
