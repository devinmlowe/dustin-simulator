import { save, saveGame } from '../state.js';

// The story: what the day remembers. Flags are things that happened today,
// thanks are the people who said it, act is how far the day has got. All of it
// lives under save.story, so an old save simply starts with none.

function S() {
  const s = save.story || (save.story = {});
  if (typeof s.act !== 'number') s.act = 0;
  if (!s.flags) s.flags = {};
  if (!s.thanks) s.thanks = {};
  return s;
}

export const story = {
  get act() { return S().act; },
  has: (flag) => !!S().flags[flag],
  get: (flag) => S().flags[flag],
  /** Something happened. `value` for a flag with more than one way to go. */
  set(flag, value = 1) {
    const f = S().flags;
    if (f[flag] === value) return;
    f[flag] = value;
    saveGame();
  },
  clear(flag) {
    const f = S().flags;
    if (!(flag in f)) return;
    delete f[flag];
    saveGame();
  },
  /** Somebody noticed. */
  thank(who) {
    const t = S().thanks;
    if (t[who]) return false;
    t[who] = 1;
    saveGame();
    return true;
  },
  thanked: (who) => !!S().thanks[who],
  thanks: () => Object.keys(S().thanks),
};
