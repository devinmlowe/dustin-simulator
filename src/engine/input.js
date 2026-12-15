// Keyboard + mouse + touch, folded into one set of "actions".

const KEYMAP = {
  KeyW: 'fwd', ArrowUp: 'fwd', KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'jump', KeyC: 'crouch', ControlLeft: 'crouch', ShiftLeft: 'sprint', ShiftRight: 'sprint',
  KeyE: 'interact', KeyQ: 'sigh', KeyF: 'shove', KeyV: 'cam', Tab: 'tasks', KeyT: 'tasks', KeyM: 'tasks',
  Escape: 'pause', KeyP: 'pause', Digit1: 'opt1', Digit2: 'opt2', Digit3: 'opt3', Digit4: 'opt4',
  Digit5: 'opt5', Digit6: 'opt6', Digit7: 'opt7', Digit8: 'opt8', Digit9: 'opt9',
  Enter: 'confirm', KeyR: 'drop',
  // look without a pointer: J and L turn, I and K look up and down (the arrows walk, like W A S D)
  KeyJ: 'turnL', KeyL: 'turnR', KeyI: 'lookU', KeyK: 'lookD',
};

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = Object.create(null);
    this.hit = Object.create(null); // edge-triggered, cleared each frame
    this._lockAt = -1e9; // when the pointer lock was last taken
    this.lookX = 0;
    this.lookY = 0;
    this.stick = { x: 0, y: 0 };
    this.locked = false;
    this.enabled = false; // gameplay capture on/off
    this.touch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.onLockLost = null;
    this.letGo = false; // the game let the lock go, and the browser has not said so yet
    this.again = false; // and asked for it back meanwhile (true, or the attempt it was asked for with)
    // The way back from a conversation asks for the lock, and the browser may refuse it. That one ask is watched: a
    // refusal sets lookHint, which the prompt shows until the lock lands or the next ask, or let-go, drops it.
    this._attempt = null; // the ask being watched, while its answer is due
    this.lookHint = false;
    this._drag = null;
    // (e) => true when the page takes this key for itself: Tab, Space and Enter on an open conversation's buttons
    // (src/ui.js). The browser moves the focus and presses the button; the game neither sees the key nor cancels it.
    this.owner = null;

    window.addEventListener('keydown', (e) => {
      if (e.target && /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
      const a = KEYMAP[e.code];
      if (!a) return;
      if (this.owner && this.owner(e)) return;
      if (this.enabled || a === 'pause' || a.startsWith('opt') || a === 'confirm') {
        if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      }
      if (!this.down[a]) this.hit[a] = true;
      this.down[a] = true;
    });
    window.addEventListener('keyup', (e) => {
      const a = KEYMAP[e.code];
      if (a) this.down[a] = false;
    });
    window.addEventListener('blur', () => {
      for (const k in this.down) this.down[k] = false;
    });

    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled || this.touch) return;
      if (!this.locked) {
        this.requestLock();
        this._drag = { x: e.clientX, y: e.clientY };
        return;
      }
      if (e.button === 0) this.hit.shove = true;
      if (e.button === 2) this.hit.interact = true;
    });
    window.addEventListener('mouseup', () => (this._drag = null));
    window.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (this.locked) {
        // Taking the lock moves the pointer to the middle of the page, and a browser can report that jump as
        // movement. Anything from before the lock settled is not the player looking around.
        if (e.timeStamp < this._lockAt + 200) return;
        this.lookX += e.movementX;
        this.lookY += e.movementY;
      } else if (this._drag) {
        // fallback when pointer lock is unavailable: drag to look
        this.lookX += e.clientX - this._drag.x;
        this.lookY += e.clientY - this._drag.y;
        this._drag = { x: e.clientX, y: e.clientY };
      }
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    // a browser whose requestPointerLock gives no promise says no with this
    document.addEventListener('pointerlockerror', () => this._refused(this._attempt));
    document.addEventListener('pointerlockchange', () => {
      const was = this.locked;
      this.locked = document.pointerLockElement === canvas;
      if (this.locked) this.dropLookHint();
      // a lock asked for just before something let it go (a reply that goes straight to the ending) arrives late: let it go too
      if (this.locked && this.unwanted) { this.unwanted = false; this.locked = false; document.exitPointerLock(); return; }
      if (this.locked) this._lockAt = performance.now();
      if (was && !this.locked && this.letGo) {
        // the game let it go itself (a conversation opened): not lost. Asked for back while that was on its way, take it now.
        this.letGo = false;
        if (this.again) { const a = this.again; this.again = false; this._ask(a === true ? null : a); }
        return;
      }
      if (was && !this.locked && this.enabled && this.onLockLost) this.onLockLost();
    });
  }

  /** watch: say so (lookHint) if the browser refuses this one. Every ask, watched or not, drops the last one's hint. */
  requestLock({ watch = false } = {}) {
    this.unwanted = false;
    this.dropLookHint();
    if (this.touch) return;
    const attempt = watch ? {} : null;
    this._attempt = attempt;
    // ponytail: the browser says a lock is gone a moment after the game lets it go. A conversation answered with a
    // number key in that moment asks for it back while `locked` is still true; remember that, and ask when it lands.
    if (this.letGo && this.locked) { this.again = attempt || true; return; }
    this.letGo = false;
    if (this.locked) { this._attempt = null; return; }
    this._ask(attempt);
  }
  _ask(attempt) {
    if (attempt !== this._attempt) return; // dropped while it waited for the old lock to go
    try {
      const p = this.canvas.requestPointerLock();
      if (p && p.catch) p.catch(() => this._refused(attempt));
    } catch {
      this._refused(attempt); // no pointer lock: drag-to-look still works
    }
  }
  /** The browser said no to a watched ask. Only the current one counts, in play, with the canvas still unlocked. */
  _refused(attempt) {
    if (!attempt || attempt !== this._attempt) return;
    this._attempt = null;
    if (this.enabled && !this.touch && !this.locked && document.pointerLockElement !== this.canvas) this.lookHint = true;
  }
  /** Forget the watched ask and its hint: the lock landed, or play was left, or something asked again. */
  dropLookHint() {
    this._attempt = null;
    this.lookHint = false;
  }
  releaseLock() {
    this.unwanted = !document.pointerLockElement; // if one is on its way, it is not wanted now
    this.again = false;
    this.dropLookHint();
    if (document.pointerLockElement) { this.letGo = true; document.exitPointerLock(); }
  }

  /** Wire up the on-screen touch controls. */
  bindTouch(root) {
    const stickEl = root.querySelector('#stick');
    const nub = root.querySelector('#stick-nub');
    const lookEl = root.querySelector('#lookpad');
    let sid = null, sx = 0, sy = 0, lid = null, lx = 0, ly = 0;

    const stickMove = (t) => {
      const dx = t.clientX - sx, dy = t.clientY - sy;
      const m = Math.hypot(dx, dy) || 1, r = 46;
      const k = Math.min(m, r) / m;
      this.stick.x = (dx * k) / r;
      this.stick.y = (dy * k) / r;
      nub.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    };
    stickEl.addEventListener('pointerdown', (e) => {
      sid = e.pointerId;
      const b = stickEl.getBoundingClientRect();
      sx = b.left + b.width / 2;
      sy = b.top + b.height / 2;
      try { stickEl.setPointerCapture(sid); } catch { /* pointer already gone */ }
      stickMove(e);
    });
    stickEl.addEventListener('pointermove', (e) => e.pointerId === sid && stickMove(e));
    const stickEnd = (e) => {
      if (e.pointerId !== sid) return;
      sid = null;
      this.stick.x = this.stick.y = 0;
      nub.style.transform = '';
    };
    stickEl.addEventListener('pointerup', stickEnd);
    stickEl.addEventListener('pointercancel', stickEnd);

    lookEl.addEventListener('pointerdown', (e) => {
      lid = e.pointerId; lx = e.clientX; ly = e.clientY;
      try { lookEl.setPointerCapture(lid); } catch { /* pointer already gone */ }
    });
    lookEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== lid) return;
      this.lookX += (e.clientX - lx) * 2.2;
      this.lookY += (e.clientY - ly) * 2.2;
      lx = e.clientX; ly = e.clientY;
    });
    const lookEnd = (e) => e.pointerId === lid && (lid = null);
    lookEl.addEventListener('pointerup', lookEnd);
    lookEl.addEventListener('pointercancel', lookEnd);

    root.querySelectorAll('[data-act]').forEach((btn) => {
      const a = btn.dataset.act;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        if (!this.down[a]) this.hit[a] = true;
        this.down[a] = true;
        btn.classList.add('on');
      });
      const up = () => {
        this.down[a] = false;
        btn.classList.remove('on');
      };
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('pointerleave', up);
    });
  }

  moveVec() {
    let x = (this.down.right ? 1 : 0) - (this.down.left ? 1 : 0) + this.stick.x;
    let y = (this.down.fwd ? 1 : 0) - (this.down.back ? 1 : 0) - this.stick.y;
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    return { x, y };
  }

  pressed(a) {
    return !!this.hit[a];
  }

  endFrame() {
    for (const k in this.hit) this.hit[k] = false;
    this.lookX = 0;
    this.lookY = 0;
  }
}
