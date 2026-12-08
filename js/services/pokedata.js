import { TYPE_META } from '../data/types.js';
import { PRESET_MOVES, PRESET_POKEMON } from '../data/catalog.js';
import {
  DAILY_MISSIONS_POOL,
  WEEKLY_CHALLENGES_POOL,
  STREAK_REWARDS
} from '../data/arcade.js';

export class PokeDataManager {
  constructor() {
    this.CACHE_KEY = 'pokeclasics_cache_v1';
    this.TEAMS_KEY = 'pokeclasics_teams_v1';
    this.SETTINGS_KEY = 'pokeclasics_settings_v1';
    this.TOWER_KEY = 'pokeclasics_tower_v1';
    this.META_KEY = 'pokeclasics_meta_v1';

    this.pokemonMap = new Map();
    this.movesMap = new Map(Object.entries(PRESET_MOVES));
    this.settings = {
      textSpeed: 'normal',
      battleSpeed: 'fast',
      animSpeed: 1,
      showEff: true,
      fxEnabled: true,
      snowEnabled: true,
      volume: 45,
      muted: false,
      touchControls: {
        mode: 'auto',
        size: 100,
        opacity: 85,
        deadZone: 20
      }
    };
    this.towerRecord = { bestFloor: 0, runs: 0, activeRun: null };
    this.playerTeam = [];
    this.meta = this.createDefaultMeta();

    this.loadStorage();
  }

  createDefaultMeta() {
    return {
      coins: 150,
      pcStorage: [],
      bag: {
        pokeball: 5,
        greatball: 1,
        masterball: 0,
        potion: 2,
        hyperpotion: 0,
        fullheal: 1,
        rarecandy: 0,
        shinycapsule: 0
      },
      boxes: {
        snow: 1,
        gold: 0,
        legend: 0
      },
      adventClaimed: [],
      secretsFound: [],
      unlockedItems: [
        'none', 'leftovers', 'lifeorb', 'focussash', 'sitrusberry',
        'rockyhelmet', 'choiceband', 'choicespecs', 'choicescarf'
      ],
      unlockedMods: { uncappedBoosts: false, comboMode: false, doubleTap: false, shinyLuck: false },
      activeMods: { uncappedBoosts: false, comboMode: false, doubleTap: false, shinyLuck: false },
      story: { started: false, starterId: null, clearedStage: -1, currentChapter: 1, watchedScenes: [], completedChapters: [] },
      stats: {
        starterPicked: false,
        winsTotal: 0,
        caughtCount: 0,
        shiniesOwned: 0,
        towerBest: 0,
        critsLanded: 0,
        maxCombo: 1.0,
        codesRedeemed: 0,
        coinsSpent: 0,
        storyCleared: 0,
        boxesOpened: 0,
        secretsFoundCount: 0,
        rouletteSpins: 0,
        partyGamesPlayed: 0,
        bestStreak: 1
      },
      rouletteTickets: 0,
      rouletteLastFreeDate: '',
      activityTokens: 0,
      streak: {
        count: 0,
        cycleDay: 1,
        lastLoginDate: '',
        lastClaimDate: ''
      },
      missions: {
        dateKey: '',
        weekKey: '',
        daily: [],
        weekly: null
      },
      partyStats: {
        silhouetteBest: 0,
        duelBest: 0,
        chaosWins: 0,
        survivorBestWave: 0,
        fiestaBonusUnlocked: false
      },
      specialShopPurchases: {},
      achievements: {},
      redeemedCodes: []
    };
  }

