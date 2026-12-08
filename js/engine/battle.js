import { TYPE_CHART, TYPE_META } from '../data/types.js';

export class BattleEngine {
  constructor(dataMgr, sound, ui) {
    this.data = dataMgr;
    this.sound = sound;
    this.ui = ui;

    this.state = 'IDLE';
    this.mode = 'quick';
    this.difficulty = 'trainer';
    this.arena = 'grass';
    this.turn = 1;
    this.weather = 'clear';
    this.weatherTurns = 0;

    this.playerParty = [];
    this.enemyParty = [];
    this.playerIdx = 0;
    this.enemyIdx = 0;
    this.enemyAnalyzed = false;
    this.towerFloor = 1;
    this.survivorWave = 1;
    this.storyStage = null;
    this.isWild = false;
    this.playerCombo = 1.0;
    this.enemyLastSwitched = false;

    // P2P 1v1 & Co-op 2v2 Authoritative State
    this.p2pRole = null;
    this.p2pSubMode = '1v1';
    this.p2pBrokenRules = false;
    this.p2pHostCombo = 1.0;
    this.p2pGuestCombo = 1.0;
    this.p2pMatchId = null;
    this.p2pSeq = 0;
    this.p2pHostName = 'Host';
    this.p2pGuestName = 'Invitado';
    this.p2pPhase = 'IDLE';
    this.p2pHostIdx = 0;
    this.p2pGuestCoopIdx = 2;
    this.p2pPendingHostAct = null;
    this.p2pPendingGuestActs = new Map();
    this.p2pPendingSwitchHost = false;
    this.p2pPendingSwitchGuest = false;
    this.p2pForcedSwitchHostAct = null;
    this.p2pForcedSwitchGuestAct = null;
    this.p2pWinner = null;
    this.p2pWinReason = '';
    this.p2pTrace = null;
    this.p2pQueueBusy = false;
  }

