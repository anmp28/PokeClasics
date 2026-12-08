import {
  WORLD_COLS,
  WORLD_ROWS,
  TILE_SIZE,
  WT,
  SOLID_TILES,
  ENCOUNTER_TILES,
  WORLD_ZONES,
  WORLD_HEALS,
  WORLD_CHESTS,
  WORLD_NPCS,
  buildWorldTileGrid,
  getZoneAtTile
} from '../data/worldMap.js';
import { OverworldSpriteBank, drawTrainerOverworldSprite } from '../render/overworldSprites.js';

export class OpenWorldEngine {
  constructor(dataMgr, sound, callbacks = {}) {
    this.data = dataMgr;
    this.sound = sound;
    this.callbacks = callbacks;
    this.spriteBank = new OverworldSpriteBank(dataMgr);

    this.grid = buildWorldTileGrid();
    this.canvas = document.getElementById('worldCanvas');
    this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
    this.miniCanvas = document.getElementById('worldMiniCanvas');
    this.miniCtx = this.miniCanvas ? this.miniCanvas.getContext('2d') : null;

    const wState = this.data.ensureWorldState();
    this.player = {
      x: (wState.tx || 10) * TILE_SIZE + 16,
      y: (wState.ty || 40) * TILE_SIZE + 16,
      dir: wState.dir || 'S',
      moving: false,
      sprinting: false
    };

    this.trail = [];
    for (let i = 0; i < 18; i++) {
      this.trail.push({ x: this.player.x, y: this.player.y + 18, dir: 'S' });
    }

    this.wildEntities = [];
    this.ambientParticles = [];
    this.keys = new Set();
    this.touchVec = { x: 0, y: 0 };
    this.sprintToggle = false;
    this.running = false;
    this.paused = false;
    this.rafId = null;
    this.lastTs = 0;
    this.lastStepDist = 0;
    this.saveTimer = 0;
    this.currentZoneId = '';
    this.zoneBannerTimer = null;
    this.dialogState = null;

    this.initWildRoamers();
    this.initAmbientParticles();
    this.bindInputs();
  }

