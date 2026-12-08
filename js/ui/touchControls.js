export class TouchControlsController {
  constructor(opts = {}) {
    this.data = opts.dataMgr;
    this.sound = opts.sound;
    this.isCinemaOpen = opts.isCinemaOpen || (() => false);
    this.isModalOpen = opts.isModalOpen || (() => false);
    this.getActiveScreenId = opts.getActiveScreenId || (() => 'screen-menu');
    this.onSample = opts.onSample || null;

    this.overlayEl = document.getElementById('touchOverlay');
    this.stickBaseEl = document.getElementById('touchStickBase');
    this.stickKnobEl = document.getElementById('touchStickKnob');
    this.btnA = document.getElementById('btnTouchA');
    this.btnB = document.getElementById('btnTouchB');

    this.activePointerId = null;
    this.currentDir = null;
    this.stickX = 0;
    this.stickY = 0;
    this.repeatTimer = null;
    this.focusedEl = null;

    this.bindEvents();
    this.refreshLayout();
  }

  getConfig() {
    const tc = this.data?.settings?.touchControls || {};
    return {
      mode: tc.mode === 'on' || tc.mode === 'off' ? tc.mode : 'auto',
      size: Math.max(80, Math.min(135, Number(tc.size) || 100)),
      opacity: Math.max(35, Math.min(100, Number(tc.opacity) || 85)),
      deadZone: Math.max(10, Math.min(35, Number(tc.deadZone) || 20))
    };
  }

  shouldShow() {
    const cfg = this.getConfig();
    if (cfg.mode === 'on') return true;
    if (cfg.mode === 'off') return false;
    if (typeof window === 'undefined') return false;

    const coarsePrimary = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    const noHover = Boolean(window.matchMedia?.('(hover: none)').matches);
    const mobileUA = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(navigator.userAgent || '')
      || navigator.userAgentData?.mobile === true;

    return Boolean((coarsePrimary && noHover) || (mobileUA && (coarsePrimary || (navigator.maxTouchPoints || 0) > 0)));
  }

  refreshLayout() {
    const cfg = this.getConfig();
    const visible = this.shouldShow();

    if (typeof document !== 'undefined' && document.body) {
      document.body.classList.toggle('touch-pad-active', visible);
    }

    if (!this.overlayEl) return;
    this.overlayEl.style.display = visible ? 'flex' : 'none';
    this.overlayEl.setAttribute('aria-hidden', visible ? 'false' : 'true');
    this.overlayEl.style.setProperty('--touch-scale', String((cfg.size / 100).toFixed(2)));
    this.overlayEl.style.opacity = String((cfg.opacity / 100).toFixed(2));
  }

  bindEvents() {
    if (typeof window !== 'undefined') {
      this._resizeHandler = () => this.refreshLayout();
      window.addEventListener('resize', this._resizeHandler);
      this._coarseMedia = window.matchMedia?.('(pointer: coarse)') || null;
      this._coarseMedia?.addEventListener?.('change', this._resizeHandler);
    }

    if (this.stickBaseEl) {
      this.stickBaseEl.addEventListener('pointerdown', (e) => this.handleStickDown(e));
      this.stickBaseEl.addEventListener('pointermove', (e) => this.handleStickMove(e));
      this.stickBaseEl.addEventListener('pointerup', (e) => this.handleStickUp(e));
      this.stickBaseEl.addEventListener('pointercancel', (e) => this.handleStickUp(e));
      this.stickBaseEl.addEventListener('lostpointercapture', () => this.resetStick());
    }

    if (this.btnA) {
      this.btnA.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.btnA.classList.add('is-pressed');
        this.handleActionA();
      });
      const releaseA = () => this.btnA.classList.remove('is-pressed');
      this.btnA.addEventListener('pointerup', releaseA);
      this.btnA.addEventListener('pointercancel', releaseA);
    }

    if (this.btnB) {
      this.btnB.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.btnB.classList.add('is-pressed');
        this.handleActionB();
      });
      const releaseB = () => this.btnB.classList.remove('is-pressed');
      this.btnB.addEventListener('pointerup', releaseB);
      this.btnB.addEventListener('pointercancel', releaseB);
    }
  }

  handleStickDown(e) {
    if (this.activePointerId !== null && this.activePointerId !== e.pointerId) return;
    e.preventDefault();
    this.activePointerId = e.pointerId;
    try {
      this.stickBaseEl.setPointerCapture(e.pointerId);
    } catch (err) {}
    if (this.stickKnobEl) this.stickKnobEl.classList.remove('is-released');
    this.updateStickFromEvent(e);
  }

  handleStickMove(e) {
    if (e.pointerId !== this.activePointerId) return;
    e.preventDefault();
    this.updateStickFromEvent(e);
  }

  handleStickUp(e) {
    if (e.pointerId !== this.activePointerId) return;
    e.preventDefault();
    try {
      this.stickBaseEl.releasePointerCapture(e.pointerId);
    } catch (err) {}
    this.resetStick();
  }

  updateStickFromEvent(e) {
    if (!this.stickBaseEl) return;
    const rect = this.stickBaseEl.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = Math.max(24, rect.width * 0.36);

    let dx = e.clientX - cx;
    let dy = e.clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR && dist > 0) {
      const k = maxR / dist;
      dx *= k;
      dy *= k;
    }

    if (this.stickKnobEl) {
      this.stickKnobEl.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
    }

    const nx = dx / maxR;
    const ny = dy / maxR;
    const mag = Math.hypot(nx, ny);
    const dead = this.getConfig().deadZone / 100;

    let nextDir = null;
    if (mag >= dead) {
      if (Math.abs(nx) >= Math.abs(ny)) nextDir = nx > 0 ? 'E' : 'W';
      else nextDir = ny > 0 ? 'S' : 'N';
    }

    this.stickX = Number(nx.toFixed(2));
    this.stickY = Number(ny.toFixed(2));

    if (typeof this.onSample === 'function') {
      this.onSample({ x: this.stickX, y: this.stickY, dir: nextDir });
    }

    if (nextDir !== this.currentDir) {
      this.currentDir = nextDir;
      this.stopDirectionRepeat();
      if (nextDir) {
        this.stepDirection(nextDir);
        this.repeatTimer = setTimeout(() => {
          this.repeatTimer = setInterval(() => {
            if (this.currentDir) this.stepDirection(this.currentDir);
          }, 155);
        }, 340);
      }
    }
  }

  stopDirectionRepeat() {
    clearTimeout(this.repeatTimer);
    clearInterval(this.repeatTimer);
    this.repeatTimer = null;
  }

  resetStick() {
    this.activePointerId = null;
    this.currentDir = null;
    this.stickX = 0;
    this.stickY = 0;
    this.stopDirectionRepeat();
    if (this.stickKnobEl) {
      this.stickKnobEl.classList.add('is-released');
      this.stickKnobEl.style.transform = 'translate3d(0px, 0px, 0)';
    }
    if (typeof this.onSample === 'function') {
      this.onSample({ x: 0, y: 0, dir: null });
    }
  }

  getFocusScopeRoot() {
    const openModals = Array.from(document.querySelectorAll('.modal-backdrop.open'));
    if (openModals.length > 0) return openModals[openModals.length - 1];
    if (this.isCinemaOpen()) return document.getElementById('cinemaTheater');
    const activeId = this.getActiveScreenId();
    return document.getElementById(activeId) || document.body;
  }

  getFocusCandidates() {
    const root = this.getFocusScopeRoot();
    if (!root) return [];
    const selector = 'button:not(:disabled), a[href], input:not(:disabled):not([type="file"]), select:not(:disabled), [role="button"]';
    const raw = Array.from(root.querySelectorAll(selector));
    return raw.filter((el) => {
      if (el.closest('#touchOverlay')) return false;
      const st = window.getComputedStyle(el);
      if (st.display === 'none' || st.visibility === 'hidden') return false;
      const r = el.getBoundingClientRect();
      return r.width > 4 && r.height > 4;
    });
  }

  setFocusedElement(el) {
    if (this.focusedEl && this.focusedEl !== el) {
      this.focusedEl.classList.remove('tc-focus');
    }
    this.focusedEl = el || null;
    if (this.focusedEl) {
      this.focusedEl.classList.add('tc-focus');
      this.focusedEl.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  clearFocus() {
    if (this.focusedEl) {
      this.focusedEl.classList.remove('tc-focus');
      this.focusedEl = null;
    }
  }

  stepDirection(dir) {
    if (this.isCinemaOpen()) {
      const logPanel = document.getElementById('cinemaLogPanel');
      if (logPanel && logPanel.style.display !== 'none') {
        logPanel.scrollTop += dir === 'S' ? 48 : (dir === 'N' ? -48 : 0);
      }
      return;
    }

    const candidates = this.getFocusCandidates();
    if (candidates.length === 0) return;

    if (!this.focusedEl || !candidates.includes(this.focusedEl)) {
      this.setFocusedElement(candidates[0]);
      this.sound?.playClick?.();
      return;
    }

    const curRect = this.focusedEl.getBoundingClientRect();
    const curX = curRect.left + curRect.width / 2;
    const curY = curRect.top + curRect.height / 2;

    let bestEl = null;
    let bestScore = Infinity;

    for (const el of candidates) {
      if (el === this.focusedEl) continue;
      const r = el.getBoundingClientRect();
      const ex = r.left + r.width / 2;
      const ey = r.top + r.height / 2;
      const dx = ex - curX;
      const dy = ey - curY;

      let primary = 0;
      let ortho = 0;
      if (dir === 'E') { primary = dx; ortho = Math.abs(dy); }
      else if (dir === 'W') { primary = -dx; ortho = Math.abs(dy); }
      else if (dir === 'S') { primary = dy; ortho = Math.abs(dx); }
      else if (dir === 'N') { primary = -dy; ortho = Math.abs(dx); }

      if (primary <= 4) continue;
      const score = primary + ortho * 2.2;
      if (score < bestScore) {
        bestScore = score;
        bestEl = el;
      }
    }

    if (!bestEl) {
      const idx = candidates.indexOf(this.focusedEl);
      const step = dir === 'E' || dir === 'S' ? 1 : -1;
      bestEl = candidates[(idx + step + candidates.length) % candidates.length];
    }

    this.setFocusedElement(bestEl);
    this.sound?.playClick?.();
  }

  handleActionA() {
    if (this.isCinemaOpen()) {
      const btnNext = document.getElementById('btnCinemaNext');
      if (btnNext) btnNext.click();
      return;
    }

    const candidates = this.getFocusCandidates();
    if (this.focusedEl && candidates.includes(this.focusedEl)) {
      if (this.focusedEl.tagName === 'INPUT' || this.focusedEl.tagName === 'SELECT') {
        this.focusedEl.focus();
      } else {
        this.focusedEl.click();
      }
      return;
    }

    const screenId = this.getActiveScreenId();
    if (screenId === 'screen-battle') {
      const dialogBox = document.getElementById('battleDialogBox');
      const nextArrow = document.getElementById('dialogPrompt');
      if (dialogBox && nextArrow && nextArrow.style.visibility !== 'hidden') {
        dialogBox.click();
        return;
      }
      if (candidates[0]) {
        this.setFocusedElement(candidates[0]);
        candidates[0].click();
      }
      return;
    }

    if (candidates[0]) {
      this.setFocusedElement(candidates[0]);
      candidates[0].click();
    }
  }

  handleActionB() {
    if (this.isCinemaOpen()) {
      const logPanel = document.getElementById('cinemaLogPanel');
      if (logPanel && logPanel.style.display !== 'none') {
        document.getElementById('btnCinemaLog')?.click();
      } else {
        document.getElementById('btnCinemaSkip')?.click();
      }
      return;
    }

    const openModals = Array.from(document.querySelectorAll('.modal-backdrop.open'));
    if (openModals.length > 0) {
      const topModal = openModals[openModals.length - 1];
      const cancelBtn = topModal.querySelector('#btnCancelConfirmModal, #btnCloseDynamicModal, .modal-close');
      if (cancelBtn) cancelBtn.click();
      this.clearFocus();
      return;
    }

    const screenId = this.getActiveScreenId();
    if (screenId === 'screen-battle') {
      const cancelVisible = ['#btnBackToRoot', '#btnCancelBag', '#btnCancelSwitch']
        .map(sel => document.querySelector(sel))
        .find(el => el && el.offsetParent !== null);
      if (cancelVisible) {
        cancelVisible.click();
        this.clearFocus();
        return;
      }
      document.getElementById('btnQuitBattle')?.click();
      return;
    }

    const active = document.getElementById(screenId);
    if (active) {
      const backBtn = active.querySelector('[id^="btnBackFrom"], #btnBackToMenu');
      if (backBtn) {
        backBtn.click();
        this.clearFocus();
      }
    }
  }

  destroy() {
    this.stopDirectionRepeat();
    if (typeof window !== 'undefined' && this._resizeHandler) {
      window.removeEventListener('resize', this._resizeHandler);
      this._coarseMedia?.removeEventListener?.('change', this._resizeHandler);
    }
    this.clearFocus();
  }
}