  createFighter(member) {
    const sp = this.data.getPokemonById(member.speciesId);
    const lv = member.level || 50;
    const iv = 31;
    const maxHp = Math.floor(((2 * sp.stats.hp + iv) * lv) / 100) + lv + 10;
    const calc = (b) => Math.floor(((2 * b + iv) * lv) / 100) + 5;

    return {
      uid: member.uid,
      owner: member.owner || null,
      speciesId: sp.id,
      name: member.nickname || sp.name,
      speciesName: sp.name,
      level: lv,
      types: [...sp.types],
      shiny: !!member.shiny,
      item: member.item || 'none',
      itemUsed: false,
      ability: member.ability || sp.ability || 'none',
      flashFireActive: false,
      hp: member.currentHp !== undefined ? Math.min(maxHp, member.currentHp) : maxHp,
      maxHp,
      xp: member.xp || 0,
      baseStats: {
        atk: calc(sp.stats.atk),
        def: calc(sp.stats.def),
        spa: calc(sp.stats.spa),
        spd: calc(sp.stats.spd),
        spe: calc(sp.stats.spe)
      },
      stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0 },
      status: member.status || null,
      sleepTurns: 0,
      moves: (member.moves || sp.moves).slice(0, 4).map(mId => {
        const m = this.data.getMove(mId);
        return { ...m, currentPp: m.pp, maxPp: m.pp };
      })
    };
  }

  cloneFighter(f) {
    if (!f) return null;
    return {
      uid: f.uid,
      owner: f.owner || null,
      speciesId: f.speciesId,
      name: f.name,
      speciesName: f.speciesName,
      level: f.level,
      types: [...(f.types || ['normal'])],
      shiny: !!f.shiny,
      item: f.item || 'none',
      itemUsed: !!f.itemUsed,
      ability: f.ability || 'none',
      flashFireActive: !!f.flashFireActive,
      hp: f.hp,
      maxHp: f.maxHp,
      xp: f.xp || 0,
      baseStats: { ...(f.baseStats || {}) },
      stages: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...(f.stages || {}) },
      status: f.status || null,
      sleepTurns: f.sleepTurns || 0,
      moves: (f.moves || []).map(m => ({ ...m }))
    };
  }

  toCanonicalSide(side) {
    if (this.p2pSubMode === 'coop') {
      if (side === 'host' || side === 'guest' || side === 'enemy') return side;
      if (side === 'player') return this.p2pRole === 'guest' ? 'guest' : 'host';
      return 'enemy';
    }
    if (this.p2pRole === 'guest') return side === 'player' ? 'guest' : 'host';
    return side === 'player' ? 'host' : 'guest';
  }

  actorNames(side, fighter) {
    const base = fighter.name.toUpperCase();
    if (this.mode === 'p2p' && this.p2pSubMode === 'coop') {
      if (side === 'host') return [`${base} (${this.p2pHostName})`, `${base} (${this.p2pHostName})`];
      if (side === 'guest') return [`${base} (${this.p2pGuestName})`, `${base} (${this.p2pGuestName})`];
      return [`${base} Jefe`, `${base} Jefe`];
    }
    if (side === 'player') return [base, `${base} rival`];
    return [`${base} rival`, base];
  }

  isUncappedBoosts() {
    if (this.mode === 'p2p') return this.p2pBrokenRules;
    if (this.mode === 'chaos' || this.mode === 'survivor') return true;
    return !!this.data.meta.activeMods.uncappedBoosts;
  }

  hasDoubleTap(side) {
    if (this.mode === 'p2p') return this.p2pBrokenRules;
    if (this.mode === 'chaos') return true;
    return side === 'player' && !!this.data.meta.activeMods.doubleTap;
  }

  hasComboMode(side) {
    if (this.mode === 'p2p') return this.p2pBrokenRules;
    if (this.mode === 'chaos' || (this.mode === 'survivor' && side === 'player')) return true;
    return side === 'player' && !!this.data.meta.activeMods.comboMode;
  }

  getComboMult(side) {
    if (!this.hasComboMode(side)) return 1;
    if (this.mode === 'p2p') {
      if (this.p2pSubMode === 'coop') {
        return side === 'enemy' ? this.p2pGuestCombo : this.p2pHostCombo;
      }
      return side === 'player' ? this.p2pHostCombo : this.p2pGuestCombo;
    }
    return this.playerCombo;
  }

  bumpCombo(side) {
    if (!this.hasComboMode(side)) return;
    if (this.mode === 'p2p') {
      if (this.p2pSubMode === 'coop') {
        if (side === 'enemy') this.p2pGuestCombo = Number((this.p2pGuestCombo + 0.25).toFixed(2));
        else this.p2pHostCombo = Number((this.p2pHostCombo + 0.25).toFixed(2));
        return;
      }
      if (side === 'player') this.p2pHostCombo = Number((this.p2pHostCombo + 0.25).toFixed(2));
      else this.p2pGuestCombo = Number((this.p2pGuestCombo + 0.25).toFixed(2));
      return;
    }
    this.playerCombo = Number((this.playerCombo + 0.25).toFixed(2));
    if (this.playerCombo > (this.data.meta.stats.maxCombo || 1)) {
      this.data.meta.stats.maxCombo = this.playerCombo;
    }
    this.data.saveMeta();
  }

  resetCombo(side) {
    if (this.mode === 'p2p') {
      if (this.p2pSubMode === 'coop') {
        if (side === 'enemy') this.p2pGuestCombo = 1.0;
        else this.p2pHostCombo = 1.0;
        return;
      }
      if (side === 'player') this.p2pHostCombo = 1.0;
      else this.p2pGuestCombo = 1.0;
      return;
    }
    if (side === 'player') this.playerCombo = 1.0;
  }

  exportLightHudSnapshot() {
    const isCoop = this.p2pSubMode === 'coop';
    return {
      subMode: this.p2pSubMode,
      turn: this.turn,
      weather: this.weather,
      weatherTurns: this.weatherTurns,
      hostIdx: isCoop ? this.p2pHostIdx : this.playerIdx,
      guestCoopIdx: isCoop ? this.p2pGuestCoopIdx : 0,
      guestIdx: this.enemyIdx,
      enemyIdx: this.enemyIdx,
      hostCombo: this.p2pHostCombo,
      guestCombo: this.p2pGuestCombo,
      hostParty: this.playerParty.map(f => ({
        uid: f.uid,
        owner: f.owner || null,
        speciesId: f.speciesId,
        name: f.name,
        level: f.level,
        shiny: f.shiny,
        item: f.item,
        ability: f.ability,
        types: [...f.types],
        hp: f.hp,
        maxHp: f.maxHp,
        xp: f.xp,
        status: f.status,
        flashFireActive: f.flashFireActive,
        stages: { ...f.stages },
        moves: f.moves.map(m => ({ ...m }))
      })),
      guestParty: this.enemyParty.map(f => ({
        uid: f.uid,
        owner: f.owner || null,
        speciesId: f.speciesId,
        name: f.name,
        level: f.level,
        shiny: f.shiny,
        item: f.item,
        ability: f.ability,
        types: [...f.types],
        hp: f.hp,
        maxHp: f.maxHp,
        xp: f.xp,
        status: f.status,
        flashFireActive: f.flashFireActive,
        stages: { ...f.stages },
        moves: f.moves.map(m => ({ ...m }))
      }))
    };
  }

  exportAuthoritativeSnapshot() {
    const isCoop = this.p2pSubMode === 'coop';
    return {
      matchId: this.p2pMatchId,
      subMode: this.p2pSubMode,
      seq: this.p2pSeq,
      turn: this.turn,
      phase: this.p2pPhase,
      arena: this.arena,
      weather: this.weather,
      weatherTurns: this.weatherTurns,
      brokenRules: this.p2pBrokenRules,
      hostName: this.p2pHostName,
      guestName: this.p2pGuestName,
      hostIdx: isCoop ? this.p2pHostIdx : this.playerIdx,
      guestCoopIdx: isCoop ? this.p2pGuestCoopIdx : 0,
      guestIdx: this.enemyIdx,
      enemyIdx: this.enemyIdx,
      hostParty: this.playerParty.map(f => this.cloneFighter(f)),
      guestParty: this.enemyParty.map(f => this.cloneFighter(f)),
      hostCombo: this.p2pHostCombo,
      guestCombo: this.p2pGuestCombo,
      pendingSwitchHost: this.p2pPendingSwitchHost,
      pendingSwitchGuest: this.p2pPendingSwitchGuest,
      winner: this.p2pWinner,
      winReason: this.p2pWinReason
    };
  }

  applyAuthoritativeSnapshot(snap, role) {
    if (!snap) return;
    this.mode = 'p2p';
    this.p2pRole = role;
    this.p2pSubMode = snap.subMode || '1v1';
    const isHost = role === 'host';
    this.p2pMatchId = snap.matchId;
    this.p2pSeq = snap.seq || 0;
    this.turn = snap.turn || 1;
    this.arena = snap.arena || 'grass';
    this.weather = snap.weather || 'clear';
    this.weatherTurns = snap.weatherTurns || 0;
    this.p2pBrokenRules = !!snap.brokenRules;
    this.p2pHostName = snap.hostName || 'Host';
    this.p2pGuestName = snap.guestName || 'Invitado';
    this.p2pHostCombo = snap.hostCombo || 1.0;
    this.p2pGuestCombo = snap.guestCombo || 1.0;
    this.p2pPhase = snap.phase || 'CHOOSING';
    this.p2pPendingSwitchHost = !!snap.pendingSwitchHost;
    this.p2pPendingSwitchGuest = !!snap.pendingSwitchGuest;
    this.p2pWinner = snap.winner || null;
    this.p2pWinReason = snap.winReason || '';
    this.isWild = false;
    this.enemyAnalyzed = false;

    if (this.p2pSubMode === 'coop') {
      this.playerParty = (snap.hostParty || []).map(f => this.cloneFighter(f));
      this.enemyParty = (snap.guestParty || []).map(f => this.cloneFighter(f));
      this.p2pHostIdx = snap.hostIdx ?? 0;
      this.p2pGuestCoopIdx = snap.guestCoopIdx ?? 2;
      this.playerIdx = isHost ? this.p2pHostIdx : this.p2pGuestCoopIdx;
      this.enemyIdx = snap.enemyIdx ?? snap.guestIdx ?? 0;
      this.playerCombo = this.p2pHostCombo;
    } else {
      this.playerParty = (isHost ? snap.hostParty : snap.guestParty).map(f => this.cloneFighter(f));
      this.enemyParty = (isHost ? snap.guestParty : snap.hostParty).map(f => this.cloneFighter(f));
      this.playerIdx = isHost ? (snap.hostIdx || 0) : (snap.guestIdx || 0);
      this.enemyIdx = isHost ? (snap.guestIdx || 0) : (snap.hostIdx || 0);
      this.playerCombo = isHost ? this.p2pHostCombo : this.p2pGuestCombo;
    }
  }

  async notifySay(hostText, guestText = hostText) {
    if (this.p2pTrace) {
      this.p2pTrace.push({ kind: 'say', hostMsg: hostText, guestMsg: guestText });
      return;
    }
    await this.ui.say(hostText);
  }

  notifyHud() {
    if (this.p2pTrace) {
      this.p2pTrace.push({ kind: 'hud', snap: this.exportLightHudSnapshot() });
      return;
    }
    this.ui.updateBattleHUD(this);
  }

  notifyWeather() {
    if (this.p2pTrace) {
      this.p2pTrace.push({ kind: 'weather', arena: this.arena, weather: this.weather, weatherTurns: this.weatherTurns });
      return;
    }
    this.ui.renderArena(this.arena, this.weather, this.weatherTurns);
  }

  notifyEntrance(side, shiny) {
    if (this.p2pTrace) {
      this.p2pTrace.push({ kind: 'enter', side: this.toCanonicalSide(side), shiny: !!shiny });
      return;
    }
    this.ui.playEntranceAnim(side, shiny);
  }

  notifyLunge(side, cat) {
    if (this.p2pTrace) {
      this.p2pTrace.push({ kind: 'lunge', side: this.toCanonicalSide(side), cat });
      return;
    }
    this.ui.playLungeAnim(side, cat);
  }

  notifyHit(side, heavy) {
    if (this.p2pTrace) {
      this.p2pTrace.push({ kind: 'hit', side: this.toCanonicalSide(side), heavy: !!heavy });
      return;
    }
    this.ui.playHitAnim(side, heavy);
  }

  notifyFaint(side) {
    if (this.p2pTrace) {
      this.p2pTrace.push({ kind: 'faint', side: this.toCanonicalSide(side) });
      return;
    }
    this.ui.playFaintAnim(side);
  }

  notifyParticles(moveType, side) {
    if (this.p2pTrace) {
      this.p2pTrace.push({ kind: 'fx', moveType, side: this.toCanonicalSide(side) });
      return;
    }
    this.ui.spawnParticleFX(moveType, side);
  }

  notifyFloat(side, text, tone) {
    if (this.p2pTrace) {
      this.p2pTrace.push({ kind: 'float', side: this.toCanonicalSide(side), text, tone });
      return;
    }
    this.ui.showFloatingText(side, text, tone);
  }

  notifySound(fn, arg = null) {
    if (this.p2pTrace) {
      this.p2pTrace.push({ kind: 'sound', fn, arg });
      return;
    }
    if (fn === 'hit') this.sound.playHit(arg);
    else if (fn === 'crit') this.sound.playCrit();
    else if (fn === 'heal') this.sound.playHeal();
    else if (fn === 'stat') this.sound.playStat(arg);
    else if (fn === 'faint') this.sound.playFaint();
    else if (fn === 'victory') this.sound.playVictory();
    else if (fn === 'cancel') this.sound.playCancel();
  }

  get activePlayer() { return this.playerParty[this.playerIdx]; }
  get activeEnemy()  { return this.enemyParty[this.enemyIdx]; }
  get activeAlly() {
    if (this.mode !== 'p2p' || this.p2pSubMode !== 'coop') return null;
    const idx = this.p2pRole === 'guest' ? this.p2pHostIdx : this.p2pGuestCoopIdx;
    return this.playerParty[idx] || null;
  }

  getCoopOwnerAlive(owner) {
    return this.playerParty.some(p => p.owner === owner && p.hp > 0);
  }

  getTypeEffectiveness(moveType, defTypes) {
    let mult = 1;
    const row = TYPE_CHART[moveType] || {};
    for (const dt of defTypes) {
      if (row[dt] !== undefined) mult *= row[dt];
    }
    return mult;
  }

  stageMult(st) {
    return st >= 0 ? (2 + st) / 2 : 2 / (2 - st);
  }

  getEffectiveStat(f, name) {
    let val = f.baseStats[name] * this.stageMult(f.stages[name] || 0);
    if (name === 'spe') {
      if (f.status === 'par') val *= 0.5;
      if (f.item === 'choicescarf') val *= 1.5;
      if (f.item === 'infinitescarf') val *= 2.0;
    }
    if (name === 'atk') {
      if (f.item === 'choiceband') val *= 1.5;
      if (f.ability === 'guts' && f.status) val *= 1.5;
    }
    if (name === 'spa' && f.item === 'choicespecs') val *= 1.5;
    if (name === 'spd' && this.weather === 'sand' && f.types.includes('rock')) val *= 1.5;
    if (name === 'def' && this.weather === 'hail' && f.types.includes('ice')) val *= 1.5;
    return Math.max(1, Math.floor(val));
  }

  async startBattle({ mode, playerMembers, enemyMembers, difficulty, arena, towerFloor = 1, survivorWave = 1, storyStage = null, isWild = false }) {
    this.mode = mode;
    this.p2pRole = null;
    this.p2pSubMode = '1v1';
    this.p2pTrace = null;
    this.difficulty = difficulty;
    this.arena = arena;
    this.towerFloor = towerFloor;
    this.survivorWave = survivorWave;
    this.storyStage = storyStage;
    this.isWild = !!isWild;
    this.playerCombo = 1.0;
    this.turn = 1;
    this.weather = 'clear';
    this.weatherTurns = 0;
    this.enemyAnalyzed = false;
    this.enemyLastSwitched = false;

    this.playerParty = playerMembers.map(m => this.createFighter(m));
    this.enemyParty = enemyMembers.map(m => this.createFighter(m));
    this.playerIdx = Math.max(0, this.playerParty.findIndex(p => p.hp > 0));
    this.enemyIdx = 0;
    this.state = 'BUSY';

    this.ui.showBattleScreen();
    this.ui.renderArena(this.arena, this.weather);
    this.ui.updateBattleHUD(this);
    this.ui.playEntranceAnim('enemy', this.activeEnemy.shiny);
    this.ui.playEntranceAnim('player', this.activePlayer.shiny);

    if (this.mode === 'chaos') {
      await this.ui.say(`¡BATALLA CAOS! Aparece ${this.activeEnemy.name.toUpperCase()} con reglas rotas activas.`);
      await this.ui.say(`¡Adelante, ${this.activePlayer.name.toUpperCase()}!`);
      await this.applyChaosTwist(true);
    } else if (this.mode === 'survivor') {
      await this.ui.say(`¡SUPERVIVENCIA · OLEADA ${this.survivorWave}! Aparece ${this.activeEnemy.name.toUpperCase()}.`);
      await this.ui.say(`¡Adelante, ${this.activePlayer.name.toUpperCase()}!`);
    } else {
      await this.ui.say(this.isWild
        ? `¡Un ${this.activeEnemy.name.toUpperCase()} salvaje apareció!`
        : `¡El rival saca a ${this.activeEnemy.name.toUpperCase()}!`);
      await this.ui.say(`¡Adelante, ${this.activePlayer.name.toUpperCase()}!`);
    }

    await this.triggerEntryAbilities(this.activePlayer, this.activeEnemy, 'player');
    await this.triggerEntryAbilities(this.activeEnemy, this.activePlayer, 'enemy');

    this.state = 'CHOOSING';
    this.ui.showCommandRoot(this);
  }

  async startNextSurvivorWave(enemyMembers, nextWave, arena) {
    this.survivorWave = nextWave;
    if (arena) this.arena = arena;
    this.turn = 1;
    this.enemyAnalyzed = false;
    this.enemyParty = enemyMembers.map(m => this.createFighter(m));
    this.enemyIdx = 0;
    this.state = 'BUSY';

    this.ui.renderArena(this.arena, this.weather, this.weatherTurns);
    this.ui.updateBattleHUD(this);
    this.ui.playEntranceAnim('enemy', this.activeEnemy.shiny);
    await this.ui.say(`¡OLEADA ${this.survivorWave}! ¡${this.activeEnemy.name.toUpperCase()} (Nv.${this.activeEnemy.level}) irrumpe en la arena!`);
    await this.triggerEntryAbilities(this.activeEnemy, this.activePlayer, 'enemy');

    this.state = 'CHOOSING';
    this.ui.showCommandRoot(this);
  }

  async applyChaosTwist(initial = false) {
    const typeKeys = Object.keys(TYPE_META);
    const allMoves = Array.from(this.data.movesMap.values()).filter(m => m && m.id !== 'struggle');
    const allPoke = this.data.getAllPokemon();
    const weathers = ['clear', 'sun', 'rain', 'sand', 'hail'];
    const wNames = { clear: 'Despejado', sun: 'Sol Intenso', rain: 'Lluvia', sand: 'Tormenta de Arena', hail: 'Granizo' };

    const roll = initial ? 0 : Math.floor(Math.random() * 3);
    if (roll === 0) {
      const nextW = weathers[Math.floor(Math.random() * weathers.length)];
      this.setWeather(nextW, nextW === 'clear' ? 0 : 4);
      const pickTypes = () => {
        const t1 = typeKeys[Math.floor(Math.random() * typeKeys.length)];
        const t2 = typeKeys[Math.floor(Math.random() * typeKeys.length)];
        return t1 === t2 ? [t1] : [t1, t2];
      };
      if (this.activePlayer?.hp > 0) this.activePlayer.types = pickTypes();
      if (this.activeEnemy?.hp > 0) this.activeEnemy.types = pickTypes();
      this.sound.playStat(true);
      this.ui.updateBattleHUD(this);
      await this.ui.say(`¡CAOS AMBIENTAL! Clima ${wNames[nextW]} y tipos aleatorios para ambos Pokémon.`);
    } else if (roll === 1 && allMoves.length >= 4) {
      const pick4Moves = () => {
        const pool = [...allMoves];
        const out = [];
        while (out.length < 4 && pool.length > 0) {
          const mv = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
          out.push({ ...mv, currentPp: mv.pp || 15, maxPp: mv.pp || 15 });
        }
        return out;
      };
      if (this.activePlayer?.hp > 0) this.activePlayer.moves = pick4Moves();
      if (this.activeEnemy?.hp > 0) this.activeEnemy.moves = pick4Moves();
      this.sound.playStat(true);
      this.ui.updateBattleHUD(this);
      await this.ui.say('¡CAOS DE ATAQUES! Ambos Pokémon recibieron 4 movimientos completamente aleatorios.');
    } else if (allPoke.length > 0) {
      const morphFighter = (fighter) => {
        if (!fighter || fighter.hp <= 0) return;
        const sp = allPoke[Math.floor(Math.random() * allPoke.length)];
        const hpRatio = Math.max(0.05, fighter.hp / Math.max(1, fighter.maxHp));
        const lv = fighter.level || 50;
        const iv = 31;
        const calc = (b) => Math.floor(((2 * b + iv) * lv) / 100) + 5;
        fighter.speciesId = sp.id;
        fighter.speciesName = sp.name;
        fighter.name = sp.name;
        fighter.types = [...sp.types];
        fighter.ability = sp.ability || fighter.ability;
        fighter.maxHp = Math.floor(((2 * sp.stats.hp + iv) * lv) / 100) + lv + 10;
        fighter.hp = Math.max(1, Math.min(fighter.maxHp, Math.round(fighter.maxHp * hpRatio)));
        fighter.baseStats = {
          atk: calc(sp.stats.atk),
          def: calc(sp.stats.def),
          spa: calc(sp.stats.spa),
          spd: calc(sp.stats.spd),
          spe: calc(sp.stats.spe)
        };
        fighter.moves = sp.moves.slice(0, 4).map(mId => {
          const m = this.data.getMove(mId);
          return { ...m, currentPp: m.pp, maxPp: m.pp };
        });
      };
      morphFighter(this.activePlayer);
      morphFighter(this.activeEnemy);
      this.sound.playShiny();
      this.ui.updateBattleHUD(this);
      this.ui.playEntranceAnim('player', this.activePlayer.shiny);
      this.ui.playEntranceAnim('enemy', this.activeEnemy.shiny);
      await this.ui.say(`¡METAMORFOSIS CAOS! Ahora luchan ${this.activePlayer.name.toUpperCase()} vs ${this.activeEnemy.name.toUpperCase()}.`);
    }
  }

  async startP2PHostBattle({ hostMembers, guestMembers, arena, brokenRules, hostName, guestName }) {
    this.mode = 'p2p';
    this.p2pRole = 'host';
    this.p2pSubMode = '1v1';
    this.p2pBrokenRules = !!brokenRules;
    this.p2pHostCombo = 1.0;
    this.p2pGuestCombo = 1.0;
    this.playerCombo = 1.0;
    this.p2pMatchId = `m_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    this.p2pSeq = 1;
    this.p2pHostName = hostName || 'Host';
    this.p2pGuestName = guestName || 'Invitado';
    this.p2pPhase = 'CHOOSING';
    this.p2pPendingHostAct = null;
    this.p2pPendingGuestActs.clear();
    this.p2pPendingSwitchHost = false;
    this.p2pPendingSwitchGuest = false;
    this.p2pForcedSwitchHostAct = null;
    this.p2pForcedSwitchGuestAct = null;
    this.p2pWinner = null;
    this.p2pWinReason = '';

    this.arena = arena || 'stadium';
    this.turn = 1;
    this.weather = 'clear';
    this.weatherTurns = 0;
    this.isWild = false;
    this.enemyAnalyzed = false;
    this.playerParty = hostMembers.map(m => this.createFighter(m));
    this.enemyParty = guestMembers.map(m => this.createFighter(m));
    this.playerIdx = 0;
    this.enemyIdx = 0;
    this.state = 'BUSY';

    const initialSnapshot = this.exportAuthoritativeSnapshot();

    this.p2pTrace = [];
    this.notifyEntrance('enemy', this.activeEnemy.shiny);
    this.notifyEntrance('player', this.activePlayer.shiny);
    await this.notifySay(
      `¡${this.p2pGuestName} saca a ${this.activeEnemy.name.toUpperCase()}!`,
      `¡${this.p2pHostName} saca a ${this.activePlayer.name.toUpperCase()}!`
    );
    await this.notifySay(
      `¡Adelante, ${this.activePlayer.name.toUpperCase()}!`,
      `¡Adelante, ${this.activeEnemy.name.toUpperCase()}!`
    );

    const hSpe = this.getEffectiveStat(this.activePlayer, 'spe');
    const gSpe = this.getEffectiveStat(this.activeEnemy, 'spe');
    if (hSpe >= gSpe) {
      await this.triggerEntryAbilities(this.activePlayer, this.activeEnemy, 'player');
      await this.triggerEntryAbilities(this.activeEnemy, this.activePlayer, 'enemy');
    } else {
      await this.triggerEntryAbilities(this.activeEnemy, this.activePlayer, 'enemy');
      await this.triggerEntryAbilities(this.activePlayer, this.activeEnemy, 'player');
    }

    const postIntroSnap = this.exportAuthoritativeSnapshot();
    const events = this.p2pTrace;
    this.p2pTrace = null;

    return {
      type: 'p2p_battle_start',
      matchId: this.p2pMatchId,
      seq: this.p2pSeq,
      initialSnapshot,
      events,
      snapshot: postIntroSnap
    };
  }

  async startP2PCoopHostBattle({ hostMembers, guestMembers, bossMembers, arena, brokenRules, hostName, guestName }) {
    this.mode = 'p2p';
    this.p2pRole = 'host';
    this.p2pSubMode = 'coop';
    this.difficulty = 'trainer';
    this.p2pBrokenRules = !!brokenRules;
    this.p2pHostCombo = 1.0;
    this.p2pGuestCombo = 1.0;
    this.playerCombo = 1.0;
    this.p2pMatchId = `coop_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
    this.p2pSeq = 1;
    this.p2pHostName = hostName || 'Host';
    this.p2pGuestName = guestName || 'Invitado';
    this.p2pPhase = 'CHOOSING';
    this.p2pPendingHostAct = null;
    this.p2pPendingGuestActs.clear();
    this.p2pPendingSwitchHost = false;
    this.p2pPendingSwitchGuest = false;
    this.p2pForcedSwitchHostAct = null;
    this.p2pForcedSwitchGuestAct = null;
    this.p2pWinner = null;
    this.p2pWinReason = '';

    this.arena = arena || 'stadium';
    this.turn = 1;
    this.weather = 'clear';
    this.weatherTurns = 0;
    this.isWild = false;
    this.enemyAnalyzed = false;

    const hostFighters = hostMembers.slice(0, 2).map(m => this.createFighter({ ...m, owner: 'host' }));
    const guestFighters = guestMembers.slice(0, 2).map(m => this.createFighter({ ...m, owner: 'guest' }));
    this.playerParty = [...hostFighters, ...guestFighters];
    this.enemyParty = bossMembers.map(m => this.createFighter(m));
    this.p2pHostIdx = 0;
    this.p2pGuestCoopIdx = hostFighters.length;
    this.playerIdx = this.p2pHostIdx;
    this.enemyIdx = 0;
    this.state = 'BUSY';

    const initialSnapshot = this.exportAuthoritativeSnapshot();

    const hostLead = this.playerParty[this.p2pHostIdx];
    const guestLead = this.playerParty[this.p2pGuestCoopIdx];
    const bossLead = this.enemyParty[this.enemyIdx];

    this.p2pTrace = [];
    this.notifyEntrance('enemy', bossLead.shiny);
    this.notifyEntrance('host', hostLead.shiny);
    this.notifyEntrance('guest', guestLead.shiny);
    await this.notifySay(
      `¡COOPERATIVO 2v2! Aparece ${bossLead.name.toUpperCase()} Jefe (Nv.${bossLead.level}).`,
      `¡COOPERATIVO 2v2! Aparece ${bossLead.name.toUpperCase()} Jefe (Nv.${bossLead.level}).`
    );
    await this.notifySay(
      `¡${this.p2pHostName} saca a ${hostLead.name.toUpperCase()} y ${this.p2pGuestName} saca a ${guestLead.name.toUpperCase()}!`,
      `¡${this.p2pGuestName} saca a ${guestLead.name.toUpperCase()} junto a ${hostLead.name.toUpperCase()}!`
    );

    const entrants = [
      { fighter: hostLead, foe: bossLead, side: 'host' },
      { fighter: guestLead, foe: bossLead, side: 'guest' },
      { fighter: bossLead, foe: hostLead, side: 'enemy' }
    ].sort((a, b) => this.getEffectiveStat(b.fighter, 'spe') - this.getEffectiveStat(a.fighter, 'spe'));
    for (const ent of entrants) {
      await this.triggerEntryAbilities(ent.fighter, ent.foe, ent.side);
    }

    const postIntroSnap = this.exportAuthoritativeSnapshot();
    const events = this.p2pTrace;
    this.p2pTrace = null;

    return {
      type: 'p2p_battle_start',
      matchId: this.p2pMatchId,
      seq: this.p2pSeq,
      initialSnapshot,
      events,
      snapshot: postIntroSnap
    };
  }

  async triggerEntryAbilities(entrant, foe, side = 'player') {
    if (!entrant || entrant.hp <= 0) return;
    const foeSide = this.p2pSubMode === 'coop'
      ? (side === 'enemy' ? (foe?.owner || 'host') : 'enemy')
      : (side === 'player' ? 'enemy' : 'player');
    const [eH, eG] = this.actorNames(side, entrant);
    const [fH, fG] = foe ? this.actorNames(foeSide, foe) : ['', ''];

    if (entrant.ability === 'intimidate' && foe && foe.hp > 0) {
      if (foe.ability === 'innerfocus') {
        await this.notifySay(
          `La Fuerza Mental de ${fH} evitó la Intimidación.`,
          `La Fuerza Mental de ${fG} evitó la Intimidación.`
        );
      } else {
        this.modifyStage(foe, 'atk', -1);
        this.notifySound('stat', false);
        this.notifyFloat(foeSide, 'ATQ -1', 'weak');
        this.notifyHud();
        await this.notifySay(
          `¡Intimidación de ${eH} bajó el Ataque de ${fH}!`,
          `¡Intimidación de ${eG} bajó el Ataque de ${fG}!`
        );
      }
    } else if (entrant.ability === 'drought') {
      this.setWeather('sun', 5);
      await this.notifySay('¡El sol comenzó a brillar con fuerza!');
    } else if (entrant.ability === 'drizzle') {
      this.setWeather('rain', 5);
      await this.notifySay('¡Empezó a llover!');
    } else if (entrant.ability === 'sandstream') {
      this.setWeather('sand', 5);
      await this.notifySay('¡Se desató una tormenta de arena!');
    } else if (entrant.ability === 'snowwarning') {
      this.setWeather('hail', 5);
      await this.notifySay('¡Empezó a granizar!');
    }
    this.notifyHud();
  }

  setWeather(w, turns = 5) {
    this.weather = w;
    this.weatherTurns = turns;
    this.notifyWeather();
    this.notifyHud();
  }

  modifyStage(f, stat, delta) {
    const cur = f.stages[stat] || 0;
    const maxCap = this.isUncappedBoosts() ? 30 : 6;
    const next = Math.max(-6, Math.min(maxCap, cur + delta));
    f.stages[stat] = next;
    return next !== cur;
  }

  chooseEnemyAction(targetOverride = null) {
    const foe = this.activeEnemy;
    const target = targetOverride || this.activePlayer;
    const validMoves = foe.moves.filter(m => m.currentPp > 0);
    if (validMoves.length === 0) {
      return { type: 'move', move: { id: 'struggle', name: 'Combate', type: 'normal', cat: 'physical', power: 50, acc: 100, prio: 0, recoil: 0.25 } };
    }

    if (this.difficulty === 'novice') {
      return { type: 'move', move: validMoves[Math.floor(Math.random() * validMoves.length)] };
    }

    if (this.difficulty === 'champion' && !this.enemyLastSwitched) {
      const threatened = target.types.some(t => this.getTypeEffectiveness(t, foe.types) >= 2);
      const bench = this.enemyParty
        .map((p, idx) => ({ p, idx }))
        .filter(x => x.idx !== this.enemyIdx && x.p.hp > x.p.maxHp * 0.25);

      if (threatened && bench.length > 0 && foe.hp > foe.maxHp * 0.35) {
        let bestIdx = null;
        let bestVal = -99;
        for (const c of bench) {
          const inc = Math.max(...target.types.map(t => this.getTypeEffectiveness(t, c.p.types)));
          const out = Math.max(...c.p.moves.map(m => m.power > 0 ? this.getTypeEffectiveness(m.type, target.types) : 0.5));
          const score = out * 2 - inc * 2.5;
          if (score > bestVal && inc <= 1) {
            bestVal = score;
            bestIdx = c.idx;
          }
        }
        if (bestIdx !== null && bestVal > 0.5) {
          this.enemyLastSwitched = true;
          return { type: 'switch', index: bestIdx };
        }
      }
    }
    this.enemyLastSwitched = false;

    let bestMove = validMoves[0];
    let bestScore = -999;

    for (const m of validMoves) {
      let score = 0;
      if (m.cat === 'status') {
        if (m.heal && foe.hp < foe.maxHp * 0.45) score = 76;
        else if (m.selfBoost && foe.hp > foe.maxHp * 0.6 && this.difficulty === 'champion') score = 58;
        else if (m.status && !target.status) {
          if (m.status.type === 'brn' && !target.types.includes('fire') && target.baseStats.atk >= target.baseStats.spa) score = 55;
          else if (m.status.type === 'par' && !target.types.includes('electric') && !target.types.includes('ground')) score = 52;
          else if ((m.status.type === 'slp' || m.status.type === 'psn') && this.difficulty === 'champion') score = 50;
          else score = 15;
        } else score = 5;
      } else {
        const eff = this.getTypeEffectiveness(m.type, target.types);
        if (eff === 0 || (m.type === 'ground' && target.ability === 'levitate')) {
          score = -100;
        } else {
          const stab = foe.types.includes(m.type) ? 1.5 : 1;
          const est = this.estimateDamage(foe, target, m);
          score = est * 0.8 + eff * 18 * stab;
          if (est >= target.hp) score += 120 + m.prio * 30;
          if (m.acc < 90) score -= (100 - m.acc) * 0.4;
        }
      }
      if (this.difficulty === 'trainer') score += Math.random() * 14;
      if (score > bestScore) {
        bestScore = score;
        bestMove = m;
      }
    }
    return { type: 'move', move: bestMove };
  }

  estimateDamage(att, def, move) {
    if (!move.power) return 0;
    const eff = this.getTypeEffectiveness(move.type, def.types);
    if (eff === 0) return 0;
    const atkStat = move.cat === 'physical' ? this.getEffectiveStat(att, 'atk') : this.getEffectiveStat(att, 'spa');
    const defStat = move.cat === 'physical' ? this.getEffectiveStat(def, 'def') : this.getEffectiveStat(def, 'spd');
    let dmg = (((2 * att.level / 5 + 2) * move.power * (atkStat / defStat)) / 50 + 2);
    if (att.types.includes(move.type)) dmg *= 1.5;
    dmg *= eff;
    if (move.cat === 'physical' && att.status === 'brn' && att.ability !== 'guts') dmg *= 0.5;
    return Math.max(1, Math.floor(dmg));
  }

  async submitPlayerMove(moveIdx) {
    if (this.state !== 'CHOOSING') return;
    const move = this.activePlayer.moves[moveIdx];
    if (!move || move.currentPp <= 0) return;

    if (this.mode === 'p2p') {
      this.submitP2PLocalAction({ type: 'move', moveIdx });
      return;
    }

    this.state = 'BUSY';
    this.ui.setControlsDisabled(true);
    const enemyAct = this.chooseEnemyAction();
    await this.resolveTurn({ type: 'move', move }, enemyAct);
  }

  async submitPlayerSwitch(targetIdx) {
    if (this.mode === 'p2p') {
      const chosen = this.playerParty[targetIdx];
      if (!chosen || chosen.hp <= 0 || targetIdx === this.playerIdx) return;
      if (this.p2pSubMode === 'coop' && chosen.owner && chosen.owner !== this.p2pRole) return;
      if (this.state === 'SWITCH_FORCED') {
        this.submitP2PLocalAction({ type: 'switch', index: targetIdx }, true);
        return;
      }
      if (this.state !== 'CHOOSING') return;
      this.submitP2PLocalAction({ type: 'switch', index: targetIdx }, false);
      return;
    }

    if (this.state === 'SWITCH_FORCED') {
      const chosen = this.playerParty[targetIdx];
      if (!chosen || chosen.hp <= 0) return;
      this.state = 'BUSY';
      this.playerIdx = targetIdx;
      this.ui.updateBattleHUD(this);
      this.ui.playEntranceAnim('player', this.activePlayer.shiny);
      await this.ui.say(`¡Adelante, ${this.activePlayer.name.toUpperCase()}!`);
      await this.triggerEntryAbilities(this.activePlayer, this.activeEnemy, 'player');
      this.state = 'CHOOSING';
      this.ui.showCommandRoot(this);
      return;
    }

    if (this.state !== 'CHOOSING') return;
    if (targetIdx === this.playerIdx || this.playerParty[targetIdx].hp <= 0) return;
    this.state = 'BUSY';
    this.ui.setControlsDisabled(true);
    const enemyAct = this.chooseEnemyAction();
    await this.resolveTurn({ type: 'switch', index: targetIdx }, enemyAct);
  }

  async submitBagAction(bagKey) {
    if (this.mode === 'p2p') return;
    if (this.state !== 'CHOOSING') return;
    if ((this.data.meta.bag[bagKey] || 0) <= 0) return;
    this.state = 'BUSY';
    this.ui.setControlsDisabled(true);
    const enemyAct = this.chooseEnemyAction();
    await this.resolveTurn({ type: 'bag', bagKey }, enemyAct);
  }

  submitP2PLocalAction(act, isForcedSwitch = false) {
    this.state = 'WAITING_REMOTE';
    this.ui.setControlsDisabled(true);

    if (this.p2pRole === 'guest') {
      const phase = isForcedSwitch ? 'SWITCH_FORCED' : 'CHOOSING';
      this.ui.setBattleDialogImmediate(
        isForcedSwitch ? 'Enviando relevo al Host...' : `Esperando movimiento de ${this.p2pHostName}...`
      );
      this.ui.sendP2PAction({
        type: 'p2p_action',
        matchId: this.p2pMatchId,
        turn: this.turn,
        phase,
        act
      });
      return;
    }

    if (isForcedSwitch) {
      this.p2pForcedSwitchHostAct = act;
      if (this.p2pPendingSwitchGuest && !this.p2pForcedSwitchGuestAct) {
        this.ui.setBattleDialogImmediate(`Esperando relevo de ${this.p2pGuestName}...`);
      } else {
        this.maybeFinalizeHostForcedSwitches();
      }
      return;
    }

    this.p2pPendingHostAct = act;
    const key = `${this.turn}:CHOOSING`;
    if (this.p2pSubMode === 'coop' && !this.getCoopOwnerAlive('guest')) {
      this.executeHostP2PTurn(this.p2pPendingHostAct, { type: 'spectate' });
      return;
    }
    if (this.p2pPendingGuestActs.has(key)) {
      const guestAct = this.p2pPendingGuestActs.get(key);
      this.p2pPendingGuestActs.delete(key);
      this.executeHostP2PTurn(this.p2pPendingHostAct, guestAct);
    } else {
      this.ui.setBattleDialogImmediate(`Esperando decisión de ${this.p2pGuestName}...`);
    }
  }

  receiveP2PGuestAction(payload) {
    if (this.mode !== 'p2p' || this.p2pRole !== 'host') return;
    if (!payload || payload.matchId !== this.p2pMatchId || this.p2pPhase === 'ENDED') return;
    if (payload.turn !== this.turn || !payload.act) return;

    if (payload.phase === 'SWITCH_FORCED' && this.p2pPhase === 'SWITCH_FORCED') {
      if (!this.p2pPendingSwitchGuest) return;
      const idx = Number(payload.act.index);
      if (this.p2pSubMode === 'coop') {
        const target = this.playerParty[idx];
        if (!target || target.owner !== 'guest' || target.hp <= 0 || idx === this.p2pGuestCoopIdx) return;
      } else {
        const target = this.enemyParty[idx];
        if (!target || target.hp <= 0 || idx === this.enemyIdx) return;
      }
      this.p2pForcedSwitchGuestAct = { type: 'switch', index: idx };
      this.maybeFinalizeHostForcedSwitches();
      return;
    }

    if (payload.phase === 'CHOOSING') {
      const key = `${this.turn}:CHOOSING`;
      if (this.p2pPendingGuestActs.has(key)) return;
      this.p2pPendingGuestActs.set(key, payload.act);
      if (this.p2pSubMode === 'coop' && !this.getCoopOwnerAlive('host') && this.p2pPhase === 'CHOOSING') {
        const guestAct = this.p2pPendingGuestActs.get(key);
        this.p2pPendingGuestActs.delete(key);
        this.executeHostP2PTurn({ type: 'spectate' }, guestAct);
        return;
      }
      if (this.p2pPendingHostAct && this.p2pPhase === 'CHOOSING') {
        const hostAct = this.p2pPendingHostAct;
        const guestAct = this.p2pPendingGuestActs.get(key);
        this.p2pPendingGuestActs.delete(key);
        this.executeHostP2PTurn(hostAct, guestAct);
      }
    }
  }

  normalizeP2PAction(side, rawAct) {
    if (this.p2pSubMode === 'coop') {
      if (rawAct?.type === 'spectate') return { type: 'spectate' };
      if (side === 'host' || side === 'guest') {
        const idx = side === 'host' ? this.p2pHostIdx : this.p2pGuestCoopIdx;
        const actor = this.playerParty[idx];
        if (!actor || actor.hp <= 0) return { type: 'spectate' };
        if (rawAct?.type === 'switch') {
          const tIdx = Number(rawAct.index);
          const cand = this.playerParty[tIdx];
          if (cand && cand.owner === side && cand.hp > 0 && tIdx !== idx) {
            return { type: 'switch', index: tIdx };
          }
        }
        const mv = actor.moves?.[Number(rawAct?.moveIdx)];
        if (mv && mv.currentPp > 0) return { type: 'move', move: mv };
        const anyValid = actor.moves?.find(m => m.currentPp > 0);
        if (anyValid) return { type: 'move', move: anyValid };
        return { type: 'move', move: { id: 'struggle', name: 'Combate', type: 'normal', cat: 'physical', power: 50, acc: 100, prio: 0, recoil: 0.25 } };
      }
    }

    const actor = side === 'player' ? this.activePlayer : this.activeEnemy;
    const party = side === 'player' ? this.playerParty : this.enemyParty;
    const activeIdx = side === 'player' ? this.playerIdx : this.enemyIdx;

    if (rawAct?.type === 'switch') {
      const idx = Number(rawAct.index);
      if (party[idx] && party[idx].hp > 0 && idx !== activeIdx) {
        return { type: 'switch', index: idx };
      }
    }
    const moveIdx = Number(rawAct?.moveIdx);
    const move = actor?.moves?.[moveIdx];
    if (move && move.currentPp > 0) {
      return { type: 'move', move };
    }
    const anyValid = actor?.moves?.find(m => m.currentPp > 0);
    if (anyValid) return { type: 'move', move: anyValid };
    return { type: 'move', move: { id: 'struggle', name: 'Combate', type: 'normal', cat: 'physical', power: 50, acc: 100, prio: 0, recoil: 0.25 } };
  }

  async executeHostP2PTurn(rawHostAct, rawGuestAct) {
    if (this.p2pPhase !== 'CHOOSING') return;
    if (this.p2pSubMode === 'coop') {
      await this.executeHostP2PCoopTurn(rawHostAct, rawGuestAct);
      return;
    }

    this.p2pPhase = 'RESOLVING';
    this.p2pPendingHostAct = null;
    this.state = 'BUSY';
    this.p2pTrace = [];

    const hostAct = this.normalizeP2PAction('player', rawHostAct);
    const guestAct = this.normalizeP2PAction('enemy', rawGuestAct);

    const queue = [
      { side: 'player', act: hostAct },
      { side: 'enemy', act: guestAct }
    ];

    const getActionPrio = (item) => {
      if (item.act.type === 'switch') return 6;
      const actor = item.side === 'player' ? this.activePlayer : this.activeEnemy;
      return (item.act.move.prio || 0) + (actor.item === 'infinitescarf' ? 3 : 0);
    };

    queue.sort((a, b) => {
      const pA = getActionPrio(a);
      const pB = getActionPrio(b);
      if (pA !== pB) return pB - pA;
      const sA = this.getEffectiveStat(a.side === 'player' ? this.activePlayer : this.activeEnemy, 'spe');
      const sB = this.getEffectiveStat(b.side === 'player' ? this.activePlayer : this.activeEnemy, 'spe');
      if (sA !== sB) return sB - sA;
      return Math.random() < 0.5 ? -1 : 1;
    });

    const faintShown = { player: false, enemy: false };
    let firstFaintedSide = null;
    const markFaintIfDead = async (sideKey) => {
      const f = sideKey === 'player' ? this.activePlayer : this.activeEnemy;
      if (f && f.hp <= 0 && !faintShown[sideKey]) {
        faintShown[sideKey] = true;
        if (!firstFaintedSide) firstFaintedSide = sideKey;
        const [nH, nG] = this.actorNames(sideKey, f);
        this.notifySound('faint');
        this.notifyFaint(sideKey);
        this.notifyHud();
        await this.notifySay(`¡${nH} se debilitó!`, `¡${nG} se debilitó!`);
      }
    };

    for (const item of queue) {
      const actor = item.side === 'player' ? this.activePlayer : this.activeEnemy;
      const foe = item.side === 'player' ? this.activeEnemy : this.activePlayer;
      if (!actor || actor.hp <= 0) continue;

      if (item.act.type === 'switch') {
        this.resetCombo(item.side);
        const [oldH, oldG] = this.actorNames(item.side, actor);
        await this.notifySay(`¡Vuelve, ${oldH}!`, `¡Vuelve, ${oldG}!`);
        if (item.side === 'player') this.playerIdx = item.act.index;
        else this.enemyIdx = item.act.index;

        const nextF = item.side === 'player' ? this.activePlayer : this.activeEnemy;
        const [newH, newG] = this.actorNames(item.side, nextF);
        this.notifyHud();
        this.notifyEntrance(item.side, nextF.shiny);
        await this.notifySay(`¡Adelante, ${newH}!`, `¡Adelante, ${newG}!`);
        await this.triggerEntryAbilities(nextF, foe, item.side);
      } else {
        if (!foe || foe.hp <= 0) continue;
        await this.executeMove(item.side, actor, foe, item.act.move);
        await markFaintIfDead('enemy');
        await markFaintIfDead('player');
      }
    }

    const hostAliveNow = this.playerParty.some(p => p.hp > 0);
    const guestAliveNow = this.enemyParty.some(p => p.hp > 0);
    if (hostAliveNow && guestAliveNow) {
      await this.resolveEndOfTurn();
      await markFaintIfDead('enemy');
      await markFaintIfDead('player');
    }

    const hostAlive = this.playerParty.some(p => p.hp > 0);
    const guestAlive = this.enemyParty.some(p => p.hp > 0);

    if (!hostAlive || !guestAlive) {
      this.p2pPhase = 'ENDED';
      if (hostAlive && !guestAlive) {
        this.p2pWinner = 'host';
        this.p2pWinReason = `${this.p2pHostName} venció a todo el equipo rival en el turno ${this.turn}.`;
      } else if (!hostAlive && guestAlive) {
        this.p2pWinner = 'guest';
        this.p2pWinReason = `${this.p2pGuestName} venció a todo el equipo rival en el turno ${this.turn}.`;
      } else {
        this.p2pWinner = firstFaintedSide === 'enemy' ? 'host' : 'guest';
        this.p2pWinReason = 'Doble KO simultáneo en el último turno.';
      }
      this.notifySound('victory');
      await this.notifySay(
        this.p2pWinner === 'host' ? `¡Victoria de ${this.p2pHostName}!` : `¡${this.p2pGuestName} ganó el combate!`,
        this.p2pWinner === 'guest' ? `¡Victoria de ${this.p2pGuestName}!` : `¡${this.p2pHostName} ganó el combate!`
      );
    } else if (this.activePlayer.hp <= 0 || this.activeEnemy.hp <= 0) {
      this.p2pPhase = 'SWITCH_FORCED';
      this.p2pPendingSwitchHost = this.activePlayer.hp <= 0;
      this.p2pPendingSwitchGuest = this.activeEnemy.hp <= 0;
      this.p2pForcedSwitchHostAct = null;
      this.p2pForcedSwitchGuestAct = null;
    } else {
      this.turn += 1;
      this.p2pPhase = 'CHOOSING';
    }

    this.p2pSeq += 1;
    const bundle = {
      type: 'p2p_turn_bundle',
      matchId: this.p2pMatchId,
      seq: this.p2pSeq,
      events: this.p2pTrace,
      snapshot: this.exportAuthoritativeSnapshot()
    };
    this.p2pTrace = null;
    this.ui.dispatchHostP2PBundle(bundle);
  }

  async executeHostP2PCoopTurn(rawHostAct, rawGuestAct) {
    this.p2pPhase = 'RESOLVING';
    this.p2pPendingHostAct = null;
    this.state = 'BUSY';
    this.p2pTrace = [];

    const getSideFighter = (sideKey) => {
      if (sideKey === 'host') return this.playerParty[this.p2pHostIdx];
      if (sideKey === 'guest') return this.playerParty[this.p2pGuestCoopIdx];
      return this.enemyParty[this.enemyIdx];
    };

    const pickAliveAllySide = () => {
      const candidates = [];
      const hf = getSideFighter('host');
      const gf = getSideFighter('guest');
      if (hf && hf.hp > 0) candidates.push({ side: 'host', fighter: hf });
      if (gf && gf.hp > 0) candidates.push({ side: 'guest', fighter: gf });
      if (candidates.length === 0) return null;
      return candidates[Math.floor(Math.random() * candidates.length)];
    };

    const hostAct = this.normalizeP2PAction('host', rawHostAct);
    const guestAct = this.normalizeP2PAction('guest', rawGuestAct);
    const pickedTarget = pickAliveAllySide();
    const enemyAct = pickedTarget ? this.chooseEnemyAction(pickedTarget.fighter) : { type: 'spectate' };

    const queue = [];
    if (hostAct.type !== 'spectate') queue.push({ side: 'host', act: hostAct });
    if (guestAct.type !== 'spectate') queue.push({ side: 'guest', act: guestAct });
    if (enemyAct.type !== 'spectate') queue.push({ side: 'enemy', act: enemyAct, targetSide: pickedTarget?.side || 'host' });

    const getActionPrio = (item) => {
      if (item.act.type === 'switch') return 6;
      const actor = getSideFighter(item.side);
      return (item.act.move?.prio || 0) + (actor?.item === 'infinitescarf' ? 3 : 0);
    };

    queue.sort((a, b) => {
      const pA = getActionPrio(a);
      const pB = getActionPrio(b);
      if (pA !== pB) return pB - pA;
      const sA = this.getEffectiveStat(getSideFighter(a.side), 'spe');
      const sB = this.getEffectiveStat(getSideFighter(b.side), 'spe');
      if (sA !== sB) return sB - sA;
      return Math.random() < 0.5 ? -1 : 1;
    });

    const faintShown = { host: false, guest: false, enemy: false };
    const markFaintIfDead = async (sideKey) => {
      const f = getSideFighter(sideKey);
      if (f && f.hp <= 0 && !faintShown[sideKey]) {
        faintShown[sideKey] = true;
        const [nH, nG] = this.actorNames(sideKey, f);
        this.notifySound('faint');
        this.notifyFaint(sideKey);
        this.notifyHud();
        await this.notifySay(`¡${nH} se debilitó!`, `¡${nG} se debilitó!`);
      }
    };

    for (const item of queue) {
      const actor = getSideFighter(item.side);
      if (!actor || actor.hp <= 0) continue;

      if (item.act.type === 'switch') {
        this.resetCombo(item.side);
        const [oldH, oldG] = this.actorNames(item.side, actor);
        await this.notifySay(`¡Vuelve, ${oldH}!`, `¡Vuelve, ${oldG}!`);
        if (item.side === 'host') {
          this.p2pHostIdx = item.act.index;
          this.playerIdx = this.p2pHostIdx;
        } else if (item.side === 'guest') {
          this.p2pGuestCoopIdx = item.act.index;
        } else {
          this.enemyIdx = item.act.index;
        }
        const nextF = getSideFighter(item.side);
        const [newH, newG] = this.actorNames(item.side, nextF);
        this.notifyHud();
        this.notifyEntrance(item.side, nextF.shiny);
        await this.notifySay(`¡Adelante, ${newH}!`, `¡Adelante, ${newG}!`);
        const entryFoe = item.side === 'enemy' ? (pickAliveAllySide()?.fighter || getSideFighter('host')) : getSideFighter('enemy');
        await this.triggerEntryAbilities(nextF, entryFoe, item.side);
      } else if (item.act.type === 'move') {
        let tgtSide = item.side === 'enemy' ? (item.targetSide || 'host') : 'enemy';
        let foe = getSideFighter(tgtSide);
        if (!foe || foe.hp <= 0) {
          if (item.side === 'enemy') {
            const alt = pickAliveAllySide();
            if (!alt) continue;
            tgtSide = alt.side;
            foe = alt.fighter;
          } else {
            continue;
          }
        }
        await this.executeMove(item.side, actor, foe, item.act.move, tgtSide);
        await markFaintIfDead('enemy');
        await markFaintIfDead('host');
        await markFaintIfDead('guest');
      }
    }

    const alliesAliveNow = this.playerParty.some(p => p.hp > 0);
    const bossesAliveNow = this.enemyParty.some(p => p.hp > 0);
    if (alliesAliveNow && bossesAliveNow) {
      await this.resolveEndOfTurn();
      await markFaintIfDead('enemy');
      await markFaintIfDead('host');
      await markFaintIfDead('guest');
    }

    const alliesAlive = this.playerParty.some(p => p.hp > 0);
    const bossesAlive = this.enemyParty.some(p => p.hp > 0);

    if (!bossesAlive) {
      this.p2pPhase = 'ENDED';
      this.p2pWinner = 'coop_win';
      this.p2pWinReason = `${this.p2pHostName} y ${this.p2pGuestName} derrotaron juntos al escuadrón jefe en el turno ${this.turn}.`;
      this.notifySound('victory');
      await this.notifySay(
        `¡Victoria cooperativa! Tú y ${this.p2pGuestName} vencisteis al escuadrón.`,
        `¡Victoria cooperativa! Tú y ${this.p2pHostName} vencisteis al escuadrón.`
      );
    } else if (!alliesAlive) {
      this.p2pPhase = 'ENDED';
      this.p2pWinner = 'enemy';
      this.p2pWinReason = `El equipo jefe derrotó a ${this.p2pHostName} y ${this.p2pGuestName} en el turno ${this.turn}.`;
      this.notifySound('cancel');
      await this.notifySay('¡Todo vuestro equipo aliado ha caído!', '¡Todo vuestro equipo aliado ha caído!');
    } else {
      if (getSideFighter('enemy').hp <= 0) {
        const nextBossIdx = this.enemyParty.findIndex(p => p.hp > 0);
        if (nextBossIdx !== -1) {
          this.enemyIdx = nextBossIdx;
          const boss = this.enemyParty[this.enemyIdx];
          this.notifyHud();
          this.notifyEntrance('enemy', boss.shiny);
          await this.notifySay(
            `¡Irrupción en la arena! Sale ${boss.name.toUpperCase()} Jefe (Nv.${boss.level}).`,
            `¡Irrupción en la arena! Sale ${boss.name.toUpperCase()} Jefe (Nv.${boss.level}).`
          );
          const foeSample = pickAliveAllySide()?.fighter || getSideFighter('host');
          await this.triggerEntryAbilities(boss, foeSample, 'enemy');
        }
      }

      const hostMustSwitch = getSideFighter('host')?.hp <= 0 && this.getCoopOwnerAlive('host');
      const guestMustSwitch = getSideFighter('guest')?.hp <= 0 && this.getCoopOwnerAlive('guest');

      if (hostMustSwitch || guestMustSwitch) {
        this.p2pPhase = 'SWITCH_FORCED';
        this.p2pPendingSwitchHost = hostMustSwitch;
        this.p2pPendingSwitchGuest = guestMustSwitch;
        this.p2pForcedSwitchHostAct = null;
        this.p2pForcedSwitchGuestAct = null;
      } else {
        this.turn += 1;
        this.p2pPhase = 'CHOOSING';
      }
    }

    this.p2pSeq += 1;
    const bundle = {
      type: 'p2p_turn_bundle',
      matchId: this.p2pMatchId,
      seq: this.p2pSeq,
      events: this.p2pTrace,
      snapshot: this.exportAuthoritativeSnapshot()
    };
    this.p2pTrace = null;
    this.ui.dispatchHostP2PBundle(bundle);
  }

  async maybeFinalizeHostForcedSwitches() {
    if (this.mode !== 'p2p' || this.p2pRole !== 'host' || this.p2pPhase !== 'SWITCH_FORCED') return false;
    if (this.p2pPendingSwitchHost && !this.p2pForcedSwitchHostAct) return false;
    if (this.p2pPendingSwitchGuest && !this.p2pForcedSwitchGuestAct) return false;

    this.p2pPhase = 'RESOLVING_SWITCH';
    this.p2pTrace = [];
    const entrants = [];

    if (this.p2pSubMode === 'coop') {
      if (this.p2pPendingSwitchHost && this.p2pForcedSwitchHostAct) {
        this.p2pHostIdx = this.p2pForcedSwitchHostAct.index;
        this.playerIdx = this.p2pHostIdx;
        this.resetCombo('host');
        const f = this.playerParty[this.p2pHostIdx];
        this.notifyHud();
        this.notifyEntrance('host', f.shiny);
        await this.notifySay(`¡Adelante, ${f.name.toUpperCase()}!`, `¡${this.p2pHostName} saca a ${f.name.toUpperCase()}!`);
        entrants.push({ side: 'host', fighter: f, foeSide: 'enemy', foe: this.activeEnemy });
      }
      if (this.p2pPendingSwitchGuest && this.p2pForcedSwitchGuestAct) {
        this.p2pGuestCoopIdx = this.p2pForcedSwitchGuestAct.index;
        this.resetCombo('guest');
        const f = this.playerParty[this.p2pGuestCoopIdx];
        this.notifyHud();
        this.notifyEntrance('guest', f.shiny);
        await this.notifySay(`¡${this.p2pGuestName} saca a ${f.name.toUpperCase()}!`, `¡Adelante, ${f.name.toUpperCase()}!`);
        entrants.push({ side: 'guest', fighter: f, foeSide: 'enemy', foe: this.activeEnemy });
      }
      entrants.sort((a, b) => this.getEffectiveStat(b.fighter, 'spe') - this.getEffectiveStat(a.fighter, 'spe'));
      for (const ent of entrants) {
        await this.triggerEntryAbilities(ent.fighter, this.activeEnemy, ent.side);
      }
    } else {
      if (this.p2pPendingSwitchHost && this.p2pForcedSwitchHostAct) {
        this.playerIdx = this.p2pForcedSwitchHostAct.index;
        this.resetCombo('player');
        const f = this.activePlayer;
        this.notifyHud();
        this.notifyEntrance('player', f.shiny);
        await this.notifySay(`¡Adelante, ${f.name.toUpperCase()}!`, `¡${this.p2pHostName} saca a ${f.name.toUpperCase()}!`);
        entrants.push({ side: 'player', fighter: f, foeSide: 'enemy', foe: this.activeEnemy });
      }
      if (this.p2pPendingSwitchGuest && this.p2pForcedSwitchGuestAct) {
        this.enemyIdx = this.p2pForcedSwitchGuestAct.index;
        this.resetCombo('enemy');
        const f = this.activeEnemy;
        this.notifyHud();
        this.notifyEntrance('enemy', f.shiny);
        await this.notifySay(`¡${this.p2pGuestName} saca a ${f.name.toUpperCase()}!`, `¡Adelante, ${f.name.toUpperCase()}!`);
        entrants.push({ side: 'enemy', fighter: f, foeSide: 'player', foe: this.activePlayer });
      }

      entrants.sort((a, b) => this.getEffectiveStat(b.fighter, 'spe') - this.getEffectiveStat(a.fighter, 'spe'));
      for (const ent of entrants) {
        const curFoe = ent.foeSide === 'enemy' ? this.activeEnemy : this.activePlayer;
        await this.triggerEntryAbilities(ent.fighter, curFoe, ent.side);
      }
    }

    this.p2pPendingSwitchHost = false;
    this.p2pPendingSwitchGuest = false;
    this.p2pForcedSwitchHostAct = null;
    this.p2pForcedSwitchGuestAct = null;
    this.turn += 1;
    this.p2pPhase = 'CHOOSING';
    this.p2pSeq += 1;

    const bundle = {
      type: 'p2p_turn_bundle',
      matchId: this.p2pMatchId,
      seq: this.p2pSeq,
      events: this.p2pTrace,
      snapshot: this.exportAuthoritativeSnapshot()
    };
    this.p2pTrace = null;
    this.ui.dispatchHostP2PBundle(bundle);
    return true;
  }

  async resolveTurn(playerAct, enemyAct) {
    const queue = [
      { side: 'player', act: playerAct },
      { side: 'enemy', act: enemyAct }
    ];

    const getActionPrio = (item) => {
      if (item.act.type === 'switch' || item.act.type === 'bag') return 6;
      const actor = item.side === 'player' ? this.activePlayer : this.activeEnemy;
      return (item.act.move.prio || 0) + (actor.item === 'infinitescarf' ? 3 : 0);
    };

    queue.sort((a, b) => {
      const pA = getActionPrio(a);
      const pB = getActionPrio(b);
      if (pA !== pB) return pB - pA;
      const sA = this.getEffectiveStat(a.side === 'player' ? this.activePlayer : this.activeEnemy, 'spe');
      const sB = this.getEffectiveStat(b.side === 'player' ? this.activePlayer : this.activeEnemy, 'spe');
      if (sA !== sB) return sB - sA;
      return Math.random() < 0.5 ? -1 : 1;
    });

    for (const item of queue) {
      if (this.state === 'ENDED') return;
      const actor = item.side === 'player' ? this.activePlayer : this.activeEnemy;
      const foe = item.side === 'player' ? this.activeEnemy : this.activePlayer;
      if (actor.hp <= 0) continue;

      if (item.act.type === 'bag') {
        const caught = await this.executeBagAction(item.act.bagKey);
        if (caught || this.state === 'ENDED') return;
      } else if (item.act.type === 'switch') {
        if (item.side === 'player') {
          this.playerCombo = 1.0;
          await this.ui.say(`¡Vuelve, ${actor.name.toUpperCase()}!`);
          this.playerIdx = item.act.index;
          this.ui.updateBattleHUD(this);
          this.ui.playEntranceAnim('player', this.activePlayer.shiny);
          await this.ui.say(`¡Adelante, ${this.activePlayer.name.toUpperCase()}!`);
          await this.triggerEntryAbilities(this.activePlayer, this.activeEnemy, 'player');
        } else {
          await this.ui.say(`El rival retira a ${actor.name.toUpperCase()}.`);
          this.enemyIdx = item.act.index;
          this.ui.updateBattleHUD(this);
          this.ui.playEntranceAnim('enemy', this.activeEnemy.shiny);
          await this.ui.say(`¡El rival saca a ${this.activeEnemy.name.toUpperCase()}!`);
          await this.triggerEntryAbilities(this.activeEnemy, this.activePlayer, 'enemy');
        }
      } else {
        if (foe.hp <= 0) continue;
        await this.executeMove(item.side, actor, foe, item.act.move);
        if (await this.checkFaints()) return;
      }
    }

    await this.resolveEndOfTurn();
    if (await this.checkFaints()) return;

    this.turn += 1;
    if (this.mode === 'chaos') {
      await this.applyChaosTwist(false);
    }
    this.state = 'CHOOSING';
    this.ui.updateBattleHUD(this);
    this.ui.showCommandRoot(this);
  }

  async executeBagAction(bagKey) {
    const p = this.activePlayer;
    const foe = this.activeEnemy;
    if ((this.data.meta.bag[bagKey] || 0) <= 0) return false;

    if (bagKey === 'potion' || bagKey === 'hyperpotion') {
      this.data.addBagItem(bagKey, -1);
      const healAmt = bagKey === 'hyperpotion' ? p.maxHp : 60;
      const before = p.hp;
      p.hp = Math.min(p.maxHp, p.hp + healAmt);
      this.sound.playHeal();
      this.ui.showFloatingText('player', `+${p.hp - before} PS`, 'heal');
      this.ui.updateBattleHUD(this);
      await this.ui.say(`¡Usaste ${bagKey === 'hyperpotion' ? 'Hiperpoción' : 'Poción'} en ${p.name.toUpperCase()}!`);
      return false;
    }
    if (bagKey === 'fullheal') {
      this.data.addBagItem('fullheal', -1);
      p.status = null;
      this.sound.playHeal();
      this.ui.updateBattleHUD(this);
      await this.ui.say(`¡${p.name.toUpperCase()} se curó de cualquier problema de estado!`);
      return false;
    }

    if (['pokeball', 'greatball', 'masterball'].includes(bagKey)) {
      if (!this.isWild) {
        await this.ui.say('¡No puedes robar el Pokémon de otro entrenador!');
        return false;
      }
      this.data.addBagItem(bagKey, -1);
      const ballMult = bagKey === 'masterball' ? 999 : (bagKey === 'greatball' ? 1.8 : 1.0);
      const ballName = bagKey === 'masterball' ? 'Master Ball' : (bagKey === 'greatball' ? 'Super Ball' : 'Poké Ball');
      await this.ui.say(`¡Lanzaste una ${ballName} a ${foe.name.toUpperCase()}!`);
      this.ui.spawnParticleFX('normal', 'enemy');

      const hpFactor = (3 * foe.maxHp - 2 * foe.hp) / (3 * foe.maxHp);
      const statusBonus = foe.status ? 1.45 : 1.0;
      const catchChance = bagKey === 'masterball' ? 1 : Math.min(0.95, hpFactor * 0.68 * ballMult * statusBonus);

      if (Math.random() <= catchChance) {
        this.sound.playVictory();
        const captured = this.data.buildMember(foe.speciesId, foe.level, {
          shiny: foe.shiny,
          item: foe.item,
          ability: foe.ability,
          moves: foe.moves.map(m => m.id)
        });
        const dest = this.data.grantPokemon(captured);
        this.data.meta.stats.caughtCount = (this.data.meta.stats.caughtCount || 0) + 1;
        this.data.saveMeta();
        this.ui.checkAchievements();
        this.state = 'ENDED';
        await this.ui.say(`¡${foe.name.toUpperCase()} fue atrapado y enviado a tu ${dest === 'team' ? 'equipo' : 'Caja PC'}!`);
        this.ui.handleBattleVictory(this, true);
        return true;
      } else {
        this.sound.playCancel();
        await this.ui.say(`¡Oh, no! ¡${foe.name.toUpperCase()} rompió la Ball!`);
        return false;
      }
    }
    return false;
  }

  async executeMove(side, attacker, defender, move, targetSide = null) {
    const foeSide = targetSide || (side === 'player' ? 'enemy' : 'player');
    const [aH, aG] = this.actorNames(side, attacker);
    const [dH, dG] = this.actorNames(foeSide, defender);

    if (attacker.status === 'slp') {
      if (attacker.sleepTurns > 0) {
        attacker.sleepTurns -= 1;
        await this.notifySay(`${aH} está dormido...`, `${aG} está dormido...`);
        return;
      }
      attacker.status = null;
      this.notifyHud();
      await this.notifySay(`¡${aH} se despertó!`, `¡${aG} se despertó!`);
    }

    if (attacker.status === 'frz') {
      if (move.type === 'fire' || Math.random() < 0.22) {
        attacker.status = null;
        this.notifyHud();
        await this.notifySay(`¡${aH} se descongeló!`, `¡${aG} se descongeló!`);
      } else {
        await this.notifySay(`¡${aH} está congelado!`, `¡${aG} está congelado!`);
        return;
      }
    }

    if (attacker.status === 'par' && Math.random() < 0.25) {
      await this.notifySay(`¡${aH} está paralizado y no se mueve!`, `¡${aG} está paralizado y no se mueve!`);
      return;
    }

    if (move.currentPp !== undefined) {
      move.currentPp = Math.max(0, move.currentPp - (defender.ability === 'pressure' ? 2 : 1));
    }

    await this.notifySay(`¡${aH} usó ${move.name.toUpperCase()}!`, `¡${aG} usó ${move.name.toUpperCase()}!`);

    let acc = move.acc || 100;
    if (this.weather === 'rain' && move.id === 'thunder') acc = 999;
    if (this.weather === 'hail' && move.id === 'blizzard') acc = 999;
    if (acc < 999 && Math.random() * 100 > acc) {
      this.resetCombo(side);
      this.notifySound('cancel');
      this.notifyFloat(foeSide, 'FALLÓ', 'weak');
      this.notifyHud();
      await this.notifySay('¡Pero falló!');
      return;
    }

    if (move.cat === 'status') {
      this.notifyParticles(move.type, move.selfBoost || move.heal ? side : foeSide);
      if (move.heal) {
        const before = attacker.hp;
        const amt = Math.max(1, Math.floor(attacker.maxHp * move.heal));
        attacker.hp = Math.min(attacker.maxHp, attacker.hp + amt);
        this.notifySound('heal');
        this.notifyFloat(side, `+${attacker.hp - before} PS`, 'heal');
        this.notifyHud();
        await this.notifySay(`¡${aH} recuperó PS!`, `¡${aG} recuperó PS!`);
      }
      if (move.weather) {
        this.setWeather(move.weather, 5);
        this.notifySound('stat', true);
        const names = { sun: 'sol intenso', rain: 'lluvia fuerte', sand: 'tormenta de arena', hail: 'granizo' };
        await this.notifySay(`¡El clima cambió a ${names[move.weather]}!`);
      }
      if (move.selfBoost) {
        for (const [st, dl] of Object.entries(move.selfBoost)) this.modifyStage(attacker, st, dl);
        this.notifySound('stat', true);
        this.notifyFloat(side, 'STATS +', 'boost');
        this.notifyHud();
        await this.notifySay(`¡Subieron las características de ${aH}!`, `¡Subieron las características de ${aG}!`);
      }
      if (move.foeDrop) {
        for (const [st, dl] of Object.entries(move.foeDrop)) this.modifyStage(defender, st, dl);
        this.notifySound('stat', false);
        this.notifyFloat(foeSide, 'STATS -', 'weak');
        this.notifyHud();
        await this.notifySay(`¡Bajaron las características de ${dH}!`, `¡Bajaron las características de ${dG}!`);
      }
      if (move.status) {
        await this.applyStatus(defender, foeSide, move.status.type, true);
      }
      return;
    }

    this.notifyLunge(side, move.cat);

    const eff = this.getTypeEffectiveness(move.type, defender.types);
    if (eff === 0) {
      await this.notifySay(`No afecta a ${dH}...`, `No afecta a ${dG}...`);
      return;
    }
    if (move.type === 'ground' && defender.ability === 'levitate') {
      await this.notifySay(`¡${dH} flota con Levitación!`, `¡${dG} flota con Levitación!`);
      return;
    }
    if (move.type === 'water' && defender.ability === 'waterabsorb') {
      const before = defender.hp;
      defender.hp = Math.min(defender.maxHp, defender.hp + Math.max(1, Math.floor(defender.maxHp * 0.25)));
      this.notifySound('heal');
      this.notifyFloat(foeSide, `+${defender.hp - before} PS`, 'heal');
      this.notifyHud();
      await this.notifySay(`¡Absorbe Agua curó a ${dH}!`, `¡Absorbe Agua curó a ${dG}!`);
      return;
    }
    if (move.type === 'fire' && defender.ability === 'flashfire') {
      defender.flashFireActive = true;
      this.notifySound('stat', true);
      this.notifyHud();
      await this.notifySay(`¡Absorbe Fuego potenció a ${dH}!`, `¡Absorbe Fuego potenció a ${dG}!`);
      return;
    }

    let hits = move.hits || 1;
    if (attacker.item === 'chaosorb' && hits === 1) hits = 2 + Math.floor(Math.random() * 4);
    if (this.hasDoubleTap(side)) hits += 1;

    let totalDamage = 0;
    let anyCrit = false;
    let survivedBy = null;

    for (let h = 0; h < hits; h++) {
      if (defender.hp <= 0) break;
      const isCrit = !!move.alwaysCrit || attacker.item === 'brokencharm' || Math.random() < (move.highCrit ? 0.125 : 0.0625);
      if (isCrit) {
        anyCrit = true;
        if (this.mode !== 'p2p' && side === 'player') {
          this.data.meta.stats.critsLanded = (this.data.meta.stats.critsLanded || 0) + 1;
        }
      }

      const atkStat = move.cat === 'physical'
        ? (isCrit && attacker.stages.atk < 0 ? attacker.baseStats.atk : this.getEffectiveStat(attacker, 'atk'))
        : (isCrit && attacker.stages.spa < 0 ? attacker.baseStats.spa : this.getEffectiveStat(attacker, 'spa'));
      const defStat = move.cat === 'physical'
        ? (isCrit && defender.stages.def > 0 ? defender.baseStats.def : this.getEffectiveStat(defender, 'def'))
        : (isCrit && defender.stages.spd > 0 ? defender.baseStats.spd : this.getEffectiveStat(defender, 'spd'));

      let wMult = 1;
      if (this.weather === 'sun') {
        if (move.type === 'fire') wMult = 1.5;
        if (move.type === 'water') wMult = 0.5;
      } else if (this.weather === 'rain') {
        if (move.type === 'water') wMult = 1.5;
        if (move.type === 'fire') wMult = 0.5;
      }

      const stab = attacker.types.includes(move.type) ? 1.5 : 1;
      const rand = 0.85 + Math.random() * 0.15;
      const comboMult = this.getComboMult(side);
      const doubleTapScale = (this.hasDoubleTap(side) && h === hits - 1 && hits > (move.hits || 1)) ? 0.5 : 1;
      let damage = Math.floor((((2 * attacker.level / 5 + 2) * move.power * (atkStat / defStat)) / 50 + 2) * wMult * (isCrit ? 1.5 : 1) * rand * stab * eff * comboMult * doubleTapScale);

      if (attacker.ability === 'blaze' && move.type === 'fire' && attacker.hp <= attacker.maxHp / 3) damage = Math.floor(damage * 1.5);
      if (attacker.ability === 'torrent' && move.type === 'water' && attacker.hp <= attacker.maxHp / 3) damage = Math.floor(damage * 1.5);
      if (attacker.ability === 'overgrow' && move.type === 'grass' && attacker.hp <= attacker.maxHp / 3) damage = Math.floor(damage * 1.5);
      if (attacker.flashFireActive && move.type === 'fire') damage = Math.floor(damage * 1.5);
      if (attacker.item === 'lifeorb') damage = Math.floor(damage * 1.3);
      if (attacker.item === 'brokencharm') damage = Math.floor(damage * 1.4);
      if (move.cat === 'physical' && attacker.status === 'brn' && attacker.ability !== 'guts') damage = Math.floor(damage * 0.5);

      damage = Math.max(1, damage);

      if (defender.hp === defender.maxHp && damage >= defender.hp) {
        if (defender.ability === 'sturdy') { damage = defender.hp - 1; survivedBy = 'sturdy'; }
        else if (defender.item === 'focussash' && !defender.itemUsed) { damage = defender.hp - 1; defender.itemUsed = true; survivedBy = 'focussash'; }
      }

      defender.hp = Math.max(0, defender.hp - damage);
      totalDamage += damage;
    }

    this.bumpCombo(side);

    this.notifyParticles(move.type, foeSide);
    this.notifyHit(foeSide, anyCrit || eff >= 2);
    this.notifySound('hit', eff);
    if (anyCrit) this.notifySound('crit');

    const effTone = anyCrit ? 'crit' : (eff >= 2 ? 'super' : (eff < 1 ? 'weak' : 'normal'));
    const dmgPop = anyCrit ? `-${totalDamage} ¡CRÍT!` : `-${totalDamage}`;
    this.notifyFloat(foeSide, dmgPop, effTone);
    this.notifyHud();

    const partsH = [];
    const partsG = [];
    if (hits > 1) { partsH.push(`Golpeó ${hits} veces`); partsG.push(`Golpeó ${hits} veces`); }
    if (eff >= 2) { partsH.push(`¡Es muy eficaz (x${eff})!`); partsG.push(`¡Es muy eficaz (x${eff})!`); }
    else if (eff < 1) { partsH.push(`No es muy eficaz (x${eff})...`); partsG.push(`No es muy eficaz (x${eff})...`); }
    if (anyCrit) { partsH.push('¡Golpe crítico!'); partsG.push('¡Golpe crítico!'); }
    if (survivedBy === 'sturdy') {
      partsH.push(`¡${dH} aguantó con Robustez!`);
      partsG.push(`¡${dG} aguantó con Robustez!`);
    }
    if (survivedBy === 'focussash') {
      partsH.push(`¡${dH} resistió con Banda Focus!`);
      partsG.push(`¡${dG} resistió con Banda Focus!`);
    }

    if (partsH.length > 0) {
      await this.notifySay(partsH.join(' '), partsG.join(' '));
    }

    if (this.mode !== 'p2p' && anyCrit && side === 'player') this.data.saveMeta();

    if ((move.drain || attacker.item === 'vampireclaw') && totalDamage > 0) {
      const drainPct = move.drain || 0.5;
      const before = attacker.hp;
      attacker.hp = Math.min(attacker.maxHp, attacker.hp + Math.max(1, Math.floor(totalDamage * drainPct)));
      this.notifySound('heal');
      this.notifyFloat(side, `+${attacker.hp - before} PS`, 'heal');
      this.notifyHud();
      await this.notifySay(`¡${aH} absorbió energía!`, `¡${aG} absorbió energía!`);
    }

    if (attacker.item === 'vampireclaw' && defender.hp >= 0) {
      const keys = ['atk', 'spa', 'spe'];
      const pick = keys[Math.floor(Math.random() * keys.length)];
      this.modifyStage(attacker, pick, 1);
      this.modifyStage(defender, pick, -1);
      this.notifySound('stat', true);
      this.notifyHud();
    }

    if (move.stealStages) {
      let stole = false;
      for (const st of Object.keys(defender.stages)) {
        if (defender.stages[st] > 0) {
          this.modifyStage(attacker, st, defender.stages[st]);
          defender.stages[st] = 0;
          stole = true;
        }
      }
      if (stole) {
        this.notifySound('stat', true);
        this.notifyFloat(side, 'ROBO +', 'boost');
        this.notifyHud();
        await this.notifySay(`¡${aH} robó las mejoras del rival!`, `¡${aG} robó las mejoras del rival!`);
      }
    }

    if (move.postSelfBoost && attacker.hp > 0) {
      for (const [st, dl] of Object.entries(move.postSelfBoost)) this.modifyStage(attacker, st, dl);
      this.notifySound('stat', true);
      this.notifyFloat(side, 'TURBO +', 'boost');
      this.notifyHud();
      await this.notifySay(`¡${aH} sobrecargó sus estadísticas!`, `¡${aG} sobrecargó sus estadísticas!`);
    }

    if (move.recoil && totalDamage > 0) {
      const recDmg = Math.max(1, Math.floor(totalDamage * move.recoil));
      attacker.hp = Math.max(0, attacker.hp - recDmg);
      this.notifyFloat(side, `-${recDmg}`, 'weak');
      this.notifyHud();
      await this.notifySay(`¡${aH} sufrió retroceso!`, `¡${aG} sufrió retroceso!`);
    }

    if (attacker.item === 'lifeorb' && attacker.hp > 0 && attacker.item !== 'chaosorb') {
      const loDmg = Math.max(1, Math.floor(attacker.maxHp * 0.1));
      attacker.hp = Math.max(0, attacker.hp - loDmg);
      this.notifyFloat(side, `-${loDmg}`, 'weak');
      this.notifyHud();
    }

    if (move.selfDrop && attacker.hp > 0) {
      for (const [st, dl] of Object.entries(move.selfDrop)) this.modifyStage(attacker, st, dl);
      this.notifySound('stat', false);
      this.notifyHud();
    }

    if (move.cat === 'physical' && attacker.hp > 0) {
      if (defender.item === 'rockyhelmet') {
        const chip = Math.max(1, Math.floor(attacker.maxHp / 6));
        attacker.hp = Math.max(0, attacker.hp - chip);
        this.notifyFloat(side, `-${chip}`, 'weak');
        this.notifyHud();
        await this.notifySay(`¡Casco Dentado hirió a ${aH}!`, `¡Casco Dentado hirió a ${aG}!`);
      } else if (defender.ability === 'roughskin') {
        const chip = Math.max(1, Math.floor(attacker.maxHp / 8));
        attacker.hp = Math.max(0, attacker.hp - chip);
        this.notifyFloat(side, `-${chip}`, 'weak');
        this.notifyHud();
        await this.notifySay(`¡Piel Tosca hirió a ${aH}!`, `¡Piel Tosca hirió a ${aG}!`);
      }
    }

    if (defender.hp > 0 && defender.hp <= defender.maxHp * 0.5 && !defender.itemUsed) {
      if (defender.item === 'goldberry') {
        defender.itemUsed = true;
        const heal = defender.maxHp - defender.hp;
        defender.hp = defender.maxHp;
        this.notifySound('heal');
        this.notifyFloat(foeSide, `+${heal} PS`, 'heal');
        this.notifyHud();
        await this.notifySay(`¡${dH} comió Baya Dorada y recuperó todos sus PS!`, `¡${dG} comió Baya Dorada y recuperó todos sus PS!`);
      } else if (defender.item === 'sitrusberry') {
        defender.itemUsed = true;
        const heal = Math.floor(defender.maxHp * 0.25);
        defender.hp = Math.min(defender.maxHp, defender.hp + heal);
        this.notifySound('heal');
        this.notifyFloat(foeSide, `+${heal} PS`, 'heal');
        this.notifyHud();
        await this.notifySay(`¡${dH} comió Baya Zidra!`, `¡${dG} comió Baya Zidra!`);
      }
    }

    if (defender.hp > 0 && move.status && Math.random() * 100 < move.status.chance) {
      await this.applyStatus(defender, foeSide, move.status.type, false);
    }
    if (this.mode !== 'p2p') this.ui.checkAchievements();
  }

  async applyStatus(target, targetSide, st, verbose) {
    const [tH, tG] = this.actorNames(targetSide, target);
    if (target.status) {
      if (verbose) await this.notifySay(`¡${tH} ya tiene un estado alterado!`, `¡${tG} ya tiene un estado alterado!`);
      return;
    }
    if (st === 'brn' && target.types.includes('fire')) { if (verbose) await this.notifySay('No afecta.'); return; }
    if (st === 'par' && target.types.includes('electric')) { if (verbose) await this.notifySay('No afecta.'); return; }
    if (st === 'psn' && (target.types.includes('poison') || target.types.includes('steel'))) { if (verbose) await this.notifySay('No afecta.'); return; }
    if (st === 'frz' && target.types.includes('ice')) return;

    target.status = st;
    if (st === 'slp') target.sleepTurns = 1 + Math.floor(Math.random() * 2);
    this.notifySound('stat', false);
    this.notifyHud();
    const buildMsg = (name) => ({
      brn: `¡${name} sufrió quemaduras!`,
      par: `¡${name} fue paralizado!`,
      psn: `¡${name} fue envenenado!`,
      slp: `¡${name} se durmió!`,
      frz: `¡${name} quedó congelado!`
    }[st]);
    await this.notifySay(buildMsg(tH), buildMsg(tG));
  }

  async resolveEndOfTurn() {
    const activeEntries = (this.mode === 'p2p' && this.p2pSubMode === 'coop')
      ? [['host', this.playerParty[this.p2pHostIdx]], ['guest', this.playerParty[this.p2pGuestCoopIdx]], ['enemy', this.activeEnemy]]
      : [['player', this.activePlayer], ['enemy', this.activeEnemy]];

    if (this.weather !== 'clear') {
      this.weatherTurns -= 1;
      if (this.weatherTurns <= 0) {
        this.setWeather('clear', 0);
        await this.notifySay('El clima volvió a la normalidad.');
      } else {
        this.notifyWeather();
        this.notifyHud();
        if (this.weather === 'sun') {
          await this.notifySay(`Sol intenso activo (${this.weatherTurns}t): Fuego x1.5 / Agua x0.5.`);
        } else if (this.weather === 'rain') {
          await this.notifySay(`Lluvia intensa activa (${this.weatherTurns}t): Agua x1.5 / Fuego x0.5.`);
        } else if (this.weather === 'sand' || this.weather === 'hail') {
          const wType = this.weather === 'sand' ? 'rock' : 'ice';
          for (const [sideKey, f] of activeEntries) {
            if (!f || f.hp <= 0) continue;
            const immSand = this.weather === 'sand' && (f.types.includes('rock') || f.types.includes('ground') || f.types.includes('steel'));
            const immHail = this.weather === 'hail' && f.types.includes('ice');
            if (!immSand && !immHail) {
              const dmg = Math.max(1, Math.floor(f.maxHp / 16));
              f.hp = Math.max(0, f.hp - dmg);
              const [fH, fG] = this.actorNames(sideKey, f);
              this.notifyParticles(wType, sideKey);
              this.notifyFloat(sideKey, `-${dmg}`, 'weak');
              this.notifyHud();
              const wPrefix = this.weather === 'sand' ? 'La tormenta de arena' : 'El granizo';
              await this.notifySay(`¡${wPrefix} daña a ${fH}!`, `¡${wPrefix} daña a ${fG}!`);
            }
          }
        }
      }
    }

    for (const [sideKey, f] of activeEntries) {
      if (!f || f.hp <= 0) continue;
      const [fH, fG] = this.actorNames(sideKey, f);
      if (f.item === 'leftovers' && f.hp < f.maxHp) {
        const heal = Math.max(1, Math.floor(f.maxHp / 16));
        f.hp = Math.min(f.maxHp, f.hp + heal);
        this.notifyFloat(sideKey, `+${heal} PS`, 'heal');
        this.notifyHud();
        await this.notifySay(`¡${fH} recuperó PS con Restos!`, `¡${fG} recuperó PS con Restos!`);
      }
      if (f.status === 'brn' || f.status === 'psn') {
        const dmg = Math.max(1, Math.floor(f.maxHp / (f.status === 'psn' ? 8 : 16)));
        f.hp = Math.max(0, f.hp - dmg);
        this.notifyParticles(f.status === 'brn' ? 'fire' : 'poison', sideKey);
        this.notifyFloat(sideKey, `-${dmg}`, 'weak');
        this.notifyHud();
        await this.notifySay(
          f.status === 'brn' ? `¡La quemadura daña a ${fH}!` : `¡El veneno daña a ${fH}!`,
          f.status === 'brn' ? `¡La quemadura daña a ${fG}!` : `¡El veneno daña a ${fG}!`
        );
      }
      if (f.hp > 0 && f.ability === 'speedboost') {
        if (this.modifyStage(f, 'spe', 1)) {
          this.notifySound('stat', true);
          this.notifyFloat(sideKey, '+1 VEL', 'boost');
          this.notifyHud();
          await this.notifySay(`¡Impulso subió la Velocidad de ${fH}!`, `¡Impulso subió la Velocidad de ${fG}!`);
        }
      }
    }
  }

  async checkFaints() {
    if (this.activeEnemy.hp <= 0) {
      this.sound.playFaint();
      this.ui.playFaintAnim('enemy');
      await this.ui.say(`¡${this.activeEnemy.name.toUpperCase()} rival cayó debilitado!`);

      if ((this.mode === 'tower' || this.mode === 'story') && this.activePlayer.hp > 0) {
        this.activePlayer.xp += this.mode === 'story' ? 65 : (55 + this.towerFloor * 10);
        if (this.activePlayer.xp >= 100) {
          this.activePlayer.xp -= 100;
          this.activePlayer.level = Math.min(100, this.activePlayer.level + 1);
          this.activePlayer.maxHp += 4;
          this.activePlayer.hp += 4;
          this.activePlayer.baseStats.atk += 2;
          this.activePlayer.baseStats.def += 2;
          this.activePlayer.baseStats.spa += 2;
          this.activePlayer.baseStats.spd += 2;
          this.activePlayer.baseStats.spe += 2;
          this.sound.playLevelUp();
          this.ui.showFloatingText('player', `NIVEL ${this.activePlayer.level}`, 'boost');
          this.ui.updateBattleHUD(this);
          await this.ui.say(`¡${this.activePlayer.name.toUpperCase()} subió al Nivel ${this.activePlayer.level}!`);
        } else {
          this.ui.updateBattleHUD(this);
        }
        if (this.mode === 'story' && typeof this.ui.syncStoryTeamStats === 'function') {
          this.ui.syncStoryTeamStats(this);
        }
      }

      const nextEnemy = this.enemyParty.findIndex(p => p.hp > 0);
      if (nextEnemy === -1) {
        if (this.mode === 'survivor') {
          this.state = 'ENDED';
          this.sound.playVictory();
          await this.ui.say(`¡Oleada ${this.survivorWave} superada!`);
          this.ui.handleSurvivorWaveClear(this);
          return true;
        }
        this.state = 'ENDED';
        this.sound.playVictory();
        await this.ui.say('¡Has ganado el combate!');
        this.ui.handleBattleVictory(this);
        return true;
      }
      this.enemyIdx = nextEnemy;
      this.ui.updateBattleHUD(this);
      this.ui.playEntranceAnim('enemy', this.activeEnemy.shiny);
      await this.ui.say(`¡El rival saca a ${this.activeEnemy.name.toUpperCase()}!`);
      await this.triggerEntryAbilities(this.activeEnemy, this.activePlayer, 'enemy');
    }

    if (this.activePlayer.hp <= 0) {
      this.sound.playFaint();
      this.ui.playFaintAnim('player');
      await this.ui.say(`¡${this.activePlayer.name.toUpperCase()} se debilitó!`);

      const nextPlayer = this.playerParty.findIndex(p => p.hp > 0);
      if (nextPlayer === -1) {
        this.state = 'ENDED';
        await this.ui.say('¡No te quedan Pokémon! Has perdido el combate.');
        this.ui.handleBattleDefeat(this);
        return true;
      }
      this.state = 'SWITCH_FORCED';
      this.ui.showSwitchView(true);
      await this.ui.say('Elige el siguiente Pokémon.');
      return true;
    }
    return false;
  }
}
