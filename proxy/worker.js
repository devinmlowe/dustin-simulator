// Dustin Simulator — LLM relay (Cloudflare Worker).
// Holds the OpenRouter key server-side so the public game page never sees it.
//
//   GET  /health -> { ok, model }
//   POST /chat   -> { messages, max_tokens?, temperature? }  => OpenRouter chat completion JSON
//
// Config (wrangler.toml [vars] / dashboard):
//   MODEL            OpenRouter model id every request is forced to use
//   ALLOWED_ORIGINS  comma-separated origins allowed to call this relay ("*" = any)
//   SITE_URL         sent to OpenRouter as HTTP-Referer for attribution
// Secret:
//   OPENROUTER_API_KEY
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const cors = corsFor(request, env);

    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors.headers });

    if (request.method === 'GET' && url.pathname === '/health') {
      return json({ ok: true, model: env.MODEL || null }, 200, cors.headers);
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
