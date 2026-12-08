import { PMDSpritePlayer } from '../render/sprites.js';
import { CINEMA_SCENES } from '../data/storyCinema.js';

const NPC_PORTRAITS = {
  oak: `<svg viewBox="0 0 32 32" aria-label="Profesor Oak">
    <rect width="32" height="32" fill="#172554"/>
    <rect x="11" y="3" width="10" height="4" fill="#cbd5e1"/>
    <rect x="10" y="5" width="12" height="3" fill="#94a3b8"/>
    <rect x="11" y="7" width="10" height="8" fill="#f3c6a5"/>
    <rect x="12" y="10" width="2" height="2" fill="#0f172a"/>
    <rect x="18" y="10" width="2" height="2" fill="#0f172a"/>
    <rect x="14" y="13" width="4" height="1" fill="#8c5442"/>
    <rect x="9" y="15" width="14" height="14" fill="#f8fafc"/>
    <rect x="13" y="15" width="6" height="14" fill="#991b1b"/>
    <rect x="14" y="15" width="4" height="4" fill="#f59e0b"/>
  </svg>`,
  brock: `<svg viewBox="0 0 32 32" aria-label="Líder Brock">
    <rect width="32" height="32" fill="#292524"/>
    <rect x="10" y="3" width="12" height="5" fill="#1c1917"/>
    <rect x="9" y="5" width="14" height="4" fill="#292524"/>
    <rect x="11" y="8" width="10" height="7" fill="#d6a57c"/>
    <rect x="12" y="11" width="3" height="1" fill="#1c1917"/>
    <rect x="17" y="11" width="3" height="1" fill="#1c1917"/>
    <rect x="9" y="15" width="14" height="14" fill="#b45309"/>
    <rect x="12" y="15" width="8" height="14" fill="#15803d"/>
  </svg>`,
  misty: `<svg viewBox="0 0 32 32" aria-label="Líder Misty">
    <rect width="32" height="32" fill="#0c4a6e"/>
    <rect x="10" y="3" width="12" height="6" fill="#ea580c"/>
    <rect x="21" y="5" width="4" height="4" fill="#f97316"/>
    <rect x="11" y="8" width="10" height="7" fill="#fde2c8"/>
    <rect x="12" y="10" width="2" height="2" fill="#0284c7"/>
    <rect x="18" y="10" width="2" height="2" fill="#0284c7"/>
    <rect x="10" y="15" width="12" height="6" fill="#facc15"/>
    <rect x="10" y="21" width="12" height="8" fill="#2563eb"/>
    <rect x="12" y="15" width="2" height="12" fill="#dc2626"/>
    <rect x="18" y="15" width="2" height="12" fill="#dc2626"/>
  </svg>`,
  giovanni: `<svg viewBox="0 0 32 32" aria-label="Jefe Giovanni">
    <rect width="32" height="32" fill="#3b0764"/>
    <rect x="11" y="3" width="10" height="5" fill="#1e293b"/>
    <rect x="11" y="7" width="10" height="8" fill="#f1c7a6"/>
    <rect x="12" y="10" width="2" height="2" fill="#0f172a"/>
    <rect x="18" y="10" width="2" height="2" fill="#0f172a"/>
    <rect x="8" y="15" width="16" height="14" fill="#334155"/>
    <rect x="14" y="15" width="4" height="14" fill="#dc2626"/>
    <rect x="10" y="19" width="3" height="3" fill="#ef4444"/>
  </svg>`,
  champion: `<svg viewBox="0 0 32 32" aria-label="Campeón de Kanto">
    <rect width="32" height="32" fill="#1e1b4b"/>
    <rect x="10" y="2" width="12" height="6" fill="#92400e"/>
    <rect x="9" y="5" width="14" height="3" fill="#b45309"/>
    <rect x="11" y="7" width="10" height="8" fill="#f5cba7"/>
    <rect x="12" y="10" width="2" height="2" fill="#0f172a"/>
    <rect x="18" y="10" width="2" height="2" fill="#0f172a"/>
    <rect x="8" y="15" width="16" height="14" fill="#1d4ed8"/>
    <rect x="10" y="15" width="12" height="4" fill="#facc15"/>
    <rect x="13" y="19" width="6" height="10" fill="#111827"/>
  </svg>`
};

