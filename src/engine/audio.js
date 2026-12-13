import { settings } from '../state.js';

// All sound is synthesized at runtime with WebAudio: no audio files.
// Music is a tiny step sequencer; as Dustin's rage climbs, it drifts out of tune.

const NOTE = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
function freq(name) {
  const m = /^([A-G][#b]?)(\d)$/.exec(name);
  if (!m) return 0;
  return 440 * Math.pow(2, (NOTE[m[1]] + (Number(m[2]) + 1) * 12 - 69) / 12);
}
const seq = (s) => s.trim().split(/\s+/);

// One token per eighth note: a note name, "-" (hold), or "." (rest).
const SONGS = {
  town: {
    bpm: 126,
    lead: seq(`G4 B4 D5 B4 G4 . E4 .  A4 C5 E5 C5 A4 . F#4 .  G4 B4 D5 G5 F#5 D5 B4 G4  A4 . D5 . G4 - - .
               B4 D5 G5 D5 B4 . G4 .  C5 E5 G5 E5 C5 . A4 .  B4 D5 G5 B5 A5 G5 E5 D5  E5 . F#5 . G5 - - .`),
    bass: seq(`G2 . D3 . G2 . D3 .  A2 . E3 . A2 . E3 .  G2 . D3 . B2 . D3 .  D2 . A2 . G2 . G2 .
               G2 . D3 . G2 . D3 .  C3 . G3 . C3 . G3 .  G2 . D3 . E2 . B2 .  C3 . D3 . G2 . G2 .`),
    chords: [['G3', 'B3', 'D4'], ['A3', 'C4', 'E4'], ['G3', 'B3', 'D4'], ['D3', 'F#3', 'A3'], ['G3', 'B3', 'D4'], ['C4', 'E4', 'G4'], ['E3', 'G3', 'B3'], ['D3', 'G3', 'B3']],
    drums: 'k.h.s.h.k.hks.h.',
  },
  theatre: {
    bpm: 98,
    lead: seq(`A4 . C5 . E5 - D5 C5  A4 . G4 . F4 - - .  G4 . Bb4 . D5 - C5 Bb4  A4 - - . . . C5 .
               A4 . C5 . F5 - E5 C5  D5 . C5 . A4 - - .  Bb4 . A4 . G4 - E4 G4  F4 - - - . . . .`),
    bass: seq(`F2 . . C3 F2 . C3 .  D2 . . A2 D2 . A2 .  G2 . . D3 G2 . D3 .  C2 . . G2 C2 . E2 G2
               F2 . . C3 F2 . C3 .  D2 . . A2 D2 . A2 .  G2 . . D3 C2 . . G2  F2 . . C3 F2 . . .`),
    chords: [['F3', 'A3', 'C4', 'E4'], ['D3', 'F3', 'A3', 'C4'], ['G3', 'Bb3', 'D4', 'F4'], ['C3', 'E3', 'G3', 'Bb3'], ['F3', 'A3', 'C4', 'E4'], ['D3', 'F3', 'A3', 'C4'], ['G3', 'Bb3', 'C4', 'E4'], ['F3', 'A3', 'C4']],
    drums: 'k..hh.k.k..hh.h.',
  },
  bar: {
    bpm: 84,
    lead: seq(`. . E4 G4 A4 - Bb4 A4  G4 E4 . . . . . .  . . A4 C5 D5 - Eb5 D5  C5 A4 G4 E4 . . . .
               . . E4 G4 A4 - Bb4 A4  G4 E4 D4 E4 . . . .  B4 - A4 G4 E4 . D4 .  E4 - - - . . . .`),
    bass: seq(`E2 G#2 B2 C#3 D3 C#3 B2 G#2  A2 C#3 E3 F#3 G3 F#3 E3 C#3  E2 G#2 B2 C#3 D3 C#3 B2 G#2  B2 D#3 F#3 A3 B3 A3 F#3 D#3
               E2 G#2 B2 C#3 D3 C#3 B2 G#2  A2 C#3 E3 F#3 G3 F#3 E3 C#3  B2 D#3 F#3 A3 A2 C#3 E3 G3  E2 . B2 . E2 . . .`),
    chords: [['E3', 'G#3', 'D4'], ['A3', 'C#4', 'G4'], ['E3', 'G#3', 'D4'], ['B3', 'D#4', 'A4'], ['E3', 'G#3', 'D4'], ['A3', 'C#4', 'G4'], ['B3', 'D#4', 'A4'], ['E3', 'G#3', 'B3']],
    drums: 'k.hhs.h.k.hhs.hh',
  },
  title: {
    bpm: 108,
    lead: seq(`D5 . . A4 D5 . F#5 .  E5 - D5 . B4 . . .  G4 . . B4 D5 . G5 .  F#5 - E5 . A4 . . .
               D5 . . A4 D5 . F#5 .  A5 - G5 . E5 . . .  F#5 . E5 . D5 . C#5 .  D5 - - - . . . .`),
    bass: seq(`D2 . A2 . D2 . A2 .  B2 . F#3 . B2 . F#3 .  G2 . D3 . G2 . D3 .  A2 . E3 . A2 . C#3 .
               D2 . A2 . D2 . A2 .  E2 . B2 . E2 . G2 .  A2 . E3 . A2 . C#3 .  D2 . A2 . D2 . . .`),
    chords: [['D3', 'F#3', 'A3'], ['B3', 'D4', 'F#4'], ['G3', 'B3', 'D4'], ['A3', 'C#4', 'E4'], ['D3', 'F#3', 'A3'], ['E3', 'G3', 'B3'], ['A3', 'C#4', 'E4'], ['D3', 'F#3', 'A3']],
    drums: 'k.h.s.hhk.k.s.h.',
  },
};

export class Sound {
  constructor() {
    this.ctx = null;
    this.song = null;
    this.songName = '';
    this.step = 0;
    this.nextTime = 0;
    this.rage = 0;
    this.chaos = 0;
  }

  /** Must be called from a user gesture. Safe to call repeatedly. */
  init() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.connect(ctx.destination);
    this.musicGain = ctx.createGain();
    this.sfxGain = ctx.createGain();
    this.sfxGain.connect(this.master);
    // a short feedback delay stands in for a reverb chip
    const delay = ctx.createDelay(0.5);
    delay.delayTime.value = 0.19;
    const fb = ctx.createGain();
    fb.gain.value = 0.28;
    const wet = ctx.createGain();
    wet.gain.value = 0.3;
    this.musicGain.connect(this.master);
    this.musicGain.connect(delay);
    delay.connect(fb).connect(delay);
    delay.connect(wet).connect(this.master);
    const len = ctx.sampleRate;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    this.applyVolume();
  }

  applyVolume() {
    if (!this.ctx) return;
    this.master.gain.value = settings.volume;
    this.musicGain.gain.value = settings.music * 0.5;
    this.sfxGain.gain.value = 0.9 * settings.effects; // Effects at the top is the mix as it always was
  }

  duck(on) {
    if (!this.ctx) return;
    this.musicGain.gain.setTargetAtTime(on ? 0 : settings.music * 0.5, this.ctx.currentTime, 0.1);
  }

  playSong(name) {
    if (this.songName === name) return;
    this.songName = name;
    this.song = SONGS[name] || null;
    this.step = 0;
    if (this.ctx) this.nextTime = this.ctx.currentTime + 0.1;
  }

  // --- low-level voices ----------------------------------------------------

  tone({ type = 'square', f0 = 440, f1, dur = 0.2, vol = 0.2, at = 0, attack = 0.005, dest, detune = 0, lp }) {
    const ctx = this.ctx;
    if (!ctx || !f0) return;
    const t = Math.max(ctx.currentTime, at || ctx.currentTime);
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t + dur);
    o.detune.value = detune;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let node = o;
    if (lp) {
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = lp;
      node.connect(f);
      node = f;
    }
    node.connect(g).connect(dest || this.sfxGain);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  noise({ dur = 0.2, vol = 0.2, at = 0, type = 'lowpass', f0 = 1000, f1, q = 1, attack = 0.005, dest }) {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = Math.max(ctx.currentTime, at || ctx.currentTime);
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    s.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.Q.value = q;
    f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(dest || this.sfxGain);
    s.start(t, Math.random() * 0.5);
    s.stop(t + dur + 0.05);
  }

  // --- sound effects -------------------------------------------------------

  sfx(name, p = 1) {
    const c = this.ctx;
    if (!c) return;
    const t = c.currentTime;
    switch (name) {
      case 'bonk':
        this.tone({ type: 'sine', f0: 240, f1: 60, dur: 0.22, vol: 0.5 });
        this.tone({ type: 'square', f0: 900, f1: 250, dur: 0.06, vol: 0.18 });
        this.noise({ dur: 0.05, vol: 0.3, f0: 3000 });
        break;
      case 'shove':
        this.noise({ dur: 0.16, vol: 0.35, type: 'bandpass', f0: 400, f1: 1600, q: 1.5 });
        break;
      case 'thud':
        this.tone({ type: 'sine', f0: 130, f1: 38, dur: 0.22, vol: 0.5 * p });
        this.noise({ dur: 0.1, vol: 0.2 * p, f0: 500 });
        break;
      case 'pickup':
        this.tone({ f0: 660, f1: 990, dur: 0.08, vol: 0.12 });
        break;
      case 'throw':
        this.noise({ dur: 0.22, vol: 0.3, type: 'bandpass', f0: 1400, f1: 300, q: 1.2 });
        break;
      case 'achieve':
        ['C5', 'E5', 'G5', 'C6', 'E6'].forEach((n, i) => this.tone({ type: 'triangle', f0: freq(n), dur: 0.22, vol: 0.2, at: t + i * 0.07 }));
        break;
      case 'task':
        ['G4', 'C5', 'E5', 'G5'].forEach((n, i) => this.tone({ type: 'square', f0: freq(n), dur: 0.16, vol: 0.1, at: t + i * 0.09 }));
        break;
      case 'sigh':
        this.noise({ dur: 0.9, vol: 0.22, f0: 1400, f1: 260, attack: 0.15 });
        this.tone({ type: 'sawtooth', f0: 150, f1: 80, dur: 0.8, vol: 0.05, attack: 0.1, lp: 500 });
        break;
      case 'meow':
        this.tone({ type: 'sawtooth', f0: 620, f1: 900, dur: 0.16, vol: 0.12, lp: 2200 });
        this.tone({ type: 'sawtooth', f0: 900, f1: 480, dur: 0.3, vol: 0.12, at: t + 0.15, lp: 2000 });
        break;
      case 'bark':
        this.tone({ type: 'sawtooth', f0: 420 * p, f1: 250 * p, dur: 0.09, vol: 0.16, lp: 1800 });
        this.noise({ dur: 0.07, vol: 0.1, f0: 1600, f1: 500 });
        this.tone({ type: 'sawtooth', f0: 460 * p, f1: 240 * p, dur: 0.1, vol: 0.16, at: t + 0.14, lp: 1800 });
        break;
      case 'purr':
        for (let i = 0; i < 14; i++) this.tone({ type: 'sawtooth', f0: 48, dur: 0.05, vol: 0.14, at: t + i * 0.06, lp: 300 });
        break;
      case 'squeak':
        this.tone({ type: 'sine', f0: 2400, f1: 3300, dur: 0.07, vol: 0.14 });
        this.tone({ type: 'sine', f0: 2700, f1: 3600, dur: 0.07, vol: 0.14, at: t + 0.1 });
        break;
      case 'coo':
        this.tone({ type: 'sine', f0: 520, f1: 430, dur: 0.18, vol: 0.12 });
        this.tone({ type: 'sine', f0: 500, f1: 400, dur: 0.25, vol: 0.12, at: t + 0.22 });
        break;
      case 'flap':
        for (let i = 0; i < 5; i++) this.noise({ dur: 0.05, vol: 0.18, type: 'bandpass', f0: 900, at: t + i * 0.07 });
        break;
      case 'honk':
        this.tone({ type: 'square', f0: 392, dur: 0.35, vol: 0.12, lp: 1800 });
        this.tone({ type: 'square', f0: 466, dur: 0.35, vol: 0.12, lp: 1800 });
        break;
      case 'step':
        this.noise({ dur: 0.05, vol: 0.07 * p, f0: 320 });
        break;
      case 'jump':
        this.tone({ type: 'square', f0: 220, f1: 440, dur: 0.1, vol: 0.06 });
        break;
      case 'blip':
        this.tone({ f0: 880, dur: 0.04, vol: 0.08 });
        break;
      case 'select':
        this.tone({ f0: 660, dur: 0.05, vol: 0.1 });
        this.tone({ f0: 990, dur: 0.08, vol: 0.1, at: t + 0.05 });
        break;
      case 'error':
        this.tone({ type: 'sawtooth', f0: 130, dur: 0.25, vol: 0.15, lp: 900 });
        break;
      case 'sip':
        this.tone({ type: 'sine', f0: 300, f1: 620, dur: 0.12, vol: 0.15 });
        this.tone({ type: 'sine', f0: 320, f1: 680, dur: 0.12, vol: 0.15, at: t + 0.18 });
        break;
      case 'coin':
        this.tone({ f0: 988, dur: 0.06, vol: 0.12 });
        this.tone({ f0: 1319, dur: 0.3, vol: 0.12, at: t + 0.06 });
        break;
      case 'splash':
        this.noise({ dur: 0.5, vol: 0.3, type: 'bandpass', f0: 2500, f1: 600 });
        break;
      case 'glitch':
        for (let i = 0; i < 6; i++) {
          this.tone({ type: 'square', f0: 80 + Math.random() * 1800, dur: 0.05, vol: 0.12, at: t + i * 0.05 });
        }
        this.noise({ dur: 0.3, vol: 0.2, type: 'highpass', f0: 3000 });
        break;
      case 'whiteout':
        this.noise({ dur: 1.6, vol: 0.4, type: 'highpass', f0: 200, f1: 6000, attack: 1.2 });
        break;
      case 'jazz':
        ['E4', 'G#4', 'B4', 'D5', 'F#5'].forEach((n, i) => this.tone({ type: 'sawtooth', f0: freq(n), dur: 0.5, vol: 0.07, at: t + i * 0.04, lp: 2400 }));
        break;
      default:
        break;
    }
  }

  /** One syllable of robot gibberish (used when speech synthesis is unavailable). */
  blab(pitch = 1) {
    const base = 180 * pitch;
    this.tone({ type: 'square', f0: base * (0.8 + Math.random() * 0.6), dur: 0.055, vol: 0.07, lp: 1600 });
  }

  // --- music sequencer -----------------------------------------------------

  update(rage01, chaos) {
    const ctx = this.ctx;
    this.rage = rage01;
    this.chaos = chaos;
    if (!ctx || !this.song || ctx.state !== 'running') return;
    const s = this.song;
    const stepDur = 60 / s.bpm / 2;
    if (this.nextTime < ctx.currentTime - 0.5) this.nextTime = ctx.currentTime + 0.05;
    while (this.nextTime < ctx.currentTime + 0.18) {
      this.playStep(s, this.step, this.nextTime, stepDur);
      this.step = (this.step + 1) % s.lead.length;
      this.nextTime += stepDur * (1 + (chaos ? (Math.random() - 0.5) * 0.8 : 0));
    }
  }

  holdLen(track, i) {
    let n = 1;
    while (track[(i + n) % track.length] === '-' && n < 8) n++;
    return n;
  }

  playStep(s, i, t, sd) {
    const r = this.rage;
    // out of tune in proportion to how stupid things have gotten
    const sour = () => -r * r * 90 + (Math.random() - 0.5) * r * r * 140 + (this.chaos ? (Math.random() - 0.5) * 1200 : 0);
    const dest = this.musicGain;
    const lead = s.lead[i];
    if (lead !== '.' && lead !== '-') {
      const n = this.holdLen(s.lead, i);
      this.tone({ type: 'triangle', f0: freq(lead), dur: sd * n * 0.95, vol: 0.2, at: t, dest, detune: sour(), attack: 0.012 });
      this.tone({ type: 'square', f0: freq(lead) * 2, dur: sd * n * 0.5, vol: 0.025, at: t, dest, detune: sour(), lp: 2500 });
    }
    const bass = s.bass[i % s.bass.length];
    if (bass !== '.' && bass !== '-') {
      this.tone({ type: 'triangle', f0: freq(bass), dur: sd * 1.4, vol: 0.26, at: t, dest, detune: sour() * 0.5 });
    }
    if (i % 8 === 0) {
      const ch = s.chords[(i / 8) % s.chords.length | 0];
      for (const n of ch) this.tone({ type: 'sawtooth', f0: freq(n), dur: sd * 7.5, vol: 0.035, at: t, dest, detune: sour(), attack: 0.08, lp: 900 });
    }
    const d = s.drums[i % s.drums.length];
    if (d === 'k') this.tone({ type: 'sine', f0: 140, f1: 45, dur: 0.12, vol: 0.3, at: t, dest });
    if (d === 's') this.noise({ dur: 0.09, vol: 0.12, type: 'bandpass', f0: 1800, at: t, dest });
    if (d === 'h') this.noise({ dur: 0.03, vol: 0.05, type: 'highpass', f0: 6000, at: t, dest });
  }
}