  loadStorage() {
    for (const p of PRESET_POKEMON) {
      this.pokemonMap.set(p.id, { ...p, preset: true });
    }

    try {
      const rawCache = localStorage.getItem(this.CACHE_KEY);
      if (rawCache) {
        const parsed = JSON.parse(rawCache);
        if (Array.isArray(parsed.pokemon)) {
          for (const p of parsed.pokemon) this.pokemonMap.set(p.id, p);
        }
        if (Array.isArray(parsed.moves)) {
          for (const m of parsed.moves) this.movesMap.set(m.id, m);
        }
      }
    } catch (e) {}

    try {
      const rawSettings = localStorage.getItem(this.SETTINGS_KEY);
      if (rawSettings) {
        const parsedSet = JSON.parse(rawSettings);
        const defTc = this.settings.touchControls;
        this.settings = {
          ...this.settings,
          ...parsedSet,
          touchControls: { ...defTc, ...(parsedSet?.touchControls || {}) }
        };
      }
    } catch (e) {}

    try {
      const rawTower = localStorage.getItem(this.TOWER_KEY);
      if (rawTower) {
        const parsedTower = JSON.parse(rawTower);
        this.towerRecord = {
          bestFloor: Math.max(0, Number(parsedTower.bestFloor) || 0),
          runs: Math.max(0, Number(parsedTower.runs) || 0),
          activeRun: parsedTower.activeRun && Array.isArray(parsedTower.activeRun.team) && parsedTower.activeRun.team.length > 0
            ? {
                floor: Math.max(1, Number(parsedTower.activeRun.floor) || 1),
                team: parsedTower.activeRun.team.map(m => this.validateMember(m, true)).filter(Boolean).slice(0, 6)
              }
            : null
        };
        if (this.towerRecord.activeRun && this.towerRecord.activeRun.team.length === 0) {
          this.towerRecord.activeRun = null;
        }
      }
    } catch (e) {}

    try {
      const rawMeta = localStorage.getItem(this.META_KEY);
      if (rawMeta) {
        const parsed = JSON.parse(rawMeta);
        const def = this.createDefaultMeta();
        this.meta = {
          ...def,
          ...parsed,
          bag: { ...def.bag, ...(parsed.bag || {}) },
          boxes: { ...def.boxes, ...(parsed.boxes || {}) },
          adventClaimed: Array.isArray(parsed.adventClaimed) ? parsed.adventClaimed : [],
          secretsFound: Array.isArray(parsed.secretsFound) ? parsed.secretsFound : [],
          unlockedMods: { ...def.unlockedMods, ...(parsed.unlockedMods || {}) },
          activeMods: { ...def.activeMods, ...(parsed.activeMods || {}) },
          story: {
            ...def.story,
            ...(parsed.story || {}),
            currentChapter: Math.max(1, Number(parsed.story?.currentChapter) || 1),
            watchedScenes: Array.isArray(parsed.story?.watchedScenes) ? parsed.story.watchedScenes : [],
            completedChapters: Array.isArray(parsed.story?.completedChapters) ? parsed.story.completedChapters : []
          },
          stats: { ...def.stats, ...(parsed.stats || {}) },
          rouletteTickets: Math.max(0, Number(parsed.rouletteTickets) || 0),
          rouletteLastFreeDate: String(parsed.rouletteLastFreeDate || ''),
          activityTokens: Math.max(0, Number(parsed.activityTokens) || 0),
          streak: { ...def.streak, ...(parsed.streak || {}) },
          missions: {
            ...def.missions,
            ...(parsed.missions || {}),
            daily: Array.isArray(parsed.missions?.daily) ? parsed.missions.daily : [],
            weekly: parsed.missions?.weekly || null
          },
          partyStats: { ...def.partyStats, ...(parsed.partyStats || {}) },
          specialShopPurchases: parsed.specialShopPurchases && typeof parsed.specialShopPurchases === 'object'
            ? parsed.specialShopPurchases
            : {},
          achievements: parsed.achievements || {},
          redeemedCodes: Array.isArray(parsed.redeemedCodes) ? parsed.redeemedCodes : [],
          pcStorage: Array.isArray(parsed.pcStorage)
            ? parsed.pcStorage.map(m => this.validateMember(m, false)).filter(Boolean)
            : [],
          unlockedItems: Array.isArray(parsed.unlockedItems) && parsed.unlockedItems.length
            ? parsed.unlockedItems
            : def.unlockedItems
        };
      }
    } catch (e) {}

    try {
      const rawTeam = localStorage.getItem(this.TEAMS_KEY);
      if (rawTeam) {
        const arr = JSON.parse(rawTeam);
        if (Array.isArray(arr) && arr.length > 0) {
          this.playerTeam = arr.map(m => this.validateMember(m, true)).filter(Boolean).slice(0, 6);
        }
      }
    } catch (e) {}

    if (this.playerTeam.length === 0 && this.meta.story.started) {
      this.playerTeam = [
        this.buildMember(this.meta.story.starterId || 6, 10)
      ];
      this.saveTeam();
    }
    this.syncShinyCount();
  }