export class StoryCinemaPlayer {
  constructor(dataMgr, sound, getTrainerName) {
    this.data = dataMgr;
    this.sound = sound;
    this.getTrainerName = getTrainerName;

    this.rootEl = document.getElementById('cinemaTheater');
    this.stageWrap = document.getElementById('cinemaViewport');
    this.bgCanvas = document.getElementById('cinemaBgCanvas');
    this.bgCtx = this.bgCanvas ? this.bgCanvas.getContext('2d') : null;
    this.flashOverlay = document.getElementById('cinemaFlashOverlay');

    this.chapterTag = document.getElementById('cinemaChapterTag');
    this.titleEl = document.getElementById('cinemaEpisodeTitle');
    this.locationEl = document.getElementById('cinemaLocationText');
    this.speakerEl = document.getElementById('cinemaSpeakerBadge');
    this.dialogEl = document.getElementById('cinemaDialogText');
    this.progressEl = document.getElementById('cinemaBeatCounter');
    this.nextPromptEl = document.getElementById('cinemaNextPrompt');

    this.leftSlot = document.getElementById('cinemaActorLeft');
    this.rightSlot = document.getElementById('cinemaActorRight');
    this.leftLabel = document.getElementById('cinemaLeftLabel');
    this.rightLabel = document.getElementById('cinemaRightLabel');
    this.logBtn = document.getElementById('btnCinemaLog');
    this.logPanel = document.getElementById('cinemaLogPanel');

    this.leftSprite = null;
    this.rightSprite = null;

    this.activeScene = null;
    this.beatIndex = 0;
    this.beatLog = [];
    this.fullLine = '';
    this.typedIndex = 0;
    this.isTyping = false;
    this.typeTimer = null;
    this.rafId = null;
    this.particles = [];
    this.phase = 0;
    this.onComplete = null;
    this.lastLeftKey = '';
    this.lastRightKey = '';

    this.bindEvents();
  }

