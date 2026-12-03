# Setup prompt for the accounts bot — Dustin Simulator

Copy everything below the line into the bot.

---

You are setting up hosting and services for a small browser game called **Dustin Simulator**. You have access to my GitHub, Cloudflare and OpenRouter accounts. A separate coding agent is building the game and will push the code; your job is only the account-side setup below. Do the steps in order, verify each one, and finish with the report in section 6.

## Ground rules

- Never print, log, commit, or paste the OpenRouter API key anywhere except as the Cloudflare Worker secret in step 3. Do not put it in GitHub (not in a repo file, variable, or secret) and do not include it in your report.
- Do not create anything beyond what is listed. If something with the same name already exists, stop and tell me instead of overwriting or deleting it.
- If a step fails or a UI/API differs from what is described here, say exactly what you saw rather than improvising a workaround that changes the outcome.
- GitHub account: `devinmlowe`. Everything below assumes that owner.

## 1. GitHub repository

1. Create the repository `devinmlowe/dustin-simulator`.
   - Visibility: **public** (GitHub Pages on a free plan only serves public repositories).
   - Initialize it with a README so that a `main` branch exists. No license file, no .gitignore template.
   - Description: `Dustin Simulator — a first-person browser game about a tall, curmudgeonly redhead in technical theatre. Published by Blenchmant. (It is spelled differently every time.)`
2. Enable GitHub Pages with the source set to **GitHub Actions** (not "deploy from a branch"). Via the API this is `POST /repos/devinmlowe/dustin-simulator/pages` with body `{"build_type":"workflow"}`.
3. Under Settings → Actions → General, make sure Actions are allowed to run for this repository.
4. Do **not** add branch protection or required reviews to `main`.
5. Give the **Claude GitHub App** access to this repository so the coding agent can push branches and open pull requests: GitHub → Settings → Applications → Installed GitHub Apps → Claude → Configure → Repository access → add `dustin-simulator` (skip if the app already has access to all repositories). If the app is not installed at all, the install/connect page is https://claude.ai/connect-github — tell me if this needs me to click through it personally.

Expected site URL once the game is deployed: `https://devinmlowe.github.io/dustin-simulator/`

## 2. OpenRouter

1. Create a new API key named `dustin-simulator-relay`.
2. Set a **credit limit of $5** on that key (this limit is the real spending protection for the public game; pick the closest available option if $5 exactly is not offered, and tell me what you set).
3. Choose a model for in-game NPC chatter. Requirements: currently available on OpenRouter, a normal chat-completions text model, fast (short replies should come back in roughly a second or two), cheap (aim for about $0.20 per million input tokens or less), and decent at short comedic dialogue. Avoid reasoning/"thinking" models and avoid models marked as free-tier with heavy rate limits.
4. Verify the key and model together with one test request to `https://openrouter.ai/api/v1/chat/completions` asking for a one-sentence reply with `max_tokens` 60. Record the exact model ID that worked.

## 3. Cloudflare Worker (the relay that holds the key)

Create a Worker named `dustin-sim-llm` with exactly the two files below, then:

1. In `wrangler.toml`, replace `REPLACE_WITH_OPENROUTER_MODEL_ID` with the model ID from step 2.
2. Store the OpenRouter key as a Worker **secret** named `OPENROUTER_API_KEY` (for example `npx wrangler secret put OPENROUTER_API_KEY`). It must be a secret, not a plain-text variable.
3. Deploy to the account's `workers.dev` subdomain. No custom domain is needed.
4. Optional but preferred: add a Workers rate-limiting binding named `RATE_LIMITER` at about 30 requests per 60 seconds per key. The worker uses it automatically if present. The binding syntax has changed over time, so check Cloudflare's current rate-limiting docs rather than guessing; if it cannot be set up cleanly, skip it and say so.

`worker.js`:

```js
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
```

`wrangler.toml`:

```toml
name = "dustin-sim-llm"
main = "worker.js"
compatibility_date = "2025-01-01"

[vars]
# A cheap, fast OpenRouter chat model. Every request is forced onto this model.
MODEL = "REPLACE_WITH_OPENROUTER_MODEL_ID"
# Origins allowed to call the relay (the hosted game plus local dev/preview).
ALLOWED_ORIGINS = "https://devinmlowe.github.io,http://localhost:5173,http://localhost:4173"
SITE_URL = "https://devinmlowe.github.io/dustin-simulator/"

# Secret (never commit it):  npx wrangler secret put OPENROUTER_API_KEY
# Optional: add a Workers rate-limiting binding named RATE_LIMITER (see Cloudflare docs).
```

## 4. Verify the relay

Let `RELAY` be the deployed URL, for example `https://dustin-sim-llm.<subdomain>.workers.dev` (no trailing slash).

1. `GET RELAY/health` returns `{"ok":true,"model":"<the model id>"}`.
2. A `POST RELAY/chat` with header `Origin: https://devinmlowe.github.io`, header `Content-Type: application/json` and body
   `{"messages":[{"role":"user","content":"Say one short sentence."}],"max_tokens":40}`
   returns HTTP 200 with a normal OpenRouter completion (`choices[0].message.content` is non-empty).
3. The same POST with `Origin: https://example.com` returns HTTP 403.

## 5. Tell the game build where the relay is

In `devinmlowe/dustin-simulator` → Settings → Secrets and variables → Actions → **Variables** tab (repository variables, not secrets), create:

- `LLM_PROXY_URL` = the relay URL from step 4 (no trailing slash)
- `LLM_MODEL` = the model ID from step 2

These are not sensitive; the relay URL ends up in the public page anyway.

## 6. Report back

Reply with a short summary containing exactly these items, and no secrets:

- Repository URL, its visibility, and whether Pages is set to "GitHub Actions"
- Whether the Claude GitHub App now has access to the repository (yes / no / needs me)
- The OpenRouter model ID chosen, its listed price, and the credit limit set on the key
- The relay URL, and the result (status code) of each of the three checks in step 4
- Whether the rate-limiting binding was added
- The two repository variable names and values
- Anything you skipped, could not verify, or did differently, and why