  validateMember(raw, keepBattleState = false) {
    if (!raw || typeof raw !== 'object') return null;
    const sp = this.getPokemonById(raw.speciesId || 1);
    const level = Math.max(1, Math.min(100, Math.floor(Number(raw.level) || 50)));
    const rawMoves = Array.isArray(raw.moves) ? raw.moves : [];
    const validMoves = rawMoves
      .map(id => (this.movesMap.has(id) ? id : null))
      .filter(Boolean)
      .slice(0, 4);
    for (const fm of sp.moves) {
      if (validMoves.length >= 4) break;
      if (!validMoves.includes(fm)) validMoves.push(fm);
    }

    const member = {
      uid: raw.uid ? String(raw.uid) : `${sp.id}_${Math.random().toString(36).slice(2, 8)}`,
      speciesId: sp.id,
      nickname: raw.nickname ? String(raw.nickname).slice(0, 16) : sp.name,
      level,
      shiny: !!raw.shiny,
      item: raw.item ? String(raw.item) : 'none',
      ability: raw.ability ? String(raw.ability) : (sp.ability || 'none'),
      moves: validMoves,
      xp: Math.max(0, Math.min(99, Math.floor(Number(raw.xp) || 0)))
    };

    if (keepBattleState) {
      if (typeof raw.currentHp === 'number' && Number.isFinite(raw.currentHp)) {
        member.currentHp = Math.max(0, Math.floor(raw.currentHp));
      }
      if (raw.status) member.status = String(raw.status);
    }
    return member;
  }

  saveCache() {
    const serialize = (pokes, mvs) => JSON.stringify({ pokemon: pokes, moves: mvs });
    const pokemon = Array.from(this.pokemonMap.values()).filter(p => !p.preset);
    const moves = Array.from(this.movesMap.values()).filter(m => !PRESET_MOVES[m.id]);
    try {
      localStorage.setItem(this.CACHE_KEY, serialize(pokemon, moves));
    } catch (e) {
      try {
        localStorage.setItem(this.CACHE_KEY, serialize(pokemon.slice(-40), moves.slice(-80)));
      } catch (err) {}
    }
  }

  saveSettings() {
    try { localStorage.setItem(this.SETTINGS_KEY, JSON.stringify(this.settings)); } catch (e) {}
  }

  saveTeam() {
    this.syncShinyCount();
    try { localStorage.setItem(this.TEAMS_KEY, JSON.stringify(this.playerTeam)); } catch (e) {}
  }

  saveTower() {
    try { localStorage.setItem(this.TOWER_KEY, JSON.stringify(this.towerRecord)); } catch (e) {}
  }

  saveMeta() {
    try { localStorage.setItem(this.META_KEY, JSON.stringify(this.meta)); } catch (e) {}
  }

  resetGameData(clearCache = false) {
    this.playerTeam = [];
    this.towerRecord = { bestFloor: 0, runs: 0, activeRun: null };
    this.meta = this.createDefaultMeta();
    try {
      localStorage.removeItem(this.TEAMS_KEY);
      localStorage.removeItem(this.TOWER_KEY);
      localStorage.removeItem(this.META_KEY);
      if (clearCache) {
        localStorage.removeItem(this.CACHE_KEY);
        this.pokemonMap.clear();
        for (const p of PRESET_POKEMON) {
          this.pokemonMap.set(p.id, { ...p, preset: true });
        }
        this.movesMap = new Map(Object.entries(PRESET_MOVES));
      }
    } catch (e) {}
    this.saveMeta();
    this.saveTower();
    this.saveTeam();
  }

