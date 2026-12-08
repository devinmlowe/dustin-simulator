// The moments the brain has to handle, made up from the game's own data: who is talking, the time
// of day, where they are, what the day has settled (cast.js BRIEF) and what has passed between
// them and Dustin. Each comes with the exact messages the game would send (src/game/prompts.js).
//
// Two kinds of example come out of it:
//   canon   — the answer is a line somebody wrote for the game. Their own lines, and every
//             written reply-and-answer pair. These keep the brain in voice.
//   teacher — the answer is left for a bigger model to write (generate.mjs). These teach it
//             to handle what nobody wrote: the time of day, the story, what Dustin typed.
//
// Deterministic: the same seed makes the same situations, so a run can be resumed.

import { CAST, DOGS, BRIEF, DUSTIN } from '../src/data/cast.js';
import { AREAS } from '../src/world/map.js';
import { persona, approach, answer, examplesFor } from '../src/game/prompts.js';

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (rnd, a) => a[Math.floor(rnd() * a.length)];
const text = (l) => (typeof l === 'string' ? l : l.t);

/** Who can improvise: the same people src/game/llm.js prefetches for, and the dogs. */
export function speakers() {
  const people = CAST.filter((d) => d.persona && !d.statue && !d.entourage && !d.silent && !d.hr);
  const dogs = DOGS.map((d) => ({ ...d, dog: true }));
  return [...people, ...dogs];
}

// What story.brief() reads, made up at random. The flags are the ones BRIEF asks about.
const MAIL = ['truck', 'favour', 'change', 'avail', 'house', 'lights', 'mylight', 'ladder'];
const THANKED = ['kyle', 'marge', 'lou', 'ghost', 'dogs'];
function facts(rnd, who) {
  const flags = {};
  if (rnd() < 0.3) flags.kyleTold = 1;
  if (rnd() < 0.2) flags.report = 1;
  if (rnd() < 0.15) flags.odAnswered = 1;
  if (rnd() < 0.25) flags['imp:' + pick(rnd, MAIL)] = rnd() < 0.7 ? 'replied' : 'all';
  const thanked = new Set(THANKED.filter(() => rnd() < 0.2));
  const open = rnd() < 0.25;
  return {
    act: Math.floor(rnd() * 3),
    flag: (f) => flags[f],
    thanked: (w) => thanked.has(w),
    town: rnd() < 0.12,
    theory: { open, stage: open ? 1 + Math.floor(rnd() * 3) : 0 },
    who,
    flags,
  };
}

/** story.brief() without the game: the same rule, from made-up facts. */
export function briefFor(def, d) {
  const mine = (who) => who === 'all' || who === def.id || (who === 'dogs' && !!def.dog) || (who === 'others' && def.id !== 'diva');
  let out = '';
  for (const [who, when, t] of BRIEF) {
    if (!mine(who) || !when(d)) continue;
    if (out.length + t.length + 1 > 600) break;
    out += (out ? ' ' : '') + t;
  }
  return out;
}

// A dog's circumstances, as dogs.context() words them. Copied, because dogs.js needs the whole game:
// keep these in step with it.
const DOG_CONTEXT = [
  'You are a stray. You only just met Dustin and already adore him.',
  'You are following Dustin right now, which is the best job you have ever had.',
  'You have an owner nearby, but you would leave with Dustin in a heartbeat.',
  "You live in a pack of 4 dogs in Dustin's office at the theatre. It has a chair that spins. It is paradise. The pack has started holding meetings.",
];

const AREA_NAMES = [...new Set(AREAS.map((a) => a.name))];
const PROPS = ['a wrench', 'a coffee', 'a cupcake', 'a ladder', 'a traffic cone', 'a gel frame', 'a mop', 'a clipboard'];
const ODDMENTS = ['Dustin sighed loudly at you.', 'Dustin shoved you across the room.', 'Dustin threw a traffic cone at you.', 'Dustin threw a mop at you.'];

