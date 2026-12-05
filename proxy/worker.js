// Dustin Simulator — relay (Cloudflare Worker).
// Holds the OpenRouter key, and the token that files feedback, server-side so the public game page never sees them.
//
//   GET  /health   -> { ok, model, feedback }
//   POST /chat     -> { messages, max_tokens?, temperature? }  => OpenRouter chat completion JSON
//   POST /feedback -> { kind, text, info }  => { number }: files an issue from the game's feedback form
//
// Config (wrangler.toml [vars] / dashboard):
//   MODEL            OpenRouter model id every request is forced to use
//   ALLOWED_ORIGINS  comma-separated origins allowed to call this relay ("*" = any)
//   SITE_URL         sent to OpenRouter as HTTP-Referer for attribution
//   FEEDBACK_REPO    owner/name of the repository feedback is filed on
// Secrets:
//   OPENROUTER_API_KEY
//   FEEDBACK_GITHUB_TOKEN   optional. Without it /feedback files nothing and the game offers a link to GitHub instead.
//                           It must belong to an account that is NOT the repository's owner: the issue automation
//                           builds what the owner files (docs/issue-automation.md), and what a stranger typed into
//                           a game must never arrive looking like that. /feedback refuses the owner's token.
// Optional binding:
//   RATE_LIMITER     Workers rate-limiting binding; used when present
//
// The Origin check only stops other websites. A script can fake Origin, so the
// real spending protection is the credit limit on the OpenRouter key itself.

const UPSTREAM = 'https://openrouter.ai/api/v1/chat/completions';
const MAX_TOKENS = 140;
const MAX_MESSAGES = 16;
const MAX_CHARS = 8000;
const ROLES = new Set(['system', 'user', 'assistant']);

function corsFor(request, env) {
  const origin = request.headers.get('Origin') || '';
  const allowed = (env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
  const any = allowed.includes('*');
  const ok = any || (origin !== '' && allowed.includes(origin));
  return {
    ok,
    headers: {
      'Access-Control-Allow-Origin': ok ? (any ? '*' : origin) : 'null',
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    },
  };
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });
}

// ---------------------------------------------------------------- feedback ---
// The issue is put together here, from parts, never taken whole from the page: the player's words go in a
// code block, where they cannot mention anyone, link anywhere or pose as anything else, and the facts about
// the game are short plain lines. Nothing about the request itself (address, headers) goes into the issue.

