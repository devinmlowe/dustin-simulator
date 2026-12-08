import { G, BUILD, settings } from '../state.js';
import { story } from './story.js';
import { brain } from './brain.js';
import { persona as personaOf, approach, answer, examplesFor, clean } from './prompts.js';

// Optional AI NPCs. Three ways in, tried in this order:
//   key   — the player's own OpenRouter key, kept only in their browser
//   brain — a small model running in the browser, once the player has downloaded it (src/game/brain.js)
//   relay — a small worker that holds the game's OpenRouter key (see proxy/worker.js)
// With none of them, or when anything goes wrong, the game uses the written lines.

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
    if (settings.brain && brain.ready) return { kind: 'brain' };
    if (proxy) return { kind: 'relay', url: proxy + '/chat' };
    return null;
  },

  get enabled() {
    const c = this.config();
    // the cap is on what the relay and the player's key spend; the brain costs nothing
    return !!c && this.fails < 4 && (c.kind === 'brain' || this.count < 400);
  },

  describe() {
    const c = this.config();
    if (!c) return 'Off (written lines only)';
    if (this.fails >= 4) return 'Paused after repeated errors (written lines in use)';
    if (c.kind === 'brain') return 'On, with the on-device brain';
    return c.kind === 'relay' ? 'On, via the game relay' : `On, with your key (${c.model})`;
  },

  // 0.8: above about 1, the small cheap models this runs on start producing word salad and stray foreign script.
  async chat(messages, { maxTokens = 70, temperature = 0.8, timeout = 7000, priority = 'prefetch' } = {}) {
    const c = this.config();
    if (!c || !this.enabled) return null;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeout);
    this.inflight++;
    this.count++;
    this.lastAt = performance.now();
    try {
      if (c.kind === 'brain') {
        // A slow or skipped line from the brain is not an outage: it gives null, the written lines carry on,
        // and nothing counts against it. A broken brain stops being ready, and config() moves on to the relay.
        const text = await Promise.race([brain.generate(messages, { temperature, priority }), new Promise((r) => setTimeout(() => r(null), Math.max(timeout, 20000)))]);
        return typeof text === 'string' && text.trim() ? clean(text) : null;
      }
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
    // the brain writes on this device, so it gets more room between lines than the relay
    const gap = (this.config() || {}).kind === 'brain' ? 8000 : 2500;
    if (!this.enabled || this.inflight > 0 || brain.busy || performance.now() - this.lastAt < gap) return;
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
      { role: 'user', content: approach({ area: G.areaName, held: G.heldName }) },
    ]).then((t) => {
      best.fetching = false;
      if (t) best.fresh = t;
    });
  },

  /** In-character answer to something the player typed. */
  reply(npc, playerText) {
    return this.chat([
      { role: 'system', content: persona(npc) },
      { role: 'user', content: answer(playerText) },
    ], { maxTokens: 80, timeout: 9000, priority: 'reply' });
  },
};

/** Who they are, where the day stands (story.brief), and what has happened between them today. */
function persona(npc) {
  const c = llm.config();
  return personaOf({
    def: npc.def,
    brief: story.brief(npc),
    memory: npc.memory,
    context: npc.context ? npc.context() : '',
    // the brain was trained with a few of their written lines in front of it, to keep it in their voice
    examples: c && c.kind === 'brain' ? examplesFor(npc.def) : [],
  });
}