  addCoins(amount) {
    this.meta.coins = Math.max(0, (this.meta.coins || 0) + Math.floor(amount));
    this.saveMeta();
  }

  spendCoins(amount) {
    if (this.meta.coins < amount) return false;
    this.meta.coins -= amount;
    this.meta.stats.coinsSpent = (this.meta.stats.coinsSpent || 0) + amount;
    this.saveMeta();
    return true;
  }

  addBagItem(key, qty = 1) {
    this.meta.bag[key] = Math.max(0, (this.meta.bag[key] || 0) + qty);
    this.saveMeta();
  }

  addBox(boxId, qty = 1) {
    if (!this.meta.boxes) this.meta.boxes = { snow: 0, gold: 0, legend: 0 };
    this.meta.boxes[boxId] = Math.max(0, (this.meta.boxes[boxId] || 0) + qty);
    this.saveMeta();
  }

  consumeBox(boxId) {
    if (!this.meta.boxes || (this.meta.boxes[boxId] || 0) <= 0) return false;
    this.meta.boxes[boxId] -= 1;
    this.meta.stats.boxesOpened = (this.meta.stats.boxesOpened || 0) + 1;
    this.saveMeta();
    return true;
  }

  markSecretFound(code) {
    if (!Array.isArray(this.meta.secretsFound)) this.meta.secretsFound = [];
    const upper = String(code).toUpperCase();
    if (!this.meta.secretsFound.includes(upper)) {
      this.meta.secretsFound.push(upper);
      this.meta.stats.secretsFoundCount = this.meta.secretsFound.length;
      this.saveMeta();
    }
  }

  isSceneWatched(sceneId) {
    return Array.isArray(this.meta.story?.watchedScenes) && this.meta.story.watchedScenes.includes(sceneId);
  }

  markSceneWatched(sceneId) {
    if (!sceneId) return;
    if (!this.meta.story) this.meta.story = { started: false, starterId: null, clearedStage: -1, currentChapter: 1, watchedScenes: [], completedChapters: [] };
    if (!Array.isArray(this.meta.story.watchedScenes)) this.meta.story.watchedScenes = [];
    if (!this.meta.story.watchedScenes.includes(sceneId)) {
      this.meta.story.watchedScenes.push(sceneId);
      this.saveMeta();
    }
  }

  completeStoryChapter(chapter) {
    if (!chapter) return false;
    if (!this.meta.story) this.meta.story = { started: false, starterId: null, clearedStage: -1, currentChapter: 1, watchedScenes: [], completedChapters: [] };
    if (!Array.isArray(this.meta.story.completedChapters)) this.meta.story.completedChapters = [];
    if (this.meta.story.completedChapters.includes(chapter.id)) return false;

    this.meta.story.completedChapters.push(chapter.id);
    this.meta.story.currentChapter = Math.min(5, Math.max(this.meta.story.currentChapter || 1, chapter.id + 1));
    const rw = chapter.reward || {};
    if (rw.coins) this.addCoins(rw.coins);
    if (rw.tokens) this.addActivityTokens(rw.tokens);
    if (rw.tickets) this.addTickets(rw.tickets);
    if (rw.boxId) this.addBox(rw.boxId, 1);
    this.saveMeta();
    return true;
  }

  unlockItem(itemId) {
    if (!this.meta.unlockedItems.includes(itemId)) {
      this.meta.unlockedItems.push(itemId);
      this.saveMeta();
    }
  }

  unlockMod(modKey, activate = true) {
    this.meta.unlockedMods[modKey] = true;
    if (activate) this.meta.activeMods[modKey] = true;
    this.saveMeta();
  }

  addTickets(qty = 1) {
    this.meta.rouletteTickets = Math.max(0, (this.meta.rouletteTickets || 0) + Math.floor(qty));
    this.saveMeta();
  }

  consumeTicket(qty = 1) {
    if ((this.meta.rouletteTickets || 0) < qty) return false;
    this.meta.rouletteTickets -= qty;
    this.saveMeta();
    return true;
  }

  addActivityTokens(qty = 1) {
    this.meta.activityTokens = Math.max(0, (this.meta.activityTokens || 0) + Math.floor(qty));
    this.saveMeta();
  }

