export class PMDSpritePlayer {
  constructor(dataMgr, canvas, dirRow, scaleMult = 2.6) {
    this.data = dataMgr;
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dirRow = dirRow; // 0=S, 1=SE, 3=NE(back-right), 7=SW(front-left)
    this.scaleMult = scaleMult;
    this.speciesId = null;
    this.shiny = false;
    this.animData = null;
    this.sheets = new Map();
    this.currentAnim = 'Idle';
    this.frameIdx = 0;
    this.elapsed = 0;
    this.lastTime = 0;
    this.loopMode = true;
    this.fallbackImg = null;
    this.rafId = null;
    this.loadToken = 0;
    this.paused = false;
    this.lastDrawKey = '';
  }

  async setPokemon(speciesId, isShiny = false, isBack = false) {
    this.speciesId = speciesId;
    this.shiny = !!isShiny;
    this.isBack = isBack;
    this.currentAnim = 'Idle';
    this.frameIdx = 0;
    this.elapsed = 0;
    this.loopMode = true;
    this.fallbackImg = null;
    this.sheets.clear();
    this.animData = null;
    this.lastDrawKey = '';
    this.paused = false;

    const token = ++this.loadToken;
    const base = this.data.getSpriteCollabBase(speciesId, isShiny);
    const normalBase = this.data.getSpriteCollabBase(speciesId, false);

    try {
      let activeBase = base;
      let parsed = PMDSpritePlayer.xmlCache.get(base);
      if (!parsed) {
        let res = await fetch(`${base}/AnimData.xml`);
        if (!res.ok && isShiny) {
          activeBase = normalBase;
          parsed = PMDSpritePlayer.xmlCache.get(normalBase);
          if (!parsed) res = await fetch(`${normalBase}/AnimData.xml`);
        }
        if (!parsed) {
          if (!res.ok) throw new Error('Sin AnimData');
          const xmlText = await res.text();
          parsed = this.parseAnimXML(xmlText);
          PMDSpritePlayer.xmlCache.set(activeBase, parsed);
        }
      }
      if (token !== this.loadToken) return;
      this.activeBase = activeBase;
      this.animData = parsed;
      const idleSheet = await this.ensureSheet('Idle');
      const walkSheet = await this.ensureSheet('Walk');
      this.ensureSheet('Attack');
      this.ensureSheet('Shoot');
      this.ensureSheet('Hurt');
      if (token === this.loadToken && !idleSheet && !walkSheet) {
        this.loadFallbackImg(speciesId, isBack, isShiny, token);
      } else if (token === this.loadToken) {
        this.lastDrawKey = '';
      }
    } catch (e) {
      if (token !== this.loadToken) return;
      this.loadFallbackImg(speciesId, isBack, isShiny, token);
    }

    this.resume();
  }

