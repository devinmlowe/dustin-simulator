import { G, BUILD, save, settings } from '../state.js';

// Feedback from inside the game, filed on the issues board.
//
// Two ways out, tried in this order:
//   relay  — POST /feedback on the game relay (proxy/worker.js), which files the issue. No account needed.
//   github — a link to GitHub's own new-issue page, filled in; the player presses Submit there, as themselves.
//
// What goes with the player's words is listed in facts() and nowhere else, and the form shows it before
// anything is sent. It is the build, the kind of machine and where the game had got to. Nothing that names a
// person or a place in the world: no raw user agent, no language or time zone, no keys, nothing typed elsewhere.

export const REPO = 'devinmlowe/dustin-simulator';
export const MARK = '<!-- from-game -->'; // how an issue says where it came from, whoever opened it
export const MAX_TEXT = 2000;
const MAX_URL = 7000; // GitHub turns away a longer new-issue link
export const KINDS = { idea: { label: 'enhancement', name: 'Idea' }, bug: { label: 'bug', name: 'Problem' } };

// A family and a major version, not the user agent: enough to reproduce on, too coarse to tell two players apart.
export function machine(nav = navigator) {
  const ua = String(nav.userAgent || '');
  const os = /Android/.test(ua) ? 'Android' : /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && nav.maxTouchPoints > 1) ? 'iOS' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'ChromeOS' : /Mac OS X/.test(ua) ? 'macOS' : /Linux/.test(ua) ? 'Linux' : 'unknown';
  const m = /(Firefox|FxiOS)\/(\d+)/.exec(ua) || /(Edg|EdgA|EdgiOS)\/(\d+)/.exec(ua) || /(OPR)\/(\d+)/.exec(ua) || /(SamsungBrowser)\/(\d+)/.exec(ua) || /(Chrome|CriOS)\/(\d+)/.exec(ua) || /(Version)\/(\d+)[^ ]* (?:Mobile\/\S+ )?Safari/.exec(ua);
  const names = { FxiOS: 'Firefox', Edg: 'Edge', EdgA: 'Edge', EdgiOS: 'Edge', OPR: 'Opera', SamsungBrowser: 'Samsung Internet', CriOS: 'Chrome', Version: 'Safari' };
  return { os, browser: m ? `${names[m[1]] || m[1]} ${m[2]}` : 'unknown' };
}

function gpu(gl) {
  try {
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || 'unknown');
  } catch {
    return 'unknown';
  }
}

// Every fact that is sent, in the order it is shown. ctx comes from main.js: { from, gl, llm, third, jobs }.
export function facts(ctx = {}) {
  const { os, browser } = machine();
  const yn = (v) => (v ? 'on' : 'off');
  const story = save.story || {};
  return [
    ['Version', BUILD.version],
    ['Browser', browser],
    ['System', os],
    ['Window', `${innerWidth}x${innerHeight} at ${Math.round((devicePixelRatio || 1) * 100) / 100}x, ${matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse and keys'}`],
    ['Graphics', ctx.gl ? gpu(ctx.gl) : 'unknown'],
    ['Frame rate', G.fps ? `${Math.round(G.fps)} fps` : 'unknown'],
    ['Sent from', ctx.from === 'pause' ? 'the pause screen' : 'the title screen'],
    ['Where', ctx.from === 'pause' ? G.areaName || 'unknown' : 'not in the day yet'],
    ['Day', `${(save.endings || 0) + 1}, act ${(story.act || 0) + 1}`],
    ['Jobs done', ctx.jobs || 'unknown'],
    ['Chaos', String(save.score || 0)],
    ['Stupidity meter', `${Math.round(G.rage || 0)}%${G.meltdown > 0 ? ', in meltdown' : ''}`],
    ['HR file', `${save.wanted || 0} of 5`],
    ['View', ctx.third ? 'third person' : 'first person'],
    ['Settings', `voices ${settings.voices}, effects ${settings.effects}, Expansion Pak ${yn(settings.hires)}, invert ${yn(settings.invertY)}, look speed ${settings.sens}`],
    ['AI lines', ctx.llm || 'off'], // which way in, never the key
  ].map(([k, v]) => [k, clean(v)]);
}

// One line, plain characters, nothing markdown would act on.
export function clean(v) {
  return String(v).replace(/[^\w .,:;()/+%#'-]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120);
}

export function titleFor(text) {
  const first = text.trim().split(/\n/)[0].replace(/\s+/g, ' ').trim();
  return 'From the game: ' + (first.length > 70 ? first.slice(0, 69).trimEnd() + '…' : first);
}

function body(kind, text, info) {
  return [
    MARK,
    `**${KINDS[kind].name}, sent from the game's feedback form.**`,
    '',
    text.trim(),
    '',
    '### The game at the time',
    '',
    '| | |',
    '| --- | --- |',
    ...info.map(([k, v]) => `| ${k} | ${v} |`),
  ].join('\n');
}

// The link to GitHub's new-issue page, with as much of the text as a link will carry.
// The labels in it only take when whoever opens it may label; the mark in the body is what always arrives.
export function githubUrl(kind, text, info) {
  const make = (t) => `https://github.com/${REPO}/issues/new?` + new URLSearchParams({ title: titleFor(text), labels: `from-game,${KINDS[kind].label}`, body: body(kind, t, info) });
  let t = text.trim(), url = make(t);
  while (url.length > MAX_URL && t.length > 40) {
    t = t.slice(0, Math.floor(t.length * 0.85));
    url = make(t + '\n\n(cut short: too long for a link)');
  }
  return url;
}

// -> { via: 'relay', number, url }  the relay filed it
//    { via: 'github', url }         it could not; here is the link to file it by hand
export async function send(kind, text, info, { timeout = 9000 } = {}) {
  kind = KINDS[kind] ? kind : 'idea';
  text = String(text).slice(0, MAX_TEXT);
  const relay = (settings.llmProxy || BUILD.proxyUrl || '').replace(/\/+$/, '');
  if (relay) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), timeout);
    try {
      const res = await fetch(relay + '/feedback', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, text, info }), signal: ctl.signal });
      if (res.ok) {
        const out = await res.json();
        if (out && out.number) return { via: 'relay', number: Number(out.number), url: `https://github.com/${REPO}/issues/${Number(out.number)}` };
      }
    } catch {
      /* no relay, or no network: the link below still works */
    } finally {
      clearTimeout(timer);
    }
  }
  return { via: 'github', url: githubUrl(kind, text, info) };
}