  spendActivityTokens(qty = 1) {
    if ((this.meta.activityTokens || 0) < qty) return false;
    this.meta.activityTokens -= qty;
    this.saveMeta();
    return true;
  }

  unlockPartyBonus() {
    if (!this.meta.partyStats) {
      this.meta.partyStats = { silhouetteBest: 0, duelBest: 0, chaosWins: 0, survivorBestWave: 0, fiestaBonusUnlocked: true };
    } else {
      this.meta.partyStats.fiestaBonusUnlocked = true;
    }
    this.saveMeta();
  }

  getTodayDateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }

  getYesterdayDateKey(date = new Date()) {
    const prev = new Date(date.getFullYear(), date.getMonth(), date.getDate() - 1);
    return this.getTodayDateKey(prev);
  }

  getWeekKey(date = new Date()) {
    const dt = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = dt.getUTCDay() || 7;
    dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil((((dt - yearStart) / 86400000) + 1) / 7);
    return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
  }

  hasFreeDailySpin(now = new Date()) {
    return this.meta.rouletteLastFreeDate !== this.getTodayDateKey(now);
  }

  markFreeDailySpinUsed(now = new Date()) {
    this.meta.rouletteLastFreeDate = this.getTodayDateKey(now);
    this.saveMeta();
  }

  checkAndUpdateLoginStreak(now = new Date()) {
    if (!this.meta.streak) {
      this.meta.streak = { count: 0, cycleDay: 1, lastLoginDate: '', lastClaimDate: '' };
    }
    const today = this.getTodayDateKey(now);
    const yesterday = this.getYesterdayDateKey(now);
    const st = this.meta.streak;

    if (st.lastLoginDate !== today) {
      if (st.lastLoginDate === yesterday && st.count > 0) {
        st.count += 1;
      } else {
        st.count = 1;
      }
      st.cycleDay = ((st.count - 1) % 7) + 1;
      st.lastLoginDate = today;
      this.meta.stats.bestStreak = Math.max(this.meta.stats.bestStreak || 1, st.count);
      this.saveMeta();
    } else if ((st.count || 0) < 1) {
      st.count = 1;
      st.cycleDay = 1;
      this.meta.stats.bestStreak = Math.max(this.meta.stats.bestStreak || 1, 1);
      this.saveMeta();
    }
    return st;
  }

  canClaimStreakToday(now = new Date()) {
    this.checkAndUpdateLoginStreak(now);
    return this.meta.streak.lastClaimDate !== this.getTodayDateKey(now);
  }

  claimLoginStreakToday(now = new Date()) {
    this.checkAndUpdateLoginStreak(now);
    const today = this.getTodayDateKey(now);
    if (this.meta.streak.lastClaimDate === today) return null;
    const dayIdx = Math.max(0, Math.min(6, (this.meta.streak.cycleDay || 1) - 1));
    const reward = STREAK_REWARDS[dayIdx];
    reward.grant(this);
    this.meta.streak.lastClaimDate = today;
    this.saveMeta();
    return reward;
  }

  ensureMissionsSync(now = new Date()) {
    if (!this.meta.missions) {
      this.meta.missions = { dateKey: '', weekKey: '', daily: [], weekly: null };
    }
    const todayKey = this.getTodayDateKey(now);
    const weekKey = this.getWeekKey(now);
    let changed = false;

    if (this.meta.missions.dateKey !== todayKey || !Array.isArray(this.meta.missions.daily) || this.meta.missions.daily.length === 0) {
      let hash = 0;
      for (let i = 0; i < todayKey.length; i++) hash = (hash * 31 + todayKey.charCodeAt(i)) >>> 0;
      const pool = [...DAILY_MISSIONS_POOL];
      const chosen = [];
      while (chosen.length < 3 && pool.length > 0) {
        const idx = hash % pool.length;
        chosen.push(pool.splice(idx, 1)[0]);
        hash = (hash * 1664525 + 1013904223) >>> 0;
      }
      this.meta.missions.dateKey = todayKey;
      this.meta.missions.daily = chosen.map(m => ({ id: m.id, progress: 0, claimed: false }));
      changed = true;
    }

    if (this.meta.missions.weekKey !== weekKey || !this.meta.missions.weekly) {
      let whash = 0;
      for (let i = 0; i < weekKey.length; i++) whash = (whash * 33 + weekKey.charCodeAt(i)) >>> 0;
      const wPick = WEEKLY_CHALLENGES_POOL[whash % WEEKLY_CHALLENGES_POOL.length];
      this.meta.missions.weekKey = weekKey;
      this.meta.missions.weekly = { id: wPick.id, progress: 0, claimed: false };
      changed = true;
    }

    if (changed) this.saveMeta();
    return this.meta.missions;
  }

  recordActivityProgress(event, amount = 1) {
    this.ensureMissionsSync();
    const newlyReady = [];
    let changed = false;

    for (const item of this.meta.missions.daily) {
      const def = DAILY_MISSIONS_POOL.find(d => d.id === item.id);
      if (!def || def.event !== event || item.claimed) continue;
      const prev = item.progress || 0;
      const next = def.mode === 'max'
        ? Math.min(def.target, Math.max(prev, amount))
        : Math.min(def.target, prev + amount);
      if (next !== prev) {
        item.progress = next;
        changed = true;
        if (prev < def.target && next >= def.target) newlyReady.push(def.title);
      }
    }

    const wItem = this.meta.missions.weekly;
    if (wItem && !wItem.claimed) {
      const wDef = WEEKLY_CHALLENGES_POOL.find(w => w.id === wItem.id);
      if (wDef && wDef.event === event) {
        const prev = wItem.progress || 0;
        const next = wDef.mode === 'max'
          ? Math.min(wDef.target, Math.max(prev, amount))
          : Math.min(wDef.target, prev + amount);
        if (next !== prev) {
          wItem.progress = next;
          changed = true;
          if (prev < wDef.target && next >= wDef.target) newlyReady.push(wDef.title);
        }
      }
    }

    if (changed) this.saveMeta();
    return newlyReady;
  }

  grantPokemon(member) {
    if (this.playerTeam.length < 6) {
      this.playerTeam.push(member);
      this.saveTeam();
      this.saveMeta();
      return 'team';
    }
    this.meta.pcStorage.push(member);
    this.syncShinyCount();
    this.saveMeta();
    return 'pc';
  }

  syncShinyCount() {
    const all = [...this.playerTeam, ...(this.meta?.pcStorage || [])];
    if (this.meta?.stats) {
      this.meta.stats.shiniesOwned = Math.max(
        this.meta.stats.shiniesOwned || 0,
        all.filter(m => m && m.shiny).length
      );
    }
  }

  getAllPokemon() {
    return Array.from(this.pokemonMap.values()).sort((a, b) => a.id - b.id);
  }

  getPokemonById(id) {
    return this.pokemonMap.get(Number(id)) || PRESET_POKEMON[0];
  }

  getMove(moveId) {
    return this.movesMap.get(moveId) || PRESET_MOVES.quickattack;
  }

  getPortraitUrl(id, isShiny = false, emotion = 'Normal') {
    const padded = String(id).padStart(4, '0');
    if (isShiny) {
      return `https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/portrait/${padded}/0000/0001/${emotion}.png`;
    }
    return `https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/portrait/${padded}/${emotion}.png`;
  }

  getSpriteCollabBase(id, isShiny = false) {
    const padded = String(id).padStart(4, '0');
    return isShiny
      ? `https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite/${padded}/0000/0001`
      : `https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite/${padded}`;
  }

  getFallbackSpriteUrl(id, isBack, isShiny) {
    const shinyPath = isShiny ? 'shiny/' : '';
    if (isBack) return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/back/${shinyPath}${id}.png`;
    return `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${shinyPath}${id}.png`;
  }

  calcMaxHp(member) {
    const sp = this.getPokemonById(member?.speciesId || 1);
    const lv = Math.max(1, Math.min(100, Number(member?.level) || 50));
    return Math.floor(((2 * sp.stats.hp + 31) * lv) / 100) + lv + 10;
  }

  buildMember(id, level = 50, overrides = {}) {
    const sp = this.getPokemonById(id);
    return {
      uid: `${sp.id}_${Math.random().toString(36).slice(2, 8)}`,
      speciesId: sp.id,
      nickname: overrides.nickname || sp.name,
      level: overrides.level || level,
      shiny: overrides.shiny ?? false,
      item: overrides.item || 'none',
      ability: overrides.ability || sp.ability || 'none',
      moves: overrides.moves ? [...overrides.moves] : [...sp.moves.slice(0, 4)],
      xp: 0
    };
  }

  async fetchPokemonFromPokeAPI(query) {
    const clean = String(query).trim().toLowerCase();
    if (!clean) throw new Error('Consulta vacía');

    for (const p of this.pokemonMap.values()) {
      if (String(p.id) === clean || p.name.toLowerCase() === clean) return p;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(clean)}`, { signal: controller.signal });
      if (!res.ok) throw new Error('No encontrado');
      const data = await res.json();

      const stats = {};
      for (const s of data.stats) {
        const k = s.stat.name;
        if (k === 'hp') stats.hp = s.base_stat;
        else if (k === 'attack') stats.atk = s.base_stat;
        else if (k === 'defense') stats.def = s.base_stat;
        else if (k === 'special-attack') stats.spa = s.base_stat;
        else if (k === 'special-defense') stats.spd = s.base_stat;
        else if (k === 'speed') stats.spe = s.base_stat;
      }

      const types = data.types.sort((a, b) => a.slot - b.slot).map(t => t.type.name).filter(t => TYPE_META[t]);
      const candidates = data.moves.slice(0, 12).map(m => m.move);
      const resolvedMoves = [];

      for (const cm of candidates) {
        if (resolvedMoves.length >= 4) break;
        const localKey = cm.name.replace(/-/g, '');
        if (this.movesMap.has(localKey)) { resolvedMoves.push(localKey); continue; }
        if (this.movesMap.has(cm.name)) { resolvedMoves.push(cm.name); continue; }

        try {
          const mRes = await fetch(cm.url, { signal: controller.signal });
          if (!mRes.ok) continue;
          const mData = await mRes.json();
          const esName = mData.names.find(n => n.language.name === 'es');
          const cat = mData.damage_class?.name || 'physical';
          if (cat === 'status') continue;
          const moveObj = {
            id: cm.name,
            name: esName ? esName.name : this.capitalize(cm.name.replace(/-/g, ' ')),
            type: TYPE_META[mData.type.name] ? mData.type.name : 'normal',
            cat: cat === 'special' ? 'special' : 'physical',
            power: mData.power || 65,
            acc: mData.accuracy || 100,
            pp: mData.pp || 15,
            prio: mData.priority || 0
          };
          this.movesMap.set(moveObj.id, moveObj);
          resolvedMoves.push(moveObj.id);
        } catch (e) {}
      }

      const fallbackPool = Object.values(PRESET_MOVES).filter(m => types.includes(m.type) || m.type === 'normal');
      while (resolvedMoves.length < 4 && fallbackPool.length > 0) {
        const pick = fallbackPool.shift();
        if (!resolvedMoves.includes(pick.id)) resolvedMoves.push(pick.id);
      }

      const entry = {
        id: data.id,
        name: this.capitalize(data.name),
        types: types.length ? types : ['normal'],
        stats,
        ability: 'innerfocus',
        moves: resolvedMoves.slice(0, 4),
        preset: false
      };

      this.pokemonMap.set(entry.id, entry);
      this.saveCache();
      return entry;
    } finally {
      clearTimeout(timer);
    }
  }

  capitalize(s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : '';
  }

  exportSaveJSON() {
    return JSON.stringify({
      app: 'PokeClasics',
      version: '1.5.0',
      exportedAt: new Date().toISOString(),
      settings: this.settings,
      playerTeam: this.playerTeam,
      towerRecord: this.towerRecord,
      meta: this.meta
    }, null, 2);
  }

  importSaveJSON(raw) {
    const data = JSON.parse(raw);
    if (!data || data.app !== 'PokeClasics') throw new Error('Archivo inválido');
    if (data.settings) {
      const defTc = { mode: 'auto', size: 100, opacity: 85, deadZone: 20, ...(this.settings.touchControls || {}) };
      this.settings = {
        ...this.settings,
        ...data.settings,
        touchControls: { ...defTc, ...(data.settings.touchControls || {}) }
      };
      this.saveSettings();
    }
    if (data.towerRecord) {
      this.towerRecord = {
        bestFloor: Math.max(0, Number(data.towerRecord.bestFloor) || 0),
        runs: Math.max(0, Number(data.towerRecord.runs) || 0),
        activeRun: data.towerRecord.activeRun && Array.isArray(data.towerRecord.activeRun.team)
          ? {
              floor: Math.max(1, Number(data.towerRecord.activeRun.floor) || 1),
              team: data.towerRecord.activeRun.team.map(m => this.validateMember(m, true)).filter(Boolean).slice(0, 6)
            }
          : null
      };
      if (this.towerRecord.activeRun && this.towerRecord.activeRun.team.length === 0) {
        this.towerRecord.activeRun = null;
      }
      this.saveTower();
    }
    if (data.meta) {
      const def = this.createDefaultMeta();
      this.meta = {
        ...def,
        ...data.meta,
        bag: { ...def.bag, ...(data.meta.bag || {}) },
        boxes: { ...def.boxes, ...(data.meta.boxes || {}) },
        adventClaimed: Array.isArray(data.meta.adventClaimed) ? data.meta.adventClaimed : [],
        secretsFound: Array.isArray(data.meta.secretsFound) ? data.meta.secretsFound : [],
        unlockedMods: { ...def.unlockedMods, ...(data.meta.unlockedMods || {}) },
        activeMods: { ...def.activeMods, ...(data.meta.activeMods || {}) },
        story: {
          ...def.story,
          ...(data.meta.story || {}),
          currentChapter: Math.max(1, Number(data.meta.story?.currentChapter) || 1),
          watchedScenes: Array.isArray(data.meta.story?.watchedScenes) ? data.meta.story.watchedScenes : [],
          completedChapters: Array.isArray(data.meta.story?.completedChapters) ? data.meta.story.completedChapters : []
        },
        stats: { ...def.stats, ...(data.meta.stats || {}) },
        rouletteTickets: Math.max(0, Number(data.meta.rouletteTickets) || 0),
        rouletteLastFreeDate: String(data.meta.rouletteLastFreeDate || ''),
        activityTokens: Math.max(0, Number(data.meta.activityTokens) || 0),
        streak: { ...def.streak, ...(data.meta.streak || {}) },
        missions: {
          ...def.missions,
          ...(data.meta.missions || {}),
          daily: Array.isArray(data.meta.missions?.daily) ? data.meta.missions.daily : [],
          weekly: data.meta.missions?.weekly || null
        },
        partyStats: { ...def.partyStats, ...(data.meta.partyStats || {}) },
        specialShopPurchases: data.meta.specialShopPurchases && typeof data.meta.specialShopPurchases === 'object'
          ? data.meta.specialShopPurchases
          : {},
        achievements: data.meta.achievements || {},
        redeemedCodes: Array.isArray(data.meta.redeemedCodes) ? data.meta.redeemedCodes : [],
        pcStorage: Array.isArray(data.meta.pcStorage)
          ? data.meta.pcStorage.map(m => this.validateMember(m, false)).filter(Boolean)
          : [],
        unlockedItems: Array.isArray(data.meta.unlockedItems) && data.meta.unlockedItems.length
          ? data.meta.unlockedItems
          : def.unlockedItems
      };
    }
    if (Array.isArray(data.playerTeam) && data.playerTeam.length > 0) {
      this.playerTeam = data.playerTeam.map(m => this.validateMember(m, true)).filter(Boolean).slice(0, 6);
    }
    this.saveTeam();
    this.saveMeta();
  }
}