  initWildRoamers() {
    this.wildEntities = [];
    const shinyRate = this.data.meta.activeMods?.shinyLuck ? 0.35 : 0.08;
    for (const zone of WORLD_ZONES) {
      if (zone.id === 'paleta' || zone.id === 'plateada') continue;
      const count = zone.id === 'cumbre' || zone.id === 'central' ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const spot = this.findWalkableEncounterSpot(zone);
        if (!spot) continue;
        const speciesId = zone.wildPool[Math.floor(Math.random() * zone.wildPool.length)];
        const lv = zone.levelRange[0] + Math.floor(Math.random() * (zone.levelRange[1] - zone.levelRange[0] + 1));
        this.wildEntities.push({
          uid: `${zone.id}_${i}_${Math.random().toString(36).slice(2, 6)}`,
          zoneId: zone.id,
          speciesId,
          level: lv,
          shiny: Math.random() < shinyRate,
          x: spot.tx * TILE_SIZE + 16,
          y: spot.ty * TILE_SIZE + 16,
          homeX: spot.tx * TILE_SIZE + 16,
          homeY: spot.ty * TILE_SIZE + 16,
          dir: 'S',
          vx: 0,
          vy: 0,
          thinkTimer: 0.4 + Math.random() * 1.4,
          cooldown: 0
        });
      }
    }
  }

  findWalkableEncounterSpot(zone) {
    const candidates = [];
    for (let y = zone.bounds.y1 + 1; y < zone.bounds.y2; y++) {
      for (let x = zone.bounds.x1 + 1; x < zone.bounds.x2; x++) {
        if (ENCOUNTER_TILES.has(this.grid[y][x])) {
          candidates.push({ tx: x, ty: y });
        }
      }
    }
    if (candidates.length === 0) {
      for (let y = zone.bounds.y1 + 2; y < zone.bounds.y2 - 1; y++) {
        for (let x = zone.bounds.x1 + 2; x < zone.bounds.x2 - 1; x++) {
          if (!SOLID_TILES.has(this.grid[y][x])) candidates.push({ tx: x, ty: y });
        }
      }
    }
    return candidates.length ? candidates[Math.floor(Math.random() * candidates.length)] : null;
  }

  initAmbientParticles() {
    this.ambientParticles = [];
    for (let i = 0; i < 42; i++) {
      this.ambientParticles.push({
        x: Math.random() * 960,
        y: Math.random() * 540,
        vx: -14 + Math.random() * 28,
        vy: 18 + Math.random() * 26,
        size: 2 + Math.floor(Math.random() * 2),
        alpha: 0.35 + Math.random() * 0.5
      });
    }
  }

  bindInputs() {
    window.addEventListener('keydown', (e) => {
      if (!this.running || this.paused) return;
      const activeTag = document.activeElement?.tagName;
      if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
      if (document.querySelector('.modal-backdrop.open')) return;

      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'w', 'a', 's', 'd', 'shift'].includes(k)) {
        if (k.startsWith('arrow')) e.preventDefault();
        this.keys.add(k);
      } else if (k === 'e' || k === ' ' || k === 'enter') {
        e.preventDefault();
        this.interact();
      } else if (k === 'm') {
        e.preventDefault();
        if (this.callbacks.onOpenFastTravel) this.callbacks.onOpenFastTravel();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });

    window.addEventListener('blur', () => {
      this.keys.clear();
      this.touchVec = { x: 0, y: 0 };
    });

    // Touch D-Pad
    const dpadBtns = document.querySelectorAll('[data-wdir]');
    dpadBtns.forEach(btn => {
      const applyDir = (down) => {
        const d = btn.dataset.wdir;
        if (!down) {
          this.touchVec = { x: 0, y: 0 };
          btn.classList.remove('active');
          return;
        }
        btn.classList.add('active');
        if (d === 'N') this.touchVec = { x: 0, y: -1 };
        else if (d === 'S') this.touchVec = { x: 0, y: 1 };
        else if (d === 'W') this.touchVec = { x: -1, y: 0 };
        else if (d === 'E') this.touchVec = { x: 1, y: 0 };
      };
      btn.addEventListener('pointerdown', (e) => { e.preventDefault(); applyDir(true); });
      btn.addEventListener('pointerup', () => applyDir(false));
      btn.addEventListener('pointercancel', () => applyDir(false));
      btn.addEventListener('pointerleave', () => applyDir(false));
    });

    const btnInteract = document.getElementById('btnWorldActionA');
    if (btnInteract) {
      btnInteract.addEventListener('click', () => {
        this.interact();
      });
    }

    const btnSprint = document.getElementById('btnWorldActionB');
    if (btnSprint) {
      btnSprint.addEventListener('click', () => {
        this.sprintToggle = !this.sprintToggle;
        btnSprint.classList.toggle('active', this.sprintToggle);
        btnSprint.textContent = this.sprintToggle ? 'B · CORRER ON' : 'B · CORRER';
        this.sound.playClick();
      });
    }
  }

  start() {
    this.running = true;
    this.paused = false;
    this.keys.clear();
    this.touchVec = { x: 0, y: 0 };
    this.syncZone(true);
    this.syncWorldHud();
    if (!this.rafId) {
      this.lastTs = performance.now();
      const loop = (ts) => {
        if (!this.running) {
          this.rafId = null;
          return;
        }
        const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
        this.lastTs = ts;
        if (!this.paused && !document.hidden && !document.querySelector('.modal-backdrop.open')) {
          this.update(dt, ts);
          this.render(ts);
        }
        this.rafId = requestAnimationFrame(loop);
      };
      this.rafId = requestAnimationFrame(loop);
    }
  }

  stop() {
    this.running = false;
    this.keys.clear();
    this.touchVec = { x: 0, y: 0 };
    this.persistPosition();
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  persistPosition() {
    const w = this.data.ensureWorldState();
    w.tx = Math.max(1, Math.min(WORLD_COLS - 2, Math.floor(this.player.x / TILE_SIZE)));
    w.ty = Math.max(1, Math.min(WORLD_ROWS - 2, Math.floor(this.player.y / TILE_SIZE)));
    w.dir = this.player.dir;
    this.data.saveMeta();
  }

  teleportToZone(zoneId) {
    const zone = WORLD_ZONES.find(z => z.id === zoneId);
    if (!zone) return;
    this.player.x = zone.spawnPoint.tx * TILE_SIZE + 16;
    this.player.y = zone.spawnPoint.ty * TILE_SIZE + 16;
    this.player.dir = 'S';
    this.trail = this.trail.map(() => ({ x: this.player.x, y: this.player.y + 16, dir: 'S' }));
    this.persistPosition();
    this.syncZone(true);
    this.sound.playSceneTransition('wipe');
  }

  recoverAtPaleta() {
    this.teleportToZone('paleta');
    this.player.x = 6 * TILE_SIZE + 16;
    this.player.y = 40 * TILE_SIZE + 16;
    this.persistPosition();
  }

  syncWorldHud() {
    const w = this.data.ensureWorldState();
    const zone = getZoneAtTile(Math.floor(this.player.x / TILE_SIZE), Math.floor(this.player.y / TILE_SIZE));
    const titleEl = document.getElementById('worldZoneName');
    const subEl = document.getElementById('worldZoneSub');
    if (titleEl && zone) titleEl.textContent = zone.name;
    if (subEl && zone) subEl.textContent = `${zone.subtitle} · Nv.${zone.levelRange[0]}-${zone.levelRange[1]}`;

    const leadBtn = document.getElementById('btnWorldToggleLead');
    if (leadBtn) {
      const lead = this.data.playerTeam[0];
      const sp = lead ? this.data.getPokemonById(lead.speciesId) : null;
      leadBtn.textContent = w.companionLead
        ? `Forma: ${sp?.name || 'Compañero'} (PMD)`
        : 'Forma: Entrenador';
    }

    const chestsLabel = document.getElementById('worldProgressTag');
    if (chestsLabel) {
      chestsLabel.textContent = `Zonas ${w.discoveredZones.length}/${WORLD_ZONES.length} · Cofres ${w.openedChests.length}/${WORLD_CHESTS.length}`;
    }
  }

  syncZone(showBanner = false) {
    const tx = Math.floor(this.player.x / TILE_SIZE);
    const ty = Math.floor(this.player.y / TILE_SIZE);
    const zone = getZoneAtTile(tx, ty);
    if (!zone) return;
    if (zone.id !== this.currentZoneId) {
      this.currentZoneId = zone.id;
      const isNew = this.data.discoverWorldZone(zone.id);
      this.syncWorldHud();
      if (showBanner || isNew) {
        const banner = document.getElementById('worldZoneBanner');
        if (banner) {
          banner.textContent = isNew ? `¡Nueva Zona Descubierta! ${zone.name}` : `${zone.name} — ${zone.subtitle}`;
          banner.classList.add('show');
          clearTimeout(this.zoneBannerTimer);
          this.zoneBannerTimer = setTimeout(() => banner.classList.remove('show'), 2500);
        }
      }
    }
  }

  isWalkablePixel(px, py) {
    const margin = 9;
    const checks = [
      [px - margin, py - 4],
      [px + margin, py - 4],
      [px - margin, py + 9],
      [px + margin, py + 9]
    ];
    for (const [cx, cy] of checks) {
      const tx = Math.floor(cx / TILE_SIZE);
      const ty = Math.floor(cy / TILE_SIZE);
      if (tx < 0 || ty < 0 || tx >= WORLD_COLS || ty >= WORLD_ROWS) return false;
      if (SOLID_TILES.has(this.grid[ty][tx])) return false;
    }
    return true;
  }

  getInputVector() {
    let dx = this.touchVec.x;
    let dy = this.touchVec.y;
    if (this.keys.has('a') || this.keys.has('arrowleft')) dx -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) dx += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) dy -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) dy += 1;
    dx = Math.max(-1, Math.min(1, dx));
    dy = Math.max(-1, Math.min(1, dy));
    if (dx !== 0 && dy !== 0) {
      const inv = 1 / Math.SQRT2;
      dx *= inv;
      dy *= inv;
    }
    return { dx, dy };
  }

  vecToDir(dx, dy) {
    if (Math.abs(dx) < 0.15 && Math.abs(dy) < 0.15) return this.player.dir;
    if (Math.abs(dx) > 0.35 && Math.abs(dy) > 0.35) {
      if (dy < 0 && dx > 0) return 'NE';
      if (dy < 0 && dx < 0) return 'NW';
      if (dy > 0 && dx > 0) return 'SE';
      return 'SW';
    }
    if (Math.abs(dx) >= Math.abs(dy)) return dx > 0 ? 'E' : 'W';
    return dy > 0 ? 'S' : 'N';
  }

  update(dt, timeMs) {
    if (this.dialogState) {
      this.updateWildRoamers(dt);
      return;
    }

    const { dx, dy } = this.getInputVector();
    const moving = Math.hypot(dx, dy) > 0.05;
    const sprinting = this.sprintToggle || this.keys.has('shift');
    this.player.moving = moving;
    this.player.sprinting = sprinting;

    if (moving) {
      this.player.dir = this.vecToDir(dx, dy);
      const speed = sprinting ? 215 : 128;
      const nx = this.player.x + dx * speed * dt;
      const ny = this.player.y + dy * speed * dt;

      let movedDist = 0;
      if (this.isWalkablePixel(nx, this.player.y)) {
        movedDist += Math.abs(nx - this.player.x);
        this.player.x = nx;
      }
      if (this.isWalkablePixel(this.player.x, ny)) {
        movedDist += Math.abs(ny - this.player.y);
        this.player.y = ny;
      }

      if (movedDist > 0.1) {
        this.trail.unshift({ x: this.player.x, y: this.player.y, dir: this.player.dir });
        if (this.trail.length > 22) this.trail.pop();
        this.lastStepDist += movedDist;

        const tx = Math.floor(this.player.x / TILE_SIZE);
        const ty = Math.floor(this.player.y / TILE_SIZE);
        const tile = this.grid[ty]?.[tx];
        if (this.lastStepDist >= 34) {
          this.lastStepDist = 0;
          if (ENCOUNTER_TILES.has(tile) && Math.random() < 0.11) {
            this.triggerGrassEncounter(tile);
            return;
          }
        }
      }
      this.syncZone(false);
    }

    this.saveTimer += dt;
    if (this.saveTimer >= 2.5) {
      this.saveTimer = 0;
      this.persistPosition();
    }

    this.updateWildRoamers(dt, timeMs);
    this.updateAmbientParticles(dt);
    this.updatePromptHint();
  }

  updateWildRoamers(dt) {
    for (const w of this.wildEntities) {
      if (w.cooldown > 0) w.cooldown = Math.max(0, w.cooldown - dt);
      w.thinkTimer -= dt;
      if (w.thinkTimer <= 0) {
        w.thinkTimer = 1.0 + Math.random() * 1.8;
        if (Math.random() < 0.45) {
          w.vx = 0;
          w.vy = 0;
        } else {
          const ang = Math.random() * Math.PI * 2;
          w.vx = Math.cos(ang) * 34;
          w.vy = Math.sin(ang) * 34;
        }
      }

      if (w.vx !== 0 || w.vy !== 0) {
        const nx = w.x + w.vx * dt;
        const ny = w.y + w.vy * dt;
        const distHome = Math.hypot(nx - w.homeX, ny - w.homeY);
        if (distHome < 95 && this.isWalkablePixel(nx, ny)) {
          w.x = nx;
          w.y = ny;
          w.dir = Math.abs(w.vx) >= Math.abs(w.vy) ? (w.vx > 0 ? 'E' : 'W') : (w.vy > 0 ? 'S' : 'N');
        } else {
          w.vx = -w.vx * 0.5;
          w.vy = -w.vy * 0.5;
        }
      }

      if (!this.dialogState && w.cooldown <= 0) {
        const distPlayer = Math.hypot(this.player.x - w.x, this.player.y - w.y);
        if (distPlayer < 24) {
          w.cooldown = 4.0;
          const zone = WORLD_ZONES.find(z => z.id === w.zoneId) || WORLD_ZONES[0];
          this.paused = true;
          this.sound.playConfirm();
          if (this.callbacks.onWildEncounter) {
            this.callbacks.onWildEncounter({
              speciesId: w.speciesId,
              level: w.level,
              shiny: w.shiny,
              arena: zone.arena,
              zoneName: zone.name
            });
          }
          return;
        }
      }
    }
  }

  updateAmbientParticles(dt) {
    if (this.data.settings?.fxEnabled === false) return;
    for (const p of this.ambientParticles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y > 540) { p.y = -4; p.x = Math.random() * 960; }
      if (p.x < 0) p.x = 960;
      if (p.x > 960) p.x = 0;
    }
  }

  triggerGrassEncounter() {
    const tx = Math.floor(this.player.x / TILE_SIZE);
    const ty = Math.floor(this.player.y / TILE_SIZE);
    const zone = getZoneAtTile(tx, ty);
    if (!zone) return;
    const speciesId = zone.wildPool[Math.floor(Math.random() * zone.wildPool.length)];
    const lv = zone.levelRange[0] + Math.floor(Math.random() * (zone.levelRange[1] - zone.levelRange[0] + 1));
    const shinyRate = this.data.meta.activeMods?.shinyLuck ? 0.35 : 0.08;
    this.paused = true;
    this.sound.playSceneTransition('flash');
    if (this.callbacks.onWildEncounter) {
      this.callbacks.onWildEncounter({
        speciesId,
        level: lv,
        shiny: Math.random() < shinyRate,
        arena: zone.arena,
        zoneName: zone.name
      });
    }
  }

  findNearbyInteractive() {
    const px = this.player.x;
    const py = this.player.y;
    const maxDist = 42;

    for (const h of WORLD_HEALS) {
      const hx = h.tx * TILE_SIZE + 16;
      const hy = h.ty * TILE_SIZE + 16;
      if (Math.hypot(px - hx, py - hy) <= maxDist) {
        return { kind: 'heal', target: h };
      }
    }
    const opened = this.data.ensureWorldState().openedChests;
    for (const c of WORLD_CHESTS) {
      if (opened.includes(c.id)) continue;
      const cx = c.tx * TILE_SIZE + 16;
      const cy = c.ty * TILE_SIZE + 16;
      if (Math.hypot(px - cx, py - cy) <= maxDist) {
        return { kind: 'chest', target: c };
      }
    }
    for (const n of WORLD_NPCS) {
      const nx = n.tx * TILE_SIZE + 16;
      const ny = n.ty * TILE_SIZE + 16;
      if (Math.hypot(px - nx, py - ny) <= maxDist + 4) {
        return { kind: 'npc', target: n };
      }
    }
    return null;
  }

  updatePromptHint() {
    const hint = document.getElementById('worldInteractHint');
    if (!hint) return;
    const near = this.findNearbyInteractive();
    if (!near) {
      hint.textContent = 'WASD / Flechas · Shift: Correr · E: Interactuar · M: Mapa';
      return;
    }
    if (near.kind === 'heal') hint.textContent = `[E / Botón A] Curar equipo y guardar en ${near.target.label}`;
    else if (near.kind === 'chest') hint.textContent = '[E / Botón A] Abrir cofre oculto';
    else hint.textContent = `[E / Botón A] Hablar con ${near.target.name}`;
  }

  interact() {
    if (this.dialogState) {
      this.closeDialog();
      return;
    }
    const near = this.findNearbyInteractive();
    if (!near) return;

    if (near.kind === 'heal') {
      this.sound.playHeal();
      this.data.playerTeam = this.data.playerTeam.map(m => {
        const clean = { ...m };
        delete clean.currentHp;
        delete clean.status;
        return clean;
      });
      this.data.saveTeam();
      this.persistPosition();
      this.showDialog(near.target.label, '¡Equipo curado al 100% PS y partida guardada en memoria local!');
      return;
    }

    if (near.kind === 'chest') {
      const c = near.target;
      if (this.data.markWorldChestOpened(c.id)) {
        c.grant(this.data);
        this.sound.playJackpot();
        this.syncWorldHud();
        if (this.callbacks.onInventoryChanged) this.callbacks.onInventoryChanged();
        this.showDialog('¡Cofre Encontrado!', c.label);
      }
      return;
    }

    if (near.kind === 'npc') {
      const n = near.target;
      if (n.bossId) {
        this.sound.playConfirm();
        this.showDialog(n.name, n.dialog, {
          actionLabel: '¡Combatir!',
          onAction: () => {
            this.paused = true;
            if (this.callbacks.onBossBattle) this.callbacks.onBossBattle(n);
          }
        });
        return;
      }

      if (n.questId) {
        const done = this.data.ensureWorldState().completedQuests.includes(n.questId);
        if (!done && n.grant) {
          this.data.markWorldQuestDone(n.questId);
          n.grant(this.data);
          this.sound.playStreak();
          if (this.callbacks.onInventoryChanged) this.callbacks.onInventoryChanged();
          this.showDialog(n.name, `${n.dialog}\n\nRecompensa recibida: ${n.rewardLabel}.`);
        } else {
          this.sound.playClick();
          this.showDialog(n.name, n.doneDialog || n.dialog);
        }
        return;
      }

      this.sound.playClick();
      this.showDialog(n.name, n.dialog);
    }
  }

  showDialog(speaker, text, opts = null) {
    this.dialogState = { speaker, text, opts };
    const box = document.getElementById('worldDialogBox');
    const spEl = document.getElementById('worldDialogSpeaker');
    const txtEl = document.getElementById('worldDialogText');
    const actBtn = document.getElementById('btnWorldDialogAction');
    if (spEl) spEl.textContent = speaker;
    if (txtEl) txtEl.textContent = text;
    if (actBtn) {
      if (opts && opts.actionLabel) {
        actBtn.style.display = 'inline-flex';
        actBtn.textContent = opts.actionLabel;
        actBtn.onclick = () => {
          const fn = opts.onAction;
          this.closeDialog();
          if (fn) fn();
        };
      } else {
        actBtn.style.display = 'none';
        actBtn.onclick = null;
      }
    }
    if (box) box.style.display = 'flex';
  }

  closeDialog() {
    this.dialogState = null;
    const box = document.getElementById('worldDialogBox');
    if (box) box.style.display = 'none';
  }

  render(timeMs) {
    const ctx = this.ctx;
    const canvas = this.canvas;
    if (!ctx || !canvas) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.imageSmoothingEnabled = false;

    const worldW = WORLD_COLS * TILE_SIZE;
    const worldH = WORLD_ROWS * TILE_SIZE;
    const camX = Math.max(0, Math.min(worldW - w, Math.round(this.player.x - w / 2)));
    const camY = Math.max(0, Math.min(worldH - h, Math.round(this.player.y - h / 2)));

    ctx.fillStyle = '#091926';
    ctx.fillRect(0, 0, w, h);

    const startCol = Math.max(0, Math.floor(camX / TILE_SIZE));
    const endCol = Math.min(WORLD_COLS - 1, Math.ceil((camX + w) / TILE_SIZE));
    const startRow = Math.max(0, Math.floor(camY / TILE_SIZE));
    const endRow = Math.min(WORLD_ROWS - 1, Math.ceil((camY + h) / TILE_SIZE));

    for (let r = startRow; r <= endRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        this.drawTile(ctx, this.grid[r][c], c * TILE_SIZE - camX, r * TILE_SIZE - camY, c, r, timeMs);
      }
    }

    // Healing pads
    for (const heal of WORLD_HEALS) {
      const sx = heal.tx * TILE_SIZE - camX;
      const sy = heal.ty * TILE_SIZE - camY;
      if (sx < -32 || sy < -32 || sx > w || sy > h) continue;
      const pulse = 0.65 + Math.sin(timeMs * 0.006) * 0.3;
      ctx.fillStyle = `rgba(34, 197, 94, ${pulse * 0.35})`;
      ctx.fillRect(sx + 2, sy + 2, 28, 28);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(sx + 12, sy + 6, 8, 20);
      ctx.fillRect(sx + 6, sy + 12, 20, 8);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx + 14, sy + 9, 4, 14);
      ctx.fillRect(sx + 9, sy + 14, 14, 4);
    }

    // Chests
    const openedSet = new Set(this.data.ensureWorldState().openedChests);
    for (const chest of WORLD_CHESTS) {
      const sx = chest.tx * TILE_SIZE - camX;
      const sy = chest.ty * TILE_SIZE - camY;
      if (sx < -32 || sy < -32 || sx > w || sy > h) continue;
      const isOpen = openedSet.has(chest.id);
      ctx.fillStyle = isOpen ? '#475569' : (chest.tier === 'legend' ? '#a855f7' : (chest.tier === 'gold' ? '#facc15' : '#b45309'));
      ctx.fillRect(sx + 5, sy + 8, 22, 18);
      ctx.strokeStyle = '#070b14';
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 5, sy + 8, 22, 18);
      ctx.fillStyle = isOpen ? '#1e293b' : '#fde047';
      ctx.fillRect(sx + 13, sy + 13, 6, 6);
    }

    // Collect Y-sorted actors
    const drawList = [];

    for (const n of WORLD_NPCS) {
      const nx = n.tx * TILE_SIZE + 16;
      const ny = n.ty * TILE_SIZE + 16;
      if (nx < camX - 48 || ny < camY - 48 || nx > camX + w + 48 || ny > camY + h + 48) continue;
      drawList.push({
        y: ny,
        draw: () => {
          if (n.kind === 'pokemon') {
            this.spriteBank.drawPokemon(ctx, n.speciesId, nx - camX, ny - camY, {
              dir: n.dir || 'S',
              shiny: !!n.shiny,
              timeMs,
              scale: 1.35
            });
          } else {
            drawTrainerOverworldSprite(ctx, nx - camX, ny - camY, {
              dir: n.dir || 'S',
              moving: false,
              timeMs,
              palette: n.palette
            });
            if (n.bossId) {
              const beaten = this.data.ensureWorldState().defeatedBosses.includes(n.bossId);
              ctx.fillStyle = beaten ? '#22c55e' : '#ef4444';
              ctx.fillRect(nx - camX - 7, ny - camY - 40, 14, 7);
              ctx.fillStyle = '#ffffff';
              ctx.font = 'bold 9px Pixelify Sans, monospace';
              ctx.textAlign = 'center';
              ctx.fillText(beaten ? 'OK' : 'VS', nx - camX, ny - camY - 34);
            }
          }
        }
      });
    }

    for (const wild of this.wildEntities) {
      if (wild.x < camX - 48 || wild.y < camY - 48 || wild.x > camX + w + 48 || wild.y > camY + h + 48) continue;
      drawList.push({
        y: wild.y,
        draw: () => {
          this.spriteBank.drawPokemon(ctx, wild.speciesId, wild.x - camX, wild.y - camY, {
            dir: wild.dir,
            moving: wild.vx !== 0 || wild.vy !== 0,
            shiny: wild.shiny,
            timeMs,
            scale: 1.25
          });
          if (wild.shiny) {
            ctx.fillStyle = '#facc15';
            ctx.fillRect(Math.round(wild.x - camX - 2), Math.round(wild.y - camY - 38 + Math.sin(timeMs * 0.01) * 3), 4, 4);
          }
        }
      });
    }

    const leadMember = this.data.playerTeam[0] || { speciesId: 1, shiny: false };
    const companionAsLead = Boolean(this.data.ensureWorldState().companionLead);

    if (companionAsLead) {
      drawList.push({
        y: this.player.y,
        draw: () => {
          this.spriteBank.drawPokemon(ctx, leadMember.speciesId, this.player.x - camX, this.player.y - camY, {
            dir: this.player.dir,
            moving: this.player.moving,
            sprinting: this.player.sprinting,
            shiny: !!leadMember.shiny,
            timeMs,
            scale: 1.5
          });
        }
      });
    } else {
      const followPos = this.trail[Math.min(11, this.trail.length - 1)] || { x: this.player.x, y: this.player.y + 18, dir: this.player.dir };
      drawList.push({
        y: followPos.y,
        draw: () => {
          this.spriteBank.drawPokemon(ctx, leadMember.speciesId, followPos.x - camX, followPos.y - camY, {
            dir: followPos.dir || this.player.dir,
            moving: this.player.moving,
            sprinting: this.player.sprinting,
            shiny: !!leadMember.shiny,
            timeMs,
            scale: 1.35
          });
        }
      });
      drawList.push({
        y: this.player.y,
        draw: () => {
          drawTrainerOverworldSprite(ctx, this.player.x - camX, this.player.y - camY, {
            dir: this.player.dir,
            moving: this.player.moving,
            sprinting: this.player.sprinting,
            timeMs
          });
        }
      });
    }

    drawList.sort((a, b) => a.y - b.y);
    for (const item of drawList) item.draw();

    // Ambient biome weather particles
    if (this.data.settings?.fxEnabled !== false) {
      const zone = getZoneAtTile(Math.floor(this.player.x / TILE_SIZE), Math.floor(this.player.y / TILE_SIZE));
      const pType = zone?.particles || 'leaves';
      ctx.fillStyle = pType === 'snow' ? '#f8fafc' : (pType === 'gold' ? '#fde047' : (pType === 'sparks' ? '#7dd3fc' : '#86efac'));
      for (const p of this.ambientParticles) {
        ctx.globalAlpha = p.alpha * 0.7;
        ctx.fillRect(Math.round((p.x / 960) * w), Math.round((p.y / 540) * h), p.size, p.size);
      }
      ctx.globalAlpha = 1;
    }

    this.renderMiniMap();
  }

  drawTile(ctx, tile, sx, sy, c, r, timeMs) {
    const s = TILE_SIZE;
    if (tile === WT.GRASS) {
      ctx.fillStyle = (c + r) % 2 === 0 ? '#2f8f46' : '#2a823f';
      ctx.fillRect(sx, sy, s, s);
      if ((c * 7 + r * 13) % 5 === 0) {
        ctx.fillStyle = '#4ade80';
        ctx.fillRect(sx + 8, sy + 12, 4, 4);
        ctx.fillRect(sx + 20, sy + 22, 4, 4);
      }
    } else if (tile === WT.PATH) {
      ctx.fillStyle = '#d6b376';
      ctx.fillRect(sx, sy, s, s);
      ctx.fillStyle = '#bfa065';
      if ((c + r) % 3 === 0) ctx.fillRect(sx + 6, sy + 8, 6, 4);
      if ((c * 3 + r) % 4 === 0) ctx.fillRect(sx + 18, sy + 20, 6, 4);
    } else if (tile === WT.TALL_GRASS) {
      ctx.fillStyle = '#1f6e34';
      ctx.fillRect(sx, sy, s, s);
      ctx.fillStyle = '#15803d';
      ctx.fillRect(sx + 2, sy + 6, 28, 22);
      ctx.fillStyle = '#4ade80';
      for (let gx = 4; gx < 28; gx += 8) {
        ctx.fillRect(sx + gx, sy + 6, 4, 10);
        ctx.fillRect(sx + gx + 2, sy + 16, 4, 10);
      }
    } else if (tile === WT.WATER) {
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(sx, sy, s, s);
      const shimmer = Math.sin(timeMs * 0.005 + c) > 0 ? 4 : 0;
      ctx.fillStyle = '#7dd3fc';
      ctx.fillRect(sx + 4 + shimmer, sy + 10, 10, 3);
      ctx.fillRect(sx + 16 - shimmer, sy + 22, 10, 3);
    } else if (tile === WT.BRIDGE) {
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(sx, sy, s, s);
      ctx.fillStyle = '#92400e';
      ctx.fillRect(sx, sy + 2, s, s - 4);
      ctx.fillStyle = '#b45309';
      for (let bx = 2; bx < s; bx += 8) ctx.fillRect(sx + bx, sy + 4, 6, s - 8);
    } else if (tile === WT.TREE) {
      ctx.fillStyle = '#247338';
      ctx.fillRect(sx, sy, s, s);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(sx + 12, sy + 20, 8, 10);
      ctx.fillStyle = '#14532d';
      ctx.fillRect(sx + 2, sy + 2, 28, 22);
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(sx + 6, sy + 5, 20, 14);
    } else if (tile === WT.WALL) {
      ctx.fillStyle = '#334155';
      ctx.fillRect(sx, sy, s, s);
      ctx.fillStyle = '#475569';
      ctx.fillRect(sx + 2, sy + 2, 28, 14);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx + 2, sy + 18, 28, 12);
    } else if (tile === WT.CAVE_FLOOR) {
      ctx.fillStyle = (c + r) % 2 === 0 ? '#2e294e' : '#262142';
      ctx.fillRect(sx, sy, s, s);
      if ((c * 5 + r * 3) % 7 === 0) {
        ctx.fillStyle = '#c084fc';
        ctx.fillRect(sx + 12, sy + 12, 6, 8);
      }
    } else if (tile === WT.SNOW) {
      ctx.fillStyle = (c + r) % 2 === 0 ? '#e2e8f0' : '#cbd5e1';
      ctx.fillRect(sx, sy, s, s);
      ctx.fillStyle = '#ffffff';
      if ((c + r) % 4 === 0) ctx.fillRect(sx + 10, sy + 14, 6, 4);
    } else if (tile === WT.SNOW_PINE) {
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(sx, sy, s, s);
      ctx.fillStyle = '#064e3b';
      ctx.fillRect(sx + 4, sy + 6, 24, 20);
      ctx.fillRect(sx + 8, sy + 1, 16, 8);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(sx + 6, sy + 6, 20, 4);
      const blink = Math.sin(timeMs * 0.006 + c + r) > 0;
      ctx.fillStyle = blink ? '#facc15' : '#ef4444';
      ctx.fillRect(sx + 9, sy + 14, 4, 4);
      ctx.fillRect(sx + 18, sy + 19, 4, 4);
    } else if (tile === WT.ICE_GRASS) {
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(sx, sy, s, s);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(sx + 4, sy + 8, 6, 12);
      ctx.fillRect(sx + 13, sy + 6, 6, 14);
      ctx.fillRect(sx + 22, sy + 9, 6, 11);
    } else if (tile === WT.PLAZA) {
      ctx.fillStyle = (c + r) % 2 === 0 ? '#94a3b8' : '#64748b';
      ctx.fillRect(sx, sy, s, s);
      ctx.fillStyle = 'rgba(255,255,255,0.12)';
      ctx.fillRect(sx + 2, sy + 2, s - 4, 2);
    } else if (tile === WT.ELECTRIC_FLOOR) {
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(sx, sy, s, s);
      ctx.fillStyle = '#334155';
      ctx.fillRect(sx + 2, sy + 2, 28, 28);
      if ((c + r) % 3 === 0) {
        ctx.fillStyle = '#facc15';
        ctx.fillRect(sx + 13, sy + 13, 6, 6);
      }
    }
  }

  renderMiniMap() {
    const ctx = this.miniCtx;
    const canvas = this.miniCanvas;
    if (!ctx || !canvas) return;
    const cw = canvas.width;
    const ch = canvas.height;
    const sx = cw / WORLD_COLS;
    const sy = ch / WORLD_ROWS;

    ctx.fillStyle = '#070d24';
    ctx.fillRect(0, 0, cw, ch);

    for (let r = 0; r < WORLD_ROWS; r++) {
      for (let c = 0; c < WORLD_COLS; c++) {
        const t = this.grid[r][c];
        if (t === WT.WATER) ctx.fillStyle = '#0284c7';
        else if (t === WT.PATH || t === WT.BRIDGE) ctx.fillStyle = '#e5c07b';
        else if (t === WT.SNOW || t === WT.ICE_GRASS) ctx.fillStyle = '#e2e8f0';
        else if (t === WT.SNOW_PINE) ctx.fillStyle = '#14532d';
        else if (t === WT.TREE || t === WT.WALL) ctx.fillStyle = '#0f291e';
        else if (t === WT.CAVE_FLOOR) ctx.fillStyle = '#581c87';
        else if (t === WT.ELECTRIC_FLOOR) ctx.fillStyle = '#334155';
        else if (t === WT.PLAZA) ctx.fillStyle = '#94a3b8';
        else ctx.fillStyle = '#22c55e';
        ctx.fillRect(Math.floor(c * sx), Math.floor(r * sy), Math.ceil(sx), Math.ceil(sy));
      }
    }

    // Heals (green dots)
    ctx.fillStyle = '#4ade80';
    for (const h of WORLD_HEALS) {
      ctx.fillRect(Math.round(h.tx * sx) - 1, Math.round(h.ty * sy) - 1, 3, 3);
    }

    // Unopened chests (gold dots)
    const opened = new Set(this.data.ensureWorldState().openedChests);
    ctx.fillStyle = '#facc15';
    for (const chst of WORLD_CHESTS) {
      if (opened.has(chst.id)) continue;
      ctx.fillRect(Math.round(chst.tx * sx) - 1, Math.round(chst.ty * sy) - 1, 3, 3);
    }

    // Player marker
    const px = Math.round((this.player.x / TILE_SIZE) * sx);
    const py = Math.round((this.player.y / TILE_SIZE) * sy);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(px - 2, py - 2, 5, 5);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.strokeRect(px - 2, py - 2, 5, 5);
  }
}
