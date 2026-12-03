import { settings, saveSettings, save } from './state.js';
import { LOGO_SVG } from './assets/logo.js';
import { LOADING_TIPS } from './data/cast.js';

const $ = (s) => document.querySelector(s);

export const ui = {
  el: {},
  screens: ['splash', 'title', 'how', 'settings', 'pause', 'ending'],
  backTo: 'title',

  init() {
    for (const id of ['hud', 'meter', 'meter-label', 'score', 'area', 'prompt', 'subs', 'toasts', 'tasks', 'held', 'touch', 'dialog', 'map', 'map-canvas', 'map-title', 'map-foot', 'mini', 'mini-canvas', 'mini-hint', 'wake', 'boot-msg', 'title-tip', 'llm-status', 'pause-quip', 'pause-ach', 'ending-text']) {
      this.el[id] = document.getElementById(id);
    }
    this.el.meterFill = $('#meter-bar i');
    this.el.scoreNum = $('#score b');
    $('#splash-logo').innerHTML = LOGO_SVG;
    this.el['title-tip'].textContent = LOADING_TIPS[(Math.random() * LOADING_TIPS.length) | 0];
    document.querySelectorAll('.back').forEach((b) => b.addEventListener('click', () => this.show(this.backTo)));
    this.el.useBtn = $('#touch [data-act="interact"]');
    // on a phone the open map covers the controls, so a tap anywhere folds it away
    this.el.map.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.onMapTap) this.onMapTap(); });
  },

  boot(msg) {
    this.el['boot-msg'].textContent = msg;
  },

  show(name) {
    for (const s of this.screens) $('#screen-' + s).hidden = s !== name;
    this.current = name || null;
  },

  hud(on) {
    this.el.hud.hidden = !on;
  },

  touch(on) {
    this.el.touch.hidden = !on;
    document.body.classList.toggle('touch', on);
  },

  setMeter(v, melting) {
    this.el.meterFill.style.width = Math.round(v) + '%';
    this.el.meter.classList.toggle('hot', v > 75);
    const label = melting ? 'ST̷UPID1TY OV3RFLOW 0xD057' : v < 25 ? 'STUPIDITY TOLERANCE' : v < 50 ? 'PATIENCE: THINNING' : v < 75 ? 'JAW: CLENCHED' : 'ABOUT TO SAY SOMETHING';
    if (this.el['meter-label'].textContent !== label) this.el['meter-label'].textContent = label;
    this.el.hud.classList.toggle('melt', !!melting);
  },

  setScore(n) {
    this.el.scoreNum.textContent = melting(n);
  },

  /** The place name shows for a moment when it changes, then gets out of the way. */
  setArea(name) {
    if (this.el.area.textContent === name) return;
    this.el.area.textContent = name;
    this.el.area.classList.add('show');
    clearTimeout(this._area);
    this._area = setTimeout(() => this.el.area.classList.remove('show'), 3800);
  },

  setHeld(name) {
    const t = name ? 'holding: ' + name : '';
    if (this.el.held.textContent !== t) this.el.held.textContent = t;
  },

  /** key: 'E', text: 'Talk back', sub: optional second line */
  /** use: false for a hint that is not something to press USE on (a ladder). */
  setPrompt(key, text, sub, use = true) {
    const html = key ? `<kbd${use ? '' : ' class="hint"'}>${key}</kbd>${text}${sub ? `<small>${sub}</small>` : ''}` : '';
    if (this._prompt !== html) {
      this._prompt = html;
      this.el.prompt.innerHTML = html;
      this.el.useBtn.classList.toggle('ready', !!key && use); // the USE button lights up when it would do something
    }
  },

  toast(title, sub = '', kind = '') {
    const d = document.createElement('div');
    d.className = 'toast ' + kind;
    d.textContent = title;
    if (sub) {
      const s = document.createElement('small');
      s.textContent = sub;
      d.append(s);
    }
    this.el.toasts.append(d);
    const phone = document.body.classList.contains('touch');
    while (this.el.toasts.children.length > (phone ? 2 : 3)) this.el.toasts.firstChild.remove();
    setTimeout(() => d.remove(), phone ? 3800 : 5000);
  },

  wake(text) {
    this.el.wake.textContent = text;
    this.el.wake.hidden = false;
    clearTimeout(this._wake);
    this._wake = setTimeout(() => (this.el.wake.hidden = true), 4500);
  },

  /** The to-do list lives beside the map. Its numbers are the pins. */
  renderTasks(tasks, visible) {
    this.el.map.hidden = !visible;
    this.mapOpen = !!visible;
    if (!visible) return;
    const done = tasks.filter((t) => t.done).length;
    this.el['map-title'].textContent = `TO DO ${done}/${tasks.length}`;
    this.el.tasks.innerHTML = tasks.map((t) => `<li class="${t.done ? 'done' : ''}${t.at.length ? '' : ' nopin'}"><i>${t.n}</i>${t.text}</li>`).join('');
    this.el['map-foot'].textContent = document.body.classList.contains('touch') ? 'Tap anywhere to fold the map.' : 'M or Tab folds the map. None of this is required.';
  },

  // ---------------------------------------------------------- dialogue ---

  /**
   * opts: { who, role, text, options: [{ label, leave }], onPick(i), onType(text) | null }
   */
  dialog(opts) {
    const d = this.el.dialog;
    document.body.classList.toggle('talking', !!opts);
    if (!opts) {
      d.hidden = true;
      this._dlg = null;
      return;
    }
    this._dlg = opts;
    d.hidden = false;
    const who = d.querySelector('.dlg-who');
    who.textContent = opts.who || '';
    if (opts.role) {
      const s = document.createElement('small');
      s.textContent = opts.role;
      who.append(s);
    }
    d.querySelector('.dlg-text').textContent = opts.text || '';
    const box = d.querySelector('.dlg-opts');
    box.innerHTML = '';
    (opts.options || []).forEach((o, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      if (o.leave) b.className = 'leave';
      const n = document.createElement('b');
      n.textContent = i + 1 + '.';
      b.append(n, document.createTextNode(o.label));
      b.addEventListener('click', () => opts.onPick(i));
      box.append(b);
    });
    const form = d.querySelector('.dlg-input');
    form.hidden = !opts.onType;
    const input = form.querySelector('input');
    form.onsubmit = (e) => {
      e.preventDefault();
      const v = input.value.trim();
      if (!v || !this._dlg || !this._dlg.onType) return;
      input.value = '';
      input.blur();
      this._dlg.onType(v);
    };
  },

  dialogPick(i) {
    const o = this._dlg;
    if (o && o.options && o.options[i] && !o.locked) o.onPick(i);
  },

  // ---------------------------------------------------------- settings ---

  bindSettings({ onChange, onReset, llmStatus }) {
    const bind = (id, key, type = 'range') => {
      const el = document.getElementById(id);
      const load = () => {
        if (type === 'check') el.checked = !!settings[key];
        else el.value = settings[key];
      };
      load();
      el.addEventListener(type === 'text' ? 'change' : 'input', () => {
        settings[key] = type === 'check' ? el.checked : type === 'range' ? Number(el.value) : el.value.trim();
        saveSettings();
        onChange(key);
        this.el['llm-status'].textContent = llmStatus();
      });
    };
    bind('set-volume', 'volume');
    bind('set-music', 'music');
    bind('set-sens', 'sens');
    bind('set-tts', 'tts', 'check');
    bind('set-invert', 'invertY', 'check');
    bind('set-hires', 'hires', 'check');
    bind('set-key', 'llmKey', 'text');
    bind('set-model', 'llmModel', 'text');
    const llm = document.getElementById('set-llm');
    llm.checked = settings.llmMode !== 'off';
    llm.addEventListener('input', () => {
      settings.llmMode = llm.checked ? 'auto' : 'off';
      saveSettings();
      this.el['llm-status'].textContent = llmStatus();
    });
    this.el['llm-status'].textContent = llmStatus();
    let armed = false;
    const reset = document.getElementById('btn-reset');
    reset.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        reset.textContent = 'REALLY ERASE?';
        setTimeout(() => { armed = false; reset.textContent = 'ERASE SAVE'; }, 3000);
        return;
      }
      onReset();
      reset.textContent = 'ERASED';
    });
  },

  renderAchievements(defs) {
    // hidden achievements are not listed, or counted, until they are earned
    const shown = defs.filter((a) => !a.hidden || save.achievements[a.id]);
    const got = shown.filter((a) => save.achievements[a.id]).length;
    this.el['pause-ach'].innerHTML =
      `<b>ACHIEVEMENTS ${got}/${shown.length}</b>` +
      shown.map((a) => (save.achievements[a.id] ? `<span title="${a.sub}">${a.name}</span>` : '<span class="no">???</span>')).join('');
  },
};

function melting(n) {
  return String(n);
}
