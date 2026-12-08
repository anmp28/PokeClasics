const ANIM_CACHE_KEY = 'pokeclasics_pmd_anim_v1';

const DIR_TO_ROW = {
  S: 0,
  SE: 1,
  E: 2,
  NE: 3,
  N: 4,
  NW: 5,
  W: 6,
  SW: 7
};

export class OverworldSpriteBank {
  constructor(dataMgr) {
    this.data = dataMgr;
    this.xmlCache = new Map();
    this.xmlPending = new Map();
    this.sheetCache = new Map();
    this.sheetPending = new Map();
    this.fallbackCache = new Map();
    this.loadPersistentAnimCache();
  }

  loadPersistentAnimCache() {
    try {
      const raw = localStorage.getItem(ANIM_CACHE_KEY);
      if (!raw) return;
      const obj = JSON.parse(raw);
      if (obj && typeof obj === 'object') {
        for (const [k, v] of Object.entries(obj)) {
          if (v && typeof v === 'object') this.xmlCache.set(k, v);
        }
      }
    } catch (e) {}
  }

  savePersistentAnimCache() {
    try {
      const entries = Array.from(this.xmlCache.entries()).filter(([, v]) => v).slice(-70);
      localStorage.setItem(ANIM_CACHE_KEY, JSON.stringify(Object.fromEntries(entries)));
    } catch (e) {}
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
        const w = Number(node.querySelector('FrameWidth')?.textContent || 32);
        const h = Number(node.querySelector('FrameHeight')?.textContent || 32);
        const durations = Array.from(node.querySelectorAll('Durations > Duration')).map(d => Number(d.textContent || 8));
        map[name] = { name, w, h, durations: durations.length ? durations : [8] };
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

  ensurePokemon(speciesId, shiny = false) {
    const key = `${speciesId}_${shiny ? 's' : 'n'}`;
    if (this.xmlCache.has(key) || this.xmlPending.has(key)) return;

    const p = (async () => {
      const primaryBase = this.data.getSpriteCollabBase(speciesId, shiny);
      const normalBase = this.data.getSpriteCollabBase(speciesId, false);
      let activeBase = primaryBase;
      let parsed = null;
      try {
        let res = await fetch(`${primaryBase}/AnimData.xml`);
        if (!res.ok && shiny) {
          activeBase = normalBase;
          res = await fetch(`${normalBase}/AnimData.xml`);
        }
        if (res.ok) {
          parsed = this.parseAnimXML(await res.text());
          parsed._base = activeBase;
        }
      } catch (e) {}

      this.xmlCache.set(key, parsed);
      if (parsed) {
        this.savePersistentAnimCache();
        this.loadSheet(activeBase, parsed, 'Walk');
        this.loadSheet(activeBase, parsed, 'Idle');
      } else {
        this.loadFallback(speciesId, shiny);
      }
    })();
    this.xmlPending.set(key, p);
  }

  resolveAnim(parsed, animName) {
    if (!parsed) return null;
    if (parsed[animName] && !parsed[animName].copyOf) return parsed[animName];
    if (parsed.Walk && !parsed.Walk.copyOf) return parsed.Walk;
    if (parsed.Idle && !parsed.Idle.copyOf) return parsed.Idle;
    return Object.entries(parsed).find(([k, v]) => k !== '_base' && v && !v.copyOf)?.[1] || null;
  }

  loadSheet(base, parsed, animName) {
    const def = this.resolveAnim(parsed, animName);
    if (!def) return null;
    const sheetKey = `${base}/${def.sheetName || animName}`;
    if (this.sheetCache.has(sheetKey)) return this.sheetCache.get(sheetKey);
    if (this.sheetPending.has(sheetKey)) return null;

    const prom = new Promise((resolve) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.referrerPolicy = 'no-referrer';
      img.src = `${base}/${def.sheetName || animName}-Anim.png`;
      img.onload = () => {
        this.sheetCache.set(sheetKey, img);
        resolve(img);
      };
      img.onerror = () => {
        this.sheetCache.set(sheetKey, null);
        resolve(null);
      };
    });
    this.sheetPending.set(sheetKey, prom);
    return null;
  }