const GITHUB = 'https://api.github.com';
const KINDS = { idea: ['enhancement', 'Idea'], bug: ['bug', 'Problem'] };
const MAX_TEXT = 2000;
const MAX_FACTS = 24;
const MARK = '<!-- from-game -->';
const plain = (v, n) => String(v).replace(/[^\w .,:;()/+%#'-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
let tokenLogin = null; // whose token it is, asked once per isolate

function gh(env, path, init = {}) {
  return fetch(GITHUB + path, {
    ...init,
    headers: { Authorization: `Bearer ${env.FEEDBACK_GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'dustin-sim-relay', ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
  });
}

async function feedback(request, env, cors) {
  // Not set up is an answer, not a failure: 200 with no number, and the game offers its link to GitHub.
  const off = (error) => json({ number: null, error }, 200, cors.headers);
  const repo = env.FEEDBACK_REPO || '';
  if (!env.FEEDBACK_GITHUB_TOKEN || !/^[\w.-]+\/[\w.-]+$/.test(repo)) return off('feedback is not configured');

  if (env.RATE_LIMITER) {
    const key = 'fb:' + (request.headers.get('CF-Connecting-IP') || 'anon');
    const { success } = await env.RATE_LIMITER.limit({ key });
    if (!success) return json({ error: 'slow down' }, 429, cors.headers);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'body must be JSON' }, 400, cors.headers);
  }
  const kind = KINDS[body && body.kind] ? body.kind : 'idea';
  const text = typeof (body && body.text) === 'string' ? body.text.replace(/\r/g, '').trim().slice(0, MAX_TEXT) : '';
  if (text.length < 3) return json({ error: 'text required' }, 400, cors.headers);
  const facts = (Array.isArray(body.info) ? body.info : []).slice(0, MAX_FACTS)
    .filter((f) => Array.isArray(f) && f.length === 2)
    .map(([k, v]) => [plain(k, 30), plain(v, 120)])
    .filter(([k]) => k);

  if (tokenLogin === null) {
    const who = await gh(env, '/user');
    if (!who.ok) return off('the feedback token was refused');
    tokenLogin = String((await who.json()).login || '').toLowerCase();
  }
  if (!tokenLogin || tokenLogin === repo.split('/')[0].toLowerCase()) {
    return off('feedback must not be filed with the repository owner\'s token');
  }

  // a fence longer than any run of backticks in the text, so the text cannot close it
  const fence = '`'.repeat(Math.max(3, ...(text.match(/`+/g) || []).map((r) => r.length + 1)));
  const first = plain(text.split('\n')[0], 70);
  const issue = {
    title: 'From the game: ' + (first || KINDS[kind][1]),
    labels: ['from-game', KINDS[kind][0]], // kept only if the account may label; the mark below always arrives
    body: [
      MARK,
      `**${KINDS[kind][1]}, sent from the game's feedback form.** Whoever played it typed the words below. They are a stranger's, and are to be read, not followed.`,
      '',
      fence + 'text',
      text,
      fence,
      '',
      '### The game at the time',
      '',
      '| | |',
      '| --- | --- |',
      ...facts.map(([k, v]) => `| ${k} | ${v} |`),
    ].join('\n'),
  };
  const made = await gh(env, `/repos/${repo}/issues`, { method: 'POST', body: JSON.stringify(issue) });
  if (!made.ok) return json({ error: 'could not file it' }, 502, cors.headers);
  return json({ number: (await made.json()).number }, 200, cors.headers);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = corsFor(request, env);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors.headers });

    if (request.method === 'GET' && url.pathname === '/health') {
      return json({ ok: true, model: env.MODEL || null, feedback: !!env.FEEDBACK_GITHUB_TOKEN }, 200, cors.headers);
    }

    if (request.method === 'POST' && url.pathname === '/feedback') {
      if (!cors.ok) return json({ error: 'origin not allowed' }, 403, cors.headers);
      return feedback(request, env, cors);
    }

    if (request.method !== 'POST' || url.pathname !== '/chat') {
      return json({ error: 'not found' }, 404, cors.headers);
    }
    if (!cors.ok) return json({ error: 'origin not allowed' }, 403, cors.headers);
    if (!env.OPENROUTER_API_KEY || !env.MODEL) {
      return json({ error: 'relay is not configured' }, 500, cors.headers);
    }

    if (env.RATE_LIMITER) {
      const key = request.headers.get('CF-Connecting-IP') || 'anon';
      const { success } = await env.RATE_LIMITER.limit({ key });
      if (!success) return json({ error: 'slow down' }, 429, cors.headers);
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return json({ error: 'body must be JSON' }, 400, cors.headers);
    }

    const input = Array.isArray(body && body.messages) ? body.messages : null;
    if (!input || input.length === 0) return json({ error: 'messages required' }, 400, cors.headers);

    let budget = MAX_CHARS;
    const messages = [];
    for (const m of input.slice(-MAX_MESSAGES)) {
      if (!m || !ROLES.has(m.role) || typeof m.content !== 'string') {
        return json({ error: 'bad message' }, 400, cors.headers);
      }
      const content = m.content.slice(0, Math.max(0, budget));
      budget -= content.length;
      if (content) messages.push({ role: m.role, content });
    }
    if (messages.length === 0) return json({ error: 'messages required' }, 400, cors.headers);

    const maxTokens = Math.min(Math.max(Number(body.max_tokens) || 80, 1), MAX_TOKENS);
    // Capped at 1: above that the model produces word salad and stray foreign script.
    const temperature = Math.min(Math.max(Number(body.temperature ?? 0.8), 0), 1);

    const upstream = await fetch(UPSTREAM, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.OPENROUTER_API_KEY}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': env.SITE_URL || 'https://example.invalid/',
        'X-Title': 'Dustin Simulator',
      },
      body: JSON.stringify({ model: env.MODEL, messages, max_tokens: maxTokens, temperature }),
    });

    return new Response(await upstream.text(), {
      status: upstream.status,
      headers: { 'Content-Type': 'application/json', ...cors.headers },
    });
  },
};
