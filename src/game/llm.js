import { G, BUILD, settings } from '../state.js';
import { story } from './story.js';

// Optional AI NPCs through OpenRouter. Two ways in:
//   relay — a small worker that holds the key (see proxy/worker.js)
//   key   — the player's own OpenRouter key, kept only in their browser
// With neither, or when anything goes wrong, the game uses the written lines.

const OPENROUTER = 'https://openrouter.ai/api/v1/chat/completions';

export const llm = {
  inflight: 0,
  count: 0,
  fails: 0,
  lastAt: 0,
  status: 'off',

  config() {
    if (settings.llmMode === 'off') return null;
    const proxy = (settings.llmProxy || BUILD.proxyUrl || '').replace(/\/+$/, '');
    if (settings.llmKey) return { kind: 'key', key: settings.llmKey, model: settings.llmModel || BUILD.model };
    if (proxy) return { kind: 'relay', url: proxy + '/chat' };
    return null;
  },

  get enabled() {
    return !!this.config() && this.fails < 4 && this.count < 400;
  },

  describe() {
    const c = this.config();
    if (!c) return 'Off (written lines only)';
    if (this.fails >= 4) return 'Paused after repeated errors (written lines in use)';
    return c.kind === 'relay' ? 'On, via the game relay' : `On, with your key (${c.model})`;
  },

  // 0.8: above about 1, the small cheap models this runs on start producing word salad and stray foreign script.
  async chat(messages, { maxTokens = 70, temperature = 0.8, timeout = 7000 } = {}) {
    const c = this.config();
    if (!c || !this.enabled) return null;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeout);
    this.inflight++;
    this.count++;
    this.lastAt = performance.now();
    try {
      const body = { messages, max_tokens: maxTokens, temperature };
      const headers = { 'Content-Type': 'application/json' };
      let url = c.url;
      if (c.kind === 'key') {
        url = OPENROUTER;
        body.model = c.model;
        headers.Authorization = `Bearer ${c.key}`;
        headers['X-Title'] = 'Dustin Simulator';
      }
      const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: ctl.signal });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json();
      const text = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (typeof text !== 'string' || !text.trim()) throw new Error('empty reply');
      this.fails = 0;
      return clean(text); // null for a garbled line: the caller uses a written one, and it is not counted as an outage
    } catch (e) {
      this.fails++;
      return null;
    } finally {
      clearTimeout(timer);
      this.inflight--;
    }
  },

  /** Keep one fresh line in the pocket of whichever nearby NPC lacks one. */
  prefetch(npcs, player) {
    if (!this.enabled || this.inflight > 0 || performance.now() - this.lastAt < 2500) return;
    let best = null, bd = 22;
    for (const n of npcs) {
      if (n.fresh || n.fetching || n.rag || n.gone || n.def.entourage || n.def.statue || n.def.silent) continue;
      const d = n.distTo(player.pos);
      if (d < bd) { bd = d; best = n; }
    }
    if (!best) return;
    best.fetching = true;
    this.chat([
      { role: 'system', content: persona(best) },
      { role: 'user', content: `Dustin is nearby (${G.areaName || 'somewhere'}). ${G.heldName ? 'He is carrying ' + G.heldName + '. ' : ''}Walk up and say ONE new thing to him, in character. Do not repeat anything you already said.` },
    ]).then((t) => {
      best.fetching = false;
      if (t) best.fresh = t;
    });
  },

  /** In-character answer to something the player typed. */
  reply(npc, playerText) {
    return this.chat([
      { role: 'system', content: persona(npc) },
      { role: 'user', content: `Dustin says to you: "${playerText.slice(0, 300)}"\nAnswer him in character.` },
    ], { maxTokens: 80, timeout: 9000 });
  },
};

/** Where the day stands, so that nobody improvises their way past the story (story.brief). */
function brief(npc) {
  const b = story.brief(npc);
  return b ? `\nToday: ${b}` : '';
}

function persona(npc) {
  const mem = npc.memory.length ? `\nWhat has already happened between you and Dustin today:\n- ${npc.memory.join('\n- ')}` : '';
  if (npc.def.dog) {
    return (
      `You are ${npc.def.persona}\n` +
      'You are a dog in a comedy video game, and you can talk. You think exactly like a dog: earnest, literal, living entirely in the present, easily distracted by smells and small animals, and delighted by ordinary things. You speak in short, simple, declarative sentences. You are never sarcastic and never self-aware. ' +
      'You are talking to Dustin, a very tall, red-haired, grumpy theatre technician, whom you like enormously. ' +
      (npc.context ? npc.context() + ' ' : '') +
      brief(npc) +
      '\nRules: reply with ONLY your spoken line. One to three very short sentences, 28 words at most. Plain text: no quotation marks, no asterisks, no stage directions, no emoji, no barking noises. Keep it PG.' +
      mem
    );
  }
  return (
    `You are ${npc.def.persona}\n` +
    'You are a character in a comedy video game. You are talking to Dustin, a very tall, red-haired, grumpy technical director at a small community theatre. He is competent and exhausted. ' +
    (npc.def.calming
      ? 'You are the one sensible person he knows. Be dry, brief and kind.'
      : 'Whatever you say to him should be sincerely, confidently wrong, clueless, or an unreasonable request: the sort of thing that makes a theatre technician sigh. Never be self-aware about it. Never be cruel, and never mention real people.') +
    brief(npc) +
    '\nRules: reply with ONLY your spoken line. One or two short sentences, 28 words at most. Plain text: no quotation marks, no asterisks, no stage directions, no emoji. Keep it PG-13.' +
    mem
  );
}

function clean(text) {
  let t = text.replace(/\*[^*]*\*/g, ' ').replace(/[\r\n]+/g, ' ').replace(/^["'“”\s]+|["'“”\s]+$/g, '').replace(/\s+/g, ' ').trim();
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