  loadFallback(speciesId, shiny) {
    const fbKey = `${speciesId}_${shiny ? 's' : 'n'}`;
    if (this.fallbackCache.has(fbKey)) return this.fallbackCache.get(fbKey);
    this.fallbackCache.set(fbKey, null);
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.referrerPolicy = 'no-referrer';
    img.src = this.data.getFallbackSpriteUrl(speciesId, false, shiny);
    img.onload = () => {
      this.fallbackCache.set(fbKey, img);
    };
    return null;
  }

  drawPokemon(ctx, speciesId, cx, cy, opts = {}) {
    const {
      dir = 'S',
      moving = false,
      sprinting = false,
      shiny = false,
      timeMs = 0,
      scale = 1.35
    } = opts;

    this.ensurePokemon(speciesId, shiny);
    const key = `${speciesId}_${shiny ? 's' : 'n'}`;
    const parsed = this.xmlCache.get(key);

    // Shadow under sprite
    ctx.fillStyle = 'rgba(5, 10, 22, 0.36)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 12 * (scale / 1.35), 5 * (scale / 1.35), 0, 0, Math.PI * 2);
    ctx.fill();

    if (parsed && parsed._base) {
      const wantAnim = moving ? 'Walk' : 'Idle';
      let def = this.resolveAnim(parsed, wantAnim);
      let sheet = def ? this.loadSheet(parsed._base, parsed, wantAnim) : null;
      if (!sheet && wantAnim !== 'Walk') {
        def = this.resolveAnim(parsed, 'Walk');
        sheet = def ? this.loadSheet(parsed._base, parsed, 'Walk') : null;
      }
      if (!sheet && wantAnim !== 'Idle') {
        def = this.resolveAnim(parsed, 'Idle');
        sheet = def ? this.loadSheet(parsed._base, parsed, 'Idle') : null;
      }

      if (sheet && def) {
        const rows = Math.max(1, Math.round(sheet.height / def.h));
        const row = rows >= 8 ? (DIR_TO_ROW[dir] ?? 0) : 0;
        const cols = Math.max(1, Math.round(sheet.width / def.w));
        const durations = def.durations || [8];
        const totalTicks = durations.reduce((acc, d) => acc + Math.max(1, d), 0);
        const speedFactor = sprinting ? 1.7 : (moving ? 1.15 : 0.85);
        const tickPos = ((timeMs * 0.06 * speedFactor) % Math.max(1, totalTicks));

        let acc = 0;
        let frameIdx = 0;
        for (let i = 0; i < durations.length; i++) {
          acc += Math.max(1, durations[i]);
          if (tickPos < acc) {
            frameIdx = i;
            break;
          }
        }
        const col = frameIdx % cols;
        const dw = Math.round(def.w * scale);
        const dh = Math.round(def.h * scale);

        ctx.save();
        ctx.imageSmoothingEnabled = false;
        if (rows < 8 && (dir === 'E' || dir === 'NE' || dir === 'SE')) {
          ctx.translate(Math.round(cx), Math.round(cy + 6));
          ctx.scale(-1, 1);
          ctx.drawImage(sheet, col * def.w, row * def.h, def.w, def.h, -Math.round(dw / 2), -dh, dw, dh);
        } else {
          ctx.drawImage(
            sheet,
            col * def.w,
            row * def.h,
            def.w,
            def.h,
            Math.round(cx - dw / 2),
            Math.round(cy + 6 - dh),
            dw,
            dh
          );
        }
        ctx.restore();
        return;
      }
    }

    const fbImg = this.loadFallback(speciesId, shiny);
    if (fbImg) {
      const bob = moving ? Math.abs(Math.sin(timeMs * 0.015)) * 4 : Math.sin(timeMs * 0.005) * 1.5;
      const size = Math.round(38 * (scale / 1.35));
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(fbImg, Math.round(cx - size / 2), Math.round(cy + 6 - size - bob), size, size);
      ctx.restore();
      return;
    }

    // Minimal crisp fallback orb while sprite fetches
    const bob = Math.sin(timeMs * 0.008) * 2;
    ctx.fillStyle = shiny ? '#facc15' : '#ef4444';
    ctx.fillRect(Math.round(cx - 7), Math.round(cy - 14 - bob), 14, 7);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(Math.round(cx - 7), Math.round(cy - 7 - bob), 14, 7);
    ctx.fillStyle = '#070b14';
    ctx.fillRect(Math.round(cx - 7), Math.round(cy - 8 - bob), 14, 2);
  }
}

