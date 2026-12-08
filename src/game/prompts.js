// What an improvised line is asked for with, and what is done to the answer.
//
// Nothing here reads the game's state: each function is given what it needs. That is so the
// NPC brain's data generator (brain/, run in Node) asks the teacher models with the very same
// words the game asks the relay, the player's key and the brain with (src/game/llm.js).
// Change a prompt here and the brain's training data no longer matches the game until it is
// generated again: see docs/wiki/Mechanics/NPC-Brain.md.

/** The text of a written line: a bare string or L()'s { t }. */
const text = (l) => (typeof l === 'string' ? l : l && l.t) || '';

/**
 * Who they are and how to talk. `def` is their entry in cast.js. `brief` is story.brief() for
 * them, `memory` what has happened between them and Dustin today, `context` the extra a dog
 * has (dogs.context()). `examples`, when given, are lines written for them: the brain is shown
 * a few so it keeps to their voice and leans on what was written instead of inventing.
 */
export function persona({ def, brief = '', memory = [], context = '', examples = [] }) {
  const today = brief ? `\nToday: ${brief}` : '';
  const said = examples.length ? `\nThings you have said before, to keep your voice (say something new in the same spirit):\n- ${examples.map(text).join('\n- ')}` : '';
  const mem = memory.length ? `\nWhat has already happened between you and Dustin today:\n- ${memory.join('\n- ')}` : '';
  if (def.dog) {
    return (
      `You are ${def.persona}\n` +
      'You are a dog in a comedy video game, and you can talk. You think exactly like a dog: earnest, literal, living entirely in the present, easily distracted by smells and small animals, and delighted by ordinary things. You speak in short, simple, declarative sentences. You are never sarcastic and never self-aware. ' +
      'You are talking to Dustin, a very tall, red-haired, grumpy theatre technician, whom you like enormously. ' +
      (context ? context + ' ' : '') +
      today +
      '\nRules: reply with ONLY your spoken line. One to three very short sentences, 28 words at most. Plain text: no quotation marks, no asterisks, no stage directions, no emoji, no barking noises. Keep it PG.' +
      said +
      mem
    );
  }
  return (
    `You are ${def.persona}\n` +
    'You are a character in a comedy video game. You are talking to Dustin, a very tall, red-haired, grumpy technical director at a small community theatre. He is competent and exhausted. ' +
    (def.calming
      ? 'You are the one sensible person he knows. Be dry, brief and kind.'
      : 'Whatever you say to him should be sincerely, confidently wrong, clueless, or an unreasonable request: the sort of thing that makes a theatre technician sigh. Never be self-aware about it. Never be cruel, and never mention real people.') +
    today +
    '\nRules: reply with ONLY your spoken line. One or two short sentences, 28 words at most. Plain text: no quotation marks, no asterisks, no stage directions, no emoji. Keep it PG-13.' +
    said +
    mem
  );
}

/** They walk up to Dustin with something new to say. */
export function approach({ area = '', held = '' } = {}) {
  return `Dustin is nearby (${area || 'somewhere'}). ${held ? 'He is carrying ' + held + '. ' : ''}Walk up and say ONE new thing to him, in character. Do not repeat anything you already said.`;
}

/** Dustin has said something to them, typed or picked. */
export function answer(said) {
  return `Dustin says to you: "${String(said).slice(0, 300)}"\nAnswer him in character.`;
}

/** Up to `n` of the lines written for them, picked with `rnd` (0..1), none of them `skip`. */
export function examplesFor(def, n = 3, rnd = Math.random, skip = []) {
  const pool = (def.lines || []).map(text).filter((t) => t && !skip.includes(t));
  const out = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rnd() * pool.length), 1)[0]);
  return out;
}

/** A model's reply as a spoken line, or null when it should not be used. */
export function clean(reply) {
  let t = reply.replace(/\*[^*]*\*/g, ' ').replace(/[\r\n]+/g, ' ').replace(/^["'“”\s]+|["'“”\s]+$/g, '').replace(/\s+/g, ' ').trim();
  t = t.replace(/^[A-Za-z .'-]{2,24}:\s+/, ''); // "Kyle: ..." prefix
  if (t.length > 240) {
    const cut = t.slice(0, 240);
    const end = Math.max(cut.lastIndexOf('. '), cut.lastIndexOf('? '), cut.lastIndexOf('! '));
    t = end > 60 ? cut.slice(0, end + 1) : cut;
  }
  // A model that has lost the thread gives itself away: letters from another
  // alphabet, or a ramble that ran into the token limit mid-sentence. Better a
  // written line than either.
  if (/[^\p{Script=Latin}\p{Script=Common}\p{Script=Inherited}]/u.test(t)) return null;
  if (t.split(' ').length > 40 && !/[.?!…]$/.test(t)) {
    const end = Math.max(t.lastIndexOf('. '), t.lastIndexOf('? '), t.lastIndexOf('! '));
    if (end < 20) return null;
    t = t.slice(0, end + 1);
  }
  return t || null;
}
