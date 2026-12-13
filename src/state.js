// Shared game state. One mutable object, imported everywhere. Very 1998.

const SAVE_KEY = 'dustinsim.save.v1';
const SETTINGS_KEY = 'dustinsim.settings.v1';

function read(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : { ...fallback };
  } catch {
    return { ...fallback };
  }
}
// Whether the browser took it. When it will not (private mode, storage turned off, a full disk), the game still
// runs, it just forgets: saveGame() and resetSave() below say so, so the player can be told.
function write(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

const env = (typeof import.meta !== 'undefined' && import.meta.env) || {};

export const BUILD = {
  // what `git describe` said when this was built (vite.config.js): a release tag, or a tag, the commits since and a commit
  version: typeof __BUILD_VERSION__ !== 'undefined' ? __BUILD_VERSION__ : 'dev',
  proxyUrl: (env.VITE_LLM_PROXY_URL || 'https://dustin-sim-llm.devinmlowe.workers.dev').replace(/\/+$/, ''),
  model: env.VITE_LLM_MODEL || 'mistralai/mistral-small-24b-instruct-2501',
  // Where the NPC brain's pack is served from (src/game/brain.js). Empty: there is no brain, and its setting is hidden.
  brainUrl: (env.VITE_NPC_BRAIN_URL || '').replace(/\/+$/, ''),
  // Cloudflare Web Analytics (src/analytics.js). The site token is public: it ends up in the page
  // either way. Empty means no analytics. The hosts are the only ones whose visits are counted.
  analyticsToken: env.VITE_CF_ANALYTICS_TOKEN || 'd394c29ee2674d47a73d2a0f8cdb3566',
  analyticsHosts: (env.VITE_ANALYTICS_HOSTS || 'devinmlowe.github.io').split(',').map((h) => h.trim()).filter(Boolean),
};

export const settings = read(SETTINGS_KEY, {
  volume: 0.7,
  music: 0.6,
  effects: 1, // Effects (Settings): 1 is the mix as it always was, 0 is no sound effects or mumbling at all
  voices: 'speech', // Voices (Settings): speech | mumble | silent. Settings from before it had tts: true or false
  sens: 1,
  invertY: false,
  hires: false,
  hrUntimed: false, // No time limit on HR quizzes (src/game/wanted.js)
  llmMode: 'auto', // auto | off  (auto = relay if configured, else own key, else written lines)
  llmKey: '',
  llmModel: '',
  llmProxy: '',
  brain: false, // download and use the on-device NPC brain (src/game/brain.js), when the build has one
});
// Voices replaced the Robot voices box (tts): a stored choice of it carries over, and a stored Voices wins.
export const VOICES = ['speech', 'mumble', 'silent'];
{
  let raw = {};
  try { raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; } catch { /* the defaults, then */ }
  if (!VOICES.includes(raw.voices)) settings.voices = raw.tts === false ? 'mumble' : 'speech';
  delete settings.tts;
  const fx = Number(settings.effects);
  settings.effects = typeof settings.effects === 'number' && fx >= 0 && fx <= 1 ? fx : 1;
}
export function saveSettings() {
  return write(SETTINGS_KEY, settings);
}

// Reduce flashing and Reduce motion (Settings). Each follows the system's reduced-motion
// preference until the player ticks or unticks its box: only then is it stored, as true or
// false, and a stored choice wins from then on. G.reduce holds what is in effect now.
const osQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
export const REDUCE = { flash: 'reduceFlash', motion: 'reduceMotion' };
export const reducedBySystem = () => !!(osQuery && osQuery.matches);
export const reduced = (k) => (typeof settings[REDUCE[k]] === 'boolean' ? settings[REDUCE[k]] : reducedBySystem());
export function onSystemMotion(fn) {
  if (osQuery) osQuery.addEventListener('change', fn);
}

// Text size (Settings): how much bigger the small in-play text is drawn, in percent. Stored only once the player moves
// the slider; anything stored that is not one of these (or nothing at all) is 100%, and the rest of the settings stay.
export const TEXT_SIZES = [100, 125, 150, 175];
export const textSize = () => (TEXT_SIZES.includes(settings.textSize) ? settings.textSize : 100);

export const save = read(SAVE_KEY, {
  score: 0,
  tasks: {},
  achievements: {},
  rats: {},
  stats: {},
  arcadeHi: 0,
  endings: 0,
  dogs: {}, // dogs collected
  pack: { beat: 0, done: false }, // how far the dogs have fallen
  errands: {}, // id -> { st, step, have }
  notes: [], // things worth writing down
  inbox: null, // unread email (null: not looked yet)
  mailI: 0,
  track: null, // the errand on screen
  dogsMet: 0,
  been: {}, // areas Dustin has walked into: the to-do list says where once he knows the place
  wanted: 0, // the HR file: 0..5 marks (src/game/wanted.js)
  hr: { visits: 0, sat: 0, escaped: 0, seen: {}, record: 0, writeups: 0, today: 0 }, // seen: renegade exits, by scenario. record, writeups, today: the day's (src/game/wanted.js)
  story: { act: 0, flags: {}, thanks: {}, early: {}, mail: {} }, // what the day remembers (src/game/story.js)
});
// The first save the browser refuses in a session calls onSaveRefused's listener (src/main.js warns the player),
// and no other one does: one warning, not one for every autosave after it.
let refusedOnce = false, refusedFn = null;
export function onSaveRefused(fn) { refusedFn = fn; }
// Once the save is erased and the page is on its way to a reload, nothing the old world does may write over it.
let saving = true;
export function saveGame() {
  if (!saving) return false; // the old world's teardown writes are dropped: the fresh save is already stored
  const ok = write(SAVE_KEY, save);
  if (!ok && !refusedOnce) {
    refusedOnce = true;
    if (refusedFn) refusedFn();
  }
  return ok;
}
/** Erase the progress (not the settings) for good in this document: it is about to be reloaded.
 *  False: nothing was erased, here or in the browser, and the player carries on as they were. */
export function eraseSave() {
  const ok = resetSave(); // #252's write-first resetSave: the fresh save goes to the browser before the old world empties
  if (ok) saving = false;
  return ok;
}
/** ERASE SAVE. The empty save is written first and the one in play is emptied only if that worked: false means
 *  nothing was erased, here or in the browser, and the player carries on as they were. */
export function resetSave() {
  const fresh = { score: 0, tasks: {}, achievements: {}, rats: {}, stats: {}, arcadeHi: 0, endings: 0, dogs: {}, pack: { beat: 0, done: false }, errands: {}, notes: [], inbox: null, mailI: 0, track: null, dogsMet: 0, wanted: 0, hr: { visits: 0, sat: 0, escaped: 0, seen: {}, record: 0, writeups: 0, today: 0 }, been: {}, story: { act: 0, flags: {}, thanks: {}, early: {}, mail: {}, seen: {}, last: {} } };
  if (!write(SAVE_KEY, fresh)) return false;
  for (const k of Object.keys(save)) delete save[k];
  Object.assign(save, fresh);
  return true;
}

export const G = {
  mode: 'boot', // boot | title | play | dialogue | minigame | paused | ending
  time: 0,
  dt: 0,
  rage: 0, // 0..100
  meltdown: 0, // seconds remaining
  npcs: [],
  props: [],
  fixtures: [],
  critters: [],
  talkers: 0,
  hooks: {}, // late-bound cross-module callbacks
  reduce: { flash: false, motion: false }, // what Reduce flashing and Reduce motion come to now (reduced(), above)
};

export const stat = (k, n = 1) => {
  save.stats[k] = (save.stats[k] || 0) + n;
  return save.stats[k];
};

// Small deterministic RNG for anything that should look the same every load.
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));
export const pick = (arr) => arr[(Math.random() * arr.length) | 0];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