export function drawTrainerOverworldSprite(ctx, cx, cy, opts = {}) {
  const { dir = 'S', moving = false, sprinting = false, timeMs = 0, palette = null } = opts;
  const pal = palette || {
    hat: '#dc2626',
    hatTrim: '#f8fafc',
    hair: '#1e293b',
    skin: '#f3c6a5',
    shirt: '#2563eb',
    pants: '#1e3a8a',
    shoes: '#0f172a'
  };

  const stride = moving ? Math.sin(timeMs * (sprinting ? 0.024 : 0.014)) : 0;
  const bob = moving ? Math.abs(stride) * 2.5 : 0;
  const x = Math.round(cx - 12);
  const y = Math.round(cy - 30 - bob);

  // Shadow
  ctx.fillStyle = 'rgba(5, 10, 22, 0.38)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 3, 10, 4, 0, 0, Math.PI * 2);
  ctx.fill();

  // Legs
  const leftLegOff = Math.round(stride * 3);
  const rightLegOff = Math.round(-stride * 3);
  ctx.fillStyle = pal.pants;
  ctx.fillRect(x + 6, y + 22 + Math.max(0, leftLegOff), 5, 6);
  ctx.fillRect(x + 13, y + 22 + Math.max(0, rightLegOff), 5, 6);
  ctx.fillStyle = pal.shoes;
  ctx.fillRect(x + 6, y + 27 + Math.max(0, leftLegOff), 5, 3);
  ctx.fillRect(x + 13, y + 27 + Math.max(0, rightLegOff), 5, 3);

  // Backpack when facing North or sides
  if (dir === 'N' || dir === 'NE' || dir === 'NW') {
    ctx.fillStyle = '#92400e';
    ctx.fillRect(x + 5, y + 13, 14, 9);
  }

  // Jacket / torso
  ctx.fillStyle = pal.shirt;
  ctx.fillRect(x + 5, y + 13, 14, 10);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(x + 10, y + 14, 4, 8);

  // Arms
  ctx.fillStyle = pal.shirt;
  ctx.fillRect(x + 2, y + 13 + Math.round(-stride * 2), 3, 7);
  ctx.fillRect(x + 19, y + 13 + Math.round(stride * 2), 3, 7);
  ctx.fillStyle = pal.skin;
  ctx.fillRect(x + 2, y + 20 + Math.round(-stride * 2), 3, 2);
  ctx.fillRect(x + 19, y + 20 + Math.round(stride * 2), 3, 2);

  // Head
  ctx.fillStyle = pal.skin;
  ctx.fillRect(x + 6, y + 5, 12, 8);
  ctx.fillStyle = pal.hair;
  if (dir === 'N') {
    ctx.fillRect(x + 6, y + 5, 12, 8);
  } else {
    ctx.fillRect(x + 6, y + 5, 12, 2);
    ctx.fillStyle = '#0f172a';
    if (dir === 'W' || dir === 'NW' || dir === 'SW') {
      ctx.fillRect(x + 8, y + 9, 2, 3);
    } else if (dir === 'E' || dir === 'NE' || dir === 'SE') {
      ctx.fillRect(x + 14, y + 9, 2, 3);
    } else {
      ctx.fillRect(x + 8, y + 9, 2, 3);
      ctx.fillRect(x + 14, y + 9, 2, 3);
    }
  }

  // Classic Retro Cap
  ctx.fillStyle = pal.hat;
  ctx.fillRect(x + 5, y + 1, 14, 5);
  ctx.fillStyle = pal.hatTrim;
  ctx.fillRect(x + 9, y + 2, 6, 2);
  if (dir !== 'N') {
    ctx.fillStyle = pal.hat;
    const visorX = dir === 'W' ? x + 3 : (dir === 'E' ? x + 13 : x + 6);
    const visorW = dir === 'W' || dir === 'E' ? 8 : 12;
    ctx.fillRect(visorX, y + 5, visorW, 2);
  }
}
