import { settings, clamp } from '../state.js';

// Robot voices + subtitles. Speech uses the browser's built-in synthesizer when
// it exists; otherwise characters make synthesized mumble noises. Game timing
// never waits on the speech engine (it lies), only on an estimated duration. The
// one exception, HR's pop quiz, holds its clock for `onEnd` and gives up on it
// after a bound of its own (src/game/wanted.js).

export class Voice {
  constructor(sound, subsEl) {
    this.sound = sound;
    this.subs = subsEl;
    this.synth = 'speechSynthesis' in window ? window.speechSynthesis : null;
    this.voices = [];
    this.blabs = [];
    this.waiting = new Set(); // utterances somebody is waiting to hear the end of
    if (this.synth) {
      const load = () => {
        const all = this.synth.getVoices() || [];
        const en = all.filter((v) => /^en/i.test(v.lang));
        this.voices = en.length ? en : all;
      };
      load();
      if (this.synth.addEventListener) this.synth.addEventListener('voiceschanged', load);
    }
  }

  estimate(text, rate = 1) {
    const words = text.trim().split(/\s+/).length;
    return clamp(0.9 + (words * 0.36) / clamp(rate, 0.6, 1.6), 1.3, 10);
  }

  /**
   * `cut` stops whoever is talking, so this line starts now. `onStart` is called
   * when the line is first heard: by the synthesizer if it says so, at once if
   * there is none. A caller that needs it must not wait on it for long.
   * `onEnd(spoken)` is called once at most: with true when the synthesizer says
   * the line has been said, with false when it was not said aloud (no voices,
   * Voices on Mumble or Silent, quiet, mumbled) or the synthesizer gave up on it (an error,
   * or cut off by `cut` or hush()). It may never come at all: a caller bounds its wait.
   * @returns {number} seconds the line is expected to take
   */
  say({ who = '', text, pitch = 1, rate = 1, color = '#ffe14a', seed = 0, quiet = false, cut = false, onStart = null, onEnd = null }) {
    let ended = false;
    const end = (spoken) => { if (!ended && onEnd) { ended = true; onEnd(spoken); } };
    if (!text) { end(false); return 0; }
    const dur = this.estimate(text, rate);
    this.subtitle(who, text, color, dur + 0.8);
    // Voices: Silent (Settings) is a line with its subtitle and its timing, and no sound: neither speech nor mumble
    if (quiet || settings.voices === 'silent') { if (onStart) onStart(); end(false); return dur; }

    const canSpeak = settings.voices === 'speech' && this.synth && this.voices.length > 0;
    if (canSpeak) {
      try {
        if (cut || this.synth.pending) this.synth.cancel(); // people talk over each other here
        const u = new SpeechSynthesisUtterance(text.replace(/[\[\]*_]/g, ''));
        u.voice = this.voices[Math.abs(seed) % this.voices.length];
        u.pitch = clamp(pitch, 0, 2);
        u.rate = clamp(rate, 0.5, 2);
        u.volume = clamp(settings.volume * 1.2, 0, 1);
        if (onStart) u.onstart = onStart;
        if (onEnd) {
          u.onend = () => end(true);
          u.onerror = () => end(false);
          this.waiting.add(u); // held until it ends: an utterance nobody holds can be collected before it says so
          const done = () => this.waiting.delete(u);
          u.addEventListener('end', done);
          u.addEventListener('error', done);
        }
        this.synth.speak(u);
      } catch {
        this.mumble(text, pitch, rate);
        if (onStart) onStart();
        end(false);
      }
    } else {
      this.mumble(text, pitch, rate);
      if (onStart) onStart();
      end(false);
    }
    return dur;
  }

  mumble(text, pitch, rate) {
    if (settings.voices === 'silent') return;
    const n = Math.min(40, Math.ceil(text.length / 3.2));
    this.blabs.push({ left: n, every: 0.075 / clamp(rate, 0.6, 1.8), t: 0, pitch });
  }

  subtitle(who, text, color, seconds) {
    const el = document.createElement('div');
    el.className = 'sub';
    const b = document.createElement('b');
    b.style.color = color;
    b.textContent = who ? who + ': ' : '';
    el.append(b, document.createTextNode(text));
    this.subs.append(el);
    while (this.subs.children.length > 3) this.subs.firstChild.remove();
    setTimeout(() => el.remove(), seconds * 1000);
    return el;
  }

  update(dt) {
    for (let i = this.blabs.length - 1; i >= 0; i--) {
      const b = this.blabs[i];
      b.t -= dt;
      if (b.t <= 0) {
        b.t = b.every;
        b.left--;
        if (Math.random() > 0.15) this.sound.blab(b.pitch);
      }
      if (b.left <= 0) this.blabs.splice(i, 1);
    }
  }

  hush() {
    this.blabs.length = 0;
    try {
      if (this.synth) this.synth.cancel();
    } catch {
      /* ignore */
    }
  }
}