  bindEvents() {
    const btnNext = document.getElementById('btnCinemaNext');
    const btnSkip = document.getElementById('btnCinemaSkip');
    const dialogBox = document.getElementById('cinemaDialogBox');

    if (btnNext) btnNext.addEventListener('click', (e) => { e.stopPropagation(); this.advance(); });
    if (btnSkip) btnSkip.addEventListener('click', (e) => { e.stopPropagation(); this.skip(); });
    if (this.logBtn) this.logBtn.addEventListener('click', (e) => { e.stopPropagation(); this.toggleLog(); });
    if (dialogBox) dialogBox.addEventListener('click', () => this.advance());

    this.keyHandler = (e) => {
      if (!this.isOpen()) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        if (this.isLogOpen()) this.toggleLog(false);
        else this.skip();
      } else if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        this.advance();
      }
    };
    window.addEventListener('keydown', this.keyHandler);
  }

  isLogOpen() {
    return Boolean(this.logPanel && this.logPanel.style.display !== 'none');
  }

  toggleLog(forceState = null) {
    if (!this.logPanel) return;
    const next = forceState === null ? !this.isLogOpen() : Boolean(forceState);
    this.logPanel.style.display = next ? 'flex' : 'none';
    if (this.logBtn) this.logBtn.setAttribute('aria-expanded', next ? 'true' : 'false');
    if (next) this.logPanel.scrollTop = this.logPanel.scrollHeight;
  }

  renderLogPanel() {
    if (!this.logPanel) return;
    this.logPanel.innerHTML = '';
    for (const entry of this.beatLog) {
      const row = document.createElement('div');
      row.className = 'cinema-log-entry';
      const who = document.createElement('strong');
      who.textContent = `${entry.speaker}:`;
      row.appendChild(who);
      row.appendChild(document.createTextNode(entry.line));
      this.logPanel.appendChild(row);
    }
    this.logPanel.scrollTop = this.logPanel.scrollHeight;
  }

  isOpen() {
    return Boolean(this.rootEl && this.rootEl.classList.contains('open'));
  }

  resolveTokens(text) {
    const lead = this.data.playerTeam[0] || this.data.buildMember(this.data.meta.story?.starterId || 1, 10);
    const sp = this.data.getPokemonById(lead.speciesId);
    const starterName = lead.nickname || sp?.name || 'Compañero';
    const trainer = (typeof this.getTrainerName === 'function' ? this.getTrainerName() : 'Entrenador') || 'Entrenador';
    return String(text || '')
      .replace(/\{STARTER\}/g, starterName)
      .replace(/\{PLAYER\}/g, trainer);
  }

  play(sceneId, onComplete = null) {
    const scene = typeof sceneId === 'string' ? CINEMA_SCENES[sceneId] : sceneId;
    if (!scene || !Array.isArray(scene.beats) || scene.beats.length === 0) {
      if (onComplete) onComplete({ skipped: true });
      return;
    }

    this.stopLoops();
    this.activeScene = scene;
    this.beatIndex = 0;
    this.beatLog = [];
    this.toggleLog(false);
    this.renderLogPanel();
    this.onComplete = onComplete;
    this.lastLeftKey = '';
    this.lastRightKey = '';

    if (this.chapterTag) this.chapterTag.textContent = scene.chapterLabel || 'HISTORIA';
    if (this.titleEl) this.titleEl.textContent = scene.episodeTitle || 'Escena';
    if (this.locationEl) this.locationEl.textContent = scene.location || 'Kanto';

    this.initParticles(scene.particles || 'snow');
    this.rootEl.classList.add('open');
    this.rootEl.setAttribute('aria-hidden', 'false');

    requestAnimationFrame(() => {
      if (this.isOpen()) this.rootEl.classList.add('bars-in');
    });

    this.startBackdropLoop();
    this.sound?.playCinemaTheme(scene.mood || 'adventure');
    this.renderBeat();
  }

  initParticles(kind) {
    this.particles = [];
    if (this.data.settings?.fxEnabled === false) return;
    const count = kind === 'snow' ? 46 : (kind === 'gold' ? 32 : 28);
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: Math.random() * 480,
        y: Math.random() * 220,
        vx: kind === 'leaves' ? -0.6 - Math.random() * 0.8 : (kind === 'snow' ? -0.35 + Math.random() * 0.7 : -0.25 + Math.random() * 0.5),
        vy: kind === 'embers' || kind === 'gold' ? -0.4 - Math.random() * 0.8 : (kind === 'sparks' ? -1.1 + Math.random() * 2.2 : 0.45 + Math.random() * 0.9),
        size: 1 + Math.floor(Math.random() * 3),
        alpha: 0.35 + Math.random() * 0.6
      });
    }
  }

  startBackdropLoop() {
    cancelAnimationFrame(this.rafId);
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const drawFrame = () => {
      if (!this.isOpen() || !this.bgCtx) return;
      this.phase += 0.03;
      this.drawBackdrop(this.activeScene?.backdrop || 'route', this.activeScene?.particles || 'snow', !reduced);
      if (!reduced) {
        this.rafId = requestAnimationFrame(drawFrame);
      }
    };
    drawFrame();
  }

  drawBackdrop(backdrop, particleKind, animateParticles) {
    const ctx = this.bgCtx;
    const w = 480;
    const h = 220;
    ctx.imageSmoothingEnabled = false;

    const palettes = {
      lab: ['#172554', '#1e3a8a', '#3b2f2f', '#5c4033'],
      route: ['#0f172a', '#1e3a8a', '#166534', '#14532d'],
      forest: ['#052e16', '#14532d', '#166534', '#064e3b'],
      gym_rock: ['#1c1917', '#44403c', '#57534e', '#292524'],
      cave: ['#0f172a', '#1e1b4b', '#312e81', '#1e293b'],
      gym_water: ['#082f49', '#0369a1', '#0284c7', '#0c4a6e'],
      snow: ['#0a1936', '#1e3a8a', '#cbd5e1', '#94a3b8'],
      power: ['#0f172a', '#1e293b', '#334155', '#0f172a'],
      lavender: ['#1e1b4b', '#3b0764', '#581c87', '#1f2937'],
      silph: ['#111827', '#3f0d12', '#7f1d1d', '#1e293b'],
      indigo: ['#172554', '#312e81', '#713f12', '#422006']
    };
    const pal = palettes[backdrop] || palettes.route;

    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, pal[0]);
    grad.addColorStop(0.58, pal[1]);
    grad.addColorStop(0.581, pal[2]);
    grad.addColorStop(1, pal[3]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    if (backdrop === 'lab') {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(18, 18, 120, 86);
      ctx.fillRect(342, 18, 120, 86);
      ctx.fillStyle = '#60a5fa';
      ctx.fillRect(184, 16, 112, 74);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(190, 22, 100, 62);
      ctx.fillStyle = '#fef08a';
      for (let i = 0; i < 6; i++) {
        ctx.fillRect(202 + i * 16, 30 + (i % 2) * 14, 2, 2);
      }
      ctx.fillStyle = '#78350f';
      ctx.fillRect(130, 122, 220, 14);
      [204, 236, 268].forEach((bx, idx) => {
        ctx.fillStyle = idx === 1 ? '#ef4444' : (idx === 2 ? '#38bdf8' : '#4ade80');
        ctx.fillRect(bx, 110, 10, 6);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(bx, 116, 10, 5);
      });
    } else if (backdrop === 'snow') {
      ctx.fillStyle = '#f8fafc';
      for (let x = 0; x < w; x += 48) {
        ctx.fillRect(x, 124 + Math.sin(x * 0.05) * 4, 48, 8);
      }
      [44, 130, 340, 428].forEach((tx, idx) => {
        ctx.fillStyle = '#064e3b';
        ctx.fillRect(tx, 74, 28, 54);
        ctx.fillRect(tx + 6, 56, 16, 20);
        const blink = Math.sin(this.phase * 2 + idx) > 0;
        ctx.fillStyle = blink ? '#facc15' : '#ef4444';
        ctx.fillRect(tx + 8, 84, 4, 4);
        ctx.fillRect(tx + 16, 98, 4, 4);
      });
    } else if (backdrop === 'cave' || backdrop === 'indigo') {
      const colColor = backdrop === 'cave' ? '#38bdf8' : '#facc15';
      for (let x = 36; x < w; x += 96) {
        ctx.fillStyle = 'rgba(255,255,255,0.08)';
        ctx.fillRect(x, 10, 26, 118);
        ctx.fillStyle = colColor;
        ctx.globalAlpha = 0.35 + Math.sin(this.phase + x) * 0.2;
        ctx.fillRect(x + 8, 28, 10, 18);
        ctx.globalAlpha = 1;
      }
    } else if (backdrop === 'gym_water') {
      ctx.fillStyle = 'rgba(186, 230, 253, 0.25)';
      for (let y = 134; y < h; y += 16) {
        const shift = Math.sin(this.phase + y) * 14;
        ctx.fillRect(24 + shift, y, 80, 2);
        ctx.fillRect(210 - shift, y + 4, 96, 2);
        ctx.fillRect(360 + shift, y + 2, 74, 2);
      }
    } else if (backdrop === 'forest') {
      for (let x = 14; x < w; x += 64) {
        ctx.fillStyle = '#3f2e18';
        ctx.fillRect(x + 14, 72, 12, 56);
        ctx.fillStyle = '#064e3b';
        ctx.fillRect(x, 26, 40, 52);
        ctx.fillStyle = '#15803d';
        ctx.fillRect(x + 6, 18, 28, 34);
      }
      ctx.fillStyle = `rgba(253, 224, 71, ${0.08 + Math.sin(this.phase * 1.3) * 0.03})`;
      ctx.fillRect(90, 0, 26, 128);
      ctx.fillRect(250, 0, 32, 128);
      ctx.fillRect(390, 0, 22, 128);
    } else if (backdrop === 'gym_rock') {
      [42, 168, 294, 412].forEach((rx, idx) => {
        ctx.fillStyle = '#292524';
        ctx.fillRect(rx, 64 - (idx % 2) * 14, 34, 64 + (idx % 2) * 14);
        ctx.fillStyle = '#57534e';
        ctx.fillRect(rx + 4, 68 - (idx % 2) * 14, 24, 18);
        ctx.fillStyle = Math.sin(this.phase * 3 + idx) > 0 ? '#f59e0b' : '#ea580c';
        ctx.fillRect(rx + 14, 58 - (idx % 2) * 14, 6, 6);
      });
    } else if (backdrop === 'lavender') {
      ctx.fillStyle = '#1f2937';
      ctx.fillRect(190, 18, 100, 110);
      ctx.fillStyle = '#581c87';
      ctx.fillRect(204, 28, 72, 16);
      ctx.fillRect(228, 6, 24, 14);
      [56, 118, 342, 404].forEach((gx, idx) => {
        ctx.fillStyle = '#475569';
        ctx.fillRect(gx, 96, 18, 32);
        ctx.fillStyle = `rgba(192, 132, 252, ${0.2 + Math.abs(Math.sin(this.phase + idx)) * 0.35})`;
        ctx.fillRect(gx - 6, 78 + Math.sin(this.phase * 1.5 + idx) * 6, 30, 6);
      });
    } else if (backdrop === 'silph' || backdrop === 'power') {
      ctx.fillStyle = backdrop === 'silph'
        ? `rgba(239, 68, 68, ${0.12 + Math.abs(Math.sin(this.phase * 1.4)) * 0.2})`
        : `rgba(250, 204, 21, ${0.14 + Math.abs(Math.sin(this.phase * 2.1)) * 0.24})`;
      ctx.fillRect(0, 0, w, 128);
    } else {
      ctx.fillStyle = '#0f291e';
      for (let x = 0; x < w; x += 56) {
        ctx.fillRect(x + 8, 70 + (x % 3) * 6, 36, 58);
      }
    }

    ctx.fillStyle = 'rgba(7, 11, 20, 0.32)';
    ctx.fillRect(0, 126, w, 4);

    if (this.data.settings?.fxEnabled !== false) {
      for (const p of this.particles) {
        if (animateParticles) {
          p.x += p.vx;
          p.y += p.vy;
          if (p.y > h) p.y = -4;
          if (p.y < -4) p.y = h;
          if (p.x > w) p.x = -4;
          if (p.x < -4) p.x = w;
        }
        ctx.globalAlpha = p.alpha;
        ctx.fillStyle = particleKind === 'snow'
          ? '#f8fafc'
          : (particleKind === 'leaves'
            ? '#fde047'
            : (particleKind === 'sparks'
              ? '#7dd3fc'
              : (particleKind === 'embers' ? '#fb7185' : '#fef08a')));
        ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
      }
      ctx.globalAlpha = 1;
    }
  }

  renderBeat() {
    if (!this.activeScene) return;
    const beat = this.activeScene.beats[this.beatIndex];
    if (!beat) {
      this.finish(false);
      return;
    }

    if (this.progressEl) {
      this.progressEl.textContent = `${this.beatIndex + 1}/${this.activeScene.beats.length}`;
    }

    this.applyTransitionEffect(beat.transition || 'fade');
    this.applyCameraTransform(beat.camera || 'wide');

    if (beat.sfx === 'impact') this.sound?.playImpactFlash();
    else if (beat.sfx === 'shiny') this.sound?.playShiny();
    else if (beat.sfx === 'stat') this.sound?.playStat(true);
    else if (beat.sfx === 'victory') this.sound?.playVictory();
    else if (beat.sfx === 'winter') this.sound?.playCinemaTheme('winter');
    else if (beat.sfx === 'theme') this.sound?.playCinemaTheme(this.activeScene.mood || 'adventure');

    const speaker = this.resolveTokens(beat.speaker || 'Narrador');
    if (this.speakerEl) this.speakerEl.textContent = speaker;

    this.renderActorSlot('left', beat.leftActor || { type: 'none' });
    this.renderActorSlot('right', beat.rightActor || { type: 'none' });

    const line = this.resolveTokens(beat.text || '');
    const existing = this.beatLog[this.beatIndex];
    if (!existing) {
      this.beatLog.push({ speaker, line });
      this.renderLogPanel();
    }
    this.startTypewriter(line);
  }

  applyTransitionEffect(kind) {
    if (!this.stageWrap) return;
    if (kind === 'flash' && this.flashOverlay && this.data.settings?.fxEnabled !== false) {
      this.flashOverlay.classList.remove('active');
      void this.flashOverlay.offsetWidth;
      this.flashOverlay.classList.add('active');
      this.sound?.playSceneTransition('flash');
    } else if (kind === 'wipe') {
      this.stageWrap.classList.remove('cinema-wipe-in');
      void this.stageWrap.offsetWidth;
      this.stageWrap.classList.add('cinema-wipe-in');
      this.sound?.playSceneTransition('wipe');
    }
  }

  applyCameraTransform(camera) {
    if (!this.stageWrap) return;
    this.stageWrap.classList.remove('cam-wide', 'cam-zoom-left', 'cam-zoom-right', 'cam-zoom-center', 'cam-shake');
    void this.stageWrap.offsetWidth;
    if (camera === 'shake' && this.data.settings?.fxEnabled !== false) {
      this.stageWrap.classList.add('cam-shake');
    } else if (camera === 'zoom-left') {
      this.stageWrap.classList.add('cam-zoom-left');
    } else if (camera === 'zoom-right') {
      this.stageWrap.classList.add('cam-zoom-right');
    } else if (camera === 'zoom-center') {
      this.stageWrap.classList.add('cam-zoom-center');
    } else {
      this.stageWrap.classList.add('cam-wide');
    }
  }

  renderActorSlot(side, actor) {
    const slot = side === 'left' ? this.leftSlot : this.rightSlot;
    const labelEl = side === 'left' ? this.leftLabel : this.rightLabel;
    if (!slot) return;

    slot.className = `cinema-actor cinema-actor-${side}`;
    if (!actor || actor.type === 'none') {
      slot.style.opacity = '0';
      if (labelEl) labelEl.textContent = '';
      return;
    }

    slot.style.opacity = '1';
    const animClass = actor.anim ? `actor-${actor.anim}` : 'actor-float';
    slot.classList.add(animClass);

    let resolvedType = actor.type;
    let pokeId = actor.id || 1;
    let isShiny = !!actor.shiny;
    let actorName = '';

    if (resolvedType === 'starter') {
      const lead = this.data.playerTeam[0] || this.data.buildMember(this.data.meta.story?.starterId || 1, 10);
      pokeId = lead.speciesId;
      isShiny = !!lead.shiny;
      const sp = this.data.getPokemonById(pokeId);
      actorName = lead.nickname || sp?.name || 'Compañero';
      resolvedType = 'pokemon';
    } else if (resolvedType === 'pokemon') {
      const sp = this.data.getPokemonById(pokeId);
      actorName = sp?.name || 'Pokémon';
    } else {
      const names = {
        oak: 'Prof. Oak',
        brock: 'Líder Brock',
        misty: 'Líder Misty',
        giovanni: 'Jefe Giovanni',
        champion: 'Campeón'
      };
      actorName = names[resolvedType] || '';
    }

    if (labelEl) labelEl.textContent = actorName;

    const actorKey = `${resolvedType}:${pokeId}:${isShiny}`;
    const lastKey = side === 'left' ? this.lastLeftKey : this.lastRightKey;
    if (actorKey === lastKey) return;
    if (side === 'left') this.lastLeftKey = actorKey;
    else this.lastRightKey = actorKey;

    if (side === 'left' && this.leftSprite) {
      this.leftSprite.destroy();
      this.leftSprite = null;
    }
    if (side === 'right' && this.rightSprite) {
      this.rightSprite.destroy();
      this.rightSprite = null;
    }

    const bodyEl = slot.querySelector('.cinema-actor-body');
    if (!bodyEl) return;

    if (resolvedType === 'pokemon') {
      bodyEl.innerHTML = '<canvas width="144" height="144" class="cinema-poke-canvas"></canvas>';
      const canvas = bodyEl.querySelector('canvas');
      const player = new PMDSpritePlayer(this.data, canvas, 0, 2.7);
      player.setPokemon(pokeId, isShiny, false);
      if (side === 'left') this.leftSprite = player;
      else this.rightSprite = player;
    } else {
      bodyEl.innerHTML = `<div class="cinema-npc-card">${NPC_PORTRAITS[resolvedType] || NPC_PORTRAITS.oak}</div>`;
    }
  }

  startTypewriter(text) {
    clearTimeout(this.typeTimer);
    this.fullLine = text;
    this.typedIndex = 0;

    const speed = this.data.settings?.textSpeed || 'normal';
    const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (speed === 'instant' || reduced) {
      this.dialogEl.textContent = this.fullLine;
      this.isTyping = false;
      if (this.nextPromptEl) this.nextPromptEl.style.visibility = 'visible';
      return;
    }

    const baseDelay = speed === 'slow' ? 32 : 17;
    this.isTyping = true;
    this.dialogEl.textContent = '';
    if (this.nextPromptEl) this.nextPromptEl.style.visibility = 'hidden';

    const step = () => {
      if (!this.isOpen() || !this.isTyping) return;
      this.typedIndex += 1;
      const ch = this.fullLine[this.typedIndex - 1] || '';
      this.dialogEl.textContent = this.fullLine.slice(0, this.typedIndex);
      if (this.typedIndex % 3 === 1) {
        this.sound?.playTypewriterTick(this.typedIndex);
      }
      if (this.typedIndex < this.fullLine.length) {
        let nextDelay = baseDelay;
        if (ch === '.' || ch === '!' || ch === '?') nextDelay = baseDelay * 6;
        else if (ch === ',' || ch === ';' || ch === ':') nextDelay = baseDelay * 3;
        this.typeTimer = setTimeout(step, nextDelay);
      } else {
        this.isTyping = false;
        if (this.nextPromptEl) this.nextPromptEl.style.visibility = 'visible';
      }
    };
    this.typeTimer = setTimeout(step, baseDelay);
  }

  advance() {
    if (!this.isOpen() || !this.activeScene) return;
    if (this.isTyping) {
      clearTimeout(this.typeTimer);
      this.isTyping = false;
      this.dialogEl.textContent = this.fullLine;
      if (this.nextPromptEl) this.nextPromptEl.style.visibility = 'visible';
      return;
    }
    this.sound?.playClick();
    this.beatIndex += 1;
    if (this.beatIndex >= this.activeScene.beats.length) {
      this.finish(false);
    } else {
      this.renderBeat();
    }
  }

  skip() {
    if (!this.isOpen()) return;
    this.sound?.playCancel();
    this.finish(true);
  }

  stopLoops() {
    clearTimeout(this.typeTimer);
    cancelAnimationFrame(this.rafId);
    this.typeTimer = null;
    this.rafId = null;
    this.isTyping = false;
    if (this.leftSprite) { this.leftSprite.destroy(); this.leftSprite = null; }
    if (this.rightSprite) { this.rightSprite.destroy(); this.rightSprite = null; }
  }

  finish(skipped = false) {
    const doneCb = this.onComplete;
    const sceneId = this.activeScene?.id;
    this.stopLoops();
    if (sceneId) this.data.markSceneWatched(sceneId);
    this.activeScene = null;
    this.onComplete = null;

    if (this.rootEl) {
      this.rootEl.classList.remove('bars-in', 'open');
      this.rootEl.setAttribute('aria-hidden', 'true');
    }
    if (doneCb) doneCb({ skipped, sceneId });
  }
}
