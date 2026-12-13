import { G, settings, saveSettings, save, BUILD, reduced, REDUCE, textSize } from './state.js';
import { logoSvg } from './assets/logo.js';
import { BRAND } from './assets/brand.js';
import { LOADING_TIPS } from './data/cast.js';

const $ = (s) => document.querySelector(s);

export const ui = {
  el: {},
  screens: ['splash', 'title', 'how', 'settings', 'feedback', 'pause', 'ending'],
  backTo: 'title',

  init() {
    for (const id of ['hud', 'meter', 'meter-label', 'score', 'area', 'prompt', 'subs', 'toasts', 'tasks', 'held', 'touch', 'dialog', 'map', 'map-canvas', 'map-title', 'map-side', 'map-sub', 'map-foot', 'notes', 'notes-title', 'tracker', 'banner', 'splash-sub', 'mini', 'mini-canvas', 'mini-hint', 'wake', 'boot-msg', 'title-tip', 'llm-status', 'pause-quip', 'pause-ach', 'pause-recent', 'ending-text']) {
      this.el[id] = document.getElementById(id);
    }
    this.el.meterFill = $('#meter-bar i');
    this.el.scoreNum = $('#score b');
    // the company is spelled differently every time it is asked
    $('#splash-logo').innerHTML = logoSvg(BRAND.name, BRAND.accent);
    this.el['splash-sub'].textContent = BRAND.presents;
    document.querySelectorAll('.brand').forEach((n) => (n.textContent = BRAND.name));
    document.querySelectorAll('.build-version').forEach((n) => (n.textContent = BUILD.version));
    const meta = document.querySelector('meta[name="description"]');
    if (meta) meta.content = meta.content.replace(/A \S+ game\..*$/, `A ${BRAND.name} game.`);
    this.el['title-tip'].textContent = LOADING_TIPS[(Math.random() * LOADING_TIPS.length) | 0];
    document.querySelectorAll('.back').forEach((b) => b.addEventListener('click', () => this.show(this.backTo)));
    this.el.useBtn = $('#touch [data-act="interact"]');
    // a subtitle that comes or goes while the reply box is open changes the room the box has (fitDialog): fitted
    // straight after the change, before the browser draws anything, so the two never meet for a frame
    new MutationObserver(() => this.fitDialog()).observe(this.el.subs, { childList: true });
    window.addEventListener('resize', () => this.fitDialog());
    // on a phone the open map covers the controls, so a tap anywhere folds it away
    this.mapTab = 'todo';
    this.el.map.addEventListener('pointerdown', (e) => {
      const at = (sel) => (e.target.closest ? e.target.closest(sel) : null);
      // what starts on the notebook's list is a swipe through it, or a tap on it (below): the map stays
      if (at('#notes')) return;
      e.preventDefault();
      // the two headings are tabs; anywhere else folds the map
      const tab = at('#map-title, #notes-title');
      if (tab && this.onMapTab) return this.onMapTab(tab.id === 'notes-title' ? 'book' : 'todo');
      if (this.onMapTap) this.onMapTap();
    });
    // a page that can be followed (THE THEORY) is picked by a tap on it: a tap, not the start of a swipe
    this.el.notes.addEventListener('click', (e) => {
      const page = this.mapTab === 'book' && e.target.closest ? e.target.closest('[data-follow]') : null;
      if (page && this.onFollow) this.onFollow(page.dataset.follow);
    });
    // The open notebook takes the wheel and PgUp/PgDn (Home/End) wherever they land, the pointer locked or not.
    // The arrow keys stay Dustin's: the game keeps running under the map.
    const reading = () => this.mapOpen && this.mapTab === 'book' && G.mode === 'play';
    window.addEventListener('wheel', (e) => {
      const n = this.el.notes;
      if (!reading() || n.contains(e.target)) return; // over the list itself the browser scrolls it
      n.scrollBy(0, e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? n.clientHeight : 1));
    }, { passive: true });
    window.addEventListener('keydown', (e) => {
      if (!reading() || (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName))) return;
      const n = this.el.notes, page = Math.max(20, n.clientHeight - 24);
      const by = { PageDown: page, PageUp: -page, End: n.scrollHeight, Home: -n.scrollHeight }[e.code];
      if (by === undefined) return;
      e.preventDefault();
      n.scrollBy(0, by);
    });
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
    const pct = Math.round(v); // the bar's width, and what a screen reader reads off it (#meter-bar, a progressbar)
    this.el.meterFill.style.width = pct + '%';
    if (this._meterNow !== pct) this.el.meterFill.parentNode.setAttribute('aria-valuenow', String((this._meterNow = pct)));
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

  /** Every toast this day on this page, newest first: what Recent on the pause screen lists. Not saved. */
  history: [],
  HISTORY_MAX: 30,

  toast(title, sub = '', kind = '', ms = 0) {
    // kept before it is shown, so a toast pushed off the stack, or gone before anyone read it, can still be looked up
    this.history.unshift({ title: String(title), sub: sub ? String(sub) : '', kind });
    if (this.history.length > this.HISTORY_MAX) this.history.length = this.HISTORY_MAX;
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
    setTimeout(() => d.remove(), ms || (phone ? 3800 : 5000));
  },

  /** Read out by a screen reader, where focus is: nothing moves, nothing waits for an answer. */
  announce(text) {
    const a = document.getElementById('announce');
    a.textContent = '';
    requestAnimationFrame(() => { a.textContent = text; }); // emptied first, so the same words twice are still read twice
  },

  /** The browser refused a save (src/state.js onSaveRefused): said once a session, and play goes on. */
  saveRefused() {
    const sub = 'Your browser is not letting the game save. Play on, but anything new is lost when the page reloads.';
    this.toast('NOT SAVED', sub, 'bad', 12000); // #toasts is a polite live log: a screen reader reads it out, once
  },

  /** The errand on screen: its name, what to do, and which way (ang: radians clockwise from straight ahead; null for nowhere in particular). */
  setTracker(title, text, ang, dist, dy, also = '') {
    const t = this.el.tracker, key = title + '|' + text + '|' + also;
    if (this._trk !== key) {
      this._trk = key;
      t.firstElementChild.textContent = title;
      t.querySelector('.obj').textContent = text;
      t.querySelector('.also').textContent = also;
      t.classList.remove('new');
      void t.offsetWidth;
      t.classList.add('new');
    }
    const way = t.querySelector('.way');
    if (ang === null) { if (!way.hidden) way.hidden = true; return; }
    way.hidden = false;
    const deg = Math.round((ang * 180) / Math.PI / 5) * 5;
    const d = Math.round(dist), txt = (d < 3 ? 'here' : d + ' m') + (dy > 2.5 ? ' \u2191' : dy < -2.5 ? ' \u2193' : '');
    if (this._deg !== deg) { this._deg = deg; way.firstElementChild.style.transform = `rotate(${deg}deg)`; }
    if (this._dist !== txt) { this._dist = txt; way.lastElementChild.textContent = txt; }
  },

  /** Big letters across the top when an errand is finished. */
  banner(big, title, sub = '', reward = '') {
    const b = this.el.banner, [h, t, s, r] = b.children;
    h.textContent = big; t.textContent = title; s.textContent = sub; r.textContent = reward;
    b.hidden = false;
    b.classList.remove('go');
    void b.offsetWidth;
    b.classList.add('go');
    clearTimeout(this._banner);
    this._banner = setTimeout(() => (b.hidden = true), 4200);
  },

  wake(text) {
    this.el.wake.textContent = text;
    this.el.wake.hidden = false;
    clearTimeout(this._wake);
    this._wake = setTimeout(() => (this.el.wake.hidden = true), 4500);
  },

  /** The time of day: a big line and a small one, in the middle of the screen. */
  card(title, sub) {
    const w = this.el.wake;
    w.textContent = '';
    const b = document.createElement('b'), s = document.createElement('span');
    b.textContent = title;
    s.textContent = sub;
    w.append(b, s);
    w.hidden = false;
    clearTimeout(this._wake);
    this._wake = setTimeout(() => (w.hidden = true), 5500);
  },

  /** The to-do list lives beside the map. Its numbers are the pins. */
  // The side of the map has two pages: the to-do list, and the notebook
  // (errands and things overheard). mapTab says which one is showing.
  renderTasks(tasks, visible, book, need = 10) {
    this.el.map.hidden = !visible;
    this.mapOpen = !!visible;
    if (!visible) return void (this._onBook = false);
    const done = tasks.filter((t) => t.done).length, onBook = this.mapTab === 'book', touch = document.body.classList.contains('touch');
    this.el['map-side'].classList.toggle('book', onBook);
    // the notebook opens at its top, each time it is turned to
    if (onBook && !this._onBook) this.el.notes.scrollTop = 0;
    this._onBook = onBook;
    this.el['map-title'].textContent = `TO DO ${done}/${tasks.length + (tasks.later || 0)}`;
    if (book) {
      const esc = (x) => String(x).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
      const open = book.entries.filter((e) => !e.note && !e.done).length;
      this.el['notes-title'].textContent = 'NOTEBOOK' + (open ? ` (${open})` : '');
      const html = book.entries.length
        ? book.entries.map((e) => (e.note ? `<li class="note">${esc(e.note)}</li>`
          : `<li class="${e.on ? 'on' : ''}${e.done ? ' done' : ''}${e.lines ? ' page' : ''}"${e.follow ? ` data-follow="${esc(e.id)}"` : ''}><b>${esc(e.title)}</b> ${esc(e.text)}${(e.lines || []).map((l) => `<small>${esc(l)}</small>`).join('')}</li>`)).join('')
        : '<li class="note">Nothing yet. People will ask. So will your inbox.</li>';
      // rewritten only when it changes, so a refresh does not throw the reader back to the top
      if (this.el.notes.innerHTML !== html) {
        const top = this.el.notes.scrollTop;
        this.el.notes.innerHTML = html;
        this.el.notes.scrollTop = top;
      }
      this.el['map-sub'].textContent = `Errands handled: ${book.done} of ${book.total}. The one in white is at the top of the screen.`;
    }
    const goal = done >= need ? 'Enough done: call places at Marge\'s desk \u2605' : `${need} done, then Marge's desk \u2605`;
    this.el.tasks.innerHTML = tasks.map((t) => `<li class="${t.done ? 'done' : ''}${t.at.length ? '' : ' nopin'}"><i>${t.n}</i>${t.text}</li>`).join('') + (tasks.later ? `<li class="later nopin">Later: ${tasks.later} more</li>` : '');
    this.el['map-foot'].textContent = touch
      ? (onBook ? 'Swipe the list to read on. Tap TO DO for the list, elsewhere to fold.' : goal + '. Tap NOTEBOOK for errands.')
      : (onBook ? 'Wheel or PgUp/PgDn to read on. M or Tab folds the map. None of this is required.' : goal + '. M again: notebook.');
    if (onBook && book && book.pick) this.el['map-foot'].textContent = book.pick + ' ' + this.el['map-foot'].textContent;
  },

  // ---------------------------------------------------------- dialogue ---

  /**
   * opts: { who, role, text, options: [{ label, leave }], onPick(i), onType(text) | null }
   */
  dialog(opts) {
    const d = this.el.dialog;
    document.body.classList.toggle('talking', !!opts);
    if (!opts) {
      // let go of the focus if it is still in the box, and only then: a control elsewhere keeps it
      if (d.contains(document.activeElement)) document.activeElement.blur();
      d.hidden = true;
      this._dlg = null;
      return;
    }
    this._dlg = opts;
    d.hidden = false;
    // the name alone names the box for a screen reader (#dialog is labelled by #dlg-name); the role sits beside it
    const who = d.querySelector('.dlg-who');
    who.querySelector('#dlg-name').textContent = opts.who || '';
    who.querySelector('small')?.remove();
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
    d.scrollTop = 0;
    this.fitDialog();
    // a conversation: the keyboard starts on the first reply, unless the player is typing one of their own
    const first = box.querySelector('button');
    if (G.mode === 'dialogue' && first && !(document.activeElement === input && !form.hidden)) first.focus({ preventScroll: true });
  },

  /** What Tab can reach in the open box: the replies, then the reply field and its button when there is one. */
  dialogStops() {
    const d = this.el.dialog, form = d.querySelector('.dlg-input');
    return [...d.querySelectorAll('.dlg-opts button'), ...(form.hidden ? [] : form.querySelectorAll('input, button'))];
  },

  /**
   * A key pressed while a conversation is open (src/engine/input.js asks). True means the box has it and the game
   * is to leave it alone: Tab and Shift+Tab move through the box and wrap round at either end, and Space or Enter
   * press the focused button once, the browser's way.
   */
  dialogKey(e) {
    const d = this.el.dialog;
    if (!this._dlg || d.hidden || G.mode !== 'dialogue') return false;
    if (e.code === 'Tab') {
      const stops = this.dialogStops();
      if (!stops.length) return false;
      const at = stops.indexOf(document.activeElement);
      const wrap = at < 0 ? (e.shiftKey ? stops.length - 1 : 0) : e.shiftKey && at === 0 ? stops.length - 1 : !e.shiftKey && at === stops.length - 1 ? 0 : -1;
      if (wrap >= 0) {
        e.preventDefault();
        stops[wrap].focus({ preventScroll: true });
      }
      // a box too tall for the screen scrolls (fitDialog): it brings the reply the keyboard is on into view, and nothing else moves
      // (on the next frame: without a wrap the browser moves the focus itself, after this handler)
      requestAnimationFrame(() => { const f = document.activeElement; if (f && d.contains(f)) this.reveal(f); });
      return true;
    }
    if (e.code === 'Space' || e.code === 'Enter') {
      const f = document.activeElement;
      return !!f && f.tagName === 'BUTTON' && d.contains(f);
    }
    return false;
  },

  /** Scroll the reply box (and only it) so that el, inside it, is in view. */
  reveal(el) {
    const d = this.el.dialog, r = el.getBoundingClientRect(), b = d.getBoundingClientRect();
    if (r.top < b.top) d.scrollTop -= b.top - r.top + 4;
    else if (r.bottom > b.bottom) d.scrollTop += r.bottom - b.bottom + 4;
  },

  /** The small line beside the name, changed while the box is open (a countdown). */
  dialogRole(text) {
    const s = this.el.dialog.querySelector('.dlg-who small');
    if (s) s.textContent = text;
  },

  dialogPick(i) {
    const o = this._dlg;
    if (o && o.options && o.options[i] && !o.locked) o.onPick(i);
  },

  // --------------------------------------------------------- text size ---

  /** Text size (Settings): --ui-scale on the body, which the in-play text rules multiply their own sizes by (src/style.css). */
  applyTextSize() {
    const pct = textSize(), b = document.body;
    b.style.setProperty('--ui-scale', String(pct / 100));
    b.classList.toggle('big-text', pct > 100);
    const out = document.getElementById('text-size-out'), size = document.getElementById('set-text-size');
    if (out) out.textContent = pct + '%';
    if (size) size.setAttribute('aria-valuetext', pct + '%');
    this.fitDialog();
  },

  /** The reply box stops short of the subtitle over it: taller than the room left, it scrolls instead (#dialog). */
  fitDialog() {
    const d = this.el.dialog, s = this.el.subs;
    if (!d || d.hidden) return;
    d.style.maxHeight = '';
    const room = d.getBoundingClientRect().bottom - s.getBoundingClientRect().bottom - 6;
    if (d.offsetHeight > room) d.style.maxHeight = Math.max(80, Math.floor(room)) + 'px';
  },

  // ---------------------------------------------------------- settings ---

  bindSettings({ onChange, onReset, llmStatus, brainStatus }) {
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
    bind('set-hr-untimed', 'hrUntimed', 'check');
    // Text size: the slider shows the size in effect and applies it as it moves. Only moving it stores a size.
    const size = document.getElementById('set-text-size');
    size.value = String(textSize());
    this.applyTextSize();
    size.addEventListener('input', () => {
      settings.textSize = Number(size.value);
      saveSettings();
      this.applyTextSize();
      onChange('textSize');
    });
    // Reduce flashing and Reduce motion show what is in effect. Unticked or ticked, the box is then the player's
    // choice and is stored; until then it follows the system (src/state.js reduced()).
    const comfort = [['set-reduce-flash', 'flash'], ['set-reduce-motion', 'motion']].map(([id, k]) => [document.getElementById(id), k]);
    this.loadReduce = () => { for (const [el, k] of comfort) el.checked = reduced(k); };
    this.loadReduce();
    for (const [el, k] of comfort) {
      el.addEventListener('input', () => {
        settings[REDUCE[k]] = el.checked;
        saveSettings();
        onChange(REDUCE[k]);
      });
    }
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
    // The on-device brain (src/game/brain.js): only offered when the build says where its pack is.
    const brainRow = document.getElementById('row-brain'), brainText = document.getElementById('brain-status');
    this.brainStatus = () => {
      const t = brainStatus();
      brainRow.hidden = brainText.hidden = !t;
      brainText.textContent = t;
      this.el['llm-status'].textContent = llmStatus();
    };
    bind('set-brain', 'brain', 'check');
    this.brainStatus();
    let armed = false;
    const reset = document.getElementById('btn-reset'), resetStatus = document.getElementById('reset-status');
    reset.addEventListener('click', () => {
      if (!armed) {
        armed = true;
        reset.textContent = 'REALLY ERASE? THE GAME WILL RESTART.';
        resetStatus.textContent = '';
        setTimeout(() => { armed = false; reset.textContent = 'ERASE SAVE'; }, 3000);
        return;
      }
      // what this erase came to, whatever was said about saving before it
      const ok = onReset();
      if (ok) {
        reset.textContent = 'RESTARTING...'; // the fresh game is on its way
      } else {
        reset.textContent = 'NOT ERASED';
        resetStatus.textContent = 'Your browser would not let the game change the save, so nothing was erased. Your old save is still there.';
      }
    });
  },

  // The feedback form. facts() says what goes with the player's words; send() files it and says how it went.
  bindFeedback({ facts, send }) {
    const $id = (id) => document.getElementById(id);
    const form = $id('fb-form'), text = $id('fb-text'), status = $id('fb-status'), btn = $id('fb-send'), link = $id('fb-link');
    let info = [], busy = false;
    this.openFeedback = (from) => {
      this.backTo = from;
      info = facts(from);
      $id('fb-info').replaceChildren(...info.map(([k, v]) => {
        const tr = document.createElement('tr');
        for (const t of [k, v]) tr.appendChild(document.createElement('td')).textContent = t;
        return tr;
      }));
      status.textContent = '';
      link.hidden = true;
      btn.hidden = false;
      btn.disabled = false;
      this.show('feedback');
    };
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (busy || !text.value.trim()) return;
      busy = true;
      btn.disabled = true;
      status.textContent = 'Sending…';
      const kind = form.querySelector('input[name="fb-kind"]:checked').value;
      const r = await send(kind, text.value, info);
      busy = false;
      if (r.via === 'relay') {
        status.textContent = `Sent. It is number ${r.number} on the list. Thank you.`;
        text.value = '';
        btn.hidden = true;
      } else {
        // a link the player presses: a window opened after waiting on the network would be blocked as a pop-up
        status.textContent = 'It could not be sent from here. The button opens it on GitHub, filled in: press Submit there (it needs a GitHub account).';
        link.href = r.url;
        link.hidden = false;
        btn.hidden = true;
      }
      this.feedbackResult = r; // for the smoke run
    });
    // changing the words after a failed send starts again, so the link never carries an older draft
    text.addEventListener('input', () => { if (!link.hidden) { link.hidden = true; btn.hidden = false; btn.disabled = false; status.textContent = ''; } });
  },

  renderAchievements(defs) {
    // hidden achievements are not listed, or counted, until they are earned
    const shown = defs.filter((a) => !a.hidden || save.achievements[a.id]);
    const got = shown.filter((a) => save.achievements[a.id]).length;
    this.el['pause-ach'].innerHTML =
      `<b>ACHIEVEMENTS ${got}/${shown.length}</b>` +
      shown.map((a) => (save.achievements[a.id] ? `<span title="${a.sub}">${a.name}</span>` : '<span class="no">???</span>')).join('');
  },

  /** Recent, under the achievements: the toasts again, newest first, to read. Reading them changes nothing. */
  renderRecent() {
    const box = this.el['pause-recent'];
    box.replaceChildren();
    const h = document.createElement('b');
    h.textContent = 'RECENT';
    box.append(h);
    if (!this.history.length) {
      const p = document.createElement('p');
      p.className = 'none';
      p.textContent = 'Nothing yet.';
      box.append(p);
      return;
    }
    const ol = document.createElement('ol');
    for (const t of this.history) {
      const li = document.createElement('li');
      li.className = t.kind || '';
      const s = document.createElement('strong');
      s.textContent = t.title;
      li.append(s);
      if (t.sub) {
        const small = document.createElement('small');
        small.textContent = t.sub;
        li.append(small);
      }
      ol.append(li);
    }
    box.append(ol);
  },
};

function melting(n) {
  return String(n);
}