  loadFallbackImg(speciesId, isBack, isShiny, token) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.src = this.data.getFallbackSpriteUrl(speciesId, isBack, isShiny);
    img.onload = () => {
      if (token === this.loadToken) {
        this.fallbackImg = img;
        this.lastDrawKey = '';
        this.draw(0);
      }
    };
  }

  pause() {
    this.paused = true;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  resume() {
    this.paused = false;
    this.lastTime = 0;
    this.lastDrawKey = '';
    if (!this.rafId && (this.speciesId !== null)) {
      this.startLoop();
    }
  }

  destroy() {
    this.loadToken++;
    this.pause();
  }

  parseAnimXML(xmlText) {
    const doc = new DOMParser().parseFromString(xmlText, 'text/xml');
    const map = {};
    doc.querySelectorAll('Anim').forEach(node => {
      const name = node.querySelector('Name')?.textContent?.trim();
      if (!name) return;
      const copyOf = node.querySelector('CopyOf')?.textContent?.trim();
      if (copyOf) {
        map[name] = { copyOf };
      } else {
        const w = Number(node.querySelector('FrameWidth')?.textContent || 40);
        const h = Number(node.querySelector('FrameHeight')?.textContent || 40);
        const durations = Array.from(node.querySelectorAll('Durations > Duration')).map(d => Number(d.textContent || 10));
        map[name] = { name, w, h, durations: durations.length ? durations : [10] };
      }
    });
    for (const key of Object.keys(map)) {
      if (map[key].copyOf && map[map[key].copyOf]) {
        const target = map[map[key].copyOf];
        map[key] = { ...target, sheetName: map[key].copyOf };
      } else if (!map[key].copyOf) {
        map[key].sheetName = key;
      }
    }
    return map;
  }

  resolveAnim(name) {
    if (!this.animData) return null;
    if (this.animData[name] && !this.animData[name].copyOf) return this.animData[name];
    if (this.animData.Idle && !this.animData.Idle.copyOf) return this.animData.Idle;
    if (this.animData.Walk && !this.animData.Walk.copyOf) return this.animData.Walk;
    return Object.values(this.animData).find(a => !a.copyOf) || null;
  }

  ensureSheet(animName) {
    const def = this.resolveAnim(animName);
    if (!def) return Promise.resolve(null);
    const sheetKey = def.sheetName || animName;
    if (this.sheets.has(sheetKey)) return Promise.resolve(this.sheets.get(sheetKey));

    return new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
      img.src = `${this.activeBase}/${sheetKey}-Anim.png`;
      img.onload = () => {
        this.sheets.set(sheetKey, img);
        this.lastDrawKey = '';
        resolve(img);
      };
      img.onerror = () => {
        this.sheets.set(sheetKey, null);
        resolve(null);
      };
    });
  }

  playOnce(animName) {
    const def = this.animData?.[animName];
    if (!def || def.copyOf) return;
    this.currentAnim = animName;
    this.frameIdx = 0;
    this.elapsed = 0;
    this.loopMode = false;
    this.lastDrawKey = '';
  }

  startLoop() {
    if (this.rafId || this.paused) return;
    const step = (ts) => {
      if (this.paused) {
        this.rafId = null;
        return;
      }
      if (!document.hidden && this.canvas && this.canvas.offsetParent !== null) {
        if (!this.lastTime) this.lastTime = ts;
        const dt = Math.min(80, ts - this.lastTime);
        this.lastTime = ts;
        this.draw(dt);
      } else {
        this.lastTime = ts;
      }
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  draw(dt) {
    const ctx = this.ctx;
    const cw = this.canvas.width;
    const ch = this.canvas.height;

    if (this.fallbackImg) {
      const key = `fb_${this.speciesId}_${this.shiny}_${this.isBack}`;
      if (this.lastDrawKey === key) return;
      this.lastDrawKey = key;
      ctx.clearRect(0, 0, cw, ch);
      ctx.imageSmoothingEnabled = false;
      const s = Math.min(cw / this.fallbackImg.width, ch / this.fallbackImg.height) * 0.9;
      const dw = this.fallbackImg.width * s;
      const dh = this.fallbackImg.height * s;
      ctx.drawImage(this.fallbackImg, (cw - dw) / 2, ch - dh, dw, dh);
      return;
    }

    let def = this.resolveAnim(this.currentAnim);
    if (!def) {
      if (this.lastDrawKey !== 'empty') {
        this.lastDrawKey = 'empty';
        ctx.clearRect(0, 0, cw, ch);
      }
      return;
    }
    let sheet = this.sheets.get(def.sheetName);
    if (!sheet && this.currentAnim !== 'Idle') {
      def = this.resolveAnim('Idle');
      sheet = def ? this.sheets.get(def.sheetName) : null;
    }
    if (!sheet && this.currentAnim !== 'Walk') {
      def = this.resolveAnim('Walk');
      sheet = def ? this.sheets.get(def.sheetName) : null;
    }
    if (!sheet || !def) return;

    const speedMult = Number(document.documentElement.style.getPropertyValue('--anim-mult') || '1');
    const tickMs = ((def.durations[this.frameIdx] || 10) * (1000 / 60)) / speedMult;
    this.elapsed += dt;
    if (this.elapsed >= tickMs) {
      this.elapsed -= tickMs;
      this.frameIdx += 1;
      if (this.frameIdx >= def.durations.length) {
        if (this.loopMode) {
          this.frameIdx = 0;
        } else {
          this.currentAnim = 'Idle';
          this.loopMode = true;
          this.frameIdx = 0;
        }
      }
    }

    const rows = Math.max(1, Math.round(sheet.height / def.h));
    const row = rows >= 8 ? this.dirRow : 0;
    const cols = Math.max(1, Math.round(sheet.width / def.w));
    const col = this.frameIdx % cols;

    const drawKey = `${this.speciesId}_${this.shiny}_${def.sheetName}_${row}_${col}`;
    if (this.lastDrawKey === drawKey) return;
    this.lastDrawKey = drawKey;

    ctx.clearRect(0, 0, cw, ch);
    ctx.imageSmoothingEnabled = false;

    const refDef = this.resolveAnim('Idle') || def;
    const maxScale = Math.min(cw / refDef.w, ch / refDef.h, (cw * 1.25) / def.w, (ch * 1.25) / def.h);
    const scale = Math.min(this.scaleMult, maxScale);
    const idleH = refDef.h * scale;
    const dw = Math.round(def.w * scale);
    const dh = Math.round(def.h * scale);
    const dx = Math.round((cw - dw) / 2);
    const dy = Math.round(ch - idleH - (dh - idleH) / 2);

    ctx.drawImage(sheet, col * def.w, row * def.h, def.w, def.h, dx, dy, dw, dh);
  }
}

PMDSpritePlayer.xmlCache = new Map();