/** What has passed between them today: a few of their own lines and how he took them. */
function memoryFor(rnd, def, skip) {
  const mem = [];
  const n = Math.floor(rnd() * 4);
  for (let i = 0; i < n; i++) {
    const l = pick(rnd, def.lines);
    if (!l || skip.includes(text(l))) continue;
    skip = [...skip, text(l)];
    mem.push(`You said: "${text(l)}"`);
    if (rnd() < 0.4) mem.push(pick(rnd, ODDMENTS));
    else if (l.r && l.r.length && rnd() < 0.5) mem.push(`Dustin said: "${pick(rnd, l.r)[0]}"`);
  }
  return mem.slice(-8);
}

/** Things Dustin might type, besides the replies written for him. */
const TYPED = [
  'What are you doing here?', 'Can you please just go home.', 'Have you seen my wrench?', 'Where is Kyle?',
  'Is the fog machine okay?', 'What time is it?', 'I think the world might be a simulation.', 'Do you know where the ladder is?',
  'Who let you in?', 'Thank you. Honestly.', 'Why is the lobby full of slot machines?', 'Go away.', 'Are you coming to the show tonight?',
  'Have you read the report?', 'What do you want?', 'That is the stupidest thing I have heard today.',
];

function messages(def, d, rnd, kind, said, examples, memory) {
  const context = def.dog ? pick(rnd, DOG_CONTEXT) : '';
  const system = persona({ def, brief: briefFor(def, d), memory, context, examples });
  const user = kind === 'approach' ? approach({ area: rnd() < 0.85 ? pick(rnd, AREA_NAMES) : '', held: rnd() < 0.3 ? pick(rnd, PROPS) : '' }) : answer(said);
  return [{ role: 'system', content: system }, { role: 'user', content: user }];
}

/**
 * The canon examples: every written line as an approach, every written reply pair as an answer.
 * `copies` situations for each, so each line is seen at more than one time of day.
 */
export function canon({ seed = 1, copies = 2 } = {}) {
  const rnd = rng(seed);
  const out = [];
  for (const def of speakers()) {
    def.lines.forEach((l, i) => {
      for (let c = 0; c < copies; c++) {
        const d = facts(rnd, def.id);
        const examples = examplesFor(def, 3, rnd, [text(l)]);
        out.push({ id: `canon:${def.id}:${i}:a${c}`, npc: def.id, kind: 'approach', source: 'canon', messages: [...messages(def, d, rnd, 'approach', '', examples, memoryFor(rnd, def, [text(l)])), { role: 'assistant', content: text(l) }] });
        for (const [j, [say, reply]] of (l.r || []).entries()) {
          const memory = [...memoryFor(rnd, def, [text(l)]), `You said: "${text(l)}"`, `Dustin said: "${say}"`].slice(-8);
          out.push({ id: `canon:${def.id}:${i}:r${j}:${c}`, npc: def.id, kind: 'answer', source: 'canon', messages: [...messages(def, d, rnd, 'answer', say, examples, memory), { role: 'assistant', content: reply }] });
        }
      }
    });
  }
  return out;
}

/** `n` situations for a teacher to answer, spread over everybody who can improvise. */
export function forTeacher({ seed = 2, n = 2000 } = {}) {
  const rnd = rng(seed);
  const who = speakers();
  const out = [];
  for (let i = 0; i < n; i++) {
    const def = who[i % who.length];
    const d = facts(rnd, def.id);
    const examples = examplesFor(def, 3, rnd);
    const kind = rnd() < 0.55 ? 'approach' : 'answer';
    let memory = memoryFor(rnd, def, examples);
    let said = '';
    if (kind === 'answer') {
      said = rnd() < 0.5 ? pick(rnd, TYPED) : pick(rnd, DUSTIN.replies);
      memory = [...memory, `Dustin said: "${said}"`].slice(-8);
    }
    out.push({ id: `teach:${seed}:${i}`, npc: def.id, kind, source: 'teacher', story: { act: d.act, theory: d.theory, town: d.town, flags: d.flags }, messages: messages(def, d, rnd, kind, said, examples, memory) });
  }
  return out;
}
