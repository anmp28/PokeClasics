import { TYPE_META, TYPE_CHART } from '../data/types.js';
import {
  ITEMS_DB,
  ABILITIES_DB,
  PRESET_MOVES,
  STORY_STAGES,
  SHOP_CATALOG,
  ACHIEVEMENTS_DB,
  PROMO_CODES
} from '../data/catalog.js';
import { YOUTUBE_CONFIG } from '../data/youtube.js';
import { BOX_TYPES, ADVENT_DAYS, RIDDLES_DB } from '../data/events.js';
import {
  ROULETTE_PRIZES,
  STREAK_REWARDS,
  DAILY_MISSIONS_POOL,
  WEEKLY_CHALLENGES_POOL,
  SPECIAL_SHOP_WINDOW_MS,
  getSpecialShopWindowId,
  getSpecialShopStock,
  SURVIVOR_UPGRADES
} from '../data/arcade.js';
import { SoundFX } from '../audio/soundfx.js';
import { PokeDataManager } from '../services/pokedata.js';
import {
  P2PManager,
  loadIceConfig,
  saveIceConfig,
  resetIceConfig,
  saveSessionBackup,
  clearSessionBackup
} from '../services/p2p.js';
import { BattleEngine } from '../engine/battle.js';
import { PMDSpritePlayer } from '../render/sprites.js';
import { STORY_CHAPTERS, CINEMA_SCENES, getStageChapter, getStageIntroSceneId } from '../data/storyCinema.js';
import { StoryCinemaPlayer } from './cinema.js';
import { TouchControlsController } from './touchControls.js';
import { LiveConfigService, verifyAdminPassword, ADMIN_PASS_HASH } from '../services/liveConfig.js';

const APP_VERSION = '1.5.0';

export class UIManager {
  constructor() {
    this.data = new PokeDataManager();
    this.sound = new SoundFX();
    this.engine = new BattleEngine(this.data, this.sound, this);

    this.setupMode = 'quick';
    this.setupFormat = 3;
    this.builderSlot = 0;
    this.builderReturnScreen = 'menu';
    this.oakStep = 0;
    this.oakStarterAnims = [];
    this.shopTab = 'broken';
    this.battleView = 'root';
    this.toastTimer = null;
    this.particles = [];
    this.weatherDrops = [];
    this.snowFlakes = [];
    this.snowRafId = null;
    this.battleCanvasRafId = null;
    this.stageSize = { w: 640, h: 320 };
    this.dialogResolver = null;
    this.isTyping = false;
    this.skipTyping = false;
    this.pendingUpdate = null;
    this.updateCountingDown = false;
    this.checkingUpdate = false;
    this.initialVersionTag = null;
    this.initialIndexHeader = null;
    this.boxAnimTimer = null;
    this.christmasTimer = null;
    this.lastAdventDateKey = '';
    this.ytLiveData = this.loadYouTubeCache();
    this.ytSyncTimer = null;

    this.wheelAngle = 0;
    this.wheelSpinning = false;
    this.wheelLightsPhase = 0;
    this.wheelLightsTimer = null;
    this.wheelRafId = null;

    this.silState = null;
    this.silTimerId = null;
    this.duelState = null;
    this.duelTimerId = null;

    this.mpTrainerName = this.loadTrainerName();
    this.mpConfig = { mode: '1v1', format: 3, level: '50', arena: 'stadium', brokenRules: false };
    this.mpGuestReady = false;
    this.mpRemotePeer = null;
    this.mpPlaybackQueue = [];
    this.mpPlayingBundle = false;
    this.mpLastSeqProcessed = 0;
    this.mpBattleResultShown = false;

    this.p2p = new P2PManager({
      onStatus: (info) => this.handleP2PStatus(info),
      onConnected: (meta) => this.handleP2PConnected(meta),
      onMessage: (payload) => this.handleP2PMessage(payload),
      onPermanentDisconnect: (reason, graceful) => this.handleP2PPermanentDisconnect(reason, graceful)
    });

    this.meadowRafId = null;
    this.meadowPhase = 0;
    this.homeDifficulty = 'trainer';
    this.selectedStoryChapterId = this.data.meta.story?.currentChapter || 1;
    this.cinema = new StoryCinemaPlayer(this.data, this.sound, () => this.mpTrainerName || 'Entrenador');
    this.postOakAction = 'story';
    this.touchControls = new TouchControlsController({
      dataMgr: this.data,
      sound: this.sound,
      isCinemaOpen: () => this.cinema?.isOpen?.() || false,
      isModalOpen: () => Boolean(document.querySelector('.modal-backdrop.open')),
      getActiveScreenId: () => document.querySelector('.screen.active')?.id || 'screen-menu',
      onSample: (sample) => this.updateTouchCalibrationReadout(sample)
    });

    this.menuLeftAnim = new PMDSpritePlayer(this.data, document.getElementById('menuSpriteLeft'), 1, 2.5);
    this.menuRightAnim = new PMDSpritePlayer(this.data, document.getElementById('menuSpriteRight'), 7, 2.0);
    this.playerBattleAnim = new PMDSpritePlayer(this.data, document.getElementById('playerSpriteImg'), 3, 2.8);
    this.enemyBattleAnim = new PMDSpritePlayer(this.data, document.getElementById('enemySpriteImg'), 7, 2.5);
    this.builderPreviewAnim = null;

    this.data.checkAndUpdateLoginStreak();
    this.data.ensureMissionsSync();

    this.initStageObserver();
    this.initAudioControls();
    this.initEvents();
    this.populateTypeFilters();
    this.updateGlobalCounters();
    this.renderMainMenu();
    this.renderYouTubeWidget();
    this.initYouTubeLiveSync();
    this.applySettings();
    this.checkAchievements(false);
    this.startChristmasTimers();
    this.initAutoUpdater();
    this.handleHashRoute();

    this.liveConfig = new LiveConfigService();
    this.isAdminAuthenticated = false;
    this.isAdminBypassed = false;
    this.lastCtrlCommaTime = 0;
    this.adminSelectedTab = 'banner';
    this.adminSelectedBannerStyle = 'info';

    this.liveConfig.subscribe((state, source) => this.handleLiveConfigUpdate(state, source));
    this.initAdminAndLiveConfig();
    this.applyLiveConfigUI();

    if (!this.data.meta.story.started && !String(window.location.hash || '').startsWith('#sala=')) {
      this.openOakIntro();
    } else if (this.data.canClaimStreakToday()) {
      const day = this.data.meta.streak?.cycleDay || 1;
      this.showToast('RACHA DIARIA LISTA', `Día ${day}/7 disponible en Racha Diaria y Misiones.`);
    }
  }

  initStageObserver() {
    const stage = document.getElementById('arenaStage');
    const fxCanvas = document.getElementById('fxCanvas');
    const wCanvas = document.getElementById('weatherCanvas');
    if (!stage || !fxCanvas || !wCanvas) return;

    const syncSize = (w, h) => {
      const cw = Math.max(320, Math.round(w || 640));
      const ch = Math.max(220, Math.round(h || 320));
      this.stageSize = { w: cw, h: ch };
      if (fxCanvas.width !== cw || fxCanvas.height !== ch) {
        fxCanvas.width = wCanvas.width = cw;
        fxCanvas.height = wCanvas.height = ch;
      }
    };

    if (typeof ResizeObserver !== 'undefined') {
      const ro = new ResizeObserver((entries) => {
        for (const ent of entries) {
          syncSize(ent.contentRect.width, ent.contentRect.height);
        }
      });
      ro.observe(stage);
    } else {
      syncSize(stage.clientWidth, stage.clientHeight);
    }
  }

  initAudioControls() {
    this.sound.setVolume(this.data.settings.volume / 100);
    this.sound.setMuted(this.data.settings.muted);
    const slider = document.getElementById('volumeSlider');
    const btnMute = document.getElementById('btnMute');
    const setVol = document.getElementById('setAudioVolume');
    const setMute = document.getElementById('setAudioMute');

    const syncUI = () => {
      slider.value = this.data.settings.volume;
      btnMute.textContent = this.data.settings.muted ? 'AUDIO: OFF' : 'AUDIO: ON';
      if (setVol) setVol.value = this.data.settings.volume;
      if (setMute) setMute.checked = !!this.data.settings.muted;
    };
    this.syncAudioUI = syncUI;
    syncUI();

    const applyVol = (val) => {
      const v = Math.max(0, Math.min(100, Number(val)));
      this.data.settings.volume = v;
      this.sound.setVolume(v / 100);
      this.data.saveSettings();
      syncUI();
    };

    const applyMute = (muted) => {
      this.data.settings.muted = !!muted;
      this.sound.setMuted(this.data.settings.muted);
      this.data.saveSettings();
      syncUI();
    };

    slider.addEventListener('input', (e) => applyVol(e.target.value));
    btnMute.addEventListener('click', () => applyMute(!this.data.settings.muted));
    if (setVol) setVol.addEventListener('input', (e) => applyVol(e.target.value));
    if (setMute) setMute.addEventListener('change', (e) => applyMute(e.target.checked));
  }

  initEvents() {
    document.getElementById('btnHome').addEventListener('click', () => {
      if (this.engine.state !== 'IDLE' && this.engine.state !== 'ENDED') {
        this.openConfirmQuit();
        return;
      }
      this.sound.playCancel();
      if (this.p2p.status !== 'idle') this.leaveMultiplayerRoom(true);
      else this.showScreen('menu');
    });

    document.getElementById('btnGoStory').addEventListener('click', () => {
      this.sound.playConfirm();
      this.ensureNoActiveP2PRoom();
      this.postOakAction = 'story';
      if (!this.data.meta.story.started) this.openOakIntro();
      else this.openStoryScreen();
    });
    const btnPlayMain = document.getElementById('btnPlayMain');
    if (btnPlayMain) {
      btnPlayMain.addEventListener('click', () => {
        this.sound.playConfirm();
        this.ensureNoActiveP2PRoom();
        this.postOakAction = 'story';
        if (!this.data.meta.story.started) this.openOakIntro();
        else this.openStoryScreen();
      });
    }
    const btnHeaderProfile = document.getElementById('btnHeaderProfile');
    if (btnHeaderProfile) {
      btnHeaderProfile.addEventListener('click', () => {
        this.sound.playClick();
        this.openMultiplayerScreen();
      });
    }
    const btnHeaderTickets = document.getElementById('btnHeaderTickets');
    if (btnHeaderTickets) {
      btnHeaderTickets.addEventListener('click', () => {
        this.sound.playClick();
        this.openRouletteScreen();
      });
    }
    const btnHeaderTokens = document.getElementById('btnHeaderTokens');
    if (btnHeaderTokens) {
      btnHeaderTokens.addEventListener('click', () => {
        this.sound.playClick();
        this.shopTab = 'special';
        this.openShopModal();
      });
    }
    const btnChangeCompanion = document.getElementById('btnChangeCompanion');
    if (btnChangeCompanion) {
      btnChangeCompanion.addEventListener('click', () => {
        this.sound.playConfirm();
        this.builderReturnScreen = 'menu';
        this.openBuilderScreen();
      });
    }
    const btnHomeTypeChart = document.getElementById('btnHomeTypeChart');
    if (btnHomeTypeChart) {
      btnHomeTypeChart.addEventListener('click', () => {
        this.sound.playClick();
        this.openTypeChartModal();
      });
    }
    const btnCompanionStory = document.getElementById('btnCompanionStory');
    if (btnCompanionStory) {
      btnCompanionStory.addEventListener('click', () => {
        this.sound.playConfirm();
        this.ensureNoActiveP2PRoom();
        this.postOakAction = 'story';
        if (!this.data.meta.story.started) this.openOakIntro();
        else this.openStoryScreen();
      });
    }
    const btnCompanionTrain = document.getElementById('btnCompanionTrain');
    if (btnCompanionTrain) {
      btnCompanionTrain.addEventListener('click', () => {
        this.sound.playConfirm();
        this.ensureNoActiveP2PRoom();
        this.launchChaosBattle();
      });
    }
    const btnHomeXmasShortcut = document.getElementById('btnHomeXmasShortcut');
    if (btnHomeXmasShortcut) {
      btnHomeXmasShortcut.addEventListener('click', () => {
        this.sound.playConfirm();
        this.openAdventScreen();
      });
    }
    const btnHomeOpenCodes = document.getElementById('btnHomeOpenCodes');
    if (btnHomeOpenCodes) {
      btnHomeOpenCodes.addEventListener('click', () => {
        this.sound.playClick();
        this.renderSettingsMeta();
        this.applySettings();
        this.openModal('modal-settings');
        document.getElementById('inputPromoCode')?.focus();
      });
    }
    document.querySelectorAll('#homeDifficultyPills .diff-pill-btn').forEach(btn => {
      btn.addEventListener('click', () => this.selectHomeDifficulty(btn.dataset.homediff));
    });
    const optDiffEl = document.getElementById('optDifficulty');
    if (optDiffEl) {
      optDiffEl.addEventListener('change', () => {
        this.homeDifficulty = optDiffEl.value || 'trainer';
        this.renderHomeDifficultyState();
      });
    }
    document.getElementById('btnGoQuick').addEventListener('click', () => {
      this.sound.playConfirm();
      this.ensureNoActiveP2PRoom();
      this.openSetupScreen('quick');
    });
    document.getElementById('btnGoTower').addEventListener('click', () => {
      this.sound.playConfirm();
      this.ensureNoActiveP2PRoom();
      this.openSetupScreen('tower');
    });
    document.getElementById('btnGoMultiplayer').addEventListener('click', () => {
      this.sound.playConfirm();
      this.openMultiplayerScreen();
    });
    document.getElementById('btnGoBuilder').addEventListener('click', () => {
      this.sound.playConfirm();
      this.builderReturnScreen = 'menu';
      this.openBuilderScreen();
    });
    document.getElementById('btnOpenShop').addEventListener('click', () => { this.sound.playConfirm(); this.openShopModal(); });
    document.getElementById('btnOpenAchievements').addEventListener('click', () => { this.sound.playConfirm(); this.openAchievementsModal(); });
    document.getElementById('btnGoRoulette').addEventListener('click', () => { this.sound.playConfirm(); this.openRouletteScreen(); });
    document.getElementById('btnGoParty').addEventListener('click', () => { this.sound.playConfirm(); this.openPartyScreen(); });
    document.getElementById('btnGoStreak').addEventListener('click', () => { this.sound.playConfirm(); this.openStreakScreen(); });
    document.getElementById('btnGoAdvent').addEventListener('click', () => { this.sound.playConfirm(); this.openAdventScreen(); });
    document.getElementById('btnOpenRiddles').addEventListener('click', () => { this.sound.playConfirm(); this.openRiddlesModal(); });
    document.getElementById('btnInstantBattle').addEventListener('click', () => {
      this.sound.playConfirm();
      this.ensureNoActiveP2PRoom();
      this.launchQuickBattle(true);
    });
    document.getElementById('btnContinueTower').addEventListener('click', () => {
      this.sound.playConfirm();
      this.ensureNoActiveP2PRoom();
      this.resumeTowerRun();
    });

    this.initMultiplayerEvents();
    this.initArcadeEvents();

    document.getElementById('btnBackFromAdvent').addEventListener('click', () => { this.sound.playCancel(); this.showScreen('menu'); });
    document.getElementById('btnAdventOpenShop').addEventListener('click', () => {
      this.sound.playClick();
      this.shopTab = 'christmas';
      this.openShopModal();
    });
    document.getElementById('btnAdventOpenCodes').addEventListener('click', () => {
      this.sound.playClick();
      this.renderSettingsMeta();
      this.openModal('modal-settings');
      document.getElementById('inputPromoCode').focus();
    });
    document.getElementById('btnRiddlesToCodes').addEventListener('click', () => {
      this.sound.playClick();
      this.renderSettingsMeta();
      this.openModal('modal-settings');
      document.getElementById('inputPromoCode').focus();
    });
    window.addEventListener('hashchange', () => this.handleHashRoute());

    const btnOakReplay = document.getElementById('btnOakReplayPrologue');
    if (btnOakReplay) {
      btnOakReplay.addEventListener('click', () => {
        this.sound.playConfirm();
        this.cinema.play('intro_oak');
      });
    }
    document.getElementById('btnSkipOak').addEventListener('click', () => {
      this.sound.playCancel();
      this.destroyOakAnims();
      this.showScreen('menu');
    });
    document.getElementById('btnOakNext').addEventListener('click', () => {
      this.sound.playClick();
      this.advanceOakDialog();
    });

    document.getElementById('btnStoryHealTeam').addEventListener('click', () => {
      this.sound.playHeal();
      this.data.playerTeam = this.data.playerTeam.map(m => {
        const clean = { ...m };
        delete clean.currentHp;
        delete clean.status;
        return clean;
      });
      this.data.saveTeam();
      this.renderStoryRoster();
      document.getElementById('storyBannerInfo').textContent = `Equipo curado al 100% (${this.data.playerTeam.length} Pokémon listos en el Centro Pokémon).`;
    });
    document.getElementById('btnStoryTypeChart').addEventListener('click', () => { this.sound.playClick(); this.openTypeChartModal(); });
    document.getElementById('btnSetupTypeChart').addEventListener('click', () => { this.sound.playClick(); this.openTypeChartModal(); });
    document.getElementById('btnBattleTypeChart').addEventListener('click', () => { this.sound.playClick(); this.openTypeChartModal(); });
    document.getElementById('btnStoryOpenShop').addEventListener('click', () => { this.sound.playClick(); this.openShopModal(); });
    document.getElementById('btnStoryOpenBuilder').addEventListener('click', () => { this.sound.playClick(); this.openBuilderScreen(); });
    document.getElementById('btnBackFromStory').addEventListener('click', () => { this.sound.playCancel(); this.showScreen('menu'); });

    document.getElementById('btnOpenChangelog').addEventListener('click', () => { this.sound.playClick(); this.openModal('modal-changelog'); });
    document.getElementById('btnOpenCredits').addEventListener('click', () => { this.sound.playClick(); this.openModal('modal-credits'); });
    document.getElementById('btnOpenSettings').addEventListener('click', () => {
      this.sound.playClick();
      this.renderSettingsMeta();
      this.applySettings();
      this.openModal('modal-settings');
    });
    document.querySelectorAll('.modal-close').forEach(b => b.addEventListener('click', () => { this.sound.playCancel(); this.closeAllModals(); }));
    document.getElementById('btnCloseDynamicModal').addEventListener('click', () => {
      this.sound.playCancel();
      document.getElementById('modal-dynamic').classList.remove('open');
    });

    document.querySelectorAll('#shopTabs button').forEach(btn => {
      btn.addEventListener('click', () => {
        this.sound.playClick();
        this.shopTab = btn.dataset.shoptab || 'broken';
        document.getElementById('shopFeedback').textContent = '';
        this.renderShop();
      });
    });

    document.getElementById('btnRedeemCode').addEventListener('click', () => this.redeemPromoCode());
    document.getElementById('inputPromoCode').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.redeemPromoCode();
      }
    });

    document.getElementById('btnBackFromSetup').addEventListener('click', () => { this.sound.playCancel(); this.showScreen('menu'); });
    document.getElementById('btnBackFromBuilder').addEventListener('click', () => {
      this.sound.playCancel();
      if (this.builderReturnScreen === 'multiplayer' && this.p2p.status !== 'idle') {
        this.builderReturnScreen = 'menu';
        this.openMultiplayerScreen();
        if (this.p2p.status === 'connected') this.sendMpTeamHandshake();
      } else {
        this.builderReturnScreen = 'menu';
        this.showScreen('menu');
      }
    });
    document.getElementById('pokedexSearch').addEventListener('input', () => this.renderPokedexGrid());
    document.getElementById('pokedexTypeFilter').addEventListener('change', () => this.renderPokedexGrid());
    document.getElementById('btnFetchCustomPoke').addEventListener('click', () => this.handleCustomPokeFetch());
    document.getElementById('optFormat').addEventListener('change', (e) => {
      this.setupFormat = Number(e.target.value);
      this.renderSetupTeam();
    });
    document.getElementById('btnRandomTeam').addEventListener('click', () => {
      this.sound.playConfirm();
      this.randomizePlayerTeam(this.setupMode === 'tower' ? 3 : this.setupFormat);
      this.renderSetupTeam();
      this.renderPokedexGrid();
    });
    document.getElementById('btnClearTeam').addEventListener('click', () => {
      this.sound.playCancel();
      this.data.playerTeam = [];
      this.data.saveTeam();
      this.renderSetupTeam();
      this.renderPokedexGrid();
    });
    document.getElementById('btnEditInBuilder').addEventListener('click', () => { this.sound.playClick(); this.openBuilderScreen(); });
    document.getElementById('btnStartConfiguredBattle').addEventListener('click', () => {
      this.sound.playConfirm();
      if (this.setupMode === 'tower') this.startNewTowerRun();
      else this.launchQuickBattle(false);
    });

    document.getElementById('btnAddPokeFromDex').addEventListener('click', () => { this.sound.playClick(); this.openSetupScreen('quick'); });
    document.getElementById('btnBuilderRandom').addEventListener('click', () => {
      this.sound.playConfirm();
      this.randomizePlayerTeam(6);
      this.builderSlot = 0;
      this.renderBuilderScreen();
    });
    document.getElementById('btnBuilderFight').addEventListener('click', () => { this.sound.playConfirm(); this.launchQuickBattle(false); });

    document.getElementById('battleDialogBox').addEventListener('click', () => this.advanceDialog());
    document.getElementById('btnCmdFight').addEventListener('click', () => { this.sound.playClick(); this.showMovesView(); });
    document.getElementById('btnCmdBag').addEventListener('click', () => { this.sound.playClick(); this.showBagView(); });
    document.getElementById('btnCmdTeam').addEventListener('click', () => { this.sound.playClick(); this.showSwitchView(false); });
    document.getElementById('btnCmdRun').addEventListener('click', () => this.openConfirmQuit());
    document.getElementById('btnBackToRoot').addEventListener('click', () => { this.sound.playCancel(); this.showCommandRoot(this.engine); });
    document.getElementById('btnCancelBag').addEventListener('click', () => { this.sound.playCancel(); this.showCommandRoot(this.engine); });
    document.getElementById('btnCancelSwitch').addEventListener('click', () => { this.sound.playCancel(); this.showCommandRoot(this.engine); });
    document.getElementById('btnQuitBattle').addEventListener('click', () => this.openConfirmQuit());

    document.getElementById('setBattleSpeed').addEventListener('change', (e) => {
      this.data.settings.battleSpeed = e.target.value;
      this.data.saveSettings();
      this.applySettings();
    });
    document.getElementById('setTextSpeed').addEventListener('change', (e) => {
      this.data.settings.textSpeed = e.target.value;
      this.data.saveSettings();
    });
    document.getElementById('setAnimSpeed').addEventListener('change', (e) => {
      this.data.settings.animSpeed = Number(e.target.value);
      this.data.saveSettings();
      this.applySettings();
    });
    document.getElementById('setEffIndicators').addEventListener('change', (e) => {
      this.data.settings.showEff = e.target.checked;
      this.data.saveSettings();
      if (this.isInBattle()) {
        this.updateBattleHUD(this.engine);
        if (this.engine.state === 'CHOOSING') this.renderMovesGrid(this.engine);
      }
    });
    document.getElementById('setFxEnabled').addEventListener('change', (e) => {
      this.data.settings.fxEnabled = e.target.checked;
      this.data.saveSettings();
      this.applySettings();
    });
    document.getElementById('setSnowEnabled').addEventListener('change', (e) => {
      this.data.settings.snowEnabled = e.target.checked;
      this.data.saveSettings();
      this.applySettings();
    });
    const setTouchMode = document.getElementById('setTouchMode');
    if (setTouchMode) {
      setTouchMode.addEventListener('change', (e) => {
        this.data.settings.touchControls = { ...(this.data.settings.touchControls || {}), mode: e.target.value };
        this.data.saveSettings();
        this.applySettings();
      });
    }
    const setTouchSize = document.getElementById('setTouchSize');
    if (setTouchSize) {
      setTouchSize.addEventListener('input', (e) => {
        const val = Number(e.target.value || 100);
        this.data.settings.touchControls = { ...(this.data.settings.touchControls || {}), size: val };
        this.data.saveSettings();
        this.applySettings();
      });
    }
    const setTouchOpacity = document.getElementById('setTouchOpacity');
    if (setTouchOpacity) {
      setTouchOpacity.addEventListener('input', (e) => {
        const val = Number(e.target.value || 85);
        this.data.settings.touchControls = { ...(this.data.settings.touchControls || {}), opacity: val };
        this.data.saveSettings();
        this.applySettings();
      });
    }
    const setTouchDeadZone = document.getElementById('setTouchDeadZone');
    if (setTouchDeadZone) {
      setTouchDeadZone.addEventListener('input', (e) => {
        const val = Number(e.target.value || 20);
        this.data.settings.touchControls = { ...(this.data.settings.touchControls || {}), deadZone: val };
        this.data.saveSettings();
        this.applySettings();
      });
    }
    document.getElementById('btnExportSave').addEventListener('click', () => {
      const blob = new Blob([this.data.exportSaveJSON()], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pokeclasics_save_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      document.getElementById('settingsFeedback').textContent = 'Partida guardada en archivo JSON.';
    });
    document.getElementById('inputImportSaveFile').addEventListener('change', (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          this.data.importSaveJSON(String(reader.result));
          this.applySettings();
          this.updateGlobalCounters();
          this.renderMainMenu();
          this.renderSettingsMeta();
          this.checkAchievements(false);
          document.getElementById('settingsFeedback').textContent = 'Partida cargada correctamente.';
        } catch (err) {
          document.getElementById('settingsFeedback').textContent = 'Archivo JSON no válido.';
        }
      };
      reader.readAsText(file);
    });
    document.getElementById('btnClearCache').addEventListener('click', () => {
      localStorage.removeItem(this.data.CACHE_KEY);
      document.getElementById('settingsFeedback').textContent = 'Caché externa limpiada.';
    });
    document.getElementById('btnResetSave').addEventListener('click', () => this.openConfirmResetSave());

    document.addEventListener('keydown', (e) => {
      // Acceso secreto de Administrador: Control + , + , (< 600ms, ignorando repetición por tecla mantenida)
      if (e.ctrlKey && (e.key === ',' || e.code === 'Comma') && !e.repeat) {
        if (e.target && e.target.id === 'inputAdminPassword') return;
        const now = Date.now();
        if (this.lastCtrlCommaTime && (now - this.lastCtrlCommaTime) <= 600) {
          this.lastCtrlCommaTime = 0;
          e.preventDefault();
          this.triggerAdminAccess();
          return;
        } else {
          this.lastCtrlCommaTime = now;
        }
      }

      if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.target.tagName === 'TEXTAREA') return;
      if (e.key.toLowerCase() === 'm') document.getElementById('btnMute').click();
      const anyModalOpen = !!document.querySelector('.modal-backdrop.open');
      if (e.key === 'Escape') {
        if (anyModalOpen) {
          this.closeAllModals();
          return;
        }
        if (document.getElementById('screen-battle').classList.contains('active') && this.engine.state === 'CHOOSING' && this.battleView !== 'root') {
          this.sound.playCancel();
          this.showCommandRoot(this.engine);
          return;
        }
      }
      if (anyModalOpen) return;

      if (document.getElementById('screen-battle').classList.contains('active')) {
        if (e.key === 'Backspace' && this.engine.state === 'CHOOSING' && this.battleView !== 'root') {
          e.preventDefault();
          this.sound.playCancel();
          this.showCommandRoot(this.engine);
          return;
        }
        if (e.key === ' ' || e.key === 'Enter') {
          if (this.dialogResolver || this.isTyping) {
            e.preventDefault();
            this.advanceDialog();
            return;
          }
        }
        if (['1', '2', '3', '4', '5', '6'].includes(e.key)) {
          const num = Number(e.key);
          const isCoop = this.engine.mode === 'p2p' && this.engine.p2pSubMode === 'coop';
          if (this.engine.state === 'SWITCH_FORCED') {
            const idx = num - 1;
            const target = this.engine.playerParty[idx];
            if (target && target.hp > 0 && idx !== this.engine.playerIdx && (!isCoop || !target.owner || target.owner === this.engine.p2pRole)) {
              this.sound.playConfirm();
              this.engine.submitPlayerSwitch(idx);
            }
            return;
          }
          if (this.engine.state !== 'CHOOSING') return;

          if (this.battleView === 'root' && num <= 4) {
            if (num === 1) { this.sound.playClick(); this.showMovesView(); }
            else if (num === 2) { this.sound.playClick(); this.showBagView(); }
            else if (num === 3) { this.sound.playClick(); this.showSwitchView(false); }
            else if (num === 4) { this.openConfirmQuit(); }
          } else if (this.battleView === 'moves' && num <= 4) {
            const mv = this.engine.activePlayer?.moves?.[num - 1];
            if (mv && mv.currentPp > 0) {
              this.sound.playConfirm();
              this.engine.submitPlayerMove(num - 1);
            }
          } else if (this.battleView === 'switch') {
            const idx = num - 1;
            const target = this.engine.playerParty[idx];
            if (target && target.hp > 0 && idx !== this.engine.playerIdx && (!isCoop || !target.owner || target.owner === this.engine.p2pRole)) {
              this.sound.playConfirm();
              this.engine.submitPlayerSwitch(idx);
            }
          }
        }
      }
    });
  }

  applySettings() {
    const bSpeedEl = document.getElementById('setBattleSpeed');
    if (bSpeedEl) bSpeedEl.value = this.data.settings.battleSpeed || 'fast';
    document.getElementById('setTextSpeed').value = this.data.settings.textSpeed;
    document.getElementById('setAnimSpeed').value = String(this.data.settings.animSpeed);
    document.getElementById('setEffIndicators').checked = this.data.settings.showEff;
    const fxCheck = document.getElementById('setFxEnabled');
    if (fxCheck) fxCheck.checked = this.data.settings.fxEnabled !== false;
    const snowCheck = document.getElementById('setSnowEnabled');
    if (snowCheck) snowCheck.checked = this.data.settings.snowEnabled !== false;

    const snowCanvas = document.getElementById('snowCanvas');
    if (snowCanvas) snowCanvas.style.display = this.data.settings.snowEnabled !== false ? 'block' : 'none';

    const stage = document.getElementById('arenaStage');
    if (stage) stage.classList.toggle('fx-disabled', this.data.settings.fxEnabled === false);

    const speedBonus = this.data.settings.battleSpeed === 'turbo' ? 1.8 : (this.data.settings.battleSpeed === 'fast' ? 1.25 : 1);
    document.documentElement.style.setProperty('--anim-mult', String(this.data.settings.animSpeed * speedBonus));

    const tc = this.data.settings.touchControls || { mode: 'auto', size: 100, opacity: 85, deadZone: 20 };
    const tcModeEl = document.getElementById('setTouchMode');
    if (tcModeEl) tcModeEl.value = tc.mode || 'auto';
    const tcSizeEl = document.getElementById('setTouchSize');
    if (tcSizeEl) tcSizeEl.value = String(tc.size || 100);
    const tcSizeVal = document.getElementById('touchSizeVal');
    if (tcSizeVal) tcSizeVal.textContent = String(tc.size || 100);
    const tcOpEl = document.getElementById('setTouchOpacity');
    if (tcOpEl) tcOpEl.value = String(tc.opacity || 85);
    const tcOpVal = document.getElementById('touchOpacityVal');
    if (tcOpVal) tcOpVal.textContent = String(tc.opacity || 85);
    const tcDzEl = document.getElementById('setTouchDeadZone');
    if (tcDzEl) tcDzEl.value = String(tc.deadZone || 20);
    const tcDzVal = document.getElementById('touchDeadZoneVal');
    if (tcDzVal) tcDzVal.textContent = String(tc.deadZone || 20);
    this.touchControls?.refreshLayout();

    if (this.syncAudioUI) this.syncAudioUI();
    this.ensureMeadowLoopState();
    this.ensureSnowLoopState();
    this.ensureBattleCanvasLoopState();
  }

  updateTouchCalibrationReadout(sample) {
    const el = document.getElementById('touchCalibrationReadout');
    if (!el || !sample) return;
    const dirLabel = sample.dir || 'CENTRO';
    el.textContent = `Calibración joystick: X: ${Number(sample.x || 0).toFixed(2)} · Y: ${Number(sample.y || 0).toFixed(2)} · Dir: ${dirLabel}`;
  }

  showScreen(name) {
    if (this.isMaintenanceModeActiveForUser()) {
      this.applyLiveConfigUI();
    }
    if (name !== 'oak') this.destroyOakAnims();
    if (name !== 'party') this.stopPartyMinigames();
    if (name !== 'roulette') {
      clearInterval(this.wheelLightsTimer);
      this.wheelLightsTimer = null;
    }
    this.touchControls?.clearFocus();
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    document.getElementById(`screen-${name}`).classList.add('active');

    if (name === 'menu') {
      this.menuLeftAnim.resume();
      this.menuRightAnim.resume();
    } else {
      this.menuLeftAnim.pause();
      this.menuRightAnim.pause();
    }

    if (name === 'battle') {
      this.playerBattleAnim.resume();
      this.enemyBattleAnim.resume();
    } else {
      this.playerBattleAnim.pause();
      this.enemyBattleAnim.pause();
    }

    if (name !== 'builder' && this.builderPreviewAnim) {
      this.builderPreviewAnim.pause();
    }

    if (name === 'menu') {
      this.engine.state = 'IDLE';
      this.updateGlobalCounters();
      this.renderMainMenu();
    }
    if (name !== 'battle') {
      this.checkPendingUpdate();
    }
    this.ensureBattleCanvasLoopState();
    this.touchControls?.refreshLayout();
  }

  initAutoUpdater() {
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
    setTimeout(() => this.checkForUpdates(), 2500);
    setInterval(() => this.checkForUpdates(), 30000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.checkForUpdates();
      }
    });
  }

  isInBattle() {
    const battleScreen = document.getElementById('screen-battle');
    return !!(battleScreen && battleScreen.classList.contains('active') && this.engine.state !== 'IDLE' && this.engine.state !== 'ENDED');
  }

  async checkForUpdates() {
    if (this.pendingUpdate || this.updateCountingDown || this.checkingUpdate) return;
    this.checkingUpdate = true;
    try {
      const vRes = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
      if (vRes.ok) {
        const data = await vRes.json();
        const remoteVer = data?.version ? String(data.version) : null;
        if (remoteVer) {
          if (remoteVer !== APP_VERSION) {
            this.queueAppUpdate(remoteVer);
            return;
          }
          if (this.initialVersionTag === null) this.initialVersionTag = remoteVer;
          else if (remoteVer !== this.initialVersionTag) {
            this.queueAppUpdate(remoteVer);
            return;
          }
        }
      }

      const hRes = await fetch(`./index.html?t=${Date.now()}`, { method: 'HEAD', cache: 'no-store' });
      if (hRes.ok) {
        const tag = hRes.headers.get('etag') || hRes.headers.get('last-modified');
        if (tag) {
          if (this.initialIndexHeader === null) this.initialIndexHeader = tag;
          else if (tag !== this.initialIndexHeader) {
            this.queueAppUpdate('nueva');
          }
        }
      }
    } catch (e) {
    } finally {
      this.checkingUpdate = false;
    }
  }

  queueAppUpdate(versionLabel) {
    this.pendingUpdate = versionLabel || 'nueva';
    this.checkPendingUpdate();
  }

  checkPendingUpdate() {
    if (!this.pendingUpdate || this.updateCountingDown || this.isInBattle()) return;
    this.startUpdateCountdown(this.pendingUpdate);
  }

  startUpdateCountdown(versionLabel) {
    if (this.updateCountingDown) return;
    this.updateCountingDown = true;

    const banner = document.getElementById('updateBanner');
    const textEl = document.getElementById('updateBannerText');
    if (!banner || !textEl) return;

    const verSuffix = versionLabel && versionLabel !== 'nueva' ? ` (v${versionLabel})` : '';
    let seconds = 3;

    const renderTick = () => {
      textEl.textContent = `Hay una nueva actualización${verSuffix}. Se actualizará en ${seconds}...`;
    };

    renderTick();
    banner.classList.add('show');
    this.sound.playLevelUp();

    const timer = setInterval(() => {
      seconds -= 1;
      if (seconds > 0) {
        this.sound.playClick();
        renderTick();
      } else {
        clearInterval(timer);
        textEl.textContent = 'Actualizando PokéClasics...';
        setTimeout(() => window.location.reload(), 350);
      }
    }, 1000);
  }

  openModal(id) {
    this.closeAllModals();
    document.getElementById(id).classList.add('open');
    this.touchControls?.clearFocus();
  }

  closeAllModals() {
    document.querySelectorAll('.modal-backdrop').forEach(m => m.classList.remove('open'));
    this.touchControls?.clearFocus();
  }

  showToast(title, msg) {
    const box = document.getElementById('toastBox');
    document.getElementById('toastTitle').textContent = title;
    document.getElementById('toastMsg').textContent = msg;
    box.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => box.classList.remove('show'), 3600);
  }

  formatNumber(val) {
    return Math.max(0, Math.floor(Number(val) || 0)).toLocaleString('es-ES');
  }

  updateGlobalCounters() {
    const coins = this.data.meta.coins || 0;
    const tickets = this.data.meta.rouletteTickets || 0;
    const tokens = this.data.meta.activityTokens || 0;

    document.getElementById('headerCoins').textContent = this.formatNumber(coins);
    const hTickets = document.getElementById('headerTickets');
    if (hTickets) hTickets.textContent = this.formatNumber(tickets);
    const hTokens = document.getElementById('headerTokens');
    if (hTokens) hTokens.textContent = this.formatNumber(tokens);
    document.getElementById('menuCoinsMeta').textContent = `${this.formatNumber(coins)} monedas`;

    const unlockedCount = Object.values(this.data.meta.achievements || {}).filter(a => a && a.unlocked).length;
    document.getElementById('menuAchMeta').textContent = `${unlockedCount}/${ACHIEVEMENTS_DB.length}`;

    const cleared = Math.max(0, (this.data.meta.story.clearedStage ?? -1) + 1);
    document.getElementById('menuStoryMeta').textContent = this.data.meta.story.started
      ? `${cleared}/${STORY_STAGES.length} rutas`
      : 'Profesor Oak';

    const rouletteMeta = document.getElementById('menuRouletteMeta');
    if (rouletteMeta) {
      rouletteMeta.textContent = this.data.hasFreeDailySpin()
        ? `¡1 Gratis hoy! · ${tickets} T`
        : `${tickets} ${tickets === 1 ? 'Ticket' : 'Tickets'}`;
    }

    const partyMeta = document.getElementById('menuPartyMeta');
    if (partyMeta) {
      const waveBest = this.data.meta.partyStats?.survivorBestWave || 0;
      partyMeta.textContent = waveBest > 0 ? `4 Arcades · Oleada ${waveBest}` : '4 Arcades · Tickets';
    }

    const streakMeta = document.getElementById('menuStreakMeta');
    if (streakMeta) {
      const st = this.data.meta.streak || { cycleDay: 1 };
      const readyClaim = this.data.canClaimStreakToday();
      const missions = this.data.ensureMissionsSync();
      const readyMissions = missions.daily.filter(item => {
        const def = DAILY_MISSIONS_POOL.find(d => d.id === item.id);
        return def && !item.claimed && (item.progress || 0) >= def.target;
      }).length;
      if (readyClaim) streakMeta.textContent = `Día ${st.cycleDay}/7 · ¡Reclamar!`;
      else if (readyMissions > 0) streakMeta.textContent = `Día ${st.cycleDay}/7 · ${readyMissions} lista${readyMissions > 1 ? 's' : ''}`;
      else streakMeta.textContent = `Día ${st.cycleDay}/7 · ${tokens} fichas`;
    }

    const hTrainer = document.getElementById('headerTrainerName');
    if (hTrainer) hTrainer.textContent = this.mpTrainerName || 'Entrenador';
    const hWins = document.getElementById('headerWinsMeta');
    if (hWins) hWins.textContent = `${this.data.meta.stats?.winsTotal || 0}V`;

    const playHeroSub = document.getElementById('playHeroSub');
    if (playHeroSub) {
      playHeroSub.textContent = this.data.meta.story.started
        ? `Modo Historia · ${cleared}/${STORY_STAGES.length} rutas completadas`
        : 'Modo Historia · Profesor Oak y Kanto';
    }

    const activeLabels = [];
    if (this.data.meta.activeMods.uncappedBoosts) activeLabels.push('Sin Tope');
    if (this.data.meta.activeMods.comboMode) activeLabels.push('Combo');
    if (this.data.meta.activeMods.doubleTap) activeLabels.push('Doble Golpe');
    if (this.data.meta.activeMods.shinyLuck) activeLabels.push('Imán Shiny');
    document.getElementById('menuBrokenSummary').textContent = `Reglas rotas activas: ${activeLabels.length ? activeLabels.join(' · ') : 'Clásico'}`;

    const boxes = this.data.meta.boxes || {};
    const totalBoxes = (boxes.snow || 0) + (boxes.gold || 0) + (boxes.legend || 0);
    const claimedLen = (this.data.meta.adventClaimed || []).length;
    const adventMeta = document.getElementById('menuAdventMeta');
    if (adventMeta) {
      adventMeta.textContent = `${claimedLen}/25 · ${totalBoxes} ${totalBoxes === 1 ? 'caja' : 'cajas'}`;
    }

    const secretsLen = (this.data.meta.secretsFound || []).length;
    const secretsMeta = document.getElementById('menuSecretsMeta');
    if (secretsMeta) {
      secretsMeta.textContent = `${secretsLen}/${RIDDLES_DB.length}`;
    }

    const bag = this.data.meta.bag;
    const ballEl = document.getElementById('storyBallCounts');
    if (ballEl) {
      ballEl.textContent = `Poké Ball: ${bag.pokeball || 0} · Super: ${bag.greatball || 0} · Master: ${bag.masterball || 0}`;
    }
  }

  populateTypeFilters() {
    const sel = document.getElementById('pokedexTypeFilter');
    for (const [k, v] of Object.entries(TYPE_META)) {
      const opt = document.createElement('option');
      opt.value = k;
      opt.textContent = v.es;
      sel.appendChild(opt);
    }
  }

  bindPortraitWithFallback(imgEl, id, isShiny = false, emotion = 'Normal') {
    imgEl.dataset.pstep = '0';
    imgEl.src = this.data.getPortraitUrl(id, isShiny, emotion);
    imgEl.onerror = () => {
      const step = Number(imgEl.dataset.pstep || '0');
      if (step === 0 && emotion !== 'Normal') {
        imgEl.dataset.pstep = '1';
        imgEl.src = this.data.getPortraitUrl(id, isShiny, 'Normal');
      } else if (step <= 1 && isShiny) {
        imgEl.dataset.pstep = '2';
        imgEl.src = this.data.getPortraitUrl(id, false, 'Normal');
      } else {
        imgEl.onerror = null;
        imgEl.src = this.data.getFallbackSpriteUrl(id, false, isShiny);
      }
    };
  }

  renderTypeTags(types) {
    return types.map(t => {
      const m = TYPE_META[t] || { es: t, color: '#64748b' };
      return `<span class="type-chip" style="background:${m.color}">${m.es}</span>`;
    }).join('');
  }

  selectHomeDifficulty(choice) {
    if (!choice) return;
    if (choice === 'broken') {
      const keys = ['uncappedBoosts', 'comboMode', 'doubleTap', 'shinyLuck'];
      const unlocked = keys.filter(k => this.data.meta.unlockedMods[k]);
      if (unlocked.length === 0) {
        this.sound.playClick();
        this.shopTab = 'broken';
        this.openShopModal();
        document.getElementById('shopFeedback').textContent = 'Desbloquea mejoras rotas aquí o con el código 72HW-WID.';
        return;
      }
      const allActive = unlocked.every(k => this.data.meta.activeMods[k]);
      unlocked.forEach(k => { this.data.meta.activeMods[k] = !allActive; });
      this.data.saveMeta();
      this.sound.playConfirm();
      this.updateGlobalCounters();
      this.renderHomeDifficultyState();
      return;
    }

    this.homeDifficulty = choice;
    const optDiff = document.getElementById('optDifficulty');
    if (optDiff) optDiff.value = choice;
    this.sound.playClick();
    this.renderHomeDifficultyState();
  }

  renderHomeDifficultyState() {
    const names = { novice: 'Normal (Novato)', trainer: 'Difícil (Entrenador)', champion: 'Pesadilla (Campeón)' };
    const lbl = document.getElementById('homeDiffLabel');
    if (lbl) lbl.textContent = names[this.homeDifficulty] || 'Entrenador';
    const anyBrokenOn = Object.values(this.data.meta.activeMods || {}).some(Boolean);
    document.querySelectorAll('#homeDifficultyPills .diff-pill-btn').forEach(btn => {
      const key = btn.dataset.homediff;
      btn.classList.toggle('active', key === 'broken' ? anyBrokenOn : key === this.homeDifficulty);
    });
  }

  renderHomeWeeklyBox() {
    const box = document.getElementById('homeWeeklyChallengeBox');
    if (!box) return;
    const missions = this.data.ensureMissionsSync();
    const wState = missions.weekly;
    const wDef = WEEKLY_CHALLENGES_POOL.find(w => w.id === wState?.id) || WEEKLY_CHALLENGES_POOL[0];
    const prog = Math.min(wDef.target, wState?.progress || 0);
    const ready = prog >= wDef.target && !wState?.claimed;
    const pct = Math.min(100, Math.round((prog / wDef.target) * 100));

    box.innerHTML = `
      <div class="home-weekly-top">
        <strong style="color:#fde047; font-size:0.82rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${wDef.title}</strong>
        <span class="ver-tag tabular-nums" style="flex-shrink:0;">${prog}/${wDef.target}</span>
      </div>
      <p style="font-size:0.72rem; color:#dbeafe; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;" title="${wDef.desc}">${wDef.desc}</p>
      <div class="yt-progress-track" style="height:8px;"><div class="yt-progress-fill" style="width:${pct}%;"></div></div>
      <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:2px;">
        <span style="font-size:0.7rem; color:#99f6e4; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">+${wDef.rewardTokens} Fichas · +${wDef.rewardTickets} T · Caja</span>
        <button class="retro-btn sm ${ready ? 'confirm' : ''}" id="btnHomeWeeklyAction" type="button" style="min-height:24px; padding:2px 8px; font-size:0.72rem;">
          ${wState?.claimed ? 'Hecho' : (ready ? 'Reclamar' : 'Misiones')}
        </button>
      </div>
    `;
    document.getElementById('btnHomeWeeklyAction').addEventListener('click', () => {
      if (ready) this.claimWeeklyChallenge();
      else {
        this.sound.playConfirm();
        this.openStreakScreen();
      }
    });
  }

  renderCompanionCard() {
    const lead = this.data.playerTeam[0] || this.data.buildMember(1, 10);
    const partner = this.data.playerTeam[1] || null;
    const sp = this.data.getPokemonById(lead.speciesId);

    this.menuLeftAnim.setPokemon(lead.speciesId, lead.shiny, false);
    this.menuRightAnim.setPokemon(partner ? partner.speciesId : (lead.speciesId === 94 ? 6 : 94), partner ? partner.shiny : false, false);

    const port = document.getElementById('companionPortraitImg');
    if (port) this.bindPortraitWithFallback(port, lead.speciesId, lead.shiny, 'Normal');

    const nameEl = document.getElementById('companionNameLevel');
    if (nameEl) nameEl.textContent = `${lead.nickname || sp.name} · Nv.${lead.level}`;

    const shinyEl = document.getElementById('companionShinyTag');
    if (shinyEl) shinyEl.style.display = lead.shiny ? 'inline-block' : 'none';

    const typesEl = document.getElementById('companionTypesRow');
    if (typesEl) typesEl.innerHTML = this.renderTypeTags(sp.types);

    const abEl = document.getElementById('companionAbilityItem');
    if (abEl) {
      const itemName = ITEMS_DB[lead.item]?.name || 'Ninguno';
      const abName = ABILITIES_DB[lead.ability]?.name || 'Normal';
      abEl.textContent = `Objeto: ${itemName} · Habilidad: ${abName}`;
    }

    const xpPct = Math.max(0, Math.min(100, Math.round(lead.xp || 0)));
    const xpFill = document.getElementById('companionXpFill');
    const xpText = document.getElementById('companionXpText');
    if (xpFill) xpFill.style.width = `${xpPct}%`;
    if (xpText) xpText.textContent = `${xpPct}%`;

    const statsLine = document.getElementById('homeStatsLine');
    if (statsLine) {
      const st = this.data.meta.stats || {};
      const streakDays = this.data.meta.streak?.count || 1;
      statsLine.textContent = `Victorias: ${st.winsTotal || 0} · Capturas: ${st.caughtCount || 0} · Racha: ${streakDays}d`;
    }
  }

  renderMainMenu() {
    this.updateGlobalCounters();
    this.renderHomeDifficultyState();
    this.renderHomeWeeklyBox();
    this.renderCompanionCard();

    document.getElementById('menuTowerRecord').textContent = `Récord: Piso ${this.data.towerRecord.bestFloor}`;
    document.getElementById('menuTeamSummary').textContent = `${this.data.playerTeam.length}/6 listos`;
    document.getElementById('cacheStatusText').textContent = `${this.data.getAllPokemon().length} Pokémon listos en memoria local.`;

    const btnCont = document.getElementById('btnContinueTower');
    if (this.data.towerRecord.activeRun) {
      btnCont.style.display = 'flex';
      document.getElementById('btnContinueTowerFloor').textContent = `Piso ${this.data.towerRecord.activeRun.floor}`;
    } else {
      btnCont.style.display = 'none';
    }
  }

  destroyOakAnims() {
    this.oakStarterAnims.forEach(a => a.destroy());
    this.oakStarterAnims = [];
  }

  openOakIntro(forceCinema = true) {
    this.oakStep = 0;
    this.showScreen('oak');

    const prepLab = (showStartersDirectly = false) => {
      const nextBtn = document.getElementById('btnOakNext');
      if (showStartersDirectly) {
        document.getElementById('oakDialogText').textContent = 'Tu aventura clásica en Kanto empieza hoy. Escoge un Pokémon inicial de la mesa:';
        nextBtn.style.display = 'none';
        this.renderOakStarters();
      } else {
        document.getElementById('oakDialogText').textContent = '¡Hola a todos! ¡Bienvenidos al mundo de los Pokémon!';
        nextBtn.style.display = 'inline-flex';
        nextBtn.textContent = 'Siguiente';
        document.getElementById('oakStarterPanel').style.display = 'none';
      }
    };

    if (forceCinema && !this.data.isSceneWatched('intro_oak')) {
      prepLab(true);
      this.cinema.play('intro_oak', () => {
        prepLab(true);
      });
    } else {
      prepLab(false);
    }
  }

  advanceOakDialog() {
    const lines = [
      '¡Hola a todos! ¡Bienvenidos al mundo de los Pokémon!',
      'Me llamo Oak. Este mundo está habitado por criaturas fascinantes que combaten junto a entrenadores.',
      'Tu propia aventura clásica en Kanto empieza hoy. Escoge un Pokémon inicial de la mesa:'
    ];
    this.oakStep += 1;
    if (this.oakStep < lines.length) {
      document.getElementById('oakDialogText').textContent = lines[this.oakStep];
    }
    if (this.oakStep >= lines.length - 1) {
      document.getElementById('btnOakNext').style.display = 'none';
      this.renderOakStarters();
    }
  }

  renderOakStarters() {
    this.destroyOakAnims();
    const panel = document.getElementById('oakStarterPanel');
    const grid = document.getElementById('oakStarterGrid');
    panel.style.display = 'flex';
    grid.innerHTML = '';

    [1, 4, 7].forEach(id => {
      const sp = this.data.getPokemonById(id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'starter-card';
      card.innerHTML = `
        <canvas width="96" height="96" style="width:82px; height:82px;" aria-label="${sp.name}"></canvas>
        <strong style="font-size:1.1rem;">${sp.name}</strong>
        <div class="type-row">${this.renderTypeTags(sp.types)}</div>
        <span style="font-size:0.82rem; color:var(--gba-gold);">Nv.10 · Elegir</span>
      `;
      const anim = new PMDSpritePlayer(this.data, card.querySelector('canvas'), 0, 2.3);
      anim.setPokemon(id, false, false);
      this.oakStarterAnims.push(anim);
      card.addEventListener('click', () => this.confirmOakStarter(id));
      grid.appendChild(card);
    });
  }

  confirmOakStarter(speciesId) {
    this.sound.playConfirm();
    this.destroyOakAnims();
    const starter = this.data.buildMember(speciesId, 10);
    if (this.data.playerTeam.length >= 6) {
      const moved = this.data.playerTeam.pop();
      this.data.meta.pcStorage.push(moved);
    }
    this.data.playerTeam.unshift(starter);
    this.data.meta.story = {
      ...(this.data.meta.story || {}),
      started: true,
      starterId: speciesId,
      clearedStage: Math.max(-1, this.data.meta.story.clearedStage ?? -1),
      currentChapter: Math.max(1, this.data.meta.story.currentChapter || 1),
      watchedScenes: Array.isArray(this.data.meta.story?.watchedScenes) ? this.data.meta.story.watchedScenes : [],
      completedChapters: Array.isArray(this.data.meta.story?.completedChapters) ? this.data.meta.story.completedChapters : []
    };
    this.data.meta.stats.starterPicked = true;
    this.data.saveTeam();
    this.data.saveMeta();
    this.checkAchievements(true);
    this.updateGlobalCounters();
    this.selectedStoryChapterId = 1;
    this.cinema.play('starter_picked', () => {
      this.openStoryScreen();
    });
  }

  renderStoryRoster() {
    const strip = document.getElementById('storyRoster');
    if (!strip) return;
    strip.innerHTML = '';
    if (!this.data.playerTeam || this.data.playerTeam.length === 0) {
      strip.innerHTML = '<p style="font-size:0.82rem; color:#94a3b8;">Aún no tienes Pokémon en tu equipo.</p>';
      return;
    }

    this.data.playerTeam.forEach(m => {
      const sp = this.data.getPokemonById(m.speciesId);
      const maxHp = this.data.calcMaxHp(m);
      const curHp = m.currentHp !== undefined ? Math.max(0, Math.min(maxHp, m.currentHp)) : maxHp;
      const pct = Math.max(0, Math.min(100, Math.round((curHp / Math.max(1, maxHp)) * 100)));
      const chip = document.createElement('div');
      chip.className = `story-roster-chip ${curHp <= 0 ? 'ko' : ''}`;
      chip.innerHTML = `
        <img alt="${m.nickname || sp.name}" referrerpolicy="no-referrer" />
        <div style="min-width:0; flex:1;">
          <div style="font-size:0.78rem; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
            ${m.shiny ? '*' : ''}${m.nickname || sp.name} <span style="color:#93c5fd;">Nv.${m.level || 5}</span>
          </div>
          <div class="hp-bar-track" style="height:6px; margin-top:2px;">
            <div class="hp-bar-fill" style="width:${pct}%; background:${pct > 50 ? 'var(--hp-green)' : (pct > 20 ? 'var(--hp-yellow)' : 'var(--hp-red)')};"></div>
          </div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; font-size:0.7rem; color:#cbd5e1; margin-top:2px;" class="tabular-nums">
            <span>PS ${curHp}/${maxHp}</span>
            ${m.status ? `<span class="status-badge st-${m.status}">${m.status}</span>` : ''}
          </div>
        </div>
      `;
      this.bindPortraitWithFallback(chip.querySelector('img'), m.speciesId, !!m.shiny);
      strip.appendChild(chip);
    });
  }

  openStoryScreen() {
    this.updateGlobalCounters();
    this.renderStoryRoster();
    const bag = this.data.meta.bag || {};
    const ballCounts = document.getElementById('storyBallCounts');
    if (ballCounts) {
      ballCounts.textContent = `Poké Ball: ${bag.pokeball || 0} · Super: ${bag.greatball || 0} · Master: ${bag.masterball || 0}`;
    }
    const cleared = this.data.meta.story.clearedStage ?? -1;
    const clearedCount = Math.max(0, cleared + 1);
    const progBadge = document.getElementById('storyProgressBadge');
    if (progBadge) progBadge.textContent = `${clearedCount}/${STORY_STAGES.length}`;
    const champBanner = document.getElementById('storyChampBanner');
    if (champBanner) champBanner.style.display = clearedCount >= STORY_STAGES.length ? 'block' : 'none';

    const nextChapter = getStageChapter(Math.min(STORY_STAGES.length - 1, cleared + 1));
    const maxUnlockedChap = nextChapter ? nextChapter.id : 1;
    if (!this.selectedStoryChapterId || this.selectedStoryChapterId > maxUnlockedChap) {
      this.selectedStoryChapterId = maxUnlockedChap;
    }

    const tabsEl = document.getElementById('storyChapterTabs');
    if (tabsEl) {
      tabsEl.innerHTML = '';
      STORY_CHAPTERS.forEach(ch => {
        const chDone = ch.stageIds.every(sid => sid <= cleared);
        const chUnlocked = ch.id <= maxUnlockedChap || chDone;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.disabled = !chUnlocked;
        btn.className = `story-chapter-tab ${this.selectedStoryChapterId === ch.id ? 'active' : ''} ${chDone ? 'done' : ''}`;
        btn.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; font-size:0.7rem; font-weight:700;">
            <span style="color:#fde047;">${ch.code}</span>
            <span>${chDone ? 'LISTO' : (chUnlocked ? 'ACTIVO' : 'BLOQ.')}</span>
          </div>
          <span style="font-size:0.78rem; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${ch.title}</span>
        `;
        btn.addEventListener('click', () => {
          this.sound.playClick();
          this.selectedStoryChapterId = ch.id;
          this.openStoryScreen();
        });
        tabsEl.appendChild(btn);
      });
    }

    const activeChapter = STORY_CHAPTERS.find(c => c.id === this.selectedStoryChapterId) || STORY_CHAPTERS[0];
    const activeDone = activeChapter.stageIds.every(sid => sid <= cleared);
    const heroEl = document.getElementById('storyChapterHero');
    if (heroEl) {
      const canReplayIntro = Boolean(activeChapter.introScene && CINEMA_SCENES[activeChapter.introScene]);
      const canReplayClear = Boolean(activeDone && activeChapter.clearScene && CINEMA_SCENES[activeChapter.clearScene]);
      const claimedChap = (this.data.meta.story?.completedChapters || []).includes(activeChapter.id);
      heroEl.innerHTML = `
        <div style="min-width:0; flex:1;">
          <div style="display:flex; align-items:center; gap:8px; flex-wrap:wrap;">
            <strong style="color:var(--gba-gold); font-size:1.02rem;">${activeChapter.code}: ${activeChapter.title}</strong>
            <span class="ver-tag" style="background:#0b163b; color:#93c5fd; border-color:#4f82e8;">${activeChapter.setting}</span>
          </div>
          <p style="font-size:0.84rem; color:#eff6ff; margin-top:4px;"><strong>Objetivo:</strong> ${activeChapter.objective}</p>
          <p style="font-size:0.78rem; color:${claimedChap ? '#86efac' : '#fde047'}; margin-top:2px;">
            Bonus Capítulo: ${activeChapter.reward.label} ${claimedChap ? '(Reclamado)' : ''}
          </p>
        </div>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${canReplayIntro ? '<button class="retro-btn sm" id="btnReplayChapIntro" type="button">Ver Escena</button>' : ''}
          ${canReplayClear ? '<button class="retro-btn sm confirm" id="btnReplayChapClear" type="button">Ver Epílogo</button>' : ''}
        </div>
      `;
      const btnIntro = document.getElementById('btnReplayChapIntro');
      if (btnIntro) btnIntro.addEventListener('click', () => { this.sound.playConfirm(); this.cinema.play(activeChapter.introScene); });
      const btnClear = document.getElementById('btnReplayChapClear');
      if (btnClear) btnClear.addEventListener('click', () => { this.sound.playConfirm(); this.cinema.play(activeChapter.clearScene); });
    }

    const grid = document.getElementById('storyRoutesGrid');
    grid.innerHTML = '';
    const chapterStages = STORY_STAGES.filter(s => activeChapter.stageIds.includes(s.id));

    for (const stage of chapterStages) {
      const isCleared = stage.id <= cleared;
      const isUnlocked = stage.id <= cleared + 1;
      const sceneId = getStageIntroSceneId(stage.id);
      const sceneWatched = sceneId && this.data.isSceneWatched(sceneId);
      const card = document.createElement('div');
      card.className = `route-card ${isCleared ? 'cleared' : (isUnlocked ? '' : 'locked')}`;

      const portraits = stage.enemies.map(id => `<img class="portrait-mini" data-pid="${id}" alt="Rival" referrerpolicy="no-referrer" />`).join('');
      card.innerHTML = `
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <strong style="color:var(--gba-gold);">${stage.title}</strong>
            <span class="ver-tag">${stage.kind === 'wild' ? 'SALVAJE' : 'ENTRENADOR'}</span>
          </div>
          <p style="font-size:0.84rem; color:#cbd5e1; margin-top:6px;">${stage.desc}</p>
          <div style="display:flex; gap:6px; align-items:center; margin-top:8px;">${portraits}</div>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; gap:6px; margin-top:6px; flex-wrap:wrap;">
          <span class="tabular-nums" style="font-size:0.8rem; color:#fde047;">Nv.${stage.level} · +${stage.rewardCoins} M</span>
          <div style="display:flex; gap:6px;">
            ${sceneId && sceneWatched ? '<button class="retro-btn sm btn-stage-scene" type="button">Escena</button>' : ''}
            <button class="retro-btn sm ${isUnlocked ? 'primary' : ''} btn-stage-fight" type="button" ${isUnlocked ? '' : 'disabled'}>
              ${isUnlocked ? (isCleared ? 'Repetir' : 'Combatir') : 'Bloqueado'}
            </button>
          </div>
        </div>
      `;
      card.querySelectorAll('img[data-pid]').forEach(img => {
        this.bindPortraitWithFallback(img, Number(img.dataset.pid));
      });
      const sceneBtn = card.querySelector('.btn-stage-scene');
      if (sceneBtn && sceneId) {
        sceneBtn.addEventListener('click', () => {
          this.sound.playClick();
          this.cinema.play(sceneId);
        });
      }
      card.querySelector('.btn-stage-fight').addEventListener('click', () => {
        this.sound.playConfirm();
        this.launchStoryStage(stage);
      });
      grid.appendChild(card);
    }
    this.showScreen('story');
  }

  launchStoryStage(stage, forceWatch = false) {
    if (this.data.playerTeam.length === 0) {
      this.openOakIntro();
      return;
    }
    const anyAlive = this.data.playerTeam.some(m => m.currentHp === undefined || m.currentHp > 0);
    if (!anyAlive) {
      this.sound.playCancel();
      document.getElementById('dynamicModalTitle').textContent = 'Equipo Debilitado';
      document.getElementById('dynamicModalBody').innerHTML = `
        <div class="gba-window" style="padding:12px;">
          <p style="font-weight:700; color:#b91c1c;">Todos tus Pokémon están a 0 PS.</p>
          <p style="margin-top:6px;">Cura tu equipo gratis en el Centro Pokémon antes de combatir en <strong>${stage.title}</strong>.</p>
        </div>
        <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
          <button class="retro-btn sm" id="btnStoryKoBuilder" type="button">Caja PC</button>
          <button class="retro-btn sm confirm" id="btnStoryKoHeal" type="button">Curar Equipo y Combatir</button>
        </div>
      `;
      document.getElementById('btnStoryKoBuilder').addEventListener('click', () => {
        document.getElementById('modal-dynamic').classList.remove('open');
        this.openBuilderScreen();
      });
      document.getElementById('btnStoryKoHeal').addEventListener('click', () => {
        document.getElementById('modal-dynamic').classList.remove('open');
        this.sound.playHeal();
        this.data.playerTeam = this.data.playerTeam.map(m => {
          const clean = { ...m };
          delete clean.currentHp;
          delete clean.status;
          return clean;
        });
        this.data.saveTeam();
        this.renderStoryRoster();
        this.launchStoryStage(stage, forceWatch);
      });
      document.getElementById('modal-dynamic').classList.add('open');
      return;
    }

    const introSceneId = getStageIntroSceneId(stage.id);
    if (introSceneId && (forceWatch || !this.data.isSceneWatched(introSceneId))) {
      this.cinema.play(introSceneId, () => {
        this.startStoryBattleDirect(stage);
      });
      return;
    }
    this.startStoryBattleDirect(stage);
  }

  startStoryBattleDirect(stage) {
    const shinyRate = this.data.meta.activeMods.shinyLuck ? 0.5 : 0.06;
    let enemyIds = [];
    if (stage.kind === 'wild') {
      enemyIds = [stage.enemies[Math.floor(Math.random() * stage.enemies.length)]];
    } else {
      enemyIds = [...stage.enemies];
    }

    const enemies = enemyIds.map(id => this.data.buildMember(id, stage.level, {
      shiny: Math.random() < shinyRate,
      item: stage.kind === 'gym' && stage.id >= 6 ? 'sitrusberry' : 'none'
    }));

    const playerMembers = this.data.playerTeam.map(m => ({ ...m }));
    this.engine.startBattle({
      mode: 'story',
      playerMembers,
      enemyMembers: enemies,
      difficulty: stage.diff,
      arena: stage.arena,
      storyStage: stage,
      isWild: stage.kind === 'wild'
    });
  }

  openSetupScreen(mode) {
    this.setupMode = mode;
    this.setupFormat = mode === 'tower' ? 3 : Number(document.getElementById('optFormat').value || 3);
    document.getElementById('setupTitle').textContent = mode === 'tower' ? 'Torre Batalla — 3 Titulares' : 'Pokédex — Selección';
    document.getElementById('quickOptionsGrid').style.display = mode === 'tower' ? 'none' : 'grid';
    document.getElementById('btnStartConfiguredBattle').textContent = mode === 'tower' ? 'Entrar a Torre' : 'Iniciar Combate';
    this.renderPokedexGrid();
    this.renderSetupTeam();
    this.showScreen('setup');
  }

  async handleCustomPokeFetch() {
    const input = document.getElementById('pokedexSearch');
    const q = input.value.trim();
    if (!q) return;
    const btn = document.getElementById('btnFetchCustomPoke');
    btn.disabled = true;
    btn.textContent = 'Buscando...';
    try {
      const poke = await this.data.fetchPokemonFromPokeAPI(q);
      this.sound.playShiny();
      input.value = poke.name;
      this.renderPokedexGrid();
    } catch (e) {
      this.sound.playCancel();
      btn.textContent = 'Sin resultado';
      setTimeout(() => { btn.textContent = 'Buscar PokéAPI'; }, 1600);
      btn.disabled = false;
      return;
    }
    btn.disabled = false;
    btn.textContent = 'Buscar PokéAPI';
  }

  renderPokedexGrid() {
    const grid = document.getElementById('pokedexGrid');
    const q = document.getElementById('pokedexSearch').value.trim().toLowerCase();
    const tf = document.getElementById('pokedexTypeFilter').value;
    const list = this.data.getAllPokemon().filter(p => {
      return (!q || p.name.toLowerCase().includes(q) || String(p.id) === q) && (!tf || p.types.includes(tf));
    });

    const selected = new Set(this.data.playerTeam.map(m => m.speciesId));
    grid.innerHTML = '';

    for (const p of list) {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `dex-card ${selected.has(p.id) ? 'selected' : ''}`;
      card.innerHTML = `
        <span class="tabular-nums" style="font-size:0.75rem; color:#94a3b8;">#${String(p.id).padStart(3, '0')}</span>
        <img alt="${p.name}" referrerpolicy="no-referrer" />
        <span class="dex-name">${p.name}</span>
        <div class="type-row">${this.renderTypeTags(p.types)}</div>
      `;
      this.bindPortraitWithFallback(card.querySelector('img'), p.id);
      card.addEventListener('click', () => this.togglePokemonInTeam(p.id));
      grid.appendChild(card);
    }
  }

  togglePokemonInTeam(speciesId) {
    const maxSlots = this.setupMode === 'tower' ? 3 : this.setupFormat;
    const idx = this.data.playerTeam.findIndex(m => m.speciesId === speciesId);
    const lv = Number(document.getElementById('optLevel').value || 50);

    if (idx !== -1 && this.data.playerTeam.length > 1) {
      this.data.playerTeam.splice(idx, 1);
      this.sound.playCancel();
    } else if (this.data.playerTeam.length < maxSlots) {
      this.data.playerTeam.push(this.data.buildMember(speciesId, lv));
      this.sound.playClick();
    } else {
      this.data.playerTeam[maxSlots - 1] = this.data.buildMember(speciesId, lv);
      this.sound.playClick();
    }
    this.data.saveTeam();
    this.renderPokedexGrid();
    this.renderSetupTeam();
  }

  renderSetupTeam() {
    const maxSlots = this.setupMode === 'tower' ? 3 : this.setupFormat;
    if (this.data.playerTeam.length > maxSlots) {
      this.data.playerTeam = this.data.playerTeam.slice(0, maxSlots);
      this.data.saveTeam();
    }
    document.getElementById('setupTeamCount').textContent = String(this.data.playerTeam.length);
    document.getElementById('setupTeamMax').textContent = String(maxSlots);

    const list = document.getElementById('setupTeamList');
    list.innerHTML = '';
    if (this.data.playerTeam.length === 0) {
      list.innerHTML = '<p style="color:#94a3b8; padding:8px;">Selecciona Pokémon de la Pokédex.</p>';
      return;
    }

    this.data.playerTeam.forEach((m, i) => {
      const sp = this.data.getPokemonById(m.speciesId);
      const row = document.createElement('div');
      row.className = 'slot-row';
      row.innerHTML = `
        <div style="display:flex; align-items:center; gap:8px; min-width:0;">
          <img class="portrait-mini" alt="${m.nickname}" referrerpolicy="no-referrer" />
          <div style="min-width:0;">
            <div style="font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">
              ${m.shiny ? '[SHINY] ' : ''}${m.nickname} <span style="color:#93c5fd;">Nv.${m.level}</span>
            </div>
            <div class="type-row" style="justify-content:flex-start;">${this.renderTypeTags(sp.types)}</div>
          </div>
        </div>
        <button class="retro-btn sm" type="button" aria-label="Quitar">X</button>
      `;
      this.bindPortraitWithFallback(row.querySelector('img'), m.speciesId, m.shiny);
      row.querySelector('button').addEventListener('click', (e) => {
        e.stopPropagation();
        this.sound.playCancel();
        this.data.playerTeam.splice(i, 1);
        this.data.saveTeam();
        this.renderSetupTeam();
        this.renderPokedexGrid();
      });
      list.appendChild(row);
    });
  }

  randomizePlayerTeam(count = 3) {
    const pool = [...this.data.getAllPokemon()];
    const picked = [];
    const lv = Number(document.getElementById('optLevel')?.value || 50);
    const itemKeys = this.data.meta.unlockedItems.filter(k => k !== 'none');
    const shinyRate = this.data.meta.activeMods.shinyLuck ? 0.5 : 0.12;
    while (picked.length < count && pool.length > 0) {
      const sp = pool.splice(Math.floor(Math.random() * pool.length), 1)[0];
      picked.push(this.data.buildMember(sp.id, lv, {
        shiny: Math.random() < shinyRate,
        item: itemKeys.length ? itemKeys[Math.floor(Math.random() * itemKeys.length)] : 'none'
      }));
    }
    this.data.playerTeam = picked;
    this.data.saveTeam();
  }

  openBuilderScreen() {
    if (this.data.playerTeam.length === 0) this.randomizePlayerTeam(3);
    this.builderSlot = Math.max(0, Math.min(this.builderSlot, this.data.playerTeam.length - 1));
    this.renderBuilderScreen();
    this.showScreen('builder');
  }

  renderBuilderScreen() {
    const list = document.getElementById('builderTeamList');
    list.innerHTML = '';

    this.data.playerTeam.forEach((m, idx) => {
      const sp = this.data.getPokemonById(m.speciesId);
      const row = document.createElement('div');
      row.className = `slot-row ${idx === this.builderSlot ? 'active-slot' : ''}`;
      row.innerHTML = `
        <div style="display:flex; align-items:center; gap:8px; min-width:0;">
          <img class="portrait-mini" alt="${m.nickname}" referrerpolicy="no-referrer" />
          <div style="min-width:0;">
            <div style="font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${idx === 0 ? '[#1] ' : ''}${m.shiny ? '[SHINY] ' : ''}${m.nickname} (${sp.name}) Nv.${m.level}</div>
            <div style="font-size:0.8rem; color:#cbd5e1;">${ITEMS_DB[m.item]?.name || 'Ninguno'} · ${ABILITIES_DB[m.ability]?.name || 'Normal'}</div>
          </div>
        </div>
        <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap;">
          ${idx > 0 ? '<button class="retro-btn sm confirm lead-move-btn" type="button" title="Poner primero en el equipo">Titular</button>' : ''}
          ${this.data.playerTeam.length > 1 ? '<button class="retro-btn sm pc-move-btn" type="button">A PC</button>' : ''}
          <span style="color:var(--gba-gold); font-size:0.85rem;">Editar</span>
        </div>
      `;
      this.bindPortraitWithFallback(row.querySelector('img'), m.speciesId, m.shiny);
      const leadBtn = row.querySelector('.lead-move-btn');
      if (leadBtn) {
        leadBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.sound.playConfirm();
          const picked = this.data.playerTeam.splice(idx, 1)[0];
          this.data.playerTeam.unshift(picked);
          this.builderSlot = 0;
          this.data.saveTeam();
          this.renderBuilderScreen();
        });
      }
      const pcBtn = row.querySelector('.pc-move-btn');
      if (pcBtn) {
        pcBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.sound.playClick();
          const removed = this.data.playerTeam.splice(idx, 1)[0];
          this.data.meta.pcStorage.push(removed);
          this.builderSlot = Math.max(0, Math.min(this.builderSlot, this.data.playerTeam.length - 1));
          this.data.saveTeam();
          this.data.saveMeta();
          this.renderBuilderScreen();
        });
      }
      row.addEventListener('click', () => {
        this.sound.playClick();
        this.builderSlot = idx;
        this.renderBuilderScreen();
      });
      list.appendChild(row);
    });

    this.renderBuilderPcList();
    this.renderBrokenToggles();
    this.renderBuilderInspector();
  }

  renderBuilderPcList() {
    const pc = this.data.meta.pcStorage || [];
    document.getElementById('pcCountLabel').textContent = String(pc.length);
    const box = document.getElementById('builderPcList');
    box.innerHTML = '';
    if (pc.length === 0) {
      box.innerHTML = '<p style="font-size:0.82rem; color:#94a3b8; padding:4px;">Sin Pokémon guardados en la reserva.</p>';
      return;
    }
    pc.forEach((m, idx) => {
      const sp = this.data.getPokemonById(m.speciesId);
      const row = document.createElement('div');
      row.className = 'slot-row';
      row.innerHTML = `
        <div style="display:flex; align-items:center; gap:8px; min-width:0;">
          <img class="portrait-mini" alt="${m.nickname}" referrerpolicy="no-referrer" />
          <div style="min-width:0;">
            <div style="font-weight:700; font-size:0.86rem;">${m.shiny ? '[SHINY] ' : ''}${m.nickname} (${sp.name}) Nv.${m.level}</div>
            <div style="font-size:0.76rem; color:#94a3b8;">${ITEMS_DB[m.item]?.name || 'Ninguno'}</div>
          </div>
        </div>
        <button class="retro-btn sm confirm" type="button">${this.data.playerTeam.length < 6 ? 'Al Equipo' : 'Cambiar'}</button>
      `;
      this.bindPortraitWithFallback(row.querySelector('img'), m.speciesId, m.shiny);
      row.querySelector('button').addEventListener('click', () => {
        this.sound.playConfirm();
        const picked = this.data.meta.pcStorage.splice(idx, 1)[0];
        if (this.data.playerTeam.length < 6) {
          this.data.playerTeam.push(picked);
          this.builderSlot = this.data.playerTeam.length - 1;
        } else {
          const swapped = this.data.playerTeam[this.builderSlot];
          this.data.playerTeam[this.builderSlot] = picked;
          this.data.meta.pcStorage.push(swapped);
        }
        this.data.saveTeam();
        this.data.saveMeta();
        this.renderBuilderScreen();
      });
      box.appendChild(row);
    });
  }

  renderBrokenToggles() {
    const box = document.getElementById('brokenTogglesList');
    box.innerHTML = '';
    const defs = [
      { key: 'uncappedBoosts', name: 'Sin Tope Stats' },
      { key: 'comboMode', name: 'Cadena Combo' },
      { key: 'doubleTap', name: 'Doble Golpe' },
      { key: 'shinyLuck', name: 'Imán Shiny (50%)' }
    ];
    defs.forEach(d => {
      const unlocked = !!this.data.meta.unlockedMods[d.key];
      const lbl = document.createElement('label');
      lbl.style.cssText = unlocked
        ? 'display:inline-flex; align-items:center; gap:5px; cursor:pointer; background:#172136; padding:4px 8px; border:2px solid var(--gba-gold);'
        : 'display:inline-flex; align-items:center; gap:5px; opacity:0.5; background:#0d1016; padding:4px 8px; border:2px solid #3c475e;';
      lbl.title = unlocked ? 'Activar o desactivar mejora rota' : 'Desbloqueable en Tienda, Cajas Navidad o Códigos';
      lbl.innerHTML = `<input type="checkbox" ${this.data.meta.activeMods[d.key] ? 'checked' : ''} ${unlocked ? '' : 'disabled'} style="accent-color:var(--gba-gold);" /> <span>${d.name}${unlocked ? '' : ' (Bloq.)'}</span>`;
      if (unlocked) {
        lbl.querySelector('input').addEventListener('change', (e) => {
          this.sound.playClick();
          this.data.meta.activeMods[d.key] = e.target.checked;
          this.data.saveMeta();
          this.updateGlobalCounters();
        });
      }
      box.appendChild(lbl);
    });
  }

  renderBuilderInspector() {
    const m = this.data.playerTeam[this.builderSlot];
    const body = document.getElementById('builderEditorBody');
    document.getElementById('builderSlotBadge').textContent = `Slot ${this.builderSlot + 1}`;
    if (this.builderPreviewAnim) {
      this.builderPreviewAnim.destroy();
      this.builderPreviewAnim = null;
    }
    if (!m) {
      body.innerHTML = '<p>No hay Pokémon en este espacio.</p>';
      return;
    }
    const sp = this.data.getPokemonById(m.speciesId);
    const allMoves = Array.from(this.data.movesMap.values()).sort((a, b) => a.name.localeCompare(b.name));
    const unlockedSet = new Set(this.data.meta.unlockedItems || ['none']);
    if (m.item) unlockedSet.add(m.item);

    const itemOpts = Object.values(ITEMS_DB)
      .filter(it => unlockedSet.has(it.id))
      .map(it => `<option value="${it.id}" ${m.item === it.id ? 'selected' : ''}>${it.name}</option>`)
      .join('');
    const abilOpts = Object.values(ABILITIES_DB).map(ab => `<option value="${ab.id}" ${m.ability === ab.id ? 'selected' : ''}>${ab.name}</option>`).join('');
    const moveSels = [0, 1, 2, 3].map(si => {
      const cur = m.moves[si] || sp.moves[si] || 'quickattack';
      const opts = allMoves.map(mv => `<option value="${mv.id}" ${mv.id === cur ? 'selected' : ''}>${mv.name} (${TYPE_META[mv.type]?.es || mv.type} · ${mv.power || 'Est'})</option>`).join('');
      return `<label class="field-label">Movimiento ${si + 1}<select class="retro-select builder-move-sel" data-mslot="${si}">${opts}</select></label>`;
    }).join('');

    const candies = this.data.meta.bag.rarecandy || 0;
    const capsules = this.data.meta.bag.shinycapsule || 0;

    body.innerHTML = `
      <div style="display:flex; align-items:center; gap:12px; background:#0d1016; padding:10px; border:2px solid #495266;">
        <canvas id="builderPreviewImg" width="96" height="96" style="width:78px; height:78px; object-fit:contain;" aria-label="${sp.name}"></canvas>
        <div style="flex:1;">
          <div style="font-size:1.15rem; font-weight:700;">${sp.name} #${sp.id}</div>
          <div class="type-row" style="justify-content:flex-start; margin:4px 0;">${this.renderTypeTags(sp.types)}</div>
          <label style="display:inline-flex; align-items:center; gap:6px; cursor:pointer; font-size:0.9rem; color:var(--gba-gold);">
            <input type="checkbox" id="builderShinyCheck" ${m.shiny ? 'checked' : ''} style="accent-color:var(--gba-gold);" />
            Variante Shiny
          </label>
        </div>
      </div>

      <div class="stat-table tabular-nums">
        <div><div>PS</div><strong>${sp.stats.hp}</strong></div>
        <div><div>ATQ</div><strong>${sp.stats.atk}</strong></div>
        <div><div>DEF</div><strong>${sp.stats.def}</strong></div>
        <div><div>ATE</div><strong>${sp.stats.spa}</strong></div>
        <div><div>DFE</div><strong>${sp.stats.spd}</strong></div>
        <div><div>VEL</div><strong>${sp.stats.spe}</strong></div>
      </div>

      <div style="display:flex; gap:8px; flex-wrap:wrap;">
        <button class="retro-btn sm confirm" id="btnUseRareCandy" type="button" ${candies > 0 && m.level < 100 ? '' : 'disabled'}>Caramelo Raro +5 Nv (${candies})</button>
        <button class="retro-btn sm" id="btnUseShinyCapsule" type="button" ${capsules > 0 && !m.shiny ? '' : 'disabled'}>Cápsula Shiny (${capsules})</button>
      </div>

      <div class="form-grid">
        <label class="field-label">Apodo<input class="retro-input" id="builderNickname" type="text" maxlength="16" value="${m.nickname}" /></label>
        <label class="field-label">Nivel (1–100)<input class="retro-input tabular-nums" id="builderLevel" type="number" min="1" max="100" value="${m.level}" /></label>
        <label class="field-label">Objeto<select class="retro-select" id="builderItem">${itemOpts}</select></label>
        <label class="field-label">Habilidad<select class="retro-select" id="builderAbility">${abilOpts}</select></label>
      </div>

      <div class="info-block">
        <h4>Movimientos</h4>
        <div class="form-grid">${moveSels}</div>
      </div>
    `;

    this.builderPreviewAnim = new PMDSpritePlayer(this.data, document.getElementById('builderPreviewImg'), 0, 2.2);
    this.builderPreviewAnim.setPokemon(m.speciesId, m.shiny, false);

    document.getElementById('btnUseRareCandy').addEventListener('click', () => {
      if ((this.data.meta.bag.rarecandy || 0) <= 0 || m.level >= 100) return;
      this.data.addBagItem('rarecandy', -1);
      m.level = Math.min(100, m.level + 5);
      this.sound.playLevelUp();
      this.data.saveTeam();
      this.renderBuilderScreen();
    });
    document.getElementById('btnUseShinyCapsule').addEventListener('click', () => {
      if ((this.data.meta.bag.shinycapsule || 0) <= 0 || m.shiny) return;
      this.data.addBagItem('shinycapsule', -1);
      m.shiny = true;
      this.sound.playShiny();
      this.data.saveTeam();
      this.data.saveMeta();
      this.checkAchievements(true);
      this.renderBuilderScreen();
    });
    document.getElementById('builderNickname').addEventListener('input', (e) => {
      m.nickname = e.target.value || sp.name;
      this.data.saveTeam();
      this.renderBuilderTeamListText(m, sp);
    });
    document.getElementById('builderLevel').addEventListener('change', (e) => {
      m.level = Math.max(1, Math.min(100, Number(e.target.value) || 50));
      e.target.value = m.level;
      this.data.saveTeam();
      this.renderBuilderTeamListText(m, sp);
    });
    document.getElementById('builderShinyCheck').addEventListener('change', (e) => {
      m.shiny = e.target.checked;
      if (m.shiny) this.sound.playShiny();
      this.data.saveTeam();
      this.data.saveMeta();
      this.checkAchievements(true);
      this.builderPreviewAnim.setPokemon(m.speciesId, m.shiny, false);
      this.renderBuilderScreen();
    });
    document.getElementById('builderItem').addEventListener('change', (e) => {
      m.item = e.target.value;
      this.data.saveTeam();
      this.renderBuilderTeamListText(m, sp);
    });
    document.getElementById('builderAbility').addEventListener('change', (e) => {
      m.ability = e.target.value;
      this.data.saveTeam();
      this.renderBuilderTeamListText(m, sp);
    });
    body.querySelectorAll('.builder-move-sel').forEach(sel => {
      sel.addEventListener('change', (e) => {
        m.moves[Number(e.target.dataset.mslot)] = e.target.value;
        this.data.saveTeam();
      });
    });
  }

  renderBuilderTeamListText(m, sp) {
    const rows = document.getElementById('builderTeamList').children;
    const row = rows[this.builderSlot];
    if (!row) return;
    const box = row.querySelector('div > div:last-child');
    if (box) {
      box.innerHTML = `
        <div style="font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${m.shiny ? '[SHINY] ' : ''}${m.nickname} (${sp.name}) Nv.${m.level}</div>
        <div style="font-size:0.8rem; color:#cbd5e1;">${ITEMS_DB[m.item]?.name || 'Ninguno'} · ${ABILITIES_DB[m.ability]?.name || 'Normal'}</div>
      `;
    }
  }

  buildRandomEnemyTeam(count, level) {
    const pool = [...this.data.getAllPokemon()];
    const itemKeys = Object.keys(ITEMS_DB).filter(k => k !== 'none' && !ITEMS_DB[k].broken);
    const shinyRate = this.data.meta.activeMods.shinyLuck ? 0.5 : 0.08;
    const out = [];
    for (let i = 0; i < count; i++) {
      const sp = pool[Math.floor(Math.random() * pool.length)];
      out.push(this.data.buildMember(sp.id, level, {
        shiny: Math.random() < shinyRate,
        item: itemKeys[Math.floor(Math.random() * itemKeys.length)]
      }));
    }
    return out;
  }

  launchQuickBattle(instant = false) {
    if (this.data.playerTeam.length === 0) this.randomizePlayerTeam(3);
    const format = instant ? Math.min(3, this.data.playerTeam.length) : Number(document.getElementById('optFormat').value || 3);
    const diff = instant ? (this.homeDifficulty || 'trainer') : document.getElementById('optDifficulty').value;
    const arenas = ['grass', 'volcano', 'stadium', 'ruins', 'snow'];
    const arena = instant ? arenas[Math.floor(Math.random() * arenas.length)] : document.getElementById('optArena').value;
    const level = instant ? 50 : Number(document.getElementById('optLevel').value || 50);

    const pMembers = this.data.playerTeam.slice(0, format).map(m => ({ ...m, level }));
    while (pMembers.length < format) {
      const pool = this.data.getAllPokemon();
      pMembers.push(this.data.buildMember(pool[Math.floor(Math.random() * pool.length)].id, level));
    }

    const eMembers = this.buildRandomEnemyTeam(format, level);
    this.engine.startBattle({ mode: 'quick', playerMembers: pMembers, enemyMembers: eMembers, difficulty: diff, arena });
  }

  startNewTowerRun() {
    if (this.data.playerTeam.length === 0) this.randomizePlayerTeam(3);
    const starters = this.data.playerTeam.slice(0, 3).map(m => ({ ...m, level: 50, currentHp: undefined, status: null }));
    this.data.towerRecord.runs += 1;
    this.data.towerRecord.activeRun = { floor: 1, team: starters };
    this.data.saveTower();
    this.launchTowerFloor(1);
  }

  resumeTowerRun() {
    if (!this.data.towerRecord.activeRun) return this.startNewTowerRun();
    this.launchTowerFloor(this.data.towerRecord.activeRun.floor);
  }

  launchTowerFloor(floor) {
    const run = this.data.towerRecord.activeRun;
    const count = floor < 3 ? 2 : 3;
    const lv = Math.min(100, 48 + floor * 2);
    const diff = floor <= 2 ? 'novice' : (floor <= 5 ? 'trainer' : 'champion');
    const arenas = ['grass', 'volcano', 'stadium', 'ruins', 'snow'];
    const arena = arenas[(floor - 1) % arenas.length];
    const enemies = this.buildRandomEnemyTeam(count, lv);
    this.engine.startBattle({ mode: 'tower', playerMembers: run.team, enemyMembers: enemies, difficulty: diff, arena, towerFloor: floor });
  }

  showBattleScreen() {
    this.showScreen('battle');
    this.showCommandRoot(this.engine);
  }

  renderArena(arena, weather, turns = 0) {
    const stage = document.getElementById('arenaStage');
    stage.className = `arena arena-${arena}${this.data.settings.fxEnabled === false ? ' fx-disabled' : ''}`;
    document.getElementById('weatherTint').className = `weather-tint ${weather !== 'clear' ? 'weather-' + weather : ''}`;
    this.updateWeatherLabel(weather, turns);

    this.weatherDrops = [];
    if (weather !== 'clear' && this.data.settings.fxEnabled !== false) {
      const total = weather === 'rain' ? 70 : 42;
      const sw = this.stageSize.w || 640;
      const sh = this.stageSize.h || 320;
      for (let i = 0; i < total; i++) {
        this.weatherDrops.push({
          x: Math.random() * sw,
          y: Math.random() * sh,
          vx: weather === 'sand' ? 5 + Math.random() * 3 : (weather === 'rain' ? -1.5 : 0.8),
          vy: weather === 'rain' ? 9 + Math.random() * 4 : (weather === 'sand' ? 0.8 : 2.5 + Math.random() * 2),
          size: weather === 'hail' ? 3 + Math.random() * 3 : 2
        });
      }
    }
    this.ensureBattleCanvasLoopState();
  }

  updateWeatherLabel(weather, turns = 0) {
    const el = document.getElementById('battleWeatherLabel');
    if (!el) return;
    if (weather === 'clear' || !weather) {
      el.textContent = 'CLIMA: DESPEJADO';
      return;
    }
    const wInfo = {
      sun: 'SOL (Fuego x1.5 / Agua x0.5)',
      rain: 'LLUVIA (Agua x1.5 / Fuego x0.5)',
      sand: 'ARENA (Roca Def.E x1.5)',
      hail: 'GRANIZO (Hielo Def x1.5)'
    };
    const tStr = turns > 0 ? `${turns}t · ` : '';
    el.textContent = `CLIMA: ${tStr}${wInfo[weather] || weather.toUpperCase()}`;
  }

  renderStageBadges(fighter) {
    if (!fighter) return '';
    const labels = { atk: 'ATQ', def: 'DEF', spa: 'ATE', spd: 'DFE', spe: 'VEL' };
    const chips = [];
    for (const [k, label] of Object.entries(labels)) {
      const val = fighter.stages?.[k] || 0;
      if (val !== 0) {
        chips.push(`<span class="stage-chip ${val < 0 ? 'neg' : ''}">${label} ${val > 0 ? '+' : ''}${val}</span>`);
      }
    }
    if (fighter.flashFireActive) {
      chips.push('<span class="stage-chip buff">FUEGO x1.5</span>');
    }
    return chips.join('');
  }

  updateBattleHUD(engine) {
    const p = engine.activePlayer;
    const e = engine.activeEnemy;

    const comboBadge = document.getElementById('battleComboBadge');
    const comboActive = engine.mode === 'p2p'
      ? engine.p2pBrokenRules
      : (engine.mode === 'chaos' || engine.mode === 'survivor' || this.data.meta.activeMods.comboMode);
    if (comboActive) {
      comboBadge.style.display = 'inline-block';
      const val = engine.mode === 'p2p'
        ? (engine.p2pSubMode === 'coop' ? engine.p2pHostCombo : (engine.p2pRole === 'guest' ? engine.p2pGuestCombo : engine.p2pHostCombo))
        : engine.playerCombo;
      comboBadge.textContent = `COMBO x${Number(val || 1).toFixed(2)}`;
    } else {
      comboBadge.style.display = 'none';
    }

    const p2pBadge = document.getElementById('battleP2PBadge');
    if (p2pBadge) {
      if (engine.mode === 'p2p') {
        p2pBadge.style.display = 'inline-block';
        this.updateBattleP2PBadge();
      } else {
        p2pBadge.style.display = 'none';
      }
    }

    const coopBadge = document.getElementById('battleCoopAllyBadge');
    if (coopBadge) {
      if (engine.mode === 'p2p' && engine.p2pSubMode === 'coop') {
        const ally = engine.activeAlly;
        coopBadge.style.display = 'inline-block';
        if (ally) {
          const alive = ally.hp > 0;
          coopBadge.textContent = alive
            ? `ALIADO: ${ally.name.toUpperCase()} (${ally.hp}/${ally.maxHp})`
            : `ALIADO: ${ally.name.toUpperCase()} (KO)`;
          coopBadge.classList.toggle('is-ko', !alive);
        } else {
          coopBadge.textContent = 'ALIADO: ---';
        }
      } else {
        coopBadge.style.display = 'none';
      }
    }

    let modeLabelText = `COMBATE ${engine.playerParty.length}v${engine.enemyParty.length}`;
    if (engine.mode === 'p2p') {
      modeLabelText = engine.p2pSubMode === 'coop'
        ? `COOP 2v2 · ${engine.p2pHostName} & ${engine.p2pGuestName}`
        : `1v1 P2P · ${engine.p2pHostName} vs ${engine.p2pGuestName}`;
    } else if (engine.mode === 'tower') modeLabelText = `TORRE BATALLA · PISO ${engine.towerFloor}`;
    else if (engine.mode === 'story') modeLabelText = engine.storyStage?.title || 'MODO HISTORIA';
    else if (engine.mode === 'chaos') modeLabelText = 'BATALLA CAOS · ALEATORIO';
    else if (engine.mode === 'survivor') modeLabelText = `POKÉSURVIVOR · OLEADA ${engine.survivorWave}`;

    document.getElementById('battleModeLabel').textContent = modeLabelText;
    document.getElementById('battleTurnLabel').textContent = `TURNO ${engine.turn}`;
    this.updateWeatherLabel(engine.weather, engine.weatherTurns);

    if (e) {
      document.getElementById('enemyName').textContent = `${e.shiny ? '*' : ''}${e.name.toUpperCase()}`;
      document.getElementById('enemyLvl').textContent = `Nv.${e.level}`;
      this.updateHpBar(document.getElementById('enemyHpBar'), e.hp, e.maxHp);
      document.getElementById('enemyStatusBadge').innerHTML = e.status ? `<span class="status-badge st-${e.status}">${e.status}</span>` : '';
      const showEnemyTypes = this.data.settings.showEff || engine.enemyAnalyzed;
      document.getElementById('enemyTypeBadges').innerHTML = showEnemyTypes ? this.renderTypeTags(e.types) : '';
      const eStages = document.getElementById('enemyStagesRow');
      if (eStages) eStages.innerHTML = this.renderStageBadges(e);
      document.getElementById('enemyPartyDots').innerHTML = engine.enemyParty.map(m =>
        `<span class="ball-pip ${m.hp <= 0 ? 'fainted' : (m.status ? 'status' : '')}" title="${m.name}"></span>`
      ).join('');
      const eEmotion = e.hp <= e.maxHp * 0.25 ? 'Pain' : (e.status ? 'Dizzy' : 'Normal');
      const ePort = document.getElementById('enemyPortraitImg');
      if (ePort.dataset.uid !== e.uid || ePort.dataset.emo !== eEmotion) {
        ePort.dataset.uid = e.uid;
        ePort.dataset.emo = eEmotion;
        this.bindPortraitWithFallback(ePort, e.speciesId, e.shiny, eEmotion);
      }
      const eCanvas = document.getElementById('enemySpriteImg');
      if (eCanvas.dataset.uid !== e.uid) {
        eCanvas.dataset.uid = e.uid;
        this.enemyBattleAnim.setPokemon(e.speciesId, e.shiny, false);
      }
    }

    if (p) {
      document.getElementById('playerName').textContent = `${p.shiny ? '*' : ''}${p.name.toUpperCase()}`;
      document.getElementById('playerLvl').textContent = `Nv.${p.level}`;
      this.updateHpBar(document.getElementById('playerHpBar'), p.hp, p.maxHp);
      document.getElementById('playerHpText').textContent = `${p.hp}/${p.maxHp}`;
      document.getElementById('playerXpBar').style.width = `${Math.min(100, p.xp)}%`;
      document.getElementById('playerStatusBadge').innerHTML = p.status ? `<span class="status-badge st-${p.status}">${p.status}</span>` : '';
      const pStages = document.getElementById('playerStagesRow');
      if (pStages) pStages.innerHTML = this.renderStageBadges(p);
      document.getElementById('playerPartyDots').innerHTML = engine.playerParty.map(m =>
        `<span class="ball-pip ${m.hp <= 0 ? 'fainted' : (m.status ? 'status' : '')}" title="${m.name}"></span>`
      ).join('');
      document.getElementById('playerItemBadge').textContent = `Objeto: ${ITEMS_DB[p.item]?.name || 'Ninguno'}`;
      const pEmotion = p.hp <= p.maxHp * 0.25 ? 'Pain' : (p.status ? 'Dizzy' : 'Normal');
      const pPort = document.getElementById('playerPortraitImg');
      if (pPort.dataset.uid !== p.uid || pPort.dataset.emo !== pEmotion) {
        pPort.dataset.uid = p.uid;
        pPort.dataset.emo = pEmotion;
        this.bindPortraitWithFallback(pPort, p.speciesId, p.shiny, pEmotion);
      }
      const pCanvas = document.getElementById('playerSpriteImg');
      if (pCanvas.dataset.uid !== p.uid) {
        pCanvas.dataset.uid = p.uid;
        this.playerBattleAnim.setPokemon(p.speciesId, p.shiny, true);
      }
    }
  }

  updateHpBar(el, hp, max) {
    const pct = Math.max(0, Math.min(100, (hp / max) * 100));
    el.style.width = `${pct}%`;
    el.style.backgroundColor = pct > 50 ? 'var(--hp-green)' : (pct > 20 ? 'var(--hp-yellow)' : 'var(--hp-red)');
  }

  showCommandRoot(engine) {
    this.battleView = 'root';
    document.getElementById('commandRootView').style.display = 'grid';
    document.getElementById('commandMovesView').style.display = 'none';
    document.getElementById('commandBagView').style.display = 'none';
    document.getElementById('commandSwitchView').style.display = 'none';
    if (engine.activePlayer && engine.state === 'CHOOSING') {
      document.getElementById('battleDialogText').textContent = `¿Qué hará ${engine.activePlayer.name.toUpperCase()}?`;
    }
    this.setControlsDisabled(engine.state !== 'CHOOSING');
  }

  showMovesView() {
    this.battleView = 'moves';
    document.getElementById('commandRootView').style.display = 'none';
    document.getElementById('commandMovesView').style.display = 'block';
    document.getElementById('commandBagView').style.display = 'none';
    document.getElementById('commandSwitchView').style.display = 'none';
    this.renderMovesGrid(this.engine);
  }

  showBagView() {
    this.battleView = 'bag';
    document.getElementById('commandRootView').style.display = 'none';
    document.getElementById('commandMovesView').style.display = 'none';
    document.getElementById('commandBagView').style.display = 'block';
    document.getElementById('commandSwitchView').style.display = 'none';

    const grid = document.getElementById('bagGrid');
    grid.innerHTML = '';

    const analyzeBtn = document.createElement('button');
    analyzeBtn.type = 'button';
    analyzeBtn.className = 'switch-btn';
    analyzeBtn.innerHTML = `
      <div style="min-width:0; flex:1;">
        <div style="font-weight:700; font-size:0.86rem;">Analizar Pokédex</div>
        <div style="font-size:0.76rem; color:#1b3570;">Ver tipos y debilidades (Gratis)</div>
      </div>
    `;
    analyzeBtn.addEventListener('click', () => this.analyzeActiveFoe());
    grid.appendChild(analyzeBtn);

    const entries = [
      { key: 'pokeball', name: 'Poké Ball', desc: 'Captura salvaje', isBall: true },
      { key: 'greatball', name: 'Super Ball', desc: 'Captura x1.8', isBall: true },
      { key: 'masterball', name: 'Master Ball', desc: 'Captura 100%', isBall: true },
      { key: 'potion', name: 'Poción', desc: 'Cura 60 PS', isBall: false },
      { key: 'hyperpotion', name: 'Hiperpoción', desc: 'Cura 100% PS', isBall: false },
      { key: 'fullheal', name: 'Cura Total', desc: 'Limpia estado', isBall: false }
    ];

    entries.forEach(ent => {
      const qty = this.data.meta.bag[ent.key] || 0;
      const isP2P = this.engine.mode === 'p2p';
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'switch-btn';
      btn.disabled = isP2P || this.engine.state !== 'CHOOSING' || qty <= 0 || (ent.isBall && !this.engine.isWild);
      btn.innerHTML = `
        <div style="min-width:0; flex:1;">
          <div style="font-weight:700; font-size:0.86rem;">${ent.name} <span class="tabular-nums">x${qty}</span></div>
          <div style="font-size:0.76rem; color:#334155;">${isP2P ? 'No en 1v1 P2P' : (ent.isBall && !this.engine.isWild ? 'Solo en salvajes' : ent.desc)}</div>
        </div>
      `;
      btn.addEventListener('click', () => {
        this.sound.playConfirm();
        this.engine.submitBagAction(ent.key);
      });
      grid.appendChild(btn);
    });
  }

  showSwitchView(forced = false) {
    this.battleView = 'switch';
    document.getElementById('commandRootView').style.display = 'none';
    document.getElementById('commandMovesView').style.display = 'none';
    document.getElementById('commandBagView').style.display = 'none';
    document.getElementById('commandSwitchView').style.display = 'block';
    document.getElementById('btnCancelSwitch').style.display = forced ? 'none' : 'inline-flex';

    const grid = document.getElementById('switchGrid');
    grid.innerHTML = '';
    const isCoop = this.engine.mode === 'p2p' && this.engine.p2pSubMode === 'coop';
    this.engine.playerParty.forEach((m, idx) => {
      if (isCoop && m.owner && m.owner !== this.engine.p2pRole) return;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'switch-btn';
      btn.disabled = m.hp <= 0 || idx === this.engine.playerIdx;
      btn.innerHTML = `
        <img class="portrait-mini" alt="${m.name}" referrerpolicy="no-referrer" />
        <div style="min-width:0; flex:1;">
          <div style="font-weight:700; font-size:0.86rem; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${idx + 1}. ${m.name}</div>
          <div style="font-size:0.78rem;" class="tabular-nums">PS ${m.hp}/${m.maxHp}</div>
        </div>
      `;
      this.bindPortraitWithFallback(btn.querySelector('img'), m.speciesId, m.shiny);
      btn.addEventListener('click', () => {
        this.sound.playConfirm();
        this.engine.submitPlayerSwitch(idx);
      });
      grid.appendChild(btn);
    });
  }

  getCatTag(cat) {
    if (cat === 'physical') return 'FIS';
    if (cat === 'special') return 'ESP';
    return 'EST';
  }

  renderMovesGrid(engine) {
    const grid = document.getElementById('movesGrid');
    const p = engine.activePlayer;
    const foe = engine.activeEnemy;
    grid.innerHTML = '';

    p.moves.forEach((m, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'move-btn';
      btn.disabled = m.currentPp <= 0 || engine.state !== 'CHOOSING';

      const badges = [];
      if (this.data.settings.showEff && m.cat !== 'status') {
        const eff = engine.getTypeEffectiveness(m.type, foe.types);
        const abilKnown = engine.enemyAnalyzed;
        if (eff === 0 || (abilKnown && m.type === 'ground' && foe.ability === 'levitate')) {
          badges.push(`<span class="eff-tag eff-zero">${abilKnown && foe.ability === 'levitate' ? 'LEV x0' : 'x0'}</span>`);
        } else if (abilKnown && m.type === 'water' && foe.ability === 'waterabsorb') {
          badges.push('<span class="eff-tag eff-heal">CURA</span>');
        } else if (abilKnown && m.type === 'fire' && foe.ability === 'flashfire') {
          badges.push('<span class="eff-tag eff-zero">FUEGO+</span>');
        } else if (eff >= 2) {
          badges.push(`<span class="eff-tag eff-super">x${eff}</span>`);
        } else if (eff < 1) {
          badges.push(`<span class="eff-tag eff-weak">x${eff}</span>`);
        } else {
          badges.push('<span class="eff-tag" style="background:#334155; color:#f4f1e6;">x1</span>');
        }

        if (p.types.includes(m.type)) {
          badges.push('<span class="move-bonus-tag">STAB</span>');
        }
        if (engine.weather === 'sun' && m.type === 'fire') badges.push('<span class="move-bonus-tag">SOL+</span>');
        else if (engine.weather === 'sun' && m.type === 'water') badges.push('<span class="eff-tag eff-weak">SOL-</span>');
        else if (engine.weather === 'rain' && m.type === 'water') badges.push('<span class="move-bonus-tag">LLUV+</span>');
        else if (engine.weather === 'rain' && m.type === 'fire') badges.push('<span class="eff-tag eff-weak">LLUV-</span>');
      }

      const tc = TYPE_META[m.type]?.color || '#64748b';
      const te = TYPE_META[m.type]?.es || m.type;
      btn.innerHTML = `
        <div class="move-top">
          <span style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${idx + 1}. ${m.name}</span>
          <span class="type-chip" style="background:${tc}">${te}</span>
        </div>
        <div class="move-meta tabular-nums">
          <span>${this.getCatTag(m.cat)} · POT:${m.power || '-'} · PP ${m.currentPp}/${m.maxPp}</span>
          <span style="display:inline-flex; gap:3px; align-items:center;">${badges.join('')}</span>
        </div>
      `;
      btn.addEventListener('click', () => {
        this.sound.playConfirm();
        engine.submitPlayerMove(idx);
      });
      grid.appendChild(btn);
    });
  }

  setControlsDisabled(disabled) {
    document.querySelectorAll('#commandRootView .root-cmd-btn, #movesGrid .move-btn, #bagGrid .switch-btn').forEach(b => {
      if (disabled) b.disabled = true;
      else if (b.classList.contains('root-cmd-btn')) b.disabled = false;
    });
  }

  openShopModal() {
    document.getElementById('shopFeedback').textContent = '';
    this.renderShop();
    this.openModal('modal-shop');
  }

  renderShop() {
    document.getElementById('shopCoinsLabel').textContent = this.formatNumber(this.data.meta.coins || 0);
    const tokEl = document.getElementById('shopTokensLabel');
    if (tokEl) tokEl.textContent = this.formatNumber(this.data.meta.activityTokens || 0);

    document.querySelectorAll('#shopTabs button').forEach(b => {
      b.classList.toggle('confirm', b.dataset.shoptab === this.shopTab);
    });

    const specialBar = document.getElementById('specialShopHeaderBar');
    if (specialBar) specialBar.style.display = this.shopTab === 'special' ? 'flex' : 'none';

    const grid = document.getElementById('shopGrid');
    grid.innerHTML = '';

    if (this.shopTab === 'special') {
      this.renderSpecialShop(grid);
      return;
    }

    const list = SHOP_CATALOG[this.shopTab] || [];

    list.forEach(entry => {
      const card = document.createElement('div');
      card.className = 'shop-card';
      let owned = false;
      let extra = '';
      if (entry.type === 'mod') {
        owned = !!this.data.meta.unlockedMods[entry.modKey];
      } else if (entry.type === 'item') {
        owned = this.data.meta.unlockedItems.includes(entry.id);
      } else if (entry.type === 'bag') {
        extra = `En mochila: ${this.data.meta.bag[entry.id] || 0}`;
      } else if (entry.type === 'box') {
        extra = `En inventario: ${this.data.meta.boxes?.[entry.boxId] || 0}`;
      }

      const priceStr = this.formatNumber(entry.price);
      card.innerHTML = `
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <strong style="color:var(--gba-gold);">${entry.name}</strong>
            <span class="ver-tag coin-meta-num tabular-nums">${priceStr} M</span>
          </div>
          <p style="font-size:0.84rem; color:#cbd5e1; margin-top:6px;">${entry.desc}</p>
          ${extra ? `<p style="font-size:0.78rem; color:#93c5fd; margin-top:4px;" class="tabular-nums">${extra}</p>` : ''}
        </div>
        <button class="retro-btn sm ${owned ? '' : 'confirm'}" type="button" ${owned || this.data.meta.coins < entry.price ? 'disabled' : ''}>
          ${owned ? 'Desbloqueado' : (this.data.meta.coins < entry.price ? 'Faltan monedas' : `Comprar (${priceStr})`)}
        </button>
      `;

      card.querySelector('button').addEventListener('click', () => this.buyShopEntry(entry));
      grid.appendChild(card);
    });
  }

  renderSpecialShop(grid) {
    const winId = getSpecialShopWindowId();
    const winKey = String(winId);
    const stockList = getSpecialShopStock(winId);
    const purchases = this.data.meta.specialShopPurchases || {};
    const winPurchases = purchases[winKey] || {};
    const tokens = this.data.meta.activityTokens || 0;
    const streakCount = this.data.meta.streak?.count || 1;

    const infoEl = document.getElementById('specialShopStreakInfo');
    if (infoEl) {
      infoEl.innerHTML = `Moneda: <strong>${tokens} Fichas de Actividad</strong> · Racha actual: <strong style="color:var(--gba-gold);">${streakCount} ${streakCount === 1 ? 'día' : 'días'}</strong>`;
    }
    this.updateSpecialShopTimer();

    stockList.forEach(entry => {
      const bought = winPurchases[entry.id] || 0;
      const left = Math.max(0, (entry.stock || 1) - bought);
      const alreadyUnlockedItem = entry.kind === 'item' && this.data.meta.unlockedItems.includes(entry.itemId);
      const streakOk = streakCount >= (entry.minStreak || 0);
      const tokensOk = tokens >= entry.costTokens;
      const disabled = left <= 0 || alreadyUnlockedItem || !streakOk || !tokensOk;

      let btnLabel = `Canjear (${entry.costTokens} F)`;
      if (alreadyUnlockedItem) btnLabel = 'Ya desbloqueado';
      else if (left <= 0) btnLabel = 'Agotado en rotación';
      else if (!streakOk) btnLabel = `Requiere Racha ${entry.minStreak}d`;
      else if (!tokensOk) btnLabel = `Faltan Fichas (${entry.costTokens})`;

      const card = document.createElement('div');
      card.className = 'shop-card';
      card.style.borderColor = entry.kind === 'shiny' ? 'var(--gba-gold)' : '#2dd4bf';
      card.innerHTML = `
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <strong style="color:var(--gba-gold);">${entry.name}</strong>
            <span class="ver-tag tabular-nums" style="background:#2dd4bf;">${entry.costTokens} FICHAS</span>
          </div>
          ${entry.kind === 'shiny' ? `<div style="margin-top:6px;"><img class="portrait-mini" alt="${entry.name}" referrerpolicy="no-referrer" /></div>` : ''}
          <p style="font-size:0.84rem; color:#cbd5e1; margin-top:6px;">${entry.desc}</p>
          <p style="font-size:0.76rem; color:#99f6e4; margin-top:4px;" class="tabular-nums">
            Stock: ${left}/${entry.stock}${entry.minStreak ? ` · Racha mín: ${entry.minStreak} días` : ''}
          </p>
        </div>
        <button class="retro-btn sm ${disabled ? '' : 'confirm'}" type="button" ${disabled ? 'disabled' : ''}>${btnLabel}</button>
      `;
      if (entry.kind === 'shiny') {
        const img = card.querySelector('img');
        if (img) this.bindPortraitWithFallback(img, entry.speciesId, true);
      }
      card.querySelector('button').addEventListener('click', () => this.buySpecialShopEntry(entry, winKey));
      grid.appendChild(card);
    });
  }

  buySpecialShopEntry(entry, winKey) {
    const streakCount = this.data.meta.streak?.count || 1;
    if (streakCount < (entry.minStreak || 0)) {
      this.sound.playCancel();
      document.getElementById('shopFeedback').textContent = `Necesitas una racha mínima de ${entry.minStreak} días.`;
      return;
    }
    if (!this.data.spendActivityTokens(entry.costTokens)) {
      this.sound.playCancel();
      document.getElementById('shopFeedback').textContent = 'No tienes suficientes Fichas de Actividad.';
      return;
    }

    if (!this.data.meta.specialShopPurchases || typeof this.data.meta.specialShopPurchases !== 'object') {
      this.data.meta.specialShopPurchases = {};
    }
    const prevWin = this.data.meta.specialShopPurchases[winKey] || {};
    this.data.meta.specialShopPurchases = {
      [winKey]: {
        ...prevWin,
        [entry.id]: (prevWin[entry.id] || 0) + 1
      }
    };

    let msg = '';
    if (entry.kind === 'ticket') {
      this.data.addTickets(entry.qty);
      this.sound.playConfirm();
      msg = `¡Canjeado ${entry.name}! Ya puedes usarlo en la Ruleta Diaria.`;
    } else if (entry.kind === 'box') {
      this.data.addBox(entry.boxId, entry.qty || 1);
      this.sound.playVictory();
      msg = `¡Canjeado ${entry.name}! Ábrela en Evento Navidad / Adviento.`;
    } else if (entry.kind === 'booster') {
      this.data.addBagItem('rarecandy', 3);
      this.data.addBagItem('shinycapsule', 1);
      this.sound.playLevelUp();
      msg = '¡Pack Potenciador añadido (Caramelo Raro x3 + Cápsula Shiny x1)!';
    } else if (entry.kind === 'item') {
      this.data.unlockItem(entry.itemId);
      this.sound.playVictory();
      msg = `¡${entry.name} desbloqueado para equipar en Caja PC!`;
    } else if (entry.kind === 'bag') {
      this.data.addBagItem(entry.bagId, entry.qty || 1);
      this.sound.playConfirm();
      msg = `¡${entry.name} añadido a tu mochila!`;
    } else if (entry.kind === 'shiny') {
      const sp = this.data.getPokemonById(entry.speciesId);
      const dest = this.data.grantPokemon(this.data.buildMember(entry.speciesId, 50, {
        shiny: true,
        item: entry.heldItem || 'goldberry',
        moves: entry.moves
      }));
      this.sound.playShiny();
      msg = `¡Obtuviste a ${sp.name} Shiny Nv.50! Enviado a ${dest === 'team' ? 'tu Equipo' : 'Reserva PC'}.`;
    }

    this.data.saveMeta();
    document.getElementById('shopFeedback').textContent = msg;
    this.checkAchievements(true);
    this.updateGlobalCounters();
    this.renderMainMenu();
    this.renderShop();
  }

  buyShopEntry(entry) {
    if (!this.data.spendCoins(entry.price)) {
      this.sound.playCancel();
      document.getElementById('shopFeedback').textContent = 'No tienes suficientes monedas.';
      return;
    }

    let feedback = '';
    if (entry.type === 'mod') {
      this.data.unlockMod(entry.modKey, true);
      this.sound.playVictory();
      feedback = `¡Mejora rota "${entry.name}" desbloqueada y activada!`;
    } else if (entry.type === 'item') {
      this.data.unlockItem(entry.id);
      this.sound.playConfirm();
      feedback = `¡${entry.name} desbloqueado para equipar en Caja PC!`;
    } else if (entry.type === 'bag') {
      this.data.addBagItem(entry.id, entry.qty);
      this.sound.playConfirm();
      feedback = `Añadido ${entry.name} a tu mochila.`;
    } else if (entry.type === 'box') {
      this.data.addBox(entry.boxId, 1);
      this.sound.playVictory();
      feedback = `¡${entry.name} añadida! Ábrela desde Evento Navidad / Adviento.`;
    } else if (entry.type === 'gacha') {
      const all = this.data.getAllPokemon();
      const elitePool = [6, 9, 59, 65, 68, 94, 130, 131, 143, 144, 149, 150, 212, 248, 282, 306, 373, 376, 445, 448, 635, 637];
      const picked = entry.tier === 'elite'
        ? this.data.getPokemonById(elitePool[Math.floor(Math.random() * elitePool.length)])
        : all[Math.floor(Math.random() * all.length)];
      const lv = entry.tier === 'elite' ? 50 : 25 + Math.floor(Math.random() * 16);
      const baseShiny = entry.tier === 'elite' ? 0.4 : 0.2;
      const isShiny = Math.random() < (this.data.meta.activeMods.shinyLuck ? Math.max(0.5, baseShiny) : baseShiny);
      const itemPool = this.data.meta.unlockedItems.filter(k => k !== 'none');
      const held = entry.tier === 'elite' && itemPool.length ? itemPool[Math.floor(Math.random() * itemPool.length)] : 'none';
      const member = this.data.buildMember(picked.id, lv, { shiny: isShiny, item: held });
      const dest = this.data.grantPokemon(member);
      if (isShiny) this.sound.playShiny();
      else this.sound.playVictory();
      feedback = `¡Obtuviste a ${isShiny ? '[SHINY] ' : ''}${picked.name} Nv.${lv}! Enviado a ${dest === 'team' ? 'tu Equipo' : 'Reserva PC'}.`;
    }

    document.getElementById('shopFeedback').textContent = feedback;
    this.checkAchievements(true);
    this.updateGlobalCounters();
    this.renderMainMenu();
    this.renderShop();
    if (document.getElementById('screen-advent').classList.contains('active')) {
      this.renderChristmasBoxes();
    }
  }

  checkAchievements(notify = true) {
    this.data.meta.stats.towerBest = Math.max(this.data.meta.stats.towerBest || 0, this.data.towerRecord.bestFloor || 0);
    this.data.syncShinyCount();
    let changed = false;

    for (const ach of ACHIEVEMENTS_DB) {
      if (!this.data.meta.achievements[ach.id] && ach.check(this.data.meta.stats)) {
        this.data.meta.achievements[ach.id] = { unlocked: true, claimed: false };
        changed = true;
        if (notify) {
          this.sound.playLevelUp();
          this.showToast('LOGRO DESBLOQUEADO', `${ach.name} (+${ach.rewardCoins} monedas)`);
        }
      }
    }
    if (changed) {
      this.data.saveMeta();
      this.updateGlobalCounters();
    }
  }

  openAchievementsModal() {
    this.checkAchievements(false);
    this.renderAchievements();
    this.openModal('modal-achievements');
  }

  renderAchievements() {
    const list = document.getElementById('achievementsList');
    list.innerHTML = '';
    const stMap = this.data.meta.achievements || {};
    const unlockedTotal = ACHIEVEMENTS_DB.filter(a => stMap[a.id]?.unlocked).length;
    document.getElementById('achProgressTitle').textContent = `${unlockedTotal}/${ACHIEVEMENTS_DB.length}`;

    ACHIEVEMENTS_DB.forEach(ach => {
      const entry = stMap[ach.id];
      const row = document.createElement('div');
      row.className = `ach-row ${entry?.unlocked ? 'unlocked' : ''}`;

      let actionHtml = '<span style="font-size:0.82rem; color:#94a3b8;">Bloqueado</span>';
      if (entry?.unlocked && !entry.claimed) {
        actionHtml = `<button class="retro-btn sm confirm" type="button">Reclamar +${ach.rewardCoins}</button>`;
      } else if (entry?.claimed) {
        actionHtml = '<span style="font-size:0.82rem; color:#86efac;">Completado</span>';
      }

      row.innerHTML = `
        <div>
          <strong style="color:${entry?.unlocked ? 'var(--gba-gold)' : '#f4f1e6'};">${ach.name}</strong>
          <p style="font-size:0.82rem; color:#cbd5e1; margin-top:2px;">${ach.desc} <span style="color:#fde047;">(${ach.rewardCoins} M)</span></p>
        </div>
        <div>${actionHtml}</div>
      `;

      const btn = row.querySelector('button');
      if (btn) {
        btn.addEventListener('click', () => {
          this.sound.playConfirm();
          this.data.meta.achievements[ach.id].claimed = true;
          this.data.addCoins(ach.rewardCoins);
          this.checkAchievements(true);
          this.updateGlobalCounters();
          this.renderMainMenu();
          this.renderAchievements();
        });
      }
      list.appendChild(row);
    });
  }

  renderSettingsMeta() {
    const redeemed = this.data.meta.redeemedCodes || [];
    document.getElementById('redeemedListLabel').textContent = redeemed.length
      ? `Códigos canjeados (${redeemed.length}): ${redeemed.join(', ')}`
      : 'Aún no has canjeado códigos.';
  }

  openTypeChartModal() {
    const container = document.getElementById('typeChartContainer');
    if (container && !container.dataset.built) {
      const types = Object.keys(TYPE_META);
      let html = '<table class="type-matrix-table"><thead><tr><th>ATQ \\ DEF</th>';
      for (const dt of types) {
        const m = TYPE_META[dt];
        html += `<th title="${m.es}" style="background:${m.color}; color:#fff;">${m.es.slice(0, 3).toUpperCase()}</th>`;
      }
      html += '</tr></thead><tbody>';

      for (const at of types) {
        const am = TYPE_META[at];
        const rowMap = TYPE_CHART[at] || {};
        html += `<tr><th style="background:${am.color}; color:#fff;">${am.es}</th>`;
        for (const dt of types) {
          const val = rowMap[dt] !== undefined ? rowMap[dt] : 1;
          let cls = 'tm-neu';
          let lbl = '·';
          if (val >= 2) { cls = 'tm-super'; lbl = 'x2'; }
          else if (val === 0) { cls = 'tm-zero'; lbl = '0'; }
          else if (val < 1) { cls = 'tm-weak'; lbl = '½'; }
          html += `<td class="${cls}" title="${am.es} -> ${TYPE_META[dt].es}: x${val}">${lbl}</td>`;
        }
        html += '</tr>';
      }
      html += '</tbody></table>';
      container.innerHTML = html;
      container.dataset.built = '1';
    }
    this.openModal('modal-typechart');
  }

  openConfirmResetSave() {
    this.sound.playCancel();
    document.getElementById('dynamicModalTitle').textContent = '¿Reiniciar Partida?';
    document.getElementById('dynamicModalBody').innerHTML = `
      <div class="gba-window" style="padding:12px;">
        <p style="font-weight:700; color:#b91c1c;">Esta acción borrará tu progreso actual:</p>
        <p style="font-size:0.9rem; margin-top:4px;">Equipo, Caja PC, monedas, rutas del Modo Historia, récords de Torre, logros y códigos canjeados.</p>
      </div>
      <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
        <button class="retro-btn sm" id="btnCancelReset" type="button">Cancelar</button>
        <button class="retro-btn sm primary" id="btnConfirmResetAll" type="button">Sí, Reiniciar</button>
      </div>
    `;
    document.getElementById('btnCancelReset').addEventListener('click', () => {
      document.getElementById('modal-dynamic').classList.remove('open');
    });
    document.getElementById('btnConfirmResetAll').addEventListener('click', () => {
      this.data.resetGameData(false);
      this.selectedStoryChapterId = 1;
      document.getElementById('modal-dynamic').classList.remove('open');
      this.closeAllModals();
      this.applySettings();
      this.updateGlobalCounters();
      this.renderMainMenu();
      this.renderSettingsMeta();
      this.showToast('PARTIDA REINICIADA', 'Volviendo al laboratorio del Profesor Oak.');
      this.openOakIntro();
    });
    document.getElementById('modal-dynamic').classList.add('open');
  }

  getCurrentYouTubeSubs() {
    return Number(
      this.ytLiveData && typeof this.ytLiveData.subscribers === 'number'
        ? this.ytLiveData.subscribers
        : (YOUTUBE_CONFIG.subscribers || 0)
    );
  }

  async redeemPromoCode() {
    const input = document.getElementById('inputPromoCode');
    const fb = document.getElementById('codeFeedback');
    const btn = document.getElementById('btnRedeemCode');
    const code = input.value.trim().toUpperCase();

    if (!code) {
      fb.style.color = '#fde047';
      fb.textContent = 'Escribe un código primero.';
      return;
    }
    const entry = PROMO_CODES[code];
    if (!entry) {
      this.sound.playCancel();
      fb.style.color = '#fca5a5';
      fb.textContent = `Código "${code}" inválido.`;
      return;
    }
    if (this.data.meta.redeemedCodes.includes(code)) {
      this.sound.playCancel();
      fb.style.color = '#fde047';
      fb.textContent = `El código "${code}" ya fue usado.`;
      return;
    }

    if (typeof entry.minSubs === 'number') {
      if (btn) btn.disabled = true;
      fb.style.color = '#93c5fd';
      fb.textContent = 'Comprobando suscriptores del canal...';
      try {
        if (!this.ytLiveData || Date.now() - (this.ytLiveData.fetchedAt || 0) > 30000) {
          await this.fetchYouTubeLiveData();
        }
      } finally {
        if (btn) btn.disabled = false;
      }

      const currentSubs = this.getCurrentYouTubeSubs();
      const hitos = this.ytLiveData?.hitos || {};
      const reached = currentSubs >= entry.minSubs || Boolean(hitos[String(entry.minSubs)]);
      if (!reached) {
        this.sound.playCancel();
        fb.style.color = '#fca5a5';
        fb.textContent = `Meta aún no alcanzada: "${code}" se desbloquea al llegar a ${entry.minSubs} suscriptores (actualmente: ${currentSubs}).`;
        return;
      }
    }

    entry.apply(this.data);
    this.data.meta.redeemedCodes.push(code);
    this.data.meta.stats.codesRedeemed = (this.data.meta.stats.codesRedeemed || 0) + 1;
    if (entry.secret) {
      this.data.markSecretFound(code);
    }
    this.data.saveMeta();
    this.sound.playVictory();
    input.value = '';
    fb.style.color = '#86efac';
    fb.textContent = `Canjeado: ${entry.label}`;
    this.applySettings();
    this.checkAchievements(true);
    this.updateGlobalCounters();
    this.renderMainMenu();
    this.renderSettingsMeta();
    if (document.getElementById('screen-advent').classList.contains('active')) {
      this.renderChristmasBoxes();
    }
  }

  analyzeActiveFoe() {
    const e = this.engine.activeEnemy;
    if (!e) return;
    this.sound.playClick();
    this.engine.enemyAnalyzed = true;
    this.updateBattleHUD(this.engine);

    const weak = [];
    const res = [];
    for (const t of Object.keys(TYPE_META)) {
      const eff = this.engine.getTypeEffectiveness(t, e.types);
      if (eff >= 2) weak.push(`${TYPE_META[t].es} (x${eff})`);
      else if (eff < 1) res.push(`${TYPE_META[t].es} (x${eff})`);
    }

    document.getElementById('dynamicModalTitle').textContent = `Pokédex: ${e.name}`;
    document.getElementById('dynamicModalBody').innerHTML = `
      <div style="display:flex; gap:12px; align-items:center;">
        <img id="analyzePortrait" class="portrait-mini" style="width:54px; height:54px;" alt="${e.name}" referrerpolicy="no-referrer" />
        <div>
          <div style="font-size:1.1rem; font-weight:700;">${e.name} · Nv.${e.level}</div>
          <div class="type-row" style="justify-content:flex-start; margin-top:4px;">${this.renderTypeTags(e.types)}</div>
          <div style="font-size:0.85rem; color:#93c5fd; margin-top:4px;">Habilidad: ${ABILITIES_DB[e.ability]?.name || 'Normal'} · Objeto: ${ITEMS_DB[e.item]?.name || 'Ninguno'}</div>
        </div>
      </div>
      <div class="info-block">
        <h4>Debilidades</h4>
        <p>${weak.length ? weak.join(' · ') : 'Ninguna'}</p>
        <h4 style="margin-top:8px;">Resistencias / Inmunidades</h4>
        <p>${res.length ? res.join(' · ') : 'Ninguna'}</p>
      </div>
    `;
    this.bindPortraitWithFallback(document.getElementById('analyzePortrait'), e.speciesId, e.shiny);
    document.getElementById('modal-dynamic').classList.add('open');
  }

  openConfirmQuit() {
    this.sound.playCancel();
    const isP2P = this.engine.mode === 'p2p';
    const isCoop = isP2P && this.engine.p2pSubMode === 'coop';
    document.getElementById('dynamicModalTitle').textContent = isP2P
      ? (isCoop ? '¿Abandonar el combate Cooperativo?' : '¿Rendirse en el combate 1v1?')
      : '¿Retirarse del combate?';
    document.getElementById('dynamicModalBody').innerHTML = `
      <p>${isP2P ? (isCoop ? 'Si sales ahora, tu compañero quedará solo en el combate.' : 'Si te rindes, tu rival ganará el combate P2P.') : 'Si sales ahora volverás al menú principal.'}</p>
      <div style="display:flex; gap:8px; justify-content:flex-end;">
        <button class="retro-btn sm" id="btnStayInBattle" type="button">Seguir</button>
        <button class="retro-btn sm primary" id="btnConfirmLeave" type="button">${isP2P ? (isCoop ? 'Abandonar' : 'Rendirse') : 'Salir'}</button>
      </div>
    `;
    document.getElementById('btnStayInBattle').addEventListener('click', () => document.getElementById('modal-dynamic').classList.remove('open'));
    document.getElementById('btnConfirmLeave').addEventListener('click', () => {
      document.getElementById('modal-dynamic').classList.remove('open');
      if (isP2P) {
        this.p2p.send({
          type: 'p2p_forfeit',
          matchId: this.engine.p2pMatchId,
          by: this.p2p.role
        });
        this.handleP2PBattleEnd(false, isCoop ? 'Abandonaste el combate cooperativo.' : 'Te has rendido en el combate 1v1.');
        return;
      }
      if (this.engine.mode === 'story') this.syncStoryTeamStats(this.engine);
      this.data.saveMeta();
      this.showScreen('menu');
    });
    document.getElementById('modal-dynamic').classList.add('open');
  }

  setBattleDialogImmediate(text) {
    this.cancelPendingDialog();
    const el = document.getElementById('battleDialogText');
    const prompt = document.getElementById('dialogPrompt');
    if (el) el.textContent = text;
    if (prompt) prompt.style.visibility = 'hidden';
  }

  cancelPendingDialog() {
    this.dialogToken = (this.dialogToken || 0) + 1;
    this.isTyping = false;
    this.skipTyping = false;
    if (this.dialogResolver) {
      const fn = this.dialogResolver;
      this.dialogResolver = null;
      fn();
    }
  }

  say(text) {
    this.cancelPendingDialog();
    const myToken = this.dialogToken;
    return new Promise((resolve) => {
      const el = document.getElementById('battleDialogText');
      const prompt = document.getElementById('dialogPrompt');
      const mode = this.data.settings.textSpeed;
      const bSpeed = this.data.settings.battleSpeed || 'fast';
      const speedPauseMult = bSpeed === 'turbo' ? 0.24 : (bSpeed === 'fast' ? 0.52 : 1.0);
      const animDiv = Math.max(1, Number(this.data.settings.animSpeed) || 1);

      if (mode === 'instant' || bSpeed === 'turbo') {
        el.textContent = text;
        prompt.style.visibility = 'visible';
        this.isTyping = false;
        const waitMs = Math.max(90, Math.round((420 * speedPauseMult) / animDiv));
        const timer = setTimeout(() => {
          if (this.dialogToken === myToken && this.dialogResolver === done) {
            this.dialogResolver = null;
            resolve();
          }
        }, waitMs);
        const done = () => {
          clearTimeout(timer);
          resolve();
        };
        this.dialogResolver = done;
        return;
      }

      const baseDelay = mode === 'slow' ? 24 : 11;
      const delay = Math.max(4, Math.round(baseDelay * (bSpeed === 'fast' ? 0.72 : 1)));
      this.isTyping = true;
      this.skipTyping = false;
      el.textContent = '';
      prompt.style.visibility = 'hidden';

      let idx = 0;
      const tick = () => {
        if (this.dialogToken !== myToken) {
          resolve();
          return;
        }
        if (this.skipTyping) {
          el.textContent = text;
          this.isTyping = false;
          prompt.style.visibility = 'visible';
          this.dialogResolver = resolve;
          return;
        }
        el.textContent += text[idx];
        idx += 1;
        if (idx < text.length) {
          setTimeout(tick, delay);
        } else {
          this.isTyping = false;
          prompt.style.visibility = 'visible';
          const autoWait = Math.max(140, Math.round((780 * speedPauseMult) / animDiv));
          const autoTimer = setTimeout(() => {
            if (this.dialogToken === myToken && this.dialogResolver === done) {
              this.dialogResolver = null;
              resolve();
            }
          }, autoWait);
          const done = () => {
            clearTimeout(autoTimer);
            resolve();
          };
          this.dialogResolver = done;
        }
      };
      tick();
    });
  }

  advanceDialog() {
    if (this.isTyping) {
      this.skipTyping = true;
      return;
    }
    if (this.dialogResolver) {
      const fn = this.dialogResolver;
      this.dialogResolver = null;
      fn();
    }
  }

  showFloatingText(side, text, tone = 'normal') {
    if (this.data.settings.fxEnabled === false) return;
    const slot = document.getElementById(side === 'player' ? 'playerSpriteSlot' : 'enemySpriteSlot');
    if (!slot) return;
    const tag = document.createElement('span');
    tag.className = `battle-fx-float float-${tone}`;
    tag.textContent = text;
    slot.appendChild(tag);
    setTimeout(() => tag.remove(), 950);
  }

  playLungeAnim(side, cat = 'physical') {
    const animObj = side === 'player' ? this.playerBattleAnim : this.enemyBattleAnim;
    animObj.playOnce(cat === 'special' ? 'Shoot' : 'Attack');
    if (this.data.settings.fxEnabled === false) return;
    const img = document.getElementById(side === 'player' ? 'playerSpriteImg' : 'enemySpriteImg');
    const cls = side === 'player' ? 'fx-lunge-player' : 'fx-lunge-enemy';
    img.classList.remove(cls);
    void img.offsetWidth;
    img.classList.add(cls);
  }

  playHitAnim(side, shake) {
    const animObj = side === 'player' ? this.playerBattleAnim : this.enemyBattleAnim;
    animObj.playOnce('Hurt');
    if (this.data.settings.fxEnabled === false) return;
    const img = document.getElementById(side === 'player' ? 'playerSpriteImg' : 'enemySpriteImg');
    img.classList.remove('fx-hit');
    void img.offsetWidth;
    img.classList.add('fx-hit');
    if (shake) {
      const stage = document.getElementById('arenaStage');
      stage.classList.remove('fx-shake');
      void stage.offsetWidth;
      stage.classList.add('fx-shake');
    }
  }

  playFaintAnim(side) {
    document.getElementById(side === 'player' ? 'playerSpriteImg' : 'enemySpriteImg').classList.add('fx-faint');
  }

  playEntranceAnim(side, isShiny) {
    const slot = document.getElementById(side === 'player' ? 'playerSpriteSlot' : 'enemySpriteSlot');
    const img = document.getElementById(side === 'player' ? 'playerSpriteImg' : 'enemySpriteImg');
    img.classList.remove('fx-faint', 'fx-enter');
    if (this.data.settings.fxEnabled !== false) {
      void img.offsetWidth;
      img.classList.add('fx-enter');
    }

    if (isShiny) {
      this.sound.playShiny();
      if (this.data.settings.fxEnabled !== false) {
        const burst = document.createElement('div');
        burst.className = 'shiny-burst';
        burst.innerHTML = `<svg viewBox="0 0 64 64"><polygon points="32,4 38,24 58,32 38,40 32,60 26,40 6,32 26,24" fill="#e6b800"/></svg>`;
        slot.appendChild(burst);
        setTimeout(() => burst.remove(), 800);
      }
    }
  }

  spawnParticleFX(type, targetSide) {
    if (this.data.settings.fxEnabled === false) return;
    const w = this.stageSize.w || 640;
    const h = this.stageSize.h || 320;
    const color = TYPE_META[type]?.color || '#e6b800';
    const cx = targetSide === 'enemy' ? w * 0.78 : w * 0.24;
    const cy = targetSide === 'enemy' ? h * 0.36 : h * 0.68;

    for (let i = 0; i < 20; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.8 + Math.random() * 4.2;
      this.particles.push({
        x: cx + (Math.random() - 0.5) * 20,
        y: cy + (Math.random() - 0.5) * 20,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (type === 'fire' ? 1.2 : 0),
        size: 4 + Math.random() * 4,
        life: 20 + Math.floor(Math.random() * 12),
        color
      });
    }
    this.ensureBattleCanvasLoopState();
  }

  ensureBattleCanvasLoopState() {
    const battleActive = document.getElementById('screen-battle')?.classList.contains('active');
    const fxEnabled = this.data.settings.fxEnabled !== false;
    const needsLoop = battleActive && fxEnabled && (this.particles.length > 0 || (this.engine.weather !== 'clear' && this.weatherDrops.length > 0));

    if (!needsLoop) {
      if (this.battleCanvasRafId) {
        cancelAnimationFrame(this.battleCanvasRafId);
        this.battleCanvasRafId = null;
      }
      const fxCanvas = document.getElementById('fxCanvas');
      const wCanvas = document.getElementById('weatherCanvas');
      if (fxCanvas) fxCanvas.getContext('2d').clearRect(0, 0, fxCanvas.width, fxCanvas.height);
      if (wCanvas) wCanvas.getContext('2d').clearRect(0, 0, wCanvas.width, wCanvas.height);
      if (!fxEnabled) this.particles = [];
      return;
    }

    if (!this.battleCanvasRafId) {
      this.startCanvasLoop();
    }
  }

  startCanvasLoop() {
    if (this.battleCanvasRafId) return;
    const loop = () => {
      const fxCanvas = document.getElementById('fxCanvas');
      const wCanvas = document.getElementById('weatherCanvas');
      const battleActive = document.getElementById('screen-battle')?.classList.contains('active');
      const fxEnabled = this.data.settings.fxEnabled !== false;

      if (!battleActive || !fxEnabled || !fxCanvas || !wCanvas) {
        this.battleCanvasRafId = null;
        return;
      }

      const fCtx = fxCanvas.getContext('2d');
      fCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life -= 1;
        fCtx.globalAlpha = Math.max(0, p.life / 30);
        fCtx.fillStyle = p.color;
        fCtx.fillRect(Math.round(p.x), Math.round(p.y), Math.round(p.size), Math.round(p.size));
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      fCtx.globalAlpha = 1;

      const wCtx = wCanvas.getContext('2d');
      wCtx.clearRect(0, 0, wCanvas.width, wCanvas.height);
      if (this.engine.weather !== 'clear' && this.weatherDrops.length > 0) {
        const wt = this.engine.weather;
        wCtx.fillStyle = wt === 'rain' ? '#93c5fd' : (wt === 'sand' ? '#d97706' : (wt === 'hail' ? '#f8fafc' : 'rgba(250,204,21,0.4)'));
        for (const d of this.weatherDrops) {
          d.x += d.vx;
          d.y += d.vy;
          if (d.y > wCanvas.height) d.y = -6;
          if (d.x > wCanvas.width) d.x = 0;
          if (d.x < 0) d.x = wCanvas.width;
          if (wt === 'rain') wCtx.fillRect(d.x, d.y, 2, 10);
          else wCtx.fillRect(d.x, d.y, d.size, d.size);
        }
      }

      if (this.particles.length === 0 && (this.engine.weather === 'clear' || this.weatherDrops.length === 0)) {
        this.battleCanvasRafId = null;
        return;
      }
      this.battleCanvasRafId = requestAnimationFrame(loop);
    };
    this.battleCanvasRafId = requestAnimationFrame(loop);
  }

  syncStoryTeamStats(engine) {
    if (!engine || engine.mode !== 'story') return;
    let changed = false;
    engine.playerParty.forEach(fp => {
      const orig = this.data.playerTeam.find(m => m.uid === fp.uid);
      if (!orig) return;
      const nextHp = Math.max(0, Number(fp.hp ?? 0));
      const nextStatus = nextHp > 0 ? (fp.status || null) : null;
      if (
        orig.level !== fp.level ||
        orig.xp !== fp.xp ||
        orig.currentHp !== nextHp ||
        (orig.status || null) !== nextStatus
      ) {
        orig.level = fp.level;
        orig.xp = fp.xp;
        orig.currentHp = nextHp;
        orig.status = nextStatus;
        changed = true;
      }
    });
    if (changed) this.data.saveTeam();
  }

  recordActivityAndToast(event, amount = 1) {
    const completed = this.data.recordActivityProgress(event, amount);
    if (completed && completed.length > 0) {
      this.showToast('MISIÓN COMPLETADA', `${completed[0]} lista para reclamar.`);
    }
  }

  handleBattleVictory(engine, captured = false) {
    this.data.meta.stats.winsTotal = (this.data.meta.stats.winsTotal || 0) + 1;
    let coinsEarned = 60 + engine.enemyParty.length * 25;
    if (engine.mode === 'story') coinsEarned = engine.storyStage?.rewardCoins || 100;
    if (engine.mode === 'tower') coinsEarned = 80 + engine.towerFloor * 35;
    if (engine.mode === 'chaos') {
      const fiestaMult = this.data.meta.partyStats?.fiestaBonusUnlocked ? 1.5 : 1;
      coinsEarned = Math.round(180 * fiestaMult);
    }

    this.data.addCoins(coinsEarned);
    this.recordActivityAndToast('wins', 1);

    if (engine.mode === 'chaos') {
      const fiestaTokens = this.data.meta.partyStats?.fiestaBonusUnlocked ? 3 : 2;
      this.data.addTickets(2);
      this.data.addActivityTokens(fiestaTokens);
      this.data.meta.partyStats.chaosWins = (this.data.meta.partyStats.chaosWins || 0) + 1;
      this.data.meta.stats.partyGamesPlayed = (this.data.meta.stats.partyGamesPlayed || 0) + 1;
      this.data.saveMeta();
      this.recordActivityAndToast('chaosWins', 1);
      this.recordActivityAndToast('minigames', 1);
      this.checkAchievements(true);
      this.updateGlobalCounters();

      document.getElementById('dynamicModalTitle').textContent = '¡Victoria en Batalla Caos!';
      document.getElementById('dynamicModalBody').innerHTML = `
        <div class="gba-window" style="padding:12px;">
          <p style="font-weight:700;">¡Sobreviviste al caos en ${engine.turn} turnos!</p>
          <p style="margin-top:6px;">Recompensa: <strong>+${coinsEarned} Monedas · +2 Tickets de Ruleta · +${fiestaTokens} Fichas</strong>.</p>
        </div>
        <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
          <button class="retro-btn sm" id="btnChaosEndParty" type="button">Modos de Fiesta</button>
          <button class="retro-btn sm primary" id="btnChaosRematch" type="button">Otra Batalla Caos</button>
        </div>
      `;
      document.getElementById('btnChaosEndParty').addEventListener('click', () => {
        document.getElementById('modal-dynamic').classList.remove('open');
        this.openPartyScreen();
      });
      document.getElementById('btnChaosRematch').addEventListener('click', () => {
        document.getElementById('modal-dynamic').classList.remove('open');
        this.launchChaosBattle();
      });
      document.getElementById('modal-dynamic').classList.add('open');
      this.checkPendingUpdate();
      return;
    }

    if (engine.mode === 'story') {
      this.syncStoryTeamStats(engine);
      if (engine.storyStage && engine.storyStage.id > (this.data.meta.story.clearedStage ?? -1)) {
        this.data.meta.story.clearedStage = engine.storyStage.id;
        this.data.meta.stats.storyCleared = Math.max(this.data.meta.stats.storyCleared || 0, engine.storyStage.id + 1);
      }

      const stageChapter = engine.storyStage ? getStageChapter(engine.storyStage.id) : null;
      const clearedNow = this.data.meta.story.clearedStage ?? -1;
      const chapDoneNow = Boolean(stageChapter && stageChapter.stageIds.every(sid => sid <= clearedNow));
      const newlyCompletedChap = chapDoneNow ? this.data.completeStoryChapter(stageChapter) : false;

      this.data.saveTeam();
      this.data.saveMeta();
      this.checkAchievements(true);
      this.updateGlobalCounters();

      const nextStage = engine.storyStage ? STORY_STAGES.find(s => s.id === engine.storyStage.id + 1) : null;
      const chapClearSceneId = newlyCompletedChap && stageChapter?.clearScene ? stageChapter.clearScene : null;
      document.getElementById('dynamicModalTitle').textContent = captured ? '¡Pokémon Capturado!' : (newlyCompletedChap ? `¡${stageChapter.code} Completado!` : '¡Ruta Superada!');
      document.getElementById('dynamicModalBody').innerHTML = `
        <p>${captured ? 'Has atrapado al Pokémon salvaje.' : `Has superado ${engine.storyStage?.title || 'la etapa'} en ${engine.turn} turnos.`} Recompensa: <strong style="color:var(--gba-gold);">+${coinsEarned} monedas</strong>.</p>
        ${newlyCompletedChap ? `<div class="info-block" style="border-color:var(--gba-gold); margin-top:8px;"><strong>Bonus ${stageChapter.code}:</strong> ${stageChapter.reward.label}</div>` : ''}
        <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
          <button class="retro-btn sm" id="btnStoryMenu" type="button">Menú</button>
          <button class="retro-btn sm" id="btnStoryNext" type="button">${chapClearSceneId ? 'Ver Epílogo e Historia' : 'Capítulos Historia'}</button>
          ${nextStage ? `<button class="retro-btn sm primary" id="btnStoryContinueNext" type="button">Siguiente: ${nextStage.title.split('—')[0].trim()}</button>` : ''}
        </div>
      `;
      document.getElementById('btnStoryMenu').addEventListener('click', () => {
        document.getElementById('modal-dynamic').classList.remove('open');
        if (chapClearSceneId) this.cinema.play(chapClearSceneId, () => this.showScreen('menu'));
        else this.showScreen('menu');
      });
      document.getElementById('btnStoryNext').addEventListener('click', () => {
        document.getElementById('modal-dynamic').classList.remove('open');
        if (chapClearSceneId) {
          this.selectedStoryChapterId = Math.min(5, stageChapter.id + 1);
          this.cinema.play(chapClearSceneId, () => this.openStoryScreen());
        } else {
          this.openStoryScreen();
        }
      });
      const contBtn = document.getElementById('btnStoryContinueNext');
      if (contBtn && nextStage) {
        contBtn.addEventListener('click', () => {
          document.getElementById('modal-dynamic').classList.remove('open');
          if (chapClearSceneId) {
            this.selectedStoryChapterId = Math.min(5, stageChapter.id + 1);
            this.cinema.play(chapClearSceneId, () => this.launchStoryStage(nextStage));
          } else {
            this.launchStoryStage(nextStage);
          }
        });
      }
      document.getElementById('modal-dynamic').classList.add('open');
      this.checkPendingUpdate();
      return;
    }

    if (engine.mode === 'quick') {
      this.data.saveMeta();
      this.checkAchievements(true);
      this.updateGlobalCounters();

      document.getElementById('dynamicModalTitle').textContent = '¡Victoria!';
      document.getElementById('dynamicModalBody').innerHTML = `
        <p>Has vencido al rival en ${engine.turn} turnos. Ganaste <strong style="color:var(--gba-gold);">+${coinsEarned} monedas</strong>.</p>
        <div style="display:flex; gap:8px; justify-content:flex-end;">
          <button class="retro-btn sm" id="btnVicMenu" type="button">Menú</button>
          <button class="retro-btn sm primary" id="btnVicRematch" type="button">Revancha</button>
        </div>
      `;
      document.getElementById('btnVicMenu').addEventListener('click', () => {
        document.getElementById('modal-dynamic').classList.remove('open');
        this.showScreen('menu');
      });
      document.getElementById('btnVicRematch').addEventListener('click', () => {
        document.getElementById('modal-dynamic').classList.remove('open');
        this.launchQuickBattle(false);
      });
      document.getElementById('modal-dynamic').classList.add('open');
      this.checkPendingUpdate();
      return;
    }

    const nextFloor = engine.towerFloor + 1;
    if (engine.towerFloor > this.data.towerRecord.bestFloor) {
      this.data.towerRecord.bestFloor = engine.towerFloor;
    }
    const savedTeam = engine.playerParty.map(f => ({
      uid: f.uid,
      speciesId: f.speciesId,
      nickname: f.name,
      level: f.level,
      shiny: f.shiny,
      item: f.item,
      ability: f.ability,
      moves: f.moves.map(m => m.id),
      currentHp: f.hp,
      status: f.status,
      xp: f.xp
    }));

    const towerBonusTicket = engine.towerFloor % 2 === 0 ? 1 : 0;
    if (towerBonusTicket > 0) {
      this.data.addTickets(towerBonusTicket);
      this.data.addActivityTokens(1);
    }

    this.recordActivityAndToast('towerFloors', 1);
    this.recordActivityAndToast('towerFloor', engine.towerFloor);

    this.data.towerRecord.activeRun = { floor: nextFloor, team: savedTeam };
    this.data.saveTower();
    this.data.saveMeta();
    this.checkAchievements(true);
    this.updateGlobalCounters();
    this.openTowerRewards(savedTeam, engine.enemyParty[0], nextFloor, coinsEarned, towerBonusTicket);
    this.checkPendingUpdate();
  }

  openTowerRewards(team, defeatedFoe, nextFloor, coinsEarned = 0, bonusTickets = 0) {
    const items = Object.values(ITEMS_DB).filter(i => i.id !== 'none');
    const rewardItem = items[Math.floor(Math.random() * items.length)];
    const moveKeys = Object.keys(PRESET_MOVES);
    const rewardMove = PRESET_MOVES[moveKeys[Math.floor(Math.random() * moveKeys.length)]];

    document.getElementById('dynamicModalTitle').textContent = `Piso ${nextFloor - 1} Superado — Recompensa`;
    document.getElementById('dynamicModalBody').innerHTML = `
      <p>Récord máximo: Piso ${this.data.towerRecord.bestFloor}. Ganaste <strong style="color:var(--gba-gold);">+${coinsEarned} monedas</strong>${bonusTickets ? ` <strong style="color:#c7d2fe;">+1 Ticket Ruleta · +1 Ficha</strong>` : ''}. Elige una ventaja antes del Piso ${nextFloor}:</p>
      <div class="reward-grid">
        <button class="reward-card" id="rewHeal" type="button">
          <div>
            <strong>Centro Pokémon</strong>
            <p style="font-size:0.86rem; margin-top:4px;">Cura 45% PS, limpia estados y revive 1 aliado al 50% PS.</p>
          </div>
          <span style="font-size:0.78rem; color:#1b3570;">Curación</span>
        </button>
        <button class="reward-card" id="rewItem" type="button">
          <div>
            <strong>${rewardItem.name}</strong>
            <p style="font-size:0.86rem; margin-top:4px;">${rewardItem.desc} (Para ${team[0].nickname}).</p>
          </div>
          <span style="font-size:0.78rem; color:#1b3570;">Objeto</span>
        </button>
        <button class="reward-card" id="rewRecruit" type="button">
          <div>
            <strong>Reclutar ${defeatedFoe.speciesName}</strong>
            <p style="font-size:0.86rem; margin-top:4px;">${team.length < 6 ? 'Se une al equipo al 100% PS.' : 'Reemplaza al último del equipo.'}</p>
          </div>
          <span style="font-size:0.78rem; color:#1b3570;">Nv.${defeatedFoe.level}</span>
        </button>
        <button class="reward-card" id="rewMove" type="button">
          <div>
            <strong>MT ${rewardMove.name}</strong>
            <p style="font-size:0.86rem; margin-top:4px;">Enseña ${rewardMove.name} (${TYPE_META[rewardMove.type].es}) a ${team[0].nickname}.</p>
          </div>
          <span style="font-size:0.78rem; color:#1b3570;">Movimiento</span>
        </button>
      </div>
    `;

    const next = () => {
      this.sound.playConfirm();
      this.data.saveTower();
      document.getElementById('modal-dynamic').classList.remove('open');
      this.launchTowerFloor(nextFloor);
    };

    document.getElementById('rewHeal').addEventListener('click', () => {
      let revived = false;
      for (const m of team) {
        const sp = this.data.getPokemonById(m.speciesId);
        const maxHp = Math.floor(((2 * sp.stats.hp + 31) * m.level) / 100) + m.level + 10;
        m.status = null;
        if (m.currentHp <= 0 && !revived) {
          m.currentHp = Math.floor(maxHp * 0.5);
          revived = true;
        } else if (m.currentHp > 0) {
          m.currentHp = Math.min(maxHp, m.currentHp + Math.floor(maxHp * 0.45));
        }
      }
      next();
    });

    document.getElementById('rewItem').addEventListener('click', () => { team[0].item = rewardItem.id; next(); });
    document.getElementById('rewRecruit').addEventListener('click', () => {
      const rec = this.data.buildMember(defeatedFoe.speciesId, defeatedFoe.level, { shiny: defeatedFoe.shiny, item: defeatedFoe.item });
      if (team.length < 6) team.push(rec);
      else team[team.length - 1] = rec;
      next();
    });
    document.getElementById('rewMove').addEventListener('click', () => {
      team[0].moves[team[0].moves.length - 1] = rewardMove.id;
      next();
    });

    document.getElementById('modal-dynamic').classList.add('open');
  }

  handleSurvivorWaveClear(engine) {
    const wave = engine.survivorWave || 1;
    if (wave > (this.data.meta.partyStats.survivorBestWave || 0)) {
      this.data.meta.partyStats.survivorBestWave = wave;
    }
    this.data.saveMeta();
    this.recordActivityAndToast('survivorWave', wave);
    this.updateGlobalCounters();

    const pool = [...SURVIVOR_UPGRADES];
    const picks = [];
    while (picks.length < 3 && pool.length > 0) {
      picks.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    }

    document.getElementById('dynamicModalTitle').textContent = `PokéSurvivor — Oleada ${wave} Superada`;
    document.getElementById('dynamicModalBody').innerHTML = `
      <p>Tu compañero resiste con <strong class="tabular-nums">${engine.activePlayer.hp}/${engine.activePlayer.maxHp} PS</strong>. Elige 1 mejora antes de la Oleada ${wave + 1}:</p>
      <div class="reward-grid">
        ${picks.map((up, i) => `
          <button class="reward-card" data-survup="${i}" type="button">
            <div>
              <strong>${up.title}</strong>
              <p style="font-size:0.84rem; margin-top:4px;">${up.desc}</p>
            </div>
            <span style="font-size:0.78rem; color:#1b3570;">${up.tag}</span>
          </button>
        `).join('')}
      </div>
      <div style="display:flex; justify-content:flex-end; margin-top:6px;">
        <button class="retro-btn sm" id="btnSurvCashOut" type="button">Retirarse con recompensa</button>
      </div>
    `;

    const launchNext = (nextWave) => {
      const lv = Math.min(100, 40 + nextWave * 4);
      const count = nextWave % 4 === 0 ? 2 : 1;
      const enemies = this.buildRandomEnemyTeam(count, lv);
      const arenas = ['grass', 'volcano', 'stadium', 'ruins', 'snow'];
      const arena = arenas[nextWave % arenas.length];
      engine.startNextSurvivorWave(enemies, nextWave, arena);
    };

    document.querySelectorAll('[data-survup]').forEach(btn => {
      btn.addEventListener('click', () => {
        const up = picks[Number(btn.dataset.survup)];
        if (up) up.apply(engine.activePlayer);
        this.sound.playHeal();
        document.getElementById('modal-dynamic').classList.remove('open');
        launchNext(wave + 1);
      });
    });

    document.getElementById('btnSurvCashOut').addEventListener('click', () => {
      document.getElementById('modal-dynamic').classList.remove('open');
      this.finishSurvivorRun(wave);
    });

    document.getElementById('modal-dynamic').classList.add('open');
  }

  finishSurvivorRun(wavesCleared) {
    const fiestaMult = this.data.meta.partyStats?.fiestaBonusUnlocked ? 1.5 : 1;
    const coins = Math.max(40, Math.round(wavesCleared * 70 * fiestaMult));
    const tickets = Math.floor(wavesCleared / 2);
    const tokens = Math.max(1, Math.floor((wavesCleared + 1) / 2));

    this.data.addCoins(coins);
    if (tickets > 0) this.data.addTickets(tickets);
    this.data.addActivityTokens(tokens);
    this.data.meta.partyStats.survivorBestWave = Math.max(this.data.meta.partyStats.survivorBestWave || 0, wavesCleared);
    this.data.meta.stats.partyGamesPlayed = (this.data.meta.stats.partyGamesPlayed || 0) + 1;
    this.data.saveMeta();
    this.recordActivityAndToast('minigames', 1);
    this.checkAchievements(true);
    this.updateGlobalCounters();

    document.getElementById('dynamicModalTitle').textContent = 'Fin de Supervivencia Survivor';
    document.getElementById('dynamicModalBody').innerHTML = `
      <div class="gba-window" style="padding:12px;">
        <p style="font-weight:700;">Oleadas superadas: ${wavesCleared} (Récord: ${this.data.meta.partyStats.survivorBestWave})</p>
        <p style="margin-top:6px;">Recompensa: <strong>+${coins} Monedas · +${tickets} Tickets Ruleta · +${tokens} Fichas</strong>.</p>
      </div>
      <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
        <button class="retro-btn sm" id="btnSurvParty" type="button">Modos de Fiesta</button>
        <button class="retro-btn sm primary" id="btnSurvRetry" type="button">Reintentar Survivor</button>
      </div>
    `;
    document.getElementById('btnSurvParty').addEventListener('click', () => {
      document.getElementById('modal-dynamic').classList.remove('open');
      this.openPartyScreen();
    });
    document.getElementById('btnSurvRetry').addEventListener('click', () => {
      document.getElementById('modal-dynamic').classList.remove('open');
      this.launchSurvivorRun();
    });
    document.getElementById('modal-dynamic').classList.add('open');
  }

  handleBattleDefeat(engine) {
    if (engine.mode === 'survivor') {
      const wavesCleared = Math.max(0, (engine.survivorWave || 1) - 1);
      this.finishSurvivorRun(wavesCleared);
      return;
    }

    if (engine.mode === 'chaos') {
      this.data.addCoins(35);
      this.data.meta.stats.partyGamesPlayed = (this.data.meta.stats.partyGamesPlayed || 0) + 1;
      this.data.saveMeta();
      this.recordActivityAndToast('minigames', 1);
      this.checkAchievements(true);
      this.updateGlobalCounters();

      document.getElementById('dynamicModalTitle').textContent = 'Derrota en Batalla Caos';
      document.getElementById('dynamicModalBody').innerHTML = `
        <p>El caos pudo esta vez en el turno ${engine.turn}. Consuelo: <strong>+35 monedas</strong>.</p>
        <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
          <button class="retro-btn sm" id="btnChaosDefParty" type="button">Modos de Fiesta</button>
          <button class="retro-btn sm primary" id="btnChaosDefRetry" type="button">Reintentar Caos</button>
        </div>
      `;
      document.getElementById('btnChaosDefParty').addEventListener('click', () => {
        document.getElementById('modal-dynamic').classList.remove('open');
        this.openPartyScreen();
      });
      document.getElementById('btnChaosDefRetry').addEventListener('click', () => {
        document.getElementById('modal-dynamic').classList.remove('open');
        this.launchChaosBattle();
      });
      document.getElementById('modal-dynamic').classList.add('open');
      return;
    }

    if (engine.mode === 'tower') {
      this.data.towerRecord.activeRun = null;
      this.data.saveTower();
    } else if (engine.mode === 'story') {
      this.syncStoryTeamStats(engine);
    }
    this.data.saveMeta();
    this.updateGlobalCounters();

    document.getElementById('dynamicModalTitle').textContent = 'Derrota';
    document.getElementById('dynamicModalBody').innerHTML = `
      <p>${engine.mode === 'tower' ? `Caíste en el Piso ${engine.towerFloor}. Récord máximo: Piso ${this.data.towerRecord.bestFloor}.` : 'Tu equipo fue derrotado. Prepara tu equipo en Caja PC o Tienda y vuelve a intentarlo.'}</p>
      <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
        <button class="retro-btn sm" id="btnDefMenu" type="button">Menú</button>
        <button class="retro-btn sm" id="btnDefBuilder" type="button">Caja PC</button>
        <button class="retro-btn sm" id="btnDefShop" type="button">Tienda</button>
        <button class="retro-btn sm primary" id="btnDefRetry" type="button">Reintentar</button>
      </div>
    `;
    document.getElementById('btnDefMenu').addEventListener('click', () => {
      document.getElementById('modal-dynamic').classList.remove('open');
      this.showScreen('menu');
    });
    document.getElementById('btnDefBuilder').addEventListener('click', () => {
      document.getElementById('modal-dynamic').classList.remove('open');
      this.openBuilderScreen();
    });
    document.getElementById('btnDefShop').addEventListener('click', () => {
      document.getElementById('modal-dynamic').classList.remove('open');
      this.showScreen('menu');
      this.openShopModal();
    });
    document.getElementById('btnDefRetry').addEventListener('click', () => {
      document.getElementById('modal-dynamic').classList.remove('open');
      if (engine.mode === 'tower') this.startNewTowerRun();
      else if (engine.mode === 'story' && engine.storyStage) this.launchStoryStage(engine.storyStage);
      else this.launchQuickBattle(false);
    });
    document.getElementById('modal-dynamic').classList.add('open');
    this.checkPendingUpdate();
  }

  isBlockedVideo(video) {
    if (!video) return true;
    const id = String(video.id || '');
    const url = String(video.url || '');
    const title = String(video.title || '').toLowerCase();
    const blockedIds = YOUTUBE_CONFIG.blockedVideoIds || [];
    const blockedKeys = YOUTUBE_CONFIG.blockedTitleKeywords || [];
    if (blockedIds.some(b => id.includes(b) || url.includes(b))) return true;
    if (blockedKeys.some(k => title.includes(k))) return true;
    return false;
  }

  loadYouTubeCache() {
    try {
      const raw = localStorage.getItem('pokeclasics_yt_live_v1');
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.channelId === YOUTUBE_CONFIG.channelId) {
        if (Array.isArray(parsed.videos)) {
          parsed.videos = parsed.videos.filter(v => !this.isBlockedVideo(v));
        }
        return parsed;
      }
    } catch (e) {}
    return null;
  }

  initYouTubeLiveSync() {
    if (window.location.protocol !== 'http:' && window.location.protocol !== 'https:') return;
    this.fetchYouTubeLiveData();
    clearInterval(this.ytSyncTimer);
    this.ytSyncTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        this.fetchYouTubeLiveData();
      }
    }, 60000);
  }

  async fetchYouTubeLiveData() {
    const cid = YOUTUBE_CONFIG.channelId;
    if (!cid) return;

    let liveSubs = this.ytLiveData?.subscribers ?? YOUTUBE_CONFIG.subscribers;
    let liveHitos = { ...(this.ytLiveData?.hitos || {}) };
    let liveStream = this.ytLiveData?.liveStream ?? null;
    const collectedVideos = [];
    const seenIds = new Set();
    const pushUniqueVideo = (vid) => {
      if (!vid || this.isBlockedVideo(vid)) return;
      const key = String(vid.id || vid.url || vid.title);
      if (seenIds.has(key)) return;
      seenIds.add(key);
      collectedVideos.push(vid);
    };

    let updated = false;

    try {
      const [liveRes, videoRes, subsRes] = await Promise.allSettled([
        fetch(`./live/live.json?t=${Date.now()}`, { cache: 'no-store' }),
        fetch(`./live/video.json?t=${Date.now()}`, { cache: 'no-store' }),
        fetch(`./live/subs.json?t=${Date.now()}`, { cache: 'no-store' })
      ]);

      if (liveRes.status === 'fulfilled' && liveRes.value.ok) {
        const lData = await liveRes.value.json();
        if (lData && lData.live && lData.id) {
          liveStream = {
            id: String(lData.id),
            title: 'Directo en YouTube ahora',
            tag: 'EN DIRECTO',
            date: lData.at ? new Date(lData.at).toLocaleDateString('es-ES') : 'Ahora',
            url: `https://www.youtube.com/watch?v=${encodeURIComponent(String(lData.id))}`
          };
        } else {
          liveStream = null;
        }
        updated = true;
      }

      if (videoRes.status === 'fulfilled' && videoRes.value.ok) {
        const vData = await videoRes.value.json();
        if (vData && vData.id) {
          const d = vData.at ? new Date(vData.at) : null;
          pushUniqueVideo({
            id: String(vData.id),
            title: String(vData.title || 'Último vídeo del canal'),
            tag: 'Último vídeo',
            date: d && !Number.isNaN(d.getTime()) ? d.toLocaleDateString('es-ES') : '',
            url: `https://www.youtube.com/watch?v=${encodeURIComponent(String(vData.id))}`
          });
          updated = true;
        }
      }

      if (subsRes.status === 'fulfilled' && subsRes.value.ok) {
        const sData = await subsRes.value.json();
        if (typeof sData?.n === 'number' && Number.isFinite(sData.n)) {
          liveSubs = sData.n;
          updated = true;
        }
        if (sData?.hitos && typeof sData.hitos === 'object') {
          liveHitos = { ...liveHitos, ...sData.hitos };
          updated = true;
        }
      }
    } catch (e) {}

    try {
      const scRes = await fetch(`https://api.socialcounts.org/youtube-live-subscriber-count/${encodeURIComponent(cid)}`, {
        cache: 'no-store'
      });
      if (scRes.ok) {
        const scData = await scRes.json();
        const apiVal = scData?.counters?.api?.subscriberCount ?? scData?.counters?.estimation?.subscriberCount;
        if (typeof apiVal === 'number' && Number.isFinite(apiVal)) {
          liveSubs = apiVal;
          updated = true;
        }
      }
    } catch (e) {}

    try {
      const feedUrl = `https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(cid)}`;
      const rssRes = await fetch(`https://api.rss2json.com/v1/api.json?rss_url=${encodeURIComponent(feedUrl)}`);
      if (rssRes.ok) {
        const rssData = await rssRes.json();
        if (rssData?.status === 'ok' && Array.isArray(rssData.items) && rssData.items.length > 0) {
          rssData.items.forEach(item => {
            const vidMatch = String(item.link || '').match(/[?&]v=([A-Za-z0-9_-]{11})/);
            const vidId = vidMatch ? vidMatch[1] : String(item.guid || '').split(':').pop();
            const parsedDate = item.pubDate ? new Date(String(item.pubDate).replace(' ', 'T') + 'Z') : null;
            const dateLabel = parsedDate && !Number.isNaN(parsedDate.getTime())
              ? parsedDate.toLocaleDateString('es-ES')
              : String(item.pubDate || '').slice(0, 10);
            pushUniqueVideo({
              id: String(vidId || ''),
              title: String(item.title || 'Vídeo del canal'),
              tag: 'YouTube',
              date: dateLabel,
              url: String(item.link || YOUTUBE_CONFIG.channelUrl)
            });
          });
          updated = true;
        }
      }
    } catch (e) {}

    YOUTUBE_CONFIG.videos.forEach(pushUniqueVideo);

    if (updated) {
      this.ytLiveData = {
        channelId: cid,
        subscribers: liveSubs,
        hitos: liveHitos,
        liveStream,
        videos: collectedVideos.slice(0, 3),
        fetchedAt: Date.now()
      };
      try {
        localStorage.setItem('pokeclasics_yt_live_v1', JSON.stringify(this.ytLiveData));
      } catch (e) {}
      this.renderYouTubeWidget();
    }
  }

  renderYouTubeWidget() {
    const topLink = document.getElementById('ytChannelLinkTop');
    const bottomLink = document.getElementById('ytChannelLinkBottom');
    if (topLink) topLink.href = YOUTUBE_CONFIG.channelUrl;
    if (bottomLink) bottomLink.href = YOUTUBE_CONFIG.channelUrl;

    const rawVideos = (this.ytLiveData && Array.isArray(this.ytLiveData.videos) && this.ytLiveData.videos.length)
      ? this.ytLiveData.videos
      : YOUTUBE_CONFIG.videos;
    const filteredVideos = rawVideos.filter(v => !this.isBlockedVideo(v));
    const displayVideos = this.ytLiveData?.liveStream
      ? [this.ytLiveData.liveStream, ...filteredVideos].slice(0, 3)
      : (filteredVideos.length ? filteredVideos : YOUTUBE_CONFIG.videos);

    const subs = Number(
      this.ytLiveData && typeof this.ytLiveData.subscribers === 'number'
        ? this.ytLiveData.subscribers
        : (YOUTUBE_CONFIG.subscribers || 0)
    );

    const videosGrid = document.getElementById('ytVideosGrid');
    if (videosGrid) {
      videosGrid.innerHTML = '';
      displayVideos.slice(0, 1).forEach(video => {
        const card = document.createElement('a');
        card.className = 'yt-video-card';
        const safeUrl = String(video.url || '').startsWith('https://') ? video.url : YOUTUBE_CONFIG.channelUrl;
        card.href = safeUrl;
        card.target = '_blank';
        card.rel = 'noopener noreferrer';

        const thumbWrap = document.createElement('div');
        thumbWrap.className = 'yt-thumb-wrap';
        const fallbackDiv = document.createElement('div');
        fallbackDiv.className = 'yt-thumb-fallback';
        fallbackDiv.innerHTML = '<span>▶ YOUTUBE</span>';

        if (video.id) {
          const img = document.createElement('img');
          img.className = 'yt-thumb-img';
          img.alt = String(video.title || 'Vídeo YouTube');
          img.referrerPolicy = 'no-referrer';
          img.src = `https://i.ytimg.com/vi/${encodeURIComponent(String(video.id))}/hqdefault.jpg`;
          img.onerror = () => {
            img.style.display = 'none';
            fallbackDiv.style.display = 'flex';
          };
          thumbWrap.appendChild(img);
        } else {
          fallbackDiv.style.display = 'flex';
        }
        thumbWrap.appendChild(fallbackDiv);

        if (video.tag === 'EN DIRECTO') {
          const liveBadge = document.createElement('span');
          liveBadge.className = 'yt-live-badge';
          liveBadge.textContent = 'DIRECTO';
          thumbWrap.appendChild(liveBadge);
        }

        const wrap = document.createElement('div');
        wrap.style.minWidth = '0';
        wrap.style.flex = '1';

        const meta = document.createElement('div');
        meta.className = 'yt-video-meta';
        meta.textContent = `${video.tag || 'Último vídeo'}${video.date ? ` · ${video.date}` : ''}`;

        const title = document.createElement('div');
        title.className = 'yt-video-title';
        title.style.marginTop = '3px';
        title.textContent = String(video.title || 'Vídeo');

        const cta = document.createElement('span');
        cta.className = 'yt-video-cta';
        cta.textContent = 'Ver vídeo ▶';

        wrap.appendChild(meta);
        wrap.appendChild(title);
        wrap.appendChild(cta);

        card.appendChild(thumbWrap);
        card.appendChild(wrap);
        videosGrid.appendChild(card);
      });
    }

    const step = Number(YOUTUBE_CONFIG.stepSize || 10);
    const subsEl = document.getElementById('ytSubsCount');
    if (subsEl) subsEl.textContent = `${subs} Suscriptores (${YOUTUBE_CONFIG.channelHandle})`;

    const hitos = this.ytLiveData?.hitos || {};
    const nextGoal = YOUTUBE_CONFIG.milestones.find(m => subs < m.subs && !hitos[String(m.subs)]);
    const maxSubs = YOUTUBE_CONFIG.milestones[YOUTUBE_CONFIG.milestones.length - 1]?.subs || step;
    const prevThreshold = Math.floor(subs / step) * step;
    const pct = subs >= maxSubs ? 100 : Math.max(0, Math.min(100, ((subs - prevThreshold) / step) * 100));

    const barEl = document.getElementById('ytSubsProgressBar');
    if (barEl) barEl.style.width = `${pct}%`;

    const goalTextEl = document.getElementById('ytNextGoalText');
    if (goalTextEl) {
      goalTextEl.textContent = nextGoal
        ? `Próx. meta (${nextGoal.subs} subs, -${nextGoal.subs - subs}): ${nextGoal.reward}`
        : `¡Todas las metas desbloqueadas (${subs}/${maxSubs})!`;
      goalTextEl.title = goalTextEl.textContent;
    }

    const listEl = document.getElementById('ytMilestonesList');
    if (listEl) {
      listEl.innerHTML = '';
      YOUTUBE_CONFIG.milestones.forEach(m => {
        const reached = subs >= m.subs || Boolean(hitos[String(m.subs)]);
        const item = document.createElement('div');
        item.className = `yt-milestone-item ${reached ? 'unlocked' : ''}`;
        item.title = `${m.subs} Subs: ${m.reward}`;
        item.innerHTML = `
          <strong class="tabular-nums" style="color:${reached ? '#86efac' : 'var(--gba-gold)'};">${m.subs} Sub</strong>
          <span class="tabular-nums" style="font-weight:700; color:${reached ? '#fde047' : '#94a3b8'}; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:100%;">${reached ? m.code : 'Bloq.'}</span>
        `;
        listEl.appendChild(item);
      });
    }
  }

  startChristmasTimers() {
    const tick = () => {
      const now = new Date();
      const xmasEl = document.getElementById('christmasCountdown');
      const homeXmasEl = document.getElementById('homeChristmasCountdown');
      const titleEl = document.getElementById('christmasTitleLabel');
      const dailyEl = document.getElementById('adventDailyCountdown');
      const homeDailyEl = document.getElementById('homeAdventDailyClock');

      const isChristmasDay = now.getMonth() === 11 && now.getDate() === 25;
      if (isChristmasDay) {
        if (titleEl) titleEl.textContent = '25 de diciembre · Evento Especial';
        if (xmasEl) xmasEl.textContent = '¡FELIZ NAVIDAD!';
        if (homeXmasEl) homeXmasEl.textContent = '¡FELIZ NAVIDAD!';
      } else {
        let targetYear = now.getFullYear();
        let target = new Date(targetYear, 11, 25, 0, 0, 0);
        if (now > target) {
          target = new Date(targetYear + 1, 11, 25, 0, 0, 0);
        }
        const diff = Math.max(0, target.getTime() - now.getTime());
        const d = Math.floor(diff / 86400000);
        const h = Math.floor((diff % 86400000) / 3600000);
        const m = Math.floor((diff % 3600000) / 60000);
        const s = Math.floor((diff % 60000) / 1000);
        const clockFull = `${String(d).padStart(2, '0')}d ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
        if (titleEl) titleEl.textContent = `Cuenta atrás hasta Navidad (25 dic ${target.getFullYear()})`;
        if (xmasEl) xmasEl.textContent = clockFull;
        if (homeXmasEl) homeXmasEl.textContent = `Navidad en ${clockFull}`;
      }

      const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
      const diffDay = Math.max(0, nextMidnight.getTime() - now.getTime());
      const dh = Math.floor(diffDay / 3600000);
      const dm = Math.floor((diffDay % 3600000) / 60000);
      const ds = Math.floor((diffDay % 60000) / 1000);
      const dayClock = `${String(dh).padStart(2, '0')}:${String(dm).padStart(2, '0')}:${String(ds).padStart(2, '0')}`;

      if (dailyEl) dailyEl.textContent = dayClock;
      if (homeDailyEl) homeDailyEl.textContent = `Próx. en ${dayClock}`;

      const homeWeeklyEl = document.getElementById('homeWeeklyCountdown');
      if (homeWeeklyEl) {
        const dow = now.getDay() === 0 ? 7 : now.getDay();
        const daysLeft = 7 - dow;
        homeWeeklyEl.textContent = daysLeft > 0 ? `${daysLeft}d ${String(dh).padStart(2, '0')}h` : dayClock;
      }

      const rouletteCd = document.getElementById('rouletteFreeCountdown');
      if (rouletteCd) {
        rouletteCd.textContent = this.data.hasFreeDailySpin(now) ? 'Gratis: ¡LISTA HOY!' : `Gratis en ${dayClock}`;
      }
      const streakCd = document.getElementById('streakNextCountdown');
      if (streakCd) {
        streakCd.textContent = `Siguiente día en ${dayClock}`;
      }
      this.updateSpecialShopTimer(now.getTime());

      const dateKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
      if (this.lastAdventDateKey && this.lastAdventDateKey !== dateKey) {
        this.lastAdventDateKey = dateKey;
        this.data.checkAndUpdateLoginStreak(now);
        this.data.ensureMissionsSync(now);
        this.updateGlobalCounters();
        this.renderMainMenu();
        if (document.getElementById('screen-advent')?.classList.contains('active')) {
          this.renderAdventCalendar();
        }
        if (document.getElementById('screen-roulette')?.classList.contains('active')) {
          this.renderRouletteScreen();
        }
        if (document.getElementById('screen-streak')?.classList.contains('active')) {
          this.renderStreakScreen();
        }
      }
      this.lastAdventDateKey = dateKey;
    };

    tick();
    clearInterval(this.christmasTimer);
    this.christmasTimer = setInterval(tick, 1000);
  }

  updateSpecialShopTimer(nowMs = Date.now()) {
    const el = document.getElementById('specialShopRotationTimer');
    if (!el) return;
    const rem = Math.max(0, SPECIAL_SHOP_WINDOW_MS - (nowMs % SPECIAL_SHOP_WINDOW_MS));
    const h = Math.floor(rem / 3600000);
    const m = Math.floor((rem % 3600000) / 60000);
    const s = Math.floor((rem % 60000) / 1000);
    el.textContent = `Rotación en ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  openAdventScreen() {
    this.renderChristmasBoxes();
    this.renderAdventCalendar();
    this.showScreen('advent');
  }

  renderChristmasBoxes() {
    const grid = document.getElementById('christmasBoxesGrid');
    if (!grid) return;
    grid.innerHTML = '';
    const counts = this.data.meta.boxes || {};

    Object.values(BOX_TYPES).forEach(box => {
      const qty = counts[box.id] || 0;
      const card = document.createElement('div');
      card.className = `box-card tier-${box.id}`;
      card.innerHTML = `
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <strong style="color:var(--gba-gold);">${box.name}</strong>
            <span class="ver-tag tabular-nums">x${qty}</span>
          </div>
          <p style="font-size:0.82rem; color:#cbd5e1; margin-top:6px;">${box.desc}</p>
        </div>
        <button class="retro-btn sm ${qty > 0 ? 'confirm' : ''}" type="button" ${qty > 0 ? '' : 'disabled'}>
          ${qty > 0 ? 'Abrir Caja' : 'Sin cajas'}
        </button>
      `;
      card.querySelector('button').addEventListener('click', () => this.openSpecialBox(box.id));
      grid.appendChild(card);
    });
  }

  openSpecialBox(boxId) {
    const boxInfo = BOX_TYPES[boxId];
    if (!boxInfo || !this.data.consumeBox(boxId)) {
      this.sound.playCancel();
      return;
    }

    this.sound.playConfirm();
    this.updateGlobalCounters();
    this.renderChristmasBoxes();

    const titleEl = document.getElementById('boxOpenTitle');
    const bodyEl = document.getElementById('boxOpenBody');
    const doneBtn = document.getElementById('btnBoxOpenDone');
    titleEl.textContent = boxInfo.name;
    doneBtn.disabled = true;

    bodyEl.innerHTML = `
      <div class="box-stage-anim">
        <svg class="box-opening" width="76" height="76" viewBox="0 0 16 16" aria-hidden="true">
          <rect x="2" y="4" width="12" height="9" fill="#9e1c1c" stroke="#f4f1e6" stroke-width="1"/>
          <rect x="2" y="7" width="12" height="2" fill="#e6b800"/>
          <rect x="7" y="4" width="2" height="9" fill="#e6b800"/>
          <rect x="6" y="6" width="4" height="3" fill="#fffbeb"/>
        </svg>
        <p style="font-size:1.05rem; font-weight:700; color:var(--gba-gold);">Abriendo ${boxInfo.name}...</p>
      </div>
    `;
    this.openModal('modal-box-open');

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const waitMs = reducedMotion ? 100 : 850;

    clearTimeout(this.boxAnimTimer);
    this.boxAnimTimer = setTimeout(() => {
      const reward = this.rollBoxReward(boxId);
      doneBtn.disabled = false;
      if (reward.isShiny) this.sound.playShiny();
      else this.sound.playVictory();

      bodyEl.innerHTML = `
        <div class="box-stage-anim">
          ${reward.speciesId ? `<img id="boxRewardPortrait" class="portrait-mini" style="width:68px; height:68px;" alt="Premio" referrerpolicy="no-referrer" />` : ''}
          <strong style="font-size:1.2rem; color:#86efac;">${reward.title}</strong>
          <p style="font-size:0.94rem; color:#f4f1e6;">${reward.detail}</p>
        </div>
      `;
      if (reward.speciesId) {
        this.bindPortraitWithFallback(document.getElementById('boxRewardPortrait'), reward.speciesId, reward.isShiny);
      }
      this.checkAchievements(true);
      this.updateGlobalCounters();
      this.renderMainMenu();
      this.renderChristmasBoxes();
    }, waitMs);
  }

  rollBoxReward(boxId) {
    const roll = Math.random();
    const shinyBoost = this.data.meta.activeMods.shinyLuck ? 0.5 : 0;

    if (boxId === 'snow') {
      if (roll < 0.4) {
        const coins = 150 + Math.floor(Math.random() * 201);
        this.data.addCoins(coins);
        return { title: `+${coins} Monedas`, detail: 'Recompensa invernal directa para la Tienda.', speciesId: null, isShiny: false };
      }
      if (roll < 0.75) {
        const bagOpts = [
          { id: 'greatball', qty: 3, title: 'Super Ball x3', detail: '3 Super Balls añadidas a tu mochila.' },
          { id: 'rarecandy', qty: 2, title: 'Caramelo Raro x2', detail: '2 Caramelos Raros añadidos para Caja PC.' },
          { id: 'hyperpotion', qty: 3, title: 'Hiperpoción x3', detail: '3 Hiperpociones añadidas a tu mochila.' }
        ];
        const picked = bagOpts[Math.floor(Math.random() * bagOpts.length)];
        this.data.addBagItem(picked.id, picked.qty);
        return { title: picked.title, detail: picked.detail, speciesId: null, isShiny: false };
      }
      const winterPool = [215, 131, 473, 461, 137];
      const spId = winterPool[Math.floor(Math.random() * winterPool.length)];
      const sp = this.data.getPokemonById(spId);
      const isShiny = Math.random() < Math.max(0.25, shinyBoost);
      const lv = 30 + Math.floor(Math.random() * 11);
      const dest = this.data.grantPokemon(this.data.buildMember(spId, lv, { shiny: isShiny, item: 'leftovers' }));
      return {
        title: `${isShiny ? '[SHINY] ' : ''}${sp.name} Nv.${lv}`,
        detail: `Enviado a ${dest === 'team' ? 'tu Equipo' : 'Reserva PC'} con Restos.`,
        speciesId: spId,
        isShiny
      };
    }

    if (boxId === 'gold') {
      if (roll < 0.35) {
        const coins = 400 + Math.floor(Math.random() * 401);
        this.data.addCoins(coins);
        return { title: `+${coins} Monedas`, detail: 'Tesoro dorado añadido a tu cuenta.', speciesId: null, isShiny: false };
      }
      if (roll < 0.7) {
        const brokenKeys = ['brokencharm', 'vampireclaw', 'infinitescarf', 'chaosorb', 'goldberry'];
        const locked = brokenKeys.filter(k => !this.data.meta.unlockedItems.includes(k));
        if (locked.length > 0) {
          const itemId = locked[Math.floor(Math.random() * locked.length)];
          this.data.unlockItem(itemId);
          const item = ITEMS_DB[itemId];
          return { title: `Objeto Roto: ${item.name}`, detail: `${item.desc} Desbloqueado para Caja PC.`, speciesId: null, isShiny: false };
        }
        this.data.addBagItem('shinycapsule', 2);
        this.data.addBagItem('rarecandy', 3);
        return { title: 'Pack Dorado', detail: '+2 Cápsulas Shiny y +3 Caramelos Raros añadidos.', speciesId: null, isShiny: false };
      }
      const goldPool = [131, 149, 248, 373, 376, 445, 461, 473];
      const spId = goldPool[Math.floor(Math.random() * goldPool.length)];
      const sp = this.data.getPokemonById(spId);
      const isShiny = Math.random() < Math.max(0.45, shinyBoost);
      const lv = 45 + Math.floor(Math.random() * 6);
      const dest = this.data.grantPokemon(this.data.buildMember(spId, lv, { shiny: isShiny, item: 'lifeorb' }));
      return {
        title: `${isShiny ? '[SHINY] ' : ''}${sp.name} Nv.${lv}`,
        detail: `Enviado a ${dest === 'team' ? 'tu Equipo' : 'Reserva PC'} con Vidasfera.`,
        speciesId: spId,
        isShiny
      };
    }

    if (roll < 0.3) {
      const coins = 700 + Math.floor(Math.random() * 801);
      this.data.addCoins(coins);
      return { title: `+${coins} Monedas`, detail: 'Gran cofre festivo de monedas.', speciesId: null, isShiny: false };
    }
    if (roll < 0.62) {
      const modKeys = ['uncappedBoosts', 'comboMode', 'doubleTap', 'shinyLuck'];
      const lockedMods = modKeys.filter(k => !this.data.meta.unlockedMods[k]);
      if (lockedMods.length > 0) {
        const pickedMod = lockedMods[Math.floor(Math.random() * lockedMods.length)];
        this.data.unlockMod(pickedMod, true);
        const modNames = {
          uncappedBoosts: 'Sin Tope de Stats',
          comboMode: 'Cadena Combo',
          doubleTap: 'Doble Golpe',
          shinyLuck: 'Imán Shiny (50%)'
        };
        return { title: `Mejora Rota: ${modNames[pickedMod]}`, detail: 'Desbloqueada y activada en Caja PC.', speciesId: null, isShiny: false };
      }
      this.data.addCoins(1200);
      this.data.addBagItem('masterball', 1);
      return { title: 'Tesoro Legendario', detail: '+1200 Monedas y +1 Master Ball añadida.', speciesId: null, isShiny: false };
    }

    const legendPool = [144, 150, 149, 248, 445, 635];
    const spId = legendPool[Math.floor(Math.random() * legendPool.length)];
    const sp = this.data.getPokemonById(spId);
    const isShiny = Math.random() < Math.max(0.65, shinyBoost);
    const dest = this.data.grantPokemon(this.data.buildMember(spId, 55, { shiny: isShiny, item: 'goldberry' }));
    return {
      title: `${isShiny ? '[SHINY] ' : ''}${sp.name} Nv.55`,
      detail: `Enviado a ${dest === 'team' ? 'tu Equipo' : 'Reserva PC'} con Baya Dorada.`,
      speciesId: spId,
      isShiny
    };
  }

  renderAdventCalendar() {
    const grid = document.getElementById('adventCalendarGrid');
    const statusEl = document.getElementById('adventDateStatus');
    if (!grid) return;

    const now = new Date();
    const isDec = now.getMonth() === 11;
    const unlockedUpTo = isDec ? Math.min(25, now.getDate()) : 0;
    const claimedSet = new Set(this.data.meta.adventClaimed || []);

    if (statusEl) {
      statusEl.textContent = isDec
        ? `Hoy: ${now.getDate()} de diciembre · Días abiertos: 1 al ${unlockedUpTo}`
        : 'El Adviento oficial se desbloquea del 1 al 25 de diciembre.';
    }

    grid.innerHTML = '';
    ADVENT_DAYS.forEach(entry => {
      const isClaimed = claimedSet.has(entry.day);
      const isAvailable = isDec && entry.day <= unlockedUpTo && !isClaimed;
      const card = document.createElement('div');
      card.className = `advent-day ${isClaimed ? 'claimed' : (isAvailable ? 'available' : 'locked')}`;

      let btnText = `Día ${entry.day} dic.`;
      if (isClaimed) btnText = 'Reclamado';
      else if (isAvailable) btnText = 'Abrir Regalo';

      card.innerHTML = `
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <strong class="tabular-nums" style="color:var(--gba-gold);">Día ${entry.day}</strong>
            <span style="font-size:0.74rem; color:${isClaimed ? '#86efac' : (isAvailable ? '#fde047' : '#94a3b8')};">
              ${isClaimed ? 'OK' : (isAvailable ? 'LISTO' : 'BLOQ')}
            </span>
          </div>
          <div style="font-size:0.86rem; font-weight:700; margin-top:4px;">${entry.title}</div>
          <p style="font-size:0.76rem; color:#cbd5e1; margin-top:3px;">${entry.desc}</p>
        </div>
        <button class="retro-btn sm ${isAvailable ? 'confirm' : ''}" type="button" ${isAvailable ? '' : 'disabled'}>${btnText}</button>
      `;

      const btn = card.querySelector('button');
      if (isAvailable) {
        btn.addEventListener('click', () => this.claimAdventDay(entry.day));
      }
      grid.appendChild(card);
    });
  }

  claimAdventDay(day) {
    const now = new Date();
    if (now.getMonth() !== 11 || day > Math.min(25, now.getDate())) return;
    if (!Array.isArray(this.data.meta.adventClaimed)) this.data.meta.adventClaimed = [];
    if (this.data.meta.adventClaimed.includes(day)) return;

    const entry = ADVENT_DAYS.find(d => d.day === day);
    if (!entry) return;

    entry.grant(this.data);
    this.data.meta.adventClaimed.push(day);
    this.data.saveMeta();
    this.sound.playVictory();
    this.showToast(`ADVIENTO · DÍA ${day}`, entry.desc);
    this.checkAchievements(true);
    this.updateGlobalCounters();
    this.renderMainMenu();
    this.renderChristmasBoxes();
    this.renderAdventCalendar();
  }

  openRiddlesModal() {
    const list = document.getElementById('riddlesList');
    const prog = document.getElementById('riddlesProgressLabel');
    if (!list) return;

    const foundSet = new Set(this.data.meta.secretsFound || []);
    if (prog) prog.textContent = `${foundSet.size}/${RIDDLES_DB.length}`;
    list.innerHTML = '';

    RIDDLES_DB.forEach((r, idx) => {
      const solved = foundSet.has(r.code);
      const card = document.createElement('div');
      card.className = `riddle-card ${solved ? 'solved' : ''}`;
      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <strong style="color:var(--gba-gold);">#${idx + 1} · ${r.title}</strong>
          <span style="font-size:0.8rem; font-weight:700; color:${solved ? '#86efac' : '#fde047'};">
            ${solved ? `Resuelto (${r.code})` : 'Sin resolver'}
          </span>
        </div>
        <p style="font-size:0.88rem; color:#f4f1e6;">${r.riddle}</p>
        <p style="font-size:0.78rem; color:#93c5fd;">${r.hintLocation}</p>
      `;
      list.appendChild(card);
    });

    this.openModal('modal-riddles');
  }

  handleHashRoute() {
    const hash = window.location.hash || '';
    const roomMatch = hash.match(/^#sala=([A-Za-z0-9-]*)$/i);
    if (roomMatch) {
      const code = this.p2p.normalizeRoomCode(roomMatch[1]);
      this.openMultiplayerScreen();
      const inp = document.getElementById('mpJoinCodeInput');
      if (inp && code) inp.value = code;
      if (history.replaceState) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
      return;
    }

    if (hash !== '#ruta-perdida') return;
    document.getElementById('dynamicModalTitle').textContent = 'Error 404 — Ruta Perdida';
    document.getElementById('dynamicModalBody').innerHTML = `
      <div class="gba-window" style="padding:12px;">
        <p style="font-weight:700;">¡Has encontrado la ruta oculta fuera del mapa!</p>
        <p style="margin-top:6px;">Registro del cartucho recuperado: usa el código secreto <strong>RUTA404</strong> en Ajustes -&gt; Códigos.</p>
      </div>
      <div style="display:flex; justify-content:flex-end; gap:8px;">
        <button class="retro-btn sm confirm" id="btnHashToCodes" type="button">Ir a Códigos</button>
      </div>
    `;
    document.getElementById('btnHashToCodes').addEventListener('click', () => {
      document.getElementById('modal-dynamic').classList.remove('open');
      this.renderSettingsMeta();
      this.openModal('modal-settings');
      document.getElementById('inputPromoCode').focus();
    });
    document.getElementById('modal-dynamic').classList.add('open');
    if (history.replaceState) {
      history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  }

  ensureMeadowLoopState() {
    const canvas = document.getElementById('meadowBgCanvas');
    if (!canvas) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const animated = this.data.settings.fxEnabled !== false && !reduced;

    const w = 320;
    const h = 180;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }

    const drawFrame = (phase = 0) => {
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#1d562b';
      ctx.fillRect(0, 0, w, h);

      for (let gy = 0; gy < h; gy += 16) {
        for (let gx = 0; gx < w; gx += 16) {
          const check = ((gx >> 4) + (gy >> 4)) % 2 === 0;
          ctx.fillStyle = check ? '#216131' : '#1b5128';
          ctx.fillRect(gx, gy, 16, 16);
        }
      }

      // Sunny Mystery Dungeon clearing patch
      ctx.fillStyle = 'rgba(74, 222, 128, 0.14)';
      ctx.fillRect(54, 34, 212, 112);
      ctx.fillStyle = 'rgba(134, 239, 172, 0.12)';
      ctx.fillRect(88, 48, 144, 84);

      // Earth path cutting across lower third
      ctx.fillStyle = '#755837';
      ctx.fillRect(0, 124, w, 24);
      ctx.fillStyle = '#8b6a44';
      ctx.fillRect(0, 128, w, 16);
      for (let px = 8; px < w; px += 22) {
        ctx.fillStyle = '#5c4327';
        ctx.fillRect(px, 130 + (px % 5), 4, 2);
        ctx.fillStyle = '#a38259';
        ctx.fillRect(px + 9, 135 - (px % 3), 3, 2);
      }

      // Top & bottom lush pixel forest canopy edge
      for (let tx = -4; tx < w; tx += 18) {
        ctx.fillStyle = '#11381b';
        ctx.fillRect(tx, 0, 20, 14);
        ctx.fillStyle = '#164724';
        ctx.fillRect(tx + 2, 10, 14, 7);
        ctx.fillStyle = '#11381b';
        ctx.fillRect(tx, h - 10, 20, 10);
      }

      // Swaying pixel tall grass tufts & flowers
      const sway = Math.round(Math.sin(phase * 0.08));
      for (let i = 0; i < 42; i++) {
        const bx = (i * 53 + 17) % (w - 16) + 8;
        const by = (i * 37 + 23) % (h - 32) + 18;
        if (by >= 120 && by <= 150) continue;
        ctx.fillStyle = '#13401f';
        ctx.fillRect(bx, by + 3, 6, 2);
        ctx.fillStyle = '#3ca851';
        ctx.fillRect(bx + sway, by, 2, 3);
        ctx.fillRect(bx + 3 + sway, by + 1, 2, 2);
        if (i % 5 === 0) {
          ctx.fillStyle = i % 10 === 0 ? '#fde047' : '#f87171';
          ctx.fillRect(bx + 1 + sway, by - 1, 2, 2);
        } else if (i % 7 === 0) {
          ctx.fillStyle = '#93c5fd';
          ctx.fillRect(bx + 2, by, 2, 2);
        }
      }

      // Gentle firefly / sunlit motes
      if (animated) {
        for (let m = 0; m < 10; m++) {
          const mx = (m * 71 + Math.round(phase * 0.35 + m * 12)) % w;
          const my = (m * 43 + Math.round(Math.sin(phase * 0.05 + m) * 6)) % h;
          ctx.fillStyle = m % 2 === 0 ? 'rgba(254, 240, 138, 0.5)' : 'rgba(187, 247, 208, 0.4)';
          ctx.fillRect(mx, my, 2, 2);
        }
      }
    };

    if (!animated) {
      if (this.meadowRafId) {
        cancelAnimationFrame(this.meadowRafId);
        this.meadowRafId = null;
      }
      drawFrame(0);
      return;
    }

    if (!this.meadowRafId) {
      let lastTick = 0;
      const loop = (now) => {
        if (this.data.settings.fxEnabled === false || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          this.meadowRafId = null;
          drawFrame(0);
          return;
        }
        if (!document.hidden && now - lastTick >= 110) {
          lastTick = now;
          this.meadowPhase += 1;
          drawFrame(this.meadowPhase);
        }
        this.meadowRafId = requestAnimationFrame(loop);
      };
      drawFrame(this.meadowPhase);
      this.meadowRafId = requestAnimationFrame(loop);
    }
  }

  ensureSnowLoopState() {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const enabled = this.data.settings.snowEnabled !== false && !reduced;
    if (!enabled) {
      if (this.snowRafId) {
        cancelAnimationFrame(this.snowRafId);
        this.snowRafId = null;
      }
      const canvas = document.getElementById('snowCanvas');
      if (canvas) canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height);
      return;
    }
    if (!this.snowRafId) {
      this.startSnowLoop();
    }
  }

  startSnowLoop() {
    const canvas = document.getElementById('snowCanvas');
    if (!canvas || this.snowRafId) return;
    const ctx = canvas.getContext('2d');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (this.data.settings.snowEnabled === false || reduced) return;

    const initFlakes = (w, h) => {
      this.snowFlakes = [];
      for (let i = 0; i < 42; i++) {
        this.snowFlakes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          vx: -0.35 + Math.random() * 0.7,
          vy: 0.55 + Math.random() * 1.15,
          size: Math.random() < 0.35 ? 3 : 2
        });
      }
    };

    const step = () => {
      if (this.data.settings.snowEnabled === false || reduced) {
        this.snowRafId = null;
        return;
      }
      if (!document.hidden) {
        if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
          canvas.width = window.innerWidth;
          canvas.height = window.innerHeight;
          initFlakes(canvas.width, canvas.height);
        }
        if (this.snowFlakes.length === 0) initFlakes(canvas.width, canvas.height);

        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.fillStyle = 'rgba(244, 241, 230, 0.55)';
        for (const f of this.snowFlakes) {
          f.x += f.vx;
          f.y += f.vy;
          if (f.y > canvas.height) {
            f.y = -4;
            f.x = Math.random() * canvas.width;
          }
          if (f.x > canvas.width) f.x = 0;
          if (f.x < 0) f.x = canvas.width;
          ctx.fillRect(Math.round(f.x), Math.round(f.y), f.size, f.size);
        }
      }
      this.snowRafId = requestAnimationFrame(step);
    };
    this.snowRafId = requestAnimationFrame(step);
  }

  /* ================= MULTIJUGADOR ONLINE 1V1 & COOP 2V2 P2P ================= */

  loadTrainerName() {
    try {
      const saved = localStorage.getItem('pokeclasics_trainer_v1');
      if (saved && saved.trim()) return saved.trim().slice(0, 14);
    } catch (e) {}
    return 'Entrenador';
  }

  saveTrainerName(name) {
    const clean = String(name || '').trim().slice(0, 14) || 'Entrenador';
    this.mpTrainerName = clean;
    try { localStorage.setItem('pokeclasics_trainer_v1', clean); } catch (e) {}
    const hTrainer = document.getElementById('headerTrainerName');
    if (hTrainer) hTrainer.textContent = clean;
    return clean;
  }

  ensureNoActiveP2PRoom() {
    if (this.p2p && this.p2p.status !== 'idle') {
      this.p2p.leaveRoom('El jugador inició un modo local.');
      this.resetMpLobbyState(false);
    }
  }

  resetMpLobbyState(keepRole = false) {
    this.mpGuestReady = false;
    this.mpRemotePeer = null;
    this.mpPlaybackQueue = [];
    this.mpPlayingBundle = false;
    this.mpLastSeqProcessed = 0;
    this.mpBattleResultShown = false;
    if (!keepRole) {
      this.mpConfig = { mode: '1v1', format: 3, level: '50', arena: 'stadium', brokenRules: false };
    }
  }

  syncIceFieldsFromStorage() {
    const cfg = loadIceConfig();
    const uEl = document.getElementById('mpIceTurnUrls');
    const usrEl = document.getElementById('mpIceTurnUser');
    const credEl = document.getElementById('mpIceTurnCred');
    if (uEl) uEl.value = cfg.urls || '';
    if (usrEl) usrEl.value = cfg.username || '';
    if (credEl) credEl.value = cfg.credential || '';
  }

  initMultiplayerEvents() {
    const nameInput = document.getElementById('mpTrainerName');
    if (nameInput) {
      nameInput.value = this.mpTrainerName;
      nameInput.addEventListener('input', (e) => {
        this.saveTrainerName(e.target.value);
        if (this.p2p.status === 'connected') this.sendMpTeamHandshake();
      });
    }

    document.getElementById('btnBackFromMp').addEventListener('click', () => {
      this.sound.playCancel();
      if (this.p2p.status !== 'idle') this.leaveMultiplayerRoom(true);
      else this.showScreen('menu');
    });
    document.getElementById('btnMpTypeChart').addEventListener('click', () => {
      this.sound.playClick();
      this.openTypeChartModal();
    });

    document.getElementById('btnMpCreateHost').addEventListener('click', () => {
      this.sound.playClick();
      this.openHostWarningModal();
    });

    const joinInp = document.getElementById('mpJoinCodeInput');
    document.getElementById('btnMpJoinGuest').addEventListener('click', () => this.joinGuestRoomFromInput());
    joinInp.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this.joinGuestRoomFromInput();
      }
    });

    document.getElementById('btnMpCopyCode').addEventListener('click', () => {
      this.sound.playClick();
      this.copyTextWithFeedback(this.p2p.roomCode, `Código ${this.p2p.roomCode} copiado.`);
    });
    document.getElementById('btnMpCopyLink').addEventListener('click', () => {
      this.sound.playClick();
      const base = `${window.location.origin}${window.location.pathname}`;
      const invite = `${base}#sala=${this.p2p.roomCode}`;
      this.copyTextWithFeedback(invite, 'Enlace de invitación copiado.');
    });
    const btnRecon = document.getElementById('btnMpReconnect');
    if (btnRecon) {
      btnRecon.addEventListener('click', () => {
        this.sound.playConfirm();
        this.p2p.forceReconnect();
      });
    }
    document.getElementById('btnMpLeaveRoom').addEventListener('click', () => {
      this.sound.playCancel();
      this.leaveMultiplayerRoom(false);
    });

    // Manual Direct WebRTC SDP fallback
    const btnToggleManual = document.getElementById('btnMpToggleManual');
    const manualPanel = document.getElementById('mpManualPanel');
    if (btnToggleManual && manualPanel) {
      btnToggleManual.addEventListener('click', () => {
        this.sound.playClick();
        const open = manualPanel.style.display !== 'none';
        manualPanel.style.display = open ? 'none' : 'flex';
        btnToggleManual.setAttribute('aria-expanded', open ? 'false' : 'true');
        btnToggleManual.textContent = open ? 'Abrir SDP' : 'Ocultar SDP';
      });
    }
    const btnManualHost = document.getElementById('btnMpManualHost');
    const outOffer = document.getElementById('mpManualOfferOut');
    const btnCopyOffer = document.getElementById('btnMpCopyManualOffer');
    const answerWrap = document.getElementById('mpManualAnswerWrap');
    if (btnManualHost) {
      btnManualHost.addEventListener('click', async () => {
        this.sound.playConfirm();
        btnManualHost.disabled = true;
        try {
          this.resetMpLobbyState(true);
          this.mpConfig = this.readMpConfigFromInputs();
          const token = await this.p2p.createManualOffer();
          if (outOffer) {
            outOffer.style.display = 'block';
            outOffer.value = token;
          }
          if (btnCopyOffer) btnCopyOffer.style.display = 'inline-flex';
          if (answerWrap) answerWrap.style.display = 'block';
          this.renderMultiplayerScreen();
        } catch (err) {
          this.showToast('SDP ERROR', err?.message || 'No se pudo generar la oferta.');
        } finally {
          btnManualHost.disabled = false;
        }
      });
    }
    if (btnCopyOffer && outOffer) {
      btnCopyOffer.addEventListener('click', () => {
        this.sound.playClick();
        this.copyTextWithFeedback(outOffer.value, 'Oferta SDP copiada. Envíasela al Invitado.');
      });
    }

    const btnAcceptOffer = document.getElementById('btnMpManualAcceptOffer');
    const inOffer = document.getElementById('mpManualJoinInput');
    const outAnswer = document.getElementById('mpManualAnswerOut');
    const btnCopyAnswer = document.getElementById('btnMpCopyManualAnswer');
    if (btnAcceptOffer) {
      btnAcceptOffer.addEventListener('click', async () => {
        const rawToken = inOffer?.value?.trim() || '';
        if (!rawToken) {
          this.sound.playCancel();
          this.showToast('TOKEN VACÍO', 'Pega primero el token de oferta PC1:... del Host.');
          return;
        }
        this.sound.playConfirm();
        btnAcceptOffer.disabled = true;
        try {
          this.resetMpLobbyState(false);
          const ansToken = await this.p2p.acceptManualOfferAndCreateAnswer(rawToken);
          if (outAnswer) {
            outAnswer.style.display = 'block';
            outAnswer.value = ansToken;
          }
          if (btnCopyAnswer) btnCopyAnswer.style.display = 'inline-flex';
        } catch (err) {
          this.sound.playCancel();
          this.showToast('SDP ERROR', err?.message || 'Token de oferta no válido.');
        } finally {
          btnAcceptOffer.disabled = false;
        }
      });
    }
    if (btnCopyAnswer && outAnswer) {
      btnCopyAnswer.addEventListener('click', () => {
        this.sound.playClick();
        this.copyTextWithFeedback(outAnswer.value, 'Respuesta SDP copiada. Envíasela al Host.');
      });
    }

    const btnApplyAnswer = document.getElementById('btnMpApplyManualAnswer');
    const inAnswer = document.getElementById('mpManualAnswerInput');
    if (btnApplyAnswer) {
      btnApplyAnswer.addEventListener('click', async () => {
        const ans = inAnswer?.value?.trim() || '';
        if (!ans) {
          this.sound.playCancel();
          this.showToast('TOKEN VACÍO', 'Pega el token de respuesta PC1:... del Invitado.');
          return;
        }
        this.sound.playConfirm();
        btnApplyAnswer.disabled = true;
        try {
          await this.p2p.acceptManualAnswer(ans);
        } catch (err) {
          this.sound.playCancel();
          this.showToast('SDP ERROR', err?.message || 'No se pudo completar el enlace.');
        } finally {
          btnApplyAnswer.disabled = false;
        }
      });
    }

    // ICE / TURN custom relay settings
    this.syncIceFieldsFromStorage();
    const iceToggleBtn = document.getElementById('mpIceToggleBtn');
    const icePanel = document.getElementById('mpIcePanel');
    const iceFb = document.getElementById('mpIceFeedback');
    if (iceToggleBtn && icePanel) {
      iceToggleBtn.addEventListener('click', () => {
        this.sound.playClick();
        const open = icePanel.style.display !== 'none';
        icePanel.style.display = open ? 'none' : 'flex';
        iceToggleBtn.setAttribute('aria-expanded', open ? 'false' : 'true');
        iceToggleBtn.textContent = open ? 'Configurar NAT' : 'Ocultar NAT';
      });
    }
    const btnSaveIce = document.getElementById('btnMpSaveIce');
    if (btnSaveIce) {
      btnSaveIce.addEventListener('click', () => {
        this.sound.playConfirm();
        const saved = saveIceConfig({
          urls: document.getElementById('mpIceTurnUrls')?.value || '',
          username: document.getElementById('mpIceTurnUser')?.value || '',
          credential: document.getElementById('mpIceTurnCred')?.value || ''
        });
        if (iceFb) iceFb.textContent = saved.urls ? 'TURN personalizado guardado en este navegador.' : 'Solo STUN públicos activos.';
        this.handleP2PStatus({ status: this.p2p.status, text: this.p2p.statusText, rttMs: this.p2p.rttMs });
      });
    }
    const btnResetIce = document.getElementById('btnMpResetIce');
    if (btnResetIce) {
      btnResetIce.addEventListener('click', () => {
        this.sound.playClick();
        resetIceConfig();
        this.syncIceFieldsFromStorage();
        if (iceFb) iceFb.textContent = 'Restaurado a servidores STUN públicos.';
        this.handleP2PStatus({ status: this.p2p.status, text: this.p2p.statusText, rttMs: this.p2p.rttMs });
      });
    }

    const onHostConfigChange = () => {
      if (this.p2p.role === 'guest' && this.p2p.status !== 'idle') return;
      this.mpConfig = this.readMpConfigFromInputs();
      this.mpGuestReady = false;
      if (this.mpRemotePeer) this.mpRemotePeer.ready = false;
      this.renderMultiplayerScreen();
      if (this.p2p.status === 'connected') {
        this.p2p.send({ type: 'p2p_room_config', config: this.mpConfig });
        this.sendMpTeamHandshake();
      }
    };
    ['mpOptMode', 'mpOptFormat', 'mpOptLevel', 'mpOptArena', 'mpOptBroken'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('change', onHostConfigChange);
    });

    document.getElementById('btnMpRandomTeam').addEventListener('click', () => {
      this.sound.playConfirm();
      const count = this.mpConfig.mode === 'coop' ? 2 : (this.mpConfig.format || 3);
      this.randomizePlayerTeam(count);
      this.renderMultiplayerScreen();
      if (this.p2p.status === 'connected') this.sendMpTeamHandshake();
    });
    document.getElementById('btnMpEditTeam').addEventListener('click', () => {
      this.sound.playClick();
      this.builderReturnScreen = 'multiplayer';
      this.openBuilderScreen();
    });
    document.getElementById('btnMpGuestReady').addEventListener('click', () => {
      this.sound.playConfirm();
      this.mpGuestReady = !this.mpGuestReady;
      this.renderMultiplayerScreen();
      this.p2p.send({ type: 'p2p_ready', ready: this.mpGuestReady });
    });
    document.getElementById('btnMpStartBattle').addEventListener('click', () => {
      this.startMpHostBattle();
    });
  }

  readMpConfigFromInputs() {
    const mode = document.getElementById('mpOptMode')?.value === 'coop' ? 'coop' : '1v1';
    const rawFmt = Number(document.getElementById('mpOptFormat')?.value || 3);
    return {
      mode,
      format: mode === 'coop' ? 2 : rawFmt,
      level: document.getElementById('mpOptLevel')?.value || '50',
      arena: document.getElementById('mpOptArena')?.value || 'stadium',
      brokenRules: document.getElementById('mpOptBroken')?.value === '1'
    };
  }

  copyTextWithFeedback(text, okMsg) {
    const fb = document.getElementById('mpCopyFeedback');
    const done = () => {
      if (fb) fb.textContent = okMsg;
      this.showToast('COPIADO', okMsg);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(() => this.fallbackCopyText(text, done));
    } else {
      this.fallbackCopyText(text, done);
    }
  }

  fallbackCopyText(text, onDone) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
    if (onDone) onDone();
  }

  openMultiplayerScreen() {
    if (this.isMaintenanceModeActiveForUser()) {
      this.sound.playCancel();
      this.showToast('MANTENIMIENTO ACTIVO', 'Los servidores online están en mantenimiento.');
      this.applyLiveConfigUI();
      return;
    }
    if (this.data.playerTeam.length === 0) {
      this.randomizePlayerTeam(this.mpConfig.mode === 'coop' ? 2 : (this.mpConfig.format || 3));
    }
    this.syncIceFieldsFromStorage();
    this.renderMultiplayerScreen();
    this.showScreen('multiplayer');
  }

  openHostWarningModal() {
    document.getElementById('dynamicModalTitle').textContent = 'Aviso antes de Crear Sala (Host)';
    document.getElementById('dynamicModalBody').innerHTML = `
      <div class="gba-window" style="padding:12px;">
        <p style="font-weight:700; color:#9e1c1c;">Recomendación importante para partidas P2P (1v1 o Coop 2v2):</p>
        <p style="margin-top:6px;">Es recomendable que cree la sala como <strong>Host</strong> el jugador con el <strong>ordenador más potente</strong> y la <strong>conexión más estable</strong>.</p>
        <p style="margin-top:6px; font-size:0.9rem;">El navegador del Host valida todos los turnos, calcula el daño, climas y mantiene sincronizada la partida por WebRTC con reconexión automática.</p>
      </div>
      <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
        <button class="retro-btn sm" id="btnCancelCreateHost" type="button">Cancelar</button>
        <button class="retro-btn sm confirm" id="btnConfirmCreateHost" type="button">Confirmar y Crear Sala</button>
      </div>
    `;
    document.getElementById('btnCancelCreateHost').addEventListener('click', () => {
      this.sound.playCancel();
      document.getElementById('modal-dynamic').classList.remove('open');
    });
    document.getElementById('btnConfirmCreateHost').addEventListener('click', async () => {
      this.sound.playConfirm();
      document.getElementById('modal-dynamic').classList.remove('open');
      await this.createHostRoomAction();
    });
    document.getElementById('modal-dynamic').classList.add('open');
  }

  async createHostRoomAction() {
    if (this.isMaintenanceModeActiveForUser()) {
      this.sound.playCancel();
      this.showToast('MANTENIMIENTO ACTIVO', 'Los servidores están cerrados por mantenimiento.');
      this.applyLiveConfigUI();
      return;
    }
    const createBtn = document.getElementById('btnMpCreateHost');
    const joinBtn = document.getElementById('btnMpJoinGuest');
    if (createBtn) createBtn.disabled = true;
    if (joinBtn) joinBtn.disabled = true;
    this.resetMpLobbyState(true);
    this.mpConfig = this.readMpConfigFromInputs();
    const fb = document.getElementById('mpCopyFeedback');
    if (fb) fb.textContent = '';

    try {
      await this.p2p.createHostRoom();
    } catch (err) {
      this.showToast('ERROR P2P', err?.message || 'No se pudo crear la sala.');
    } finally {
      if (createBtn) createBtn.disabled = false;
      if (joinBtn) joinBtn.disabled = false;
      this.renderMultiplayerScreen();
    }
  }

  async joinGuestRoomFromInput() {
    if (this.isMaintenanceModeActiveForUser()) {
      this.sound.playCancel();
      this.showToast('MANTENIMIENTO ACTIVO', 'Los servidores están cerrados por mantenimiento.');
      this.applyLiveConfigUI();
      return;
    }
    const inp = document.getElementById('mpJoinCodeInput');
    const code = this.p2p.normalizeRoomCode(inp?.value || '');
    if (!code || code.length < 4) {
      this.sound.playCancel();
      this.handleP2PStatus({ status: 'error', text: 'Introduce un código de sala válido (ej. A7K9P2).' });
      return;
    }

    const createBtn = document.getElementById('btnMpCreateHost');
    const joinBtn = document.getElementById('btnMpJoinGuest');
    if (createBtn) createBtn.disabled = true;
    if (joinBtn) joinBtn.disabled = true;
    this.resetMpLobbyState(false);

    try {
      await this.p2p.joinGuestRoom(code);
    } catch (err) {
      this.sound.playCancel();
      this.showToast('ERROR AL UNIRSE', err?.message || 'No se pudo conectar con la sala.');
    } finally {
      if (createBtn) createBtn.disabled = false;
      if (joinBtn) joinBtn.disabled = false;
      this.renderMultiplayerScreen();
    }
  }

  leaveMultiplayerRoom(goToMenu = false) {
    this.p2p.leaveRoom('El jugador abandonó la sala online.');
    clearSessionBackup();
    this.resetMpLobbyState(false);
    this.engine.state = 'IDLE';
    this.engine.mode = 'quick';
    this.engine.p2pRole = null;
    this.engine.p2pSubMode = '1v1';
    if (goToMenu) {
      this.showScreen('menu');
    } else {
      this.renderMultiplayerScreen();
    }
  }

  buildMpLocalTeam(config = this.mpConfig) {
    const fmt = config?.mode === 'coop' ? 2 : Number(config?.format || 3);
    const lvRule = String(config?.level || '50');
    const src = this.data.playerTeam.length ? this.data.playerTeam : [];
    const out = src.slice(0, fmt).map(m => ({
      ...m,
      level: lvRule === 'free' ? m.level : Number(lvRule || 50)
    }));
    const pool = this.data.getAllPokemon();
    while (out.length < fmt && pool.length > 0) {
      const sp = pool[out.length % pool.length];
      out.push(this.data.buildMember(sp.id, lvRule === 'free' ? 50 : Number(lvRule || 50)));
    }
    return out;
  }

  buildMpCoopBossTeam(lvRule = '50', brokenRules = false) {
    const lv = lvRule === 'free' ? 65 : Math.min(100, Number(lvRule || 50) + 5);
    const bossPool = [94, 130, 149, 248, 448, 282, 376, 6];
    const picked = [];
    while (picked.length < 4 && bossPool.length > 0) {
      const id = bossPool.splice(Math.floor(Math.random() * bossPool.length), 1)[0];
      const sp = this.data.getPokemonById(id);
      if (sp) {
        picked.push(this.data.buildMember(sp.id, lv, {
          shiny: Math.random() < 0.18,
          item: brokenRules ? 'lifeorb' : (picked.length === 3 ? 'sitrusberry' : 'leftovers')
        }));
      }
    }
    return picked;
  }

  collectCustomDefsForTeam(members) {
    const speciesDefs = [];
    const moveDefs = [];
    const seenSp = new Set();
    const seenMv = new Set();
    for (const m of members) {
      const sp = this.data.getPokemonById(m.speciesId);
      if (sp && !sp.preset && !seenSp.has(sp.id)) {
        seenSp.add(sp.id);
        speciesDefs.push(sp);
      }
      for (const mvId of (m.moves || [])) {
        const mv = this.data.getMove(mvId);
        if (mv && !PRESET_MOVES[mv.id] && !seenMv.has(mv.id)) {
          seenMv.add(mv.id);
          moveDefs.push(mv);
        }
      }
    }
    return { speciesDefs, moveDefs };
  }

  importRemoteDefs(speciesDefs = [], moveDefs = []) {
    if (Array.isArray(speciesDefs)) {
      for (const sp of speciesDefs) {
        if (sp && sp.id && !this.data.pokemonMap.has(sp.id)) {
          this.data.pokemonMap.set(sp.id, sp);
        }
      }
    }
    if (Array.isArray(moveDefs)) {
      for (const mv of moveDefs) {
        if (mv && mv.id && !this.data.movesMap.has(mv.id)) {
          this.data.movesMap.set(mv.id, mv);
        }
      }
    }
  }

  sendMpTeamHandshake() {
    const team = this.buildMpLocalTeam(this.mpConfig);
    const { speciesDefs, moveDefs } = this.collectCustomDefsForTeam(team);
    this.p2p.send({
      type: 'p2p_hello',
      name: this.mpTrainerName,
      team,
      speciesDefs,
      moveDefs
    });
    if (this.p2p.role === 'host') {
      this.p2p.send({ type: 'p2p_room_config', config: this.mpConfig });
    } else {
      this.p2p.send({ type: 'p2p_ready', ready: this.mpGuestReady });
    }
  }

  handleP2PStatus(info) {
    const badge = document.getElementById('mpStatusBadge');
    const txt = document.getElementById('mpStatusText');
    const ping = document.getElementById('mpPingTag');
    const tBadge = document.getElementById('mpTransportBadge');
    const btnRecon = document.getElementById('btnMpReconnect');
    const labels = {
      idle: 'DESCONECTADO',
      connecting: 'CONECTANDO',
      waiting: 'ESPERANDO COMPAÑERO/RIVAL',
      connected: 'CONECTADO',
      reconnecting: 'RECONECTANDO',
      error: 'ERROR',
      disconnected: 'DESCONECTADO'
    };

    if (badge) {
      badge.className = `p2p-badge st-${info.status || 'idle'}`;
      badge.textContent = labels[info.status] || 'P2P';
    }
    if (txt && info.text) txt.textContent = info.text;
    if (ping) {
      if (info.status === 'connected' && typeof info.rttMs === 'number') {
        ping.style.display = 'inline-block';
        ping.textContent = `${info.rttMs} ms`;
      } else {
        ping.style.display = 'none';
      }
    }
    if (tBadge) {
      const iceCfg = loadIceConfig();
      if (this.p2p.manualMode) tBadge.textContent = 'WEBRTC DIRECTO (SDP)';
      else if (iceCfg.urls) tBadge.textContent = 'PEERJS + TURN PROPIO';
      else tBadge.textContent = 'PEERJS + STUN PÚBLICO';
    }
    if (btnRecon) {
      const showRecon = !this.p2p.manualMode && Boolean(this.p2p.roomCode) && ['reconnecting', 'error', 'disconnected'].includes(info.status);
      btnRecon.style.display = showRecon ? 'inline-flex' : 'none';
    }

    if (this.engine.mode === 'p2p' && this.isInBattle()) {
      this.updateBattleP2PBadge();
      if (info.status === 'reconnecting') {
        this.showToast('MICROCORTES P2P', info.text || 'Reconectando enlace WebRTC...');
      }
    }
  }

  updateBattleP2PBadge() {
    const el = document.getElementById('battleP2PBadge');
    if (!el || this.engine.mode !== 'p2p') return;
    const st = this.p2p.status || 'connected';
    el.className = `p2p-badge st-${st}`;
    if (st === 'connected') {
      el.textContent = typeof this.p2p.rttMs === 'number' ? `P2P · ${this.p2p.rttMs}ms` : 'P2P · OK';
    } else if (st === 'reconnecting') {
      el.textContent = 'P2P · RECONECTANDO';
    } else {
      el.textContent = `P2P · ${st.toUpperCase()}`;
    }
  }

  handleP2PConnected({ reconnected, role }) {
    this.sound.playConfirm();

    if (reconnected && this.engine.mode === 'p2p' && this.engine.state !== 'IDLE' && this.engine.state !== 'ENDED') {
      if (role === 'host') {
        const snap = this.engine.exportAuthoritativeSnapshot();
        const allMembers = [...snap.hostParty, ...snap.guestParty];
        const { speciesDefs, moveDefs } = this.collectCustomDefsForTeam(allMembers);
        this.p2p.send({ type: 'p2p_full_sync', snapshot: snap, speciesDefs, moveDefs });
        this.showToast('RECONEXIÓN P2P', 'Estado del combate sincronizado con el Invitado.');
      } else {
        this.p2p.send({ type: 'p2p_sync_request', matchId: this.engine.p2pMatchId });
        this.showToast('RECONEXIÓN P2P', 'Solicitando estado actual al Host...');
      }
      this.updateBattleP2PBadge();
      return;
    }

    this.sendMpTeamHandshake();
    this.renderMultiplayerScreen();
  }

  handleP2PMessage(payload) {
    if (!payload || !payload.type) return;

    if (payload.type === 'p2p_hello' || payload.type === 'p2p_team_update') {
      this.importRemoteDefs(payload.speciesDefs, payload.moveDefs);
      this.mpRemotePeer = {
        name: String(payload.name || (this.p2p.role === 'host' ? 'Invitado' : 'Host')).slice(0, 14),
        team: Array.isArray(payload.team) ? payload.team : [],
        ready: this.mpRemotePeer?.ready || false
      };
      this.renderMultiplayerScreen();
      return;
    }

    if (payload.type === 'p2p_room_config' && this.p2p.role === 'guest' && payload.config) {
      const mode = payload.config.mode === 'coop' ? 'coop' : '1v1';
      this.mpConfig = {
        mode,
        format: mode === 'coop' ? 2 : Number(payload.config.format || 3),
        level: String(payload.config.level || '50'),
        arena: String(payload.config.arena || 'stadium'),
        brokenRules: !!payload.config.brokenRules
      };
      this.mpGuestReady = false;
      this.renderMultiplayerScreen();
      this.p2p.send({
        type: 'p2p_team_update',
        name: this.mpTrainerName,
        team: this.buildMpLocalTeam(this.mpConfig),
        ...this.collectCustomDefsForTeam(this.buildMpLocalTeam(this.mpConfig))
      });
      this.p2p.send({ type: 'p2p_ready', ready: false });
      return;
    }

    if (payload.type === 'p2p_ready' && this.p2p.role === 'host') {
      if (!this.mpRemotePeer) this.mpRemotePeer = { name: 'Invitado', team: [], ready: false };
      this.mpRemotePeer.ready = !!payload.ready;
      this.sound.playClick();
      this.renderMultiplayerScreen();
      return;
    }

    if (payload.type === 'p2p_battle_start' && this.p2p.role === 'guest') {
      this.importRemoteDefs(payload.speciesDefs, payload.moveDefs);
      this.mpPlaybackQueue = [];
      this.mpPlayingBundle = false;
      this.mpLastSeqProcessed = 0;
      this.mpBattleResultShown = false;
      this.queueMpBundle(payload);
      return;
    }

    if (payload.type === 'p2p_action' && this.p2p.role === 'host') {
      this.engine.receiveP2PGuestAction(payload);
      return;
    }

    if (payload.type === 'p2p_turn_bundle' && this.p2p.role === 'guest') {
      if (payload.matchId !== this.engine.p2pMatchId) return;
      if ((payload.seq || 0) <= this.mpLastSeqProcessed) return;
      this.queueMpBundle(payload);
      return;
    }

    if (payload.type === 'p2p_sync_request' && this.p2p.role === 'host') {
      if (this.engine.mode === 'p2p' && this.engine.state !== 'IDLE') {
        const snap = this.engine.exportAuthoritativeSnapshot();
        const { speciesDefs, moveDefs } = this.collectCustomDefsForTeam([...snap.hostParty, ...snap.guestParty]);
        this.p2p.send({ type: 'p2p_full_sync', snapshot: snap, speciesDefs, moveDefs });
      }
      return;
    }

    if (payload.type === 'p2p_full_sync' && this.p2p.role === 'guest') {
      this.importRemoteDefs(payload.speciesDefs, payload.moveDefs);
      if (payload.snapshot) {
        this.mpPlaybackQueue = [];
        this.mpPlayingBundle = false;
        this.cancelPendingDialog();
        this.mpLastSeqProcessed = payload.snapshot.seq || this.mpLastSeqProcessed;
        this.engine.applyAuthoritativeSnapshot(payload.snapshot, 'guest');
        this.showBattleScreen();
        this.renderArena(this.engine.arena, this.engine.weather, this.engine.weatherTurns);
        this.updateBattleHUD(this.engine);
        this.syncBattlePhaseUI();
      }
      return;
    }

    if (payload.type === 'p2p_forfeit') {
      if (this.engine.mode === 'p2p' && payload.matchId === this.engine.p2pMatchId) {
        this.mpPlaybackQueue = [];
        this.cancelPendingDialog();
        const rival = this.p2p.role === 'host' ? this.engine.p2pGuestName : this.engine.p2pHostName;
        this.handleP2PBattleEnd(true, `${rival} se ha rendido. ¡Victoria por abandono!`);
      }
      return;
    }

    if (payload.type === 'p2p_rematch_lobby') {
      this.mpGuestReady = false;
      if (this.mpRemotePeer) this.mpRemotePeer.ready = false;
      if (document.getElementById('screen-multiplayer').classList.contains('active')) {
        this.renderMultiplayerScreen();
      }
    }
  }

  handleP2PPermanentDisconnect(reason, graceful = false) {
    this.mpPlaybackQueue = [];
    this.mpPlayingBundle = false;
    this.cancelPendingDialog();

    const wasInBattle = this.engine.mode === 'p2p' && this.engine.state !== 'IDLE' && this.engine.state !== 'ENDED';
    this.resetMpLobbyState(false);

    if (wasInBattle) {
      this.engine.state = 'ENDED';
      this.setControlsDisabled(true);
      this.sound.playCancel();
      document.getElementById('dynamicModalTitle').textContent = graceful ? 'Rival Desconectado' : 'Conexión P2P Perdida';
      document.getElementById('dynamicModalBody').innerHTML = `
        <div class="gba-window" style="padding:12px;">
          <p style="font-weight:700; color:#b91c1c;">El combate 1v1 se ha cerrado.</p>
          <p style="margin-top:6px;">${reason || 'No fue posible mantener la conexión P2P.'}</p>
        </div>
        <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
          <button class="retro-btn sm" id="btnP2PDiscLobby" type="button">Sala Online</button>
          <button class="retro-btn sm primary" id="btnP2PDiscMenu" type="button">Menú Principal</button>
        </div>
      `;
      document.getElementById('btnP2PDiscLobby').addEventListener('click', () => {
        document.getElementById('modal-dynamic').classList.remove('open');
        this.engine.state = 'IDLE';
        this.engine.mode = 'quick';
        this.openMultiplayerScreen();
      });
      document.getElementById('btnP2PDiscMenu').addEventListener('click', () => {
        document.getElementById('modal-dynamic').classList.remove('open');
        this.engine.state = 'IDLE';
        this.engine.mode = 'quick';
        this.showScreen('menu');
      });
      document.getElementById('modal-dynamic').classList.add('open');
      return;
    }

    this.showToast(graceful ? 'SALA CERRADA' : 'DESCONEXIÓN P2P', reason || 'La sala P2P se cerró.');
    if (document.getElementById('screen-multiplayer').classList.contains('active')) {
      this.renderMultiplayerScreen();
    }
  }

  renderMultiplayerScreen() {
    const isIdle = this.p2p.status === 'idle' || this.p2p.status === 'error' || this.p2p.status === 'disconnected';
    const isHost = this.p2p.role === 'host';
    const isGuest = this.p2p.role === 'guest';
    const isCoop = this.mpConfig.mode === 'coop';

    document.getElementById('mpIdleActions').style.display = isIdle ? 'flex' : 'none';
    document.getElementById('mpActiveRoomCard').style.display = isIdle ? 'none' : 'flex';
    document.getElementById('mpRoomCodeDisplay').textContent = this.p2p.roomCode || '------';

    const lockRules = isGuest && !isIdle;
    document.getElementById('mpRulesOwnerTag').textContent = lockRules ? '(Controla el Host)' : '(Host)';
    const modeSel = document.getElementById('mpOptMode');
    if (modeSel) {
      modeSel.value = this.mpConfig.mode || '1v1';
      modeSel.disabled = lockRules;
    }
    const fmtSel = document.getElementById('mpOptFormat');
    if (fmtSel) {
      fmtSel.value = String(isCoop ? 2 : (this.mpConfig.format || 3));
      fmtSel.disabled = lockRules || isCoop;
    }
    document.getElementById('mpOptLevel').value = String(this.mpConfig.level || '50');
    document.getElementById('mpOptArena').value = String(this.mpConfig.arena || 'stadium');
    document.getElementById('mpOptBroken').value = this.mpConfig.brokenRules ? '1' : '0';
    ['mpOptLevel', 'mpOptArena', 'mpOptBroken'].forEach(id => {
      document.getElementById(id).disabled = lockRules;
    });

    const modeHint = document.getElementById('mpModeHint');
    if (modeHint) {
      modeHint.textContent = isCoop
        ? 'Cooperativo 2v2: 2 Pokémon por jugador (4 aliados) frente a un escuadrón de 4 Jefes.'
        : 'Combate clásico 1v1 sincronizado con reintentos automáticos.';
    }

    const reqCount = isCoop ? 2 : (this.mpConfig.format || 3);
    const localTeam = this.buildMpLocalTeam(this.mpConfig);
    document.getElementById('mpLocalCountLabel').textContent = `${localTeam.length}/${reqCount}`;
    this.renderMpTeamChips(document.getElementById('mpLocalTeamList'), localTeam);

    const rivalHeader = document.getElementById('mpRivalHeader');
    const rivalBadge = document.getElementById('mpRivalReadyBadge');
    const rivalList = document.getElementById('mpRivalTeamList');
    const btnReady = document.getElementById('btnMpGuestReady');
    const btnStart = document.getElementById('btnMpStartBattle');

    if (!isIdle && this.mpRemotePeer) {
      rivalHeader.textContent = `${isCoop ? 'Compañero' : 'Rival'}: ${this.mpRemotePeer.name}`;
      rivalBadge.style.display = 'inline-block';
      if (isHost) {
        rivalBadge.textContent = this.mpRemotePeer.ready ? 'LISTO' : 'PREPARANDO';
        rivalBadge.style.background = this.mpRemotePeer.ready ? '#15803d' : '#475569';
        rivalBadge.style.color = '#ffffff';
      } else {
        rivalBadge.textContent = 'HOST';
        rivalBadge.style.background = 'var(--gba-gold)';
        rivalBadge.style.color = 'var(--gb-ink)';
      }
      this.renderMpTeamChips(rivalList, (this.mpRemotePeer.team || []).slice(0, reqCount));
    } else {
      rivalHeader.textContent = isIdle
        ? `${isCoop ? 'Compañero' : 'Rival'} (Sin sala activa)`
        : `${isCoop ? 'Compañero' : 'Rival'} (Esperando conexión...)`;
      rivalBadge.style.display = 'none';
      rivalList.innerHTML = '<p style="font-size:0.84rem; color:#94a3b8; grid-column:1 / -1;">Comparte tu código o entra en <a href="https://dsc.gg/pokeclasics" target="_blank" rel="noopener noreferrer" style="color:#93c5fd;">dsc.gg/pokeclasics</a> para buscar jugador.</p>';
    }

    if (!isIdle && isGuest && this.p2p.status === 'connected') {
      btnReady.style.display = 'inline-flex';
      btnReady.textContent = this.mpGuestReady ? 'Listo (Cancelar)' : 'Marcar Listo';
      btnReady.className = `retro-btn ${this.mpGuestReady ? 'primary' : 'confirm'}`;
    } else {
      btnReady.style.display = 'none';
    }

    if (!isIdle && isHost) {
      btnStart.style.display = 'inline-flex';
      const canStart = this.p2p.status === 'connected' && this.mpRemotePeer && this.mpRemotePeer.ready && (this.mpRemotePeer.team?.length > 0);
      btnStart.disabled = !canStart;
      btnStart.textContent = canStart
        ? (isCoop ? '¡Iniciar Cooperativo 2v2!' : '¡Iniciar Combate 1v1!')
        : `Esperando que el ${isCoop ? 'compañero' : 'rival'} marque Listo`;
    } else {
      btnStart.style.display = 'none';
    }
  }

  renderMpTeamChips(container, members) {
    if (!container) return;
    container.innerHTML = '';
    if (!members || members.length === 0) {
      container.innerHTML = '<p style="font-size:0.82rem; color:#94a3b8;">Equipo vacío.</p>';
      return;
    }
    members.forEach(m => {
      const sp = this.data.getPokemonById(m.speciesId);
      const chip = document.createElement('div');
      chip.className = 'mp-team-chip';
      chip.innerHTML = `
        <img alt="${sp.name}" referrerpolicy="no-referrer" />
        <div style="min-width:0; flex:1;">
          <div style="font-size:0.84rem; font-weight:700; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${m.shiny ? '*' : ''}${m.nickname || sp.name}</div>
          <div style="font-size:0.74rem; color:#93c5fd;">Nv.${m.level || 50} · ${ITEMS_DB[m.item]?.name || 'Sin obj.'}</div>
        </div>
      `;
      this.bindPortraitWithFallback(chip.querySelector('img'), m.speciesId, !!m.shiny);
      container.appendChild(chip);
    });
  }

  async startMpHostBattle() {
    if (this.p2p.role !== 'host' || this.p2p.status !== 'connected' || !this.mpRemotePeer) return;
    this.sound.playConfirm();
    this.mpPlaybackQueue = [];
    this.mpPlayingBundle = false;
    this.mpLastSeqProcessed = 0;
    this.mpBattleResultShown = false;

    const isCoop = this.mpConfig.mode === 'coop';
    const fmt = isCoop ? 2 : Number(this.mpConfig.format || 3);
    const lvRule = String(this.mpConfig.level || '50');
    const hostMembers = this.buildMpLocalTeam(this.mpConfig);
    const guestMembers = (this.mpRemotePeer.team || [])
      .slice(0, fmt)
      .map(m => {
        const clean = this.data.validateMember(m, false) || this.data.buildMember(1, 50);
        if (lvRule !== 'free') clean.level = Number(lvRule || 50);
        return clean;
      });
    while (guestMembers.length < fmt) {
      const pool = this.data.getAllPokemon();
      guestMembers.push(this.data.buildMember(pool[guestMembers.length % pool.length].id, lvRule === 'free' ? 50 : Number(lvRule || 50)));
    }

    let startPacket;
    let extraDefsMembers = [...hostMembers, ...guestMembers];
    if (isCoop) {
      const bossMembers = this.buildMpCoopBossTeam(lvRule, this.mpConfig.brokenRules);
      extraDefsMembers = [...extraDefsMembers, ...bossMembers];
      startPacket = await this.engine.startP2PCoopHostBattle({
        hostMembers,
        guestMembers,
        bossMembers,
        arena: this.mpConfig.arena,
        brokenRules: this.mpConfig.brokenRules,
        hostName: this.mpTrainerName,
        guestName: this.mpRemotePeer.name
      });
    } else {
      startPacket = await this.engine.startP2PHostBattle({
        hostMembers,
        guestMembers,
        arena: this.mpConfig.arena,
        brokenRules: this.mpConfig.brokenRules,
        hostName: this.mpTrainerName,
        guestName: this.mpRemotePeer.name
      });
    }

    saveSessionBackup({
      matchId: startPacket.matchId,
      role: 'host',
      subMode: isCoop ? 'coop' : '1v1',
      snapshot: startPacket.snapshot
    });

    const { speciesDefs, moveDefs } = this.collectCustomDefsForTeam(extraDefsMembers);
    this.p2p.send({ ...startPacket, speciesDefs, moveDefs });

    this.engine.applyAuthoritativeSnapshot(startPacket.initialSnapshot, 'host');
    this.queueMpBundle(startPacket);
  }

  sendP2PAction(payload) {
    return this.p2p.send(payload);
  }

  dispatchHostP2PBundle(bundle) {
    if (bundle?.snapshot) {
      saveSessionBackup({
        matchId: bundle.matchId,
        role: 'host',
        subMode: bundle.snapshot.subMode || '1v1',
        snapshot: bundle.snapshot
      });
    }
    this.p2p.send(bundle);
    this.queueMpBundle(bundle);
  }

  queueMpBundle(bundle) {
    if (!bundle) return;
    this.mpPlaybackQueue.push(bundle);
    this.processMpPlaybackQueue();
  }

  async processMpPlaybackQueue() {
    if (this.mpPlayingBundle) return;
    this.mpPlayingBundle = true;
    try {
      while (this.mpPlaybackQueue.length > 0) {
        const bundle = this.mpPlaybackQueue.shift();
        await this.playP2PBattleBundle(bundle);
        if (this.engine.mode !== 'p2p' || this.mpBattleResultShown) break;
      }
    } finally {
      this.mpPlayingBundle = false;
    }
  }

  applyLightHudToEngine(snap) {
    if (!snap) return;
    const isHost = this.p2p.role === 'host';
    const isCoop = (snap.subMode || this.engine.p2pSubMode) === 'coop';
    this.engine.p2pSubMode = snap.subMode || this.engine.p2pSubMode;
    this.engine.turn = snap.turn ?? this.engine.turn;
    this.engine.weather = snap.weather ?? this.engine.weather;
    this.engine.weatherTurns = snap.weatherTurns ?? this.engine.weatherTurns;
    this.engine.p2pHostCombo = snap.hostCombo ?? this.engine.p2pHostCombo;
    this.engine.p2pGuestCombo = snap.guestCombo ?? this.engine.p2pGuestCombo;

    if (isCoop) {
      this.engine.p2pHostIdx = snap.hostIdx ?? this.engine.p2pHostIdx;
      this.engine.p2pGuestCoopIdx = snap.guestCoopIdx ?? this.engine.p2pGuestCoopIdx;
      this.engine.playerIdx = isHost ? this.engine.p2pHostIdx : this.engine.p2pGuestCoopIdx;
      this.engine.enemyIdx = snap.enemyIdx ?? snap.guestIdx ?? this.engine.enemyIdx;
      if (Array.isArray(snap.hostParty)) {
        snap.hostParty.forEach((lm, i) => {
          if (this.engine.playerParty[i]) Object.assign(this.engine.playerParty[i], lm);
        });
      }
      if (Array.isArray(snap.guestParty)) {
        snap.guestParty.forEach((lm, i) => {
          if (this.engine.enemyParty[i]) Object.assign(this.engine.enemyParty[i], lm);
        });
      }
      return;
    }

    this.engine.playerIdx = isHost ? snap.hostIdx : snap.guestIdx;
    this.engine.enemyIdx = isHost ? snap.guestIdx : snap.hostIdx;

    const myLight = isHost ? snap.hostParty : snap.guestParty;
    const foeLight = isHost ? snap.guestParty : snap.hostParty;
    if (Array.isArray(myLight)) {
      myLight.forEach((lm, i) => {
        if (this.engine.playerParty[i]) Object.assign(this.engine.playerParty[i], lm);
      });
    }
    if (Array.isArray(foeLight)) {
      foeLight.forEach((lm, i) => {
        if (this.engine.enemyParty[i]) Object.assign(this.engine.enemyParty[i], lm);
      });
    }
  }

  async playP2PBattleBundle(bundle) {
    const role = this.p2p.role || 'host';
    const subMode = bundle.snapshot?.subMode || bundle.initialSnapshot?.subMode || this.engine.p2pSubMode || '1v1';
    const isCoop = subMode === 'coop';
    const mapSide = (canonical) => {
      if (isCoop) return canonical === 'enemy' ? 'enemy' : 'player';
      return canonical === role ? 'player' : 'enemy';
    };

    if (bundle.initialSnapshot) {
      this.engine.applyAuthoritativeSnapshot(bundle.initialSnapshot, role);
      this.engine.state = 'BUSY';
      this.showBattleScreen();
      this.renderArena(this.engine.arena, this.engine.weather, this.engine.weatherTurns);
      this.updateBattleHUD(this.engine);
      this.setControlsDisabled(true);
    }

    this.engine.state = 'BUSY';
    this.setControlsDisabled(true);

    for (const ev of (bundle.events || [])) {
      if (this.engine.mode !== 'p2p' || this.mpBattleResultShown) return;
      if (ev.kind === 'say') {
        const msg = role === 'host' ? ev.hostMsg : ev.guestMsg;
        await this.say(msg);
      } else if (ev.kind === 'hud') {
        this.applyLightHudToEngine(ev.snap);
        this.updateBattleHUD(this.engine);
      } else if (ev.kind === 'weather') {
        this.engine.weather = ev.weather;
        this.engine.weatherTurns = ev.weatherTurns;
        this.renderArena(ev.arena || this.engine.arena, ev.weather, ev.weatherTurns);
      } else if (ev.kind === 'enter') {
        if (isCoop && ev.side !== role && ev.side !== 'enemy') {
          this.showFloatingText('player', 'ALIADO', 'boost');
        } else {
          this.playEntranceAnim(mapSide(ev.side), !!ev.shiny);
        }
      } else if (ev.kind === 'lunge') {
        this.playLungeAnim(mapSide(ev.side), ev.cat);
      } else if (ev.kind === 'hit') {
        this.playHitAnim(mapSide(ev.side), !!ev.heavy);
      } else if (ev.kind === 'faint') {
        if (isCoop && ev.side !== role && ev.side !== 'enemy') {
          this.showFloatingText('player', 'ALIADO KO', 'weak');
        } else {
          this.playFaintAnim(mapSide(ev.side));
        }
      } else if (ev.kind === 'fx') {
        this.spawnParticleFX(ev.moveType, mapSide(ev.side));
      } else if (ev.kind === 'float') {
        this.showFloatingText(mapSide(ev.side), ev.text, ev.tone);
      } else if (ev.kind === 'sound') {
        if (ev.fn === 'hit') this.sound.playHit(ev.arg);
        else if (ev.fn === 'crit') this.sound.playCrit();
        else if (ev.fn === 'heal') this.sound.playHeal();
        else if (ev.fn === 'stat') this.sound.playStat(ev.arg);
        else if (ev.fn === 'faint') this.sound.playFaint();
        else if (ev.fn === 'victory') this.sound.playVictory();
        else if (ev.fn === 'cancel') this.sound.playCancel();
      }
    }

    if (bundle.snapshot) {
      this.mpLastSeqProcessed = Math.max(this.mpLastSeqProcessed, bundle.snapshot.seq || 0);
      this.engine.applyAuthoritativeSnapshot(bundle.snapshot, role);
      saveSessionBackup({
        matchId: bundle.matchId || bundle.snapshot.matchId,
        role,
        subMode: bundle.snapshot.subMode || '1v1',
        snapshot: bundle.snapshot
      });
      this.renderArena(this.engine.arena, this.engine.weather, this.engine.weatherTurns);
      this.updateBattleHUD(this.engine);
      this.syncBattlePhaseUI();
    }
  }

  syncBattlePhaseUI() {
    if (this.engine.mode !== 'p2p') return;
    const role = this.p2p.role || 'host';
    const isCoop = this.engine.p2pSubMode === 'coop';
    const phase = this.engine.p2pPhase;

    if (phase === 'ENDED') {
      const won = isCoop
        ? this.engine.p2pWinner === 'coop_win'
        : this.engine.p2pWinner === role;
      this.handleP2PBattleEnd(
        won,
        this.engine.p2pWinReason || (won ? '¡Has ganado el combate online!' : 'Combate online finalizado.')
      );
      return;
    }

    if (phase === 'SWITCH_FORCED') {
      const iMustSwitch = role === 'host' ? this.engine.p2pPendingSwitchHost : this.engine.p2pPendingSwitchGuest;
      const alreadySent = role === 'host'
        ? !!this.engine.p2pForcedSwitchHostAct
        : this.engine.state === 'WAITING_REMOTE';

      if (iMustSwitch && !alreadySent) {
        this.engine.state = 'SWITCH_FORCED';
        this.setBattleDialogImmediate(`¡${this.engine.activePlayer.name.toUpperCase()} cayó! Elige un relevo:`);
        this.showSwitchView(true);
      } else {
        this.engine.state = 'WAITING_REMOTE';
        this.setControlsDisabled(true);
        const partner = role === 'host' ? this.engine.p2pGuestName : this.engine.p2pHostName;
        this.setBattleDialogImmediate(`Esperando relevo de ${partner}...`);
      }
      return;
    }

    if (isCoop && !this.engine.getCoopOwnerAlive(role)) {
      this.engine.state = 'WAITING_REMOTE';
      this.setControlsDisabled(true);
      this.setBattleDialogImmediate('Tus Pokémon cayeron. Tu compañero continúa el combate...');
      return;
    }

    const hostAlreadyPicked = role === 'host' && !!this.engine.p2pPendingHostAct;
    if (hostAlreadyPicked) {
      this.engine.state = 'WAITING_REMOTE';
      this.setControlsDisabled(true);
      this.setBattleDialogImmediate(`Esperando decisión de ${this.engine.p2pGuestName}...`);
      return;
    }

    this.engine.state = 'CHOOSING';
    this.showCommandRoot(this.engine);
  }

  handleP2PBattleEnd(won, reason) {
    if (this.mpBattleResultShown) return;
    this.mpBattleResultShown = true;
    this.engine.state = 'ENDED';
    this.setControlsDisabled(true);
    clearSessionBackup();

    const isCoop = this.engine.p2pSubMode === 'coop';
    const coinsEarned = isCoop ? (won ? 160 : 45) : (won ? 120 : 30);
    let extraMsg = '';
    if (won) {
      this.sound.playVictory();
      this.data.meta.stats.winsTotal = (this.data.meta.stats.winsTotal || 0) + 1;
      this.recordActivityAndToast('wins', 1);
      if (isCoop) {
        this.data.addTickets(1);
        this.data.addActivityTokens(2);
        extraMsg = ' · +1 Ticket Ruleta · +2 Fichas';
      }
    } else {
      this.sound.playCancel();
    }
    this.data.addCoins(coinsEarned);
    this.data.saveMeta();
    this.checkAchievements(true);
    this.updateGlobalCounters();

    document.getElementById('dynamicModalTitle').textContent = isCoop
      ? (won ? '¡Victoria Cooperativa 2v2!' : 'Fin del Combate Cooperativo')
      : (won ? '¡Victoria Online 1v1!' : 'Fin del Combate 1v1');
    document.getElementById('dynamicModalBody').innerHTML = `
      <div class="gba-window" style="padding:12px;">
        <p style="font-weight:700;">${reason}</p>
        <p style="margin-top:6px;">Recompensa obtenida: <strong>+${coinsEarned} monedas${extraMsg}</strong>.</p>
      </div>
      <div style="display:flex; gap:8px; justify-content:flex-end; flex-wrap:wrap;">
        <button class="retro-btn sm confirm" id="btnP2PEndLobby" type="button">Volver a Sala Online</button>
        <button class="retro-btn sm" id="btnP2PEndMenu" type="button">Menú Principal</button>
      </div>
    `;
    document.getElementById('btnP2PEndLobby').addEventListener('click', () => {
      document.getElementById('modal-dynamic').classList.remove('open');
      this.engine.state = 'IDLE';
      this.engine.mode = 'quick';
      this.mpGuestReady = false;
      if (this.mpRemotePeer) this.mpRemotePeer.ready = false;
      this.p2p.send({ type: 'p2p_rematch_lobby' });
      this.openMultiplayerScreen();
    });
    document.getElementById('btnP2PEndMenu').addEventListener('click', () => {
      document.getElementById('modal-dynamic').classList.remove('open');
      this.leaveMultiplayerRoom(true);
    });
    document.getElementById('modal-dynamic').classList.add('open');
  }

  /* ================= RULETA DIARIA, FIESTA, RACHA Y MISIONES ================= */

  initArcadeEvents() {
    document.getElementById('btnBackFromRoulette').addEventListener('click', () => {
      this.sound.playCancel();
      this.showScreen('menu');
    });
    document.getElementById('btnSpinRoulette').addEventListener('click', () => this.spinRoulette());
    document.getElementById('btnRouletteToStreak').addEventListener('click', () => {
      this.sound.playClick();
      this.openStreakScreen();
    });
    document.getElementById('btnRouletteToParty').addEventListener('click', () => {
      this.sound.playClick();
      this.openPartyScreen();
    });
    document.getElementById('btnRouletteToSpecialShop').addEventListener('click', () => {
      this.sound.playClick();
      this.shopTab = 'special';
      this.openShopModal();
    });

    document.getElementById('btnBackFromParty').addEventListener('click', () => {
      this.sound.playCancel();
      this.showScreen('menu');
    });
    document.getElementById('btnStartSilhouette').addEventListener('click', () => {
      this.sound.playConfirm();
      this.startSilhouetteGame();
    });
    document.getElementById('btnStartChaos').addEventListener('click', () => {
      this.sound.playConfirm();
      this.ensureNoActiveP2PRoom();
      this.launchChaosBattle();
    });
    document.getElementById('btnStartTypeDuel').addEventListener('click', () => {
      this.sound.playConfirm();
      this.startTypeDuelGame();
    });
    document.getElementById('btnStartSurvivor').addEventListener('click', () => {
      this.sound.playConfirm();
      this.ensureNoActiveP2PRoom();
      this.launchSurvivorRun();
    });

    document.getElementById('btnSilStop').addEventListener('click', () => {
      this.sound.playCancel();
      this.finishSilhouetteSession(true);
    });
    document.getElementById('btnSilSubmitText').addEventListener('click', () => {
      const val = document.getElementById('silAnswerInput')?.value || '';
      if (val.trim()) this.submitSilhouetteGuess(val);
    });
    document.getElementById('silAnswerInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        const val = e.target.value || '';
        if (val.trim()) this.submitSilhouetteGuess(val);
      }
    });
    document.getElementById('btnSilNextAction').addEventListener('click', () => {
      this.sound.playClick();
      if (this.silState?.ended) this.startSilhouetteGame();
      else this.nextSilhouetteRound();
    });

    document.getElementById('btnDuelStop').addEventListener('click', () => {
      this.sound.playCancel();
      this.finishTypeDuel(true);
    });
    document.getElementById('btnDuelReplay').addEventListener('click', () => {
      this.sound.playConfirm();
      this.startTypeDuelGame();
    });
    document.getElementById('btnDuelBackHub').addEventListener('click', () => {
      this.sound.playCancel();
      this.stopPartyMinigames();
      this.openPartyScreen();
    });

    document.getElementById('btnBackFromStreak').addEventListener('click', () => {
      this.sound.playCancel();
      this.showScreen('menu');
    });
    document.getElementById('btnClaimStreakToday').addEventListener('click', () => this.handleClaimStreakClick());
    document.getElementById('btnStreakToSpecialShop').addEventListener('click', () => {
      this.sound.playClick();
      this.shopTab = 'special';
      this.openShopModal();
    });
  }

  openRouletteScreen() {
    this.showScreen('roulette');
    this.renderRouletteScreen();
    clearInterval(this.wheelLightsTimer);
    this.wheelLightsTimer = setInterval(() => {
      if (!document.getElementById('screen-roulette')?.classList.contains('active')) return;
      if (!this.wheelSpinning) {
        this.wheelLightsPhase = (this.wheelLightsPhase + 1) % 2;
        this.drawRouletteWheel(this.wheelAngle);
      }
    }, 450);
  }

  renderRouletteScreen() {
    const tickets = this.data.meta.rouletteTickets || 0;
    const hasFree = this.data.hasFreeDailySpin();
    document.getElementById('rouletteTicketsBalance').textContent = this.formatNumber(tickets);
    const cdEl = document.getElementById('rouletteFreeCountdown');
    if (cdEl && hasFree) cdEl.textContent = 'Gratis: ¡LISTA HOY!';

    const stEl = document.getElementById('rouletteFreeStatus');
    const btn = document.getElementById('btnSpinRoulette');
    if (hasFree) {
      stEl.style.color = '#86efac';
      stEl.textContent = '¡1 tirada diaria gratuita disponible hoy!';
      btn.disabled = this.wheelSpinning;
      btn.className = 'retro-btn confirm';
      btn.textContent = this.wheelSpinning ? 'GIRANDO...' : 'GIRAR GRATIS (1 HOY)';
    } else if (tickets > 0) {
      stEl.style.color = '#c7d2fe';
      stEl.textContent = `Tirada gratis usada hoy. Tienes ${tickets} ${tickets === 1 ? 'Ticket' : 'Tickets'} disponibles.`;
      btn.disabled = this.wheelSpinning;
      btn.className = 'retro-btn primary';
      btn.textContent = this.wheelSpinning ? 'GIRANDO...' : 'GIRAR (1 TICKET)';
    } else {
      stEl.style.color = '#fde047';
      stEl.textContent = 'Tirada gratis usada hoy y 0 Tickets. Consigue Tickets en Misiones, Fiesta o Tienda Especial.';
      btn.disabled = true;
      btn.className = 'retro-btn';
      btn.textContent = 'SIN TICKETS';
    }

    const legend = document.getElementById('roulettePrizesList');
    if (legend && !legend.dataset.built) {
      legend.innerHTML = ROULETTE_PRIZES.map(p => `
        <div class="roulette-legend-item">
          <span class="roulette-swatch" style="background:${p.color};"></span>
          <div style="min-width:0;">
            <strong style="color:var(--gba-gold); display:block;">${p.label}</strong>
            <span style="font-size:0.74rem; color:#cbd5e1;">${p.desc}</span>
          </div>
        </div>
      `).join('');
      legend.dataset.built = '1';
    }
    this.drawRouletteWheel(this.wheelAngle);
  }

  drawRouletteWheel(angleRad = 0, winIdx = -1) {
    const canvas = document.getElementById('rouletteWheelCanvas');
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    const cx = w / 2;
    const cy = h / 2;
    const outerR = Math.min(cx, cy) - 8;
    const wheelR = outerR - 14;
    const count = ROULETTE_PRIZES.length;
    const slice = (Math.PI * 2) / count;

    ctx.clearRect(0, 0, w, h);

    ctx.beginPath();
    ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
    ctx.fillStyle = '#0a0b0e';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#f4f1e6';
    ctx.stroke();

    const bulbs = 16;
    for (let i = 0; i < bulbs; i++) {
      const ba = (i / bulbs) * Math.PI * 2;
      const bx = cx + Math.cos(ba) * (outerR - 7);
      const by = cy + Math.sin(ba) * (outerR - 7);
      const lit = (i + this.wheelLightsPhase) % 2 === 0;
      ctx.beginPath();
      ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = lit ? '#fde047' : '#334155';
      ctx.fill();
    }

    const baseOffset = -Math.PI / 2;
    for (let i = 0; i < count; i++) {
      const prize = ROULETTE_PRIZES[i];
      const start = baseOffset + angleRad + i * slice;
      const end = start + slice;

      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, wheelR, start, end);
      ctx.closePath();
      ctx.fillStyle = prize.color;
      ctx.fill();
      ctx.lineWidth = winIdx === i ? 4 : 2;
      ctx.strokeStyle = winIdx === i ? '#fde047' : '#0a0b0e';
      ctx.stroke();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(start + slice / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = prize.textColor || '#f4f1e6';
      ctx.font = '700 12px "Pixelify Sans", monospace';
      ctx.fillText(prize.shortLabel, wheelR - 12, 0);
      ctx.restore();
    }

    ctx.beginPath();
    ctx.arc(cx, cy, 22, 0, Math.PI * 2);
    ctx.fillStyle = '#141820';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#e6b800';
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#e6b800';
    ctx.fill();
  }

  pickWeightedRouletteIndex() {
    const total = ROULETTE_PRIZES.reduce((acc, p) => acc + p.weight, 0);
    let r = Math.random() * total;
    for (let i = 0; i < ROULETTE_PRIZES.length; i++) {
      r -= ROULETTE_PRIZES[i].weight;
      if (r <= 0) return i;
    }
    return 0;
  }

  spinRoulette() {
    if (this.wheelSpinning) return;
    const isFree = this.data.hasFreeDailySpin();
    if (isFree) {
      this.data.markFreeDailySpinUsed();
    } else if (!this.data.consumeTicket(1)) {
      this.sound.playCancel();
      this.renderRouletteScreen();
      return;
    }

    this.wheelSpinning = true;
    this.sound.playConfirm();
    this.updateGlobalCounters();
    this.renderRouletteScreen();
    document.getElementById('rouletteResultCard').style.display = 'none';

    const chosenIdx = this.pickWeightedRouletteIndex();
    const count = ROULETTE_PRIZES.length;
    const slice = (Math.PI * 2) / count;
    const targetSectorAngle = -(chosenIdx + 0.5) * slice + (Math.random() - 0.5) * (slice * 0.45);
    const fullSpins = 6 * Math.PI * 2;
    const normCur = ((this.wheelAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const normTarget = ((targetSectorAngle % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const deltaAngle = fullSpins + ((normTarget - normCur + Math.PI * 2) % (Math.PI * 2));
    const startAngle = this.wheelAngle;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration = reducedMotion ? 220 : 3800;
    const t0 = performance.now();
    let lastTickStep = Math.floor(startAngle / slice);

    const step = (now) => {
      const elapsed = now - t0;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      this.wheelAngle = startAngle + deltaAngle * eased;
      this.wheelLightsPhase = Math.floor(elapsed / 90) % 2;

      const curTickStep = Math.floor(this.wheelAngle / slice);
      if (curTickStep !== lastTickStep) {
        lastTickStep = curTickStep;
        this.sound.playRouletteTick(curTickStep);
      }

      this.drawRouletteWheel(this.wheelAngle, t >= 1 ? chosenIdx : -1);

      if (t < 1) {
        this.wheelRafId = requestAnimationFrame(step);
      } else {
        this.wheelSpinning = false;
        this.wheelRafId = null;
        this.finishRouletteSpin(ROULETTE_PRIZES[chosenIdx]);
      }
    };
    this.wheelRafId = requestAnimationFrame(step);
  }

  finishRouletteSpin(prize) {
    this.data.meta.stats.rouletteSpins = (this.data.meta.stats.rouletteSpins || 0) + 1;
    let detail = prize.desc;
    let speciesId = null;
    let isShiny = false;

    if (prize.id === 'POCION_MAXIMA' || prize.id === 'max_potion') {
      this.data.addBagItem('hyperpotion', 2);
      this.data.addBagItem('fullheal', 1);
      this.sound.playConfirm();
      detail = '+2 Hiperpociones y +1 Cura Total añadidos a tu mochila.';
    } else if (prize.id === 'MONEDAS_1000' || prize.id === 'coins_1000') {
      this.data.addCoins(1000);
      this.sound.playVictory();
      detail = '+1.000 Monedas añadidas a tu saldo.';
    } else if (prize.id === 'PIEDRA_EVOLUTIVA' || prize.id === 'evolution_stone') {
      this.data.addBagItem('rarecandy', 1);
      this.data.addCoins(300);
      this.sound.playVictory();
      detail = '¡Kit Evolutivo! +1 Caramelo Raro y +300 Monedas recibidos.';
    } else if (prize.id === 'CARAMELO_RARO' || prize.id === 'rare_candy') {
      this.data.addBagItem('rarecandy', 1);
      this.sound.playLevelUp();
      detail = '+1 Caramelo Raro añadido a tu mochila (úsalo en Caja PC).';
    } else if (prize.id === 'HUEVO_MISTERIOSO' || prize.id === 'mystery_egg') {
      const eggPool = [133, 147, 175, 246, 371, 447];
      speciesId = eggPool[Math.floor(Math.random() * eggPool.length)];
      isShiny = Math.random() < 0.25;
      const sp = this.data.getPokemonById(speciesId);
      const dest = this.data.grantPokemon(this.data.buildMember(speciesId, 30, { shiny: isShiny, item: 'sitrusberry' }));
      this.data.addBox('gold', 1);
      detail = `¡Eclosionó un ${sp.name}${isShiny ? ' Shiny ★' : ''} Nv.30 en ${dest === 'team' ? 'tu Equipo' : 'Reserva PC'} +1 Caja Dorada!`;
      if (isShiny) this.sound.playShiny(); else this.sound.playVictory();
    } else if (prize.id === 'GEMAS_500' || prize.id === 'gems_500') {
      this.data.addCoins(500);
      this.data.addActivityTokens(5);
      this.data.addTickets(2);
      this.sound.playJackpot();
      detail = '¡Lote de Gemas! +500 Monedas, +5 Fichas de Actividad y +2 Tickets de Ruleta.';
    } else if (prize.id === 'TICKET_SHINY' || prize.id === 'shiny_ticket') {
      this.data.addBagItem('shinycapsule', 1);
      this.data.unlockMod('shinyLuck', true);
      this.sound.playShiny();
      detail = '¡Ticket Shiny obtenido! +1 Cápsula Shiny lista para usar en Caja PC.';
    } else if (prize.id === 'MASTER_BALL' || prize.id === 'master_ball') {
      this.data.addBagItem('masterball', 1);
      this.sound.playJackpot();
      detail = '¡PREMIO LEGENDARIO! +1 Master Ball infalible lista en tu mochila.';
    } else if (prize.id === 'coins_small') {
      this.data.addCoins(150);
      this.sound.playConfirm();
    } else if (prize.id === 'tokens_2') {
      this.data.addActivityTokens(2);
      this.sound.playConfirm();
    } else if (prize.id === 'coins_med') {
      this.data.addCoins(450);
      this.sound.playVictory();
    } else if (prize.id === 'tickets_2') {
      this.data.addTickets(2);
      this.sound.playLevelUp();
    } else if (prize.id === 'box_christmas') {
      const boxTier = Math.random() < 0.3 ? 'gold' : 'snow';
      this.data.addBox(boxTier, 1);
      detail = boxTier === 'gold'
        ? '¡Suerte extra! +1 Caja Dorada de Navidad añadida.'
        : '+1 Caja Nevado añadida al Evento Navidad.';
      this.sound.playVictory();
    } else if (prize.id === 'broken_item') {
      const brokenIds = ['brokencharm', 'vampireclaw', 'chaosorb', 'infinitescarf', 'goldberry'];
      const locked = brokenIds.filter(id => !this.data.meta.unlockedItems.includes(id));
      if (locked.length > 0) {
        const pick = locked[Math.floor(Math.random() * locked.length)];
        this.data.unlockItem(pick);
        detail = `¡Desbloqueado ${ITEMS_DB[pick]?.name || pick} para equipar en Caja PC!`;
      } else {
        this.data.addCoins(800);
        this.data.addBagItem('rarecandy', 2);
        detail = 'Ya tenías todos los objetos rotos: +800 Monedas y Caramelo Raro x2.';
      }
      this.sound.playJackpot();
    } else if (prize.id === 'coins_jackpot') {
      this.data.addCoins(1500);
      this.data.addActivityTokens(1);
      this.sound.playJackpot();
    } else if (prize.id === 'shiny_legend') {
      const pool = [144, 150, 149, 248, 376, 445, 635, 637];
      speciesId = pool[Math.floor(Math.random() * pool.length)];
      isShiny = true;
      const sp = this.data.getPokemonById(speciesId);
      const dest = this.data.grantPokemon(this.data.buildMember(speciesId, 55, { shiny: true, item: 'goldberry' }));
      detail = `¡PREMIO MÁXIMO! ${sp.name} Shiny Nv.55 enviado a ${dest === 'team' ? 'tu Equipo' : 'Reserva PC'}.`;
      this.sound.playShiny();
    }

    this.data.saveMeta();
    this.recordActivityAndToast('spins', 1);
    this.checkAchievements(true);
    this.updateGlobalCounters();
    this.renderRouletteScreen();

    const resCard = document.getElementById('rouletteResultCard');
    const port = document.getElementById('rouletteRewardPortrait');
    document.getElementById('rouletteResultTitle').textContent = `¡Has ganado: ${prize.label}!`;
    document.getElementById('rouletteResultDesc').textContent = detail;
    if (speciesId) {
      port.style.display = 'block';
      this.bindPortraitWithFallback(port, speciesId, isShiny);
    } else {
      port.style.display = 'none';
    }
    resCard.style.display = 'block';
  }

  /* ================= MODOS DE FIESTA / MINIJUEGOS ================= */

  stopPartyMinigames() {
    clearInterval(this.silTimerId);
    clearInterval(this.duelTimerId);
    this.silTimerId = null;
    this.duelTimerId = null;
  }

  openPartyScreen() {
    this.stopPartyMinigames();
    document.getElementById('partyHubGrid').style.display = 'grid';
    document.getElementById('partySilhouetteGame').style.display = 'none';
    document.getElementById('partyDuelGame').style.display = 'none';

    const ps = this.data.meta.partyStats || {};
    document.getElementById('silBestBadge').textContent = `Récord: ${ps.silhouetteBest || 0}`;
    document.getElementById('chaosWinsBadge').textContent = `Victorias: ${ps.chaosWins || 0}`;
    document.getElementById('duelBestBadge').textContent = `Récord: ${ps.duelBest || 0}`;
    document.getElementById('survBestBadge').textContent = `Oleada máx: ${ps.survivorBestWave || 0}`;
    document.getElementById('partyBonusBadge').style.display = ps.fiestaBonusUnlocked ? 'inline-block' : 'none';

    this.showScreen('party');
  }

  launchChaosBattle() {
    const pTeam = [];
    const pool = [...this.data.getAllPokemon()];
    for (let i = 0; i < 3; i++) {
      const sp = pool[Math.floor(Math.random() * pool.length)];
      pTeam.push(this.data.buildMember(sp.id, 50, {
        shiny: Math.random() < 0.25,
        item: i === 0 ? 'chaosorb' : 'lifeorb'
      }));
    }
    const eTeam = this.buildRandomEnemyTeam(3, 50);
    const arenas = ['stadium', 'volcano', 'ruins', 'snow', 'grass'];
    const arena = arenas[Math.floor(Math.random() * arenas.length)];
    this.engine.startBattle({ mode: 'chaos', playerMembers: pTeam, enemyMembers: eTeam, difficulty: 'trainer', arena });
  }

  launchSurvivorRun() {
    let lead = this.data.playerTeam[0]
      ? { ...this.data.playerTeam[0], level: 50, currentHp: undefined, status: null }
      : this.data.buildMember(6, 50);
    const enemies = this.buildRandomEnemyTeam(1, 42);
    this.engine.startBattle({
      mode: 'survivor',
      playerMembers: [lead],
      enemyMembers: enemies,
      difficulty: 'trainer',
      arena: 'stadium',
      survivorWave: 1
    });
  }

  startSilhouetteGame() {
    this.stopPartyMinigames();
    document.getElementById('partyHubGrid').style.display = 'none';
    document.getElementById('partyDuelGame').style.display = 'none';
    document.getElementById('partySilhouetteGame').style.display = 'flex';

    this.silState = {
      streak: 0,
      coinsTotal: 0,
      ticketsTotal: 0,
      tokensTotal: 0,
      ended: false,
      locked: false,
      target: null,
      timeLeft: 12.0
    };
    this.nextSilhouetteRound();
  }

  nextSilhouetteRound() {
    clearInterval(this.silTimerId);
    const all = this.data.getAllPokemon();
    const target = all[Math.floor(Math.random() * all.length)];
    const decoys = all.filter(p => p.id !== target.id);
    const options = [target];
    while (options.length < 4 && decoys.length > 0) {
      options.push(decoys.splice(Math.floor(Math.random() * decoys.length), 1)[0]);
    }
    options.sort(() => Math.random() - 0.5);

    this.silState.target = target;
    this.silState.locked = false;
    this.silState.ended = false;
    this.silState.timeLeft = 12.0;

    document.getElementById('silStreakLabel').textContent = `Racha: ${this.silState.streak}`;
    document.getElementById('silRewardLabel').textContent = `${this.silState.coinsTotal} M · ${this.silState.ticketsTotal} T`;
    document.getElementById('silFeedbackBox').style.display = 'none';
    const inp = document.getElementById('silAnswerInput');
    inp.value = '';
    inp.disabled = false;
    document.getElementById('btnSilSubmitText').disabled = false;
    document.getElementById('silHintText').textContent = `Pista: Tipo ${options[0] ? TYPE_META[target.types[0]]?.es || '' : ''}`;

    const img = document.getElementById('silPokemonImg');
    img.classList.add('is-hidden');
    this.bindPortraitWithFallback(img, target.id, false, 'Normal');

    const optGrid = document.getElementById('silOptionsGrid');
    optGrid.innerHTML = '';
    options.forEach(sp => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'retro-btn';
      btn.textContent = sp.name;
      btn.addEventListener('click', () => this.submitSilhouetteGuess(sp.name));
      optGrid.appendChild(btn);
    });

    const tick = () => {
      if (!this.silState || this.silState.locked) return;
      this.silState.timeLeft = Math.max(0, Number((this.silState.timeLeft - 0.1).toFixed(1)));
      document.getElementById('silTimerText').textContent = `${this.silState.timeLeft.toFixed(1)}s`;
      document.getElementById('silTimerBar').style.width = `${(this.silState.timeLeft / 12.0) * 100}%`;
      if (this.silState.timeLeft <= 0) {
        clearInterval(this.silTimerId);
        this.submitSilhouetteGuess('__TIMEOUT__');
      }
    };
    tick();
    this.silTimerId = setInterval(tick, 100);
  }

  submitSilhouetteGuess(rawGuess) {
    if (!this.silState || this.silState.locked) return;
    this.silState.locked = true;
    clearInterval(this.silTimerId);

    const normalize = (s) => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const target = this.silState.target;
    const isCorrect = normalize(rawGuess) === normalize(target.name);

    document.getElementById('silPokemonImg').classList.remove('is-hidden');
    document.querySelectorAll('#silOptionsGrid button').forEach(b => { b.disabled = true; });
    document.getElementById('silAnswerInput').disabled = true;
    document.getElementById('btnSilSubmitText').disabled = true;

    const fbBox = document.getElementById('silFeedbackBox');
    const fbText = document.getElementById('silFeedbackText');
    const nextBtn = document.getElementById('btnSilNextAction');

    if (isCorrect) {
      this.silState.streak += 1;
      const mult = this.data.meta.partyStats?.fiestaBonusUnlocked ? 1.5 : 1;
      const roundCoins = Math.round((45 + this.silState.streak * 10) * mult);
      this.silState.coinsTotal += roundCoins;
      this.data.addCoins(roundCoins);

      let extraText = '';
      if (this.silState.streak % 3 === 0) {
        this.silState.ticketsTotal += 1;
        this.silState.tokensTotal += 1;
        this.data.addTickets(1);
        this.data.addActivityTokens(1);
        extraText = ' +1 Ticket Ruleta y +1 Ficha de Actividad!';
        this.sound.playLevelUp();
      } else {
        this.sound.playConfirm();
      }

      if (this.silState.streak > (this.data.meta.partyStats.silhouetteBest || 0)) {
        this.data.meta.partyStats.silhouetteBest = this.silState.streak;
      }
      this.data.saveMeta();
      this.updateGlobalCounters();

      document.getElementById('silStreakLabel').textContent = `Racha: ${this.silState.streak}`;
      document.getElementById('silRewardLabel').textContent = `${this.silState.coinsTotal} M · ${this.silState.ticketsTotal} T`;
      fbText.style.color = '#146334';
      fbText.textContent = `¡Correcto! Era ${target.name}. +${roundCoins} monedas.${extraText}`;
      nextBtn.textContent = 'Siguiente Silueta';
      this.silState.ended = false;
      fbBox.style.display = 'block';
    } else {
      this.sound.playCancel();
      this.finishSilhouetteSession(false, rawGuess === '__TIMEOUT__' ? 'Se acabó el tiempo.' : `Incorrecto.`);
    }
  }

  finishSilhouetteSession(manualExit = false, reason = '') {
    clearInterval(this.silTimerId);
    if (!this.silState) {
      this.openPartyScreen();
      return;
    }

    if (this.silState.streak > 0) {
      this.data.meta.stats.partyGamesPlayed = (this.data.meta.stats.partyGamesPlayed || 0) + 1;
      this.data.saveMeta();
      this.recordActivityAndToast('minigames', 1);
      this.checkAchievements(true);
      this.updateGlobalCounters();
    }

    if (manualExit) {
      this.openPartyScreen();
      return;
    }

    this.silState.ended = true;
    const fbBox = document.getElementById('silFeedbackBox');
    const fbText = document.getElementById('silFeedbackText');
    const nextBtn = document.getElementById('btnSilNextAction');
    fbText.style.color = '#b91c1c';
    fbText.textContent = `${reason} Era ${this.silState.target?.name}. Racha final: ${this.silState.streak} (Total ganado: ${this.silState.coinsTotal} M, ${this.silState.ticketsTotal} Tickets).`;
    nextBtn.textContent = 'Jugar Otra Vez';
    fbBox.style.display = 'block';
  }

  startTypeDuelGame() {
    this.stopPartyMinigames();
    document.getElementById('partyHubGrid').style.display = 'none';
    document.getElementById('partySilhouetteGame').style.display = 'none';
    document.getElementById('partyDuelGame').style.display = 'flex';
    document.getElementById('duelEndActions').style.display = 'none';
    document.getElementById('duelFeedback').textContent = '';

    this.duelState = {
      score: 0,
      combo: 0,
      maxCombo: 0,
      timeLeft: 30.0,
      ended: false,
      currentTypes: ['normal']
    };

    this.nextDuelQuestion();

    const tick = () => {
      if (!this.duelState || this.duelState.ended) return;
      this.duelState.timeLeft = Math.max(0, Number((this.duelState.timeLeft - 0.1).toFixed(1)));
      document.getElementById('duelTimerText').textContent = `${this.duelState.timeLeft.toFixed(1)}s`;
      document.getElementById('duelTimerBar').style.width = `${(this.duelState.timeLeft / 30.0) * 100}%`;
      if (this.duelState.timeLeft <= 0) {
        this.finishTypeDuel(false);
      }
    };
    tick();
    this.duelTimerId = setInterval(tick, 100);
  }

  nextDuelQuestion() {
    if (!this.duelState || this.duelState.ended) return;
    const all = this.data.getAllPokemon();
    const typeKeys = Object.keys(TYPE_META);

    let foe = all[Math.floor(Math.random() * all.length)];
    let seTypes = [];
    let nonSeTypes = [];
    for (let attempt = 0; attempt < 10; attempt++) {
      seTypes = typeKeys.filter(t => this.engine.getTypeEffectiveness(t, foe.types) >= 2);
      nonSeTypes = typeKeys.filter(t => this.engine.getTypeEffectiveness(t, foe.types) <= 1);
      if (seTypes.length >= 1 && nonSeTypes.length >= 3) break;
      foe = all[Math.floor(Math.random() * all.length)];
    }

    const correctType = seTypes[Math.floor(Math.random() * seTypes.length)] || 'fighting';
    const decoyPool = [...nonSeTypes];
    const choices = [correctType];
    while (choices.length < 4 && decoyPool.length > 0) {
      choices.push(decoyPool.splice(Math.floor(Math.random() * decoyPool.length), 1)[0]);
    }
    choices.sort(() => Math.random() - 0.5);

    this.duelState.currentTypes = foe.types;
    document.getElementById('duelFoeName').textContent = foe.name;
    document.getElementById('duelFoeTypes').innerHTML = this.renderTypeTags(foe.types);
    this.bindPortraitWithFallback(document.getElementById('duelFoeImg'), foe.id, false, 'Normal');
    document.getElementById('duelScoreLabel').textContent = `Aciertos: ${this.duelState.score}`;
    document.getElementById('duelComboLabel').textContent = `Combo x${Math.max(1, this.duelState.combo)}`;

    const grid = document.getElementById('duelOptionsGrid');
    grid.innerHTML = '';
    choices.forEach(tKey => {
      const m = TYPE_META[tKey];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'duel-type-btn';
      btn.style.background = m.color;
      btn.textContent = m.es;
      btn.addEventListener('click', () => this.answerTypeDuel(tKey));
      grid.appendChild(btn);
    });
  }

  answerTypeDuel(atkType) {
    if (!this.duelState || this.duelState.ended) return;
    const eff = this.engine.getTypeEffectiveness(atkType, this.duelState.currentTypes);
    const fb = document.getElementById('duelFeedback');
    if (eff >= 2) {
      this.duelState.score += 1;
      this.duelState.combo += 1;
      this.duelState.maxCombo = Math.max(this.duelState.maxCombo, this.duelState.combo);
      this.sound.playHit(eff);
      fb.style.color = '#86efac';
      fb.textContent = `¡${TYPE_META[atkType].es} x${eff} SÚPER EFICAZ! (+1)`;
      this.nextDuelQuestion();
    } else {
      this.duelState.combo = 0;
      this.sound.playCancel();
      fb.style.color = '#fca5a5';
      fb.textContent = `${TYPE_META[atkType].es} solo hace x${eff}. Combo reiniciado.`;
      document.getElementById('duelComboLabel').textContent = 'Combo x1';
    }
  }

  finishTypeDuel(manualExit = false) {
    clearInterval(this.duelTimerId);
    if (!this.duelState || this.duelState.ended) {
      if (manualExit) this.openPartyScreen();
      return;
    }
    this.duelState.ended = true;

    if (manualExit) {
      this.openPartyScreen();
      return;
    }

    document.querySelectorAll('#duelOptionsGrid button').forEach(b => { b.disabled = true; });
    const score = this.duelState.score;
    const fiestaMult = this.data.meta.partyStats?.fiestaBonusUnlocked ? 1.5 : 1;
    const coins = Math.max(25, Math.round(score * 18 * fiestaMult));
    const tokens = score >= 14 ? 3 : (score >= 8 ? 2 : (score >= 3 ? 1 : 0));
    const tickets = score >= 12 ? 2 : (score >= 6 ? 1 : 0);

    this.data.addCoins(coins);
    if (tokens > 0) this.data.addActivityTokens(tokens);
    if (tickets > 0) this.data.addTickets(tickets);
    if (score > (this.data.meta.partyStats.duelBest || 0)) {
      this.data.meta.partyStats.duelBest = score;
    }
    this.data.meta.stats.partyGamesPlayed = (this.data.meta.stats.partyGamesPlayed || 0) + 1;
    this.data.saveMeta();
    if (score > 0) this.recordActivityAndToast('duelHits', score);
    this.recordActivityAndToast('minigames', 1);
    this.checkAchievements(true);
    this.updateGlobalCounters();

    this.sound.playVictory();
    const fb = document.getElementById('duelFeedback');
    fb.style.color = '#fde047';
    fb.textContent = `¡Tiempo! Aciertos: ${score} (Máx combo x${this.duelState.maxCombo}). Premio: +${coins} Monedas · +${tickets} Tickets · +${tokens} Fichas.`;
    document.getElementById('duelEndActions').style.display = 'flex';
  }

  /* ================= RACHA DIARIA Y MISIONES ================= */

  openStreakScreen() {
    this.data.checkAndUpdateLoginStreak();
    this.data.ensureMissionsSync();
    this.renderStreakScreen();
    this.showScreen('streak');
  }

  renderStreakScreen() {
    const st = this.data.checkAndUpdateLoginStreak();
    const canClaim = this.data.canClaimStreakToday();
    const curDay = st.cycleDay || 1;

    document.getElementById('streakCountBadge').textContent = `Racha: ${st.count} ${st.count === 1 ? 'día' : 'días'}`;
    const claimBtn = document.getElementById('btnClaimStreakToday');
    claimBtn.disabled = !canClaim;
    claimBtn.className = `retro-btn sm ${canClaim ? 'confirm' : ''}`;
    claimBtn.textContent = canClaim ? `Reclamar Día ${curDay}` : `Día ${curDay} Reclamado`;

    const grid = document.getElementById('streakDaysGrid');
    grid.innerHTML = '';
    STREAK_REWARDS.forEach(rw => {
      const done = rw.day < curDay || (rw.day === curDay && !canClaim);
      const isCur = rw.day === curDay && canClaim;
      const card = document.createElement('div');
      card.className = `streak-day-card ${done ? 'done' : (isCur ? 'current' : '')}`;
      card.innerHTML = `
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:4px;">
            <strong class="tabular-nums" style="color:var(--gba-gold); font-size:0.9rem;">Día ${rw.day}</strong>
            <span style="font-size:0.72rem; font-weight:700; color:${done ? '#86efac' : (isCur ? '#fde047' : '#94a3b8')};">
              ${done ? 'OK' : (isCur ? 'HOY' : 'PEND')}
            </span>
          </div>
          <p style="font-size:0.76rem; color:#f4f1e6; margin-top:6px;">${rw.desc}</p>
        </div>
      `;
      grid.appendChild(card);
    });

    const missions = this.data.ensureMissionsSync();

    const wBox = document.getElementById('weeklyChallengeBox');
    const wState = missions.weekly;
    const wDef = WEEKLY_CHALLENGES_POOL.find(w => w.id === wState?.id) || WEEKLY_CHALLENGES_POOL[0];
    const wProg = Math.min(wDef.target, wState?.progress || 0);
    const wReady = wProg >= wDef.target && !wState?.claimed;
    const wPct = Math.min(100, Math.round((wProg / wDef.target) * 100));

    wBox.innerHTML = `
      <div class="mission-card ${wState?.claimed ? 'claimed' : (wReady ? 'ready' : '')}">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
          <div>
            <strong style="color:var(--gba-gold);">${wDef.title}</strong>
            <p style="font-size:0.84rem; color:#cbd5e1; margin-top:2px;">${wDef.desc}</p>
            <p style="font-size:0.78rem; color:#99f6e4; margin-top:4px;">Recompensa: +${wDef.rewardTokens} Fichas · +${wDef.rewardTickets} Tickets · +${wDef.rewardCoins} M + Caja Dorada</p>
          </div>
          <button class="retro-btn sm ${wReady ? 'confirm' : ''}" id="btnClaimWeekly" type="button" ${wReady ? '' : 'disabled'}>
            ${wState?.claimed ? 'Completado' : (wReady ? 'Reclamar' : `${wProg}/${wDef.target}`)}
          </button>
        </div>
        <div class="yt-progress-track"><div class="yt-progress-fill" style="width:${wPct}%;"></div></div>
      </div>
    `;
    if (wReady) {
      document.getElementById('btnClaimWeekly').addEventListener('click', () => this.claimWeeklyChallenge());
    }

    const dGrid = document.getElementById('dailyMissionsGrid');
    dGrid.innerHTML = '';
    missions.daily.forEach((mState, idx) => {
      const mDef = DAILY_MISSIONS_POOL.find(d => d.id === mState.id);
      if (!mDef) return;
      const prog = Math.min(mDef.target, mState.progress || 0);
      const ready = prog >= mDef.target && !mState.claimed;
      const pct = Math.min(100, Math.round((prog / mDef.target) * 100));

      const card = document.createElement('div');
      card.className = `mission-card ${mState.claimed ? 'claimed' : (ready ? 'ready' : '')}`;
      card.innerHTML = `
        <div>
          <div style="display:flex; justify-content:space-between; align-items:center; gap:6px;">
            <strong style="color:var(--gba-gold);">${mDef.title}</strong>
            <span class="ver-tag tabular-nums">${prog}/${mDef.target}</span>
          </div>
          <p style="font-size:0.82rem; color:#cbd5e1; margin-top:4px;">${mDef.desc}</p>
          <p style="font-size:0.76rem; color:#99f6e4; margin-top:4px;">+${mDef.rewardTokens} Fichas${mDef.rewardTickets ? ` · +${mDef.rewardTickets} Ticket` : ''} · +${mDef.rewardCoins} M</p>
        </div>
        <div style="display:flex; flex-direction:column; gap:6px;">
          <div class="yt-progress-track"><div class="yt-progress-fill" style="width:${pct}%;"></div></div>
          <button class="retro-btn sm ${ready ? 'confirm' : ''}" type="button" ${ready ? '' : 'disabled'}>
            ${mState.claimed ? 'Reclamada' : (ready ? 'Reclamar Premio' : 'En progreso')}
          </button>
        </div>
      `;
      if (ready) {
        card.querySelector('button').addEventListener('click', () => this.claimDailyMission(idx));
      }
      dGrid.appendChild(card);
    });
  }

  handleClaimStreakClick() {
    const reward = this.data.claimLoginStreakToday();
    if (!reward) return;
    this.sound.playStreak();
    this.showToast(reward.title.toUpperCase(), reward.desc);
    this.checkAchievements(true);
    this.updateGlobalCounters();
    this.renderMainMenu();
    this.renderStreakScreen();
  }

  claimDailyMission(idx) {
    const mState = this.data.meta.missions?.daily?.[idx];
    if (!mState || mState.claimed) return;
    const mDef = DAILY_MISSIONS_POOL.find(d => d.id === mState.id);
    if (!mDef || (mState.progress || 0) < mDef.target) return;

    mState.claimed = true;
    this.data.addActivityTokens(mDef.rewardTokens || 0);
    if (mDef.rewardTickets) this.data.addTickets(mDef.rewardTickets);
    if (mDef.rewardCoins) this.data.addCoins(mDef.rewardCoins);
    this.data.saveMeta();

    this.sound.playVictory();
    this.showToast('MISIÓN RECLAMADA', `${mDef.title}: +${mDef.rewardTokens} Fichas y recompensas.`);
    this.checkAchievements(true);
    this.updateGlobalCounters();
    this.renderMainMenu();
    this.renderStreakScreen();
  }

  claimWeeklyChallenge() {
    const wState = this.data.meta.missions?.weekly;
    if (!wState || wState.claimed) return;
    const wDef = WEEKLY_CHALLENGES_POOL.find(w => w.id === wState.id);
    if (!wDef || (wState.progress || 0) < wDef.target) return;

    wState.claimed = true;
    this.data.addActivityTokens(wDef.rewardTokens || 0);
    if (wDef.rewardTickets) this.data.addTickets(wDef.rewardTickets);
    if (wDef.rewardCoins) this.data.addCoins(wDef.rewardCoins);
    if (wDef.boxId) this.data.addBox(wDef.boxId, 1);
    this.data.saveMeta();

    this.sound.playJackpot();
    this.showToast('DESAFÍO SEMANAL', `¡Recompensa semanal obtenida (+${wDef.rewardTokens} Fichas y Caja Dorada)!`);
    this.checkAchievements(true);
    this.updateGlobalCounters();
    this.renderMainMenu();
    this.renderStreakScreen();
  }

  /* ========================================================================
     GLOBAL NOTICE BANNER, SERVER MAINTENANCE & ADMIN PANEL (FIREBASE)
     ======================================================================== */

  isMaintenanceModeActiveForUser() {
    return Boolean(this.liveConfig?.isMaintenanceActive?.()) && !this.isAdminBypassed;
  }

  handleLiveConfigUpdate(state, source) {
    this.applyLiveConfigUI();
    if (document.getElementById('modal-admin-panel')?.classList.contains('open')) {
      this.syncAdminPanelFields();
    }
  }

  applyLiveConfigUI() {
    if (!this.liveConfig) return;
    const state = this.liveConfig.getState();

    // 1. Banner superior de aviso global
    const bannerEl = document.getElementById('globalNoticeBanner');
    const badgeEl = document.getElementById('globalNoticeBadge');
    const textEl = document.getElementById('globalNoticeText');

    if (bannerEl && badgeEl && textEl) {
      if (this.liveConfig.isBannerActive()) {
        const b = state.banner;
        bannerEl.style.display = 'flex';
        bannerEl.className = `global-notice-banner notice-${b.style || 'info'}`;
        const labels = { info: 'INFO', event: 'EVENTO', alert: 'ALERTA' };
        badgeEl.textContent = labels[b.style] || 'INFO';
        textEl.textContent = b.text;
      } else {
        bannerEl.style.display = 'none';
      }
    }

    // 2. Pantalla de cierre por mantenimiento
    const maintOverlay = document.getElementById('screen-maintenance');
    const maintMsg = document.getElementById('maintenanceDisplayMessage');
    const maintEstBox = document.getElementById('maintenanceDetailsBox');
    const maintEst = document.getElementById('maintenanceDisplayEstimate');
    const bypassBanner = document.getElementById('adminBypassBanner');
    const maintSyncStatus = document.getElementById('maintenanceSyncStatus');

    const isMaint = this.liveConfig.isMaintenanceActive();

    if (maintSyncStatus) {
      const modeText = this.liveConfig.hasFirebaseConfig() ? 'Firebase (Online)' : 'Modo Local (Respaldo)';
      maintSyncStatus.textContent = `Estado sincronizado: ${modeText}`;
    }

    if (isMaint) {
      if (maintMsg) maintMsg.textContent = state.maintenance.message || 'Servidores temporalmente cerrados por mantenimiento.';
      if (maintEstBox && maintEst) {
        if (state.maintenance.estimatedReturn) {
          maintEstBox.style.display = 'inline-flex';
          maintEst.textContent = state.maintenance.estimatedReturn;
        } else {
          maintEstBox.style.display = 'none';
        }
      }

      if (this.isAdminBypassed) {
        if (maintOverlay) maintOverlay.style.display = 'none';
        if (bypassBanner) bypassBanner.style.display = 'flex';
      } else {
        if (maintOverlay) maintOverlay.style.display = 'flex';
        if (bypassBanner) bypassBanner.style.display = 'none';
        if (this.p2p && this.p2p.status !== 'idle') {
          this.p2p.leaveRoom('Servidores cerrados por mantenimiento.');
        }
      }
    } else {
      if (maintOverlay) maintOverlay.style.display = 'none';
      if (bypassBanner) bypassBanner.style.display = 'none';
    }
  }

  initAdminAndLiveConfig() {
    // Cerrar aviso localmente
    const btnDismissNotice = document.getElementById('btnDismissGlobalNotice');
    if (btnDismissNotice) {
      btnDismissNotice.addEventListener('click', () => {
        this.sound.playClick();
        this.liveConfig.dismissBannerLocally();
        this.applyLiveConfigUI();
      });
    }

    // Botones del ribbon de bypass admin
    const btnOpenAdminBypass = document.getElementById('btnOpenAdminPanelFromBypass');
    if (btnOpenAdminBypass) {
      btnOpenAdminBypass.addEventListener('click', () => {
        this.sound.playClick();
        this.openAdminPanel();
      });
    }
    const btnLogoutAdmin = document.getElementById('btnLogoutAdmin');
    if (btnLogoutAdmin) {
      btnLogoutAdmin.addEventListener('click', () => {
        this.sound.playCancel();
        this.isAdminAuthenticated = false;
        this.isAdminBypassed = false;
        this.applyLiveConfigUI();
        this.showToast('SESIÓN ADMIN CERRADA', 'Has salido del modo administrador.');
      });
    }

    // Botones de la pantalla de mantenimiento
    const btnMaintRetry = document.getElementById('btnMaintRetry');
    if (btnMaintRetry) {
      btnMaintRetry.addEventListener('click', async () => {
        this.sound.playClick();
        btnMaintRetry.disabled = true;
        const st = await this.liveConfig.syncOnce();
        btnMaintRetry.disabled = false;
        this.applyLiveConfigUI();
        if (!st.maintenance?.active) {
          this.sound.playConfirm();
          this.showToast('SERVIDORES ABIERTOS', '¡El mantenimiento ha finalizado!');
        } else {
          this.showToast('MANTENIMIENTO', 'Los servidores siguen en mantenimiento.');
        }
      });
    }

    // Formulario de autenticación admin
    const btnSubmitAuth = document.getElementById('btnSubmitAdminAuth');
    if (btnSubmitAuth) {
      btnSubmitAuth.addEventListener('click', () => this.handleAdminAuthSubmit());
    }
    const formAuth = document.getElementById('formAdminAuth');
    if (formAuth) {
      formAuth.addEventListener('submit', (e) => {
        e.preventDefault();
        this.handleAdminAuthSubmit();
      });
    }
    const inpPass = document.getElementById('inputAdminPassword');
    if (inpPass) {
      inpPass.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.handleAdminAuthSubmit();
        }
      });
    }

    // Pestañas del Panel Admin
    document.querySelectorAll('.admin-tab-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        const tab = btn.getAttribute('data-admintab');
        this.switchAdminTab(tab);
      });
    });

    // Controles de Banner en Panel Admin
    const inpBanner = document.getElementById('adminBannerInputText');
    if (inpBanner) {
      inpBanner.addEventListener('input', () => this.updateAdminBannerPreview());
    }
    const btnStyleInfo = document.getElementById('btnStyleInfo');
    const btnStyleEvent = document.getElementById('btnStyleEvent');
    const btnStyleAlert = document.getElementById('btnStyleAlert');
    if (btnStyleInfo) btnStyleInfo.addEventListener('click', () => this.setAdminBannerStyle('info'));
    if (btnStyleEvent) btnStyleEvent.addEventListener('click', () => this.setAdminBannerStyle('event'));
    if (btnStyleAlert) btnStyleAlert.addEventListener('click', () => this.setAdminBannerStyle('alert'));

    const btnPublishBanner = document.getElementById('btnPublishBanner');
    if (btnPublishBanner) {
      btnPublishBanner.addEventListener('click', () => this.publishAdminBanner());
    }
    const btnRemoveBanner = document.getElementById('btnRemoveBanner');
    if (btnRemoveBanner) {
      btnRemoveBanner.addEventListener('click', () => this.removeAdminBanner());
    }

    // Controles de Mantenimiento en Panel Admin
    const btnEnableMaint = document.getElementById('btnEnableMaintenance');
    if (btnEnableMaint) {
      btnEnableMaint.addEventListener('click', () => this.setAdminMaintenance(true));
    }
    const btnDisableMaint = document.getElementById('btnDisableMaintenance');
    if (btnDisableMaint) {
      btnDisableMaint.addEventListener('click', () => this.setAdminMaintenance(false));
    }
    const btnSaveMaintInfo = document.getElementById('btnSaveMaintInfo');
    if (btnSaveMaintInfo) {
      btnSaveMaintInfo.addEventListener('click', () => this.saveAdminMaintenanceInfo());
    }
    const btnPreviewMaint = document.getElementById('btnPreviewMaintScreen');
    if (btnPreviewMaint) {
      btnPreviewMaint.addEventListener('click', () => this.previewMaintenanceScreen());
    }

    // Controles de Firebase en Panel Admin
    const btnTestFb = document.getElementById('btnTestFbConnection');
    if (btnTestFb) {
      btnTestFb.addEventListener('click', () => this.testFirebaseConnectionFromPanel());
    }
    const btnSaveFb = document.getElementById('btnSaveFbConfig');
    if (btnSaveFb) {
      btnSaveFb.addEventListener('click', () => this.saveFirebaseConfigFromPanel());
    }
    const btnClearFb = document.getElementById('btnClearFbConfig');
    if (btnClearFb) {
      btnClearFb.addEventListener('click', () => this.clearFirebaseConfigFromPanel());
    }

    // Herramientas de Testeo en Panel Admin
    const btnCoins1k = document.getElementById('btnAdminAddCoins1k');
    if (btnCoins1k) btnCoins1k.addEventListener('click', () => this.adminToolAddCoins(1000));
    const btnCoins10k = document.getElementById('btnAdminAddCoins10k');
    if (btnCoins10k) btnCoins10k.addEventListener('click', () => this.adminToolAddCoins(10000));
    const btnResetCoins = document.getElementById('btnAdminResetCoins');
    if (btnResetCoins) btnResetCoins.addEventListener('click', () => this.adminToolResetCoins());

    const btnTokens10 = document.getElementById('btnAdminAddTokens10');
    if (btnTokens10) btnTokens10.addEventListener('click', () => this.adminToolAddTokens(10));
    const btnTokens50 = document.getElementById('btnAdminAddTokens50');
    if (btnTokens50) btnTokens50.addEventListener('click', () => this.adminToolAddTokens(50));
    const btnTokens200 = document.getElementById('btnAdminAddTokens200');
    if (btnTokens200) btnTokens200.addEventListener('click', () => this.adminToolAddTokens(200));

    const btnTickets5 = document.getElementById('btnAdminAddTickets5');
    if (btnTickets5) btnTickets5.addEventListener('click', () => this.adminToolAddTickets(5));
    const btnTickets20 = document.getElementById('btnAdminAddTickets20');
    if (btnTickets20) btnTickets20.addEventListener('click', () => this.adminToolAddTickets(20));
    const btnTickets50 = document.getElementById('btnAdminAddTickets50');
    if (btnTickets50) btnTickets50.addEventListener('click', () => this.adminToolAddTickets(50));

    const btnHealTeam = document.getElementById('btnAdminHealTeam');
    if (btnHealTeam) btnHealTeam.addEventListener('click', () => this.adminToolHealTeam());
    const btnUnlockBroken = document.getElementById('btnAdminUnlockBroken');
    if (btnUnlockBroken) btnUnlockBroken.addEventListener('click', () => this.adminToolUnlockBroken());
  }

  triggerAdminAccess() {
    if (this.isAdminAuthenticated) {
      this.sound.playConfirm();
      this.openAdminPanel();
    } else {
      this.sound.playClick();
      const fb = document.getElementById('adminAuthFeedback');
      if (fb) {
        fb.style.display = 'none';
        fb.textContent = '';
      }
      const inp = document.getElementById('inputAdminPassword');
      if (inp) inp.value = '';
      this.openModal('modal-admin-auth');
      setTimeout(() => inp?.focus(), 120);
    }
  }

  async handleAdminAuthSubmit() {
    const inp = document.getElementById('inputAdminPassword');
    const fb = document.getElementById('adminAuthFeedback');
    const pass = inp?.value || '';

    if (!pass) {
      if (fb) {
        fb.style.display = 'block';
        fb.className = 'admin-feedback error';
        fb.textContent = 'Por favor, introduce la contraseña.';
      }
      return;
    }

    const isValid = await verifyAdminPassword(pass);
    if (isValid) {
      this.isAdminAuthenticated = true;
      this.isAdminBypassed = true;
      this.closeAllModals();
      this.applyLiveConfigUI();
      this.sound.playJackpot();
      this.showToast('MODO ADMIN DESBLOQUEADO', 'Bienvenido al panel de administración.');
      this.openAdminPanel();
    } else {
      this.sound.playCancel();
      if (fb) {
        fb.style.display = 'block';
        fb.className = 'admin-feedback error';
        fb.textContent = 'Contraseña incorrecta. Acceso denegado.';
      }
      if (inp) {
        inp.select();
        inp.focus();
      }
    }
  }

  openAdminPanel() {
    this.closeAllModals();
    this.openModal('modal-admin-panel');
    this.syncAdminPanelFields();
  }

  switchAdminTab(tabName) {
    this.adminSelectedTab = tabName;
    document.querySelectorAll('.admin-tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-admintab') === tabName);
    });

    const sections = ['banner', 'maintenance', 'firebase', 'tools'];
    for (const sec of sections) {
      const el = document.getElementById(`adminSec-${sec}`);
      if (el) el.style.display = sec === tabName ? 'flex' : 'none';
    }
    this.sound.playClick();
  }

  syncAdminPanelFields() {
    const state = this.liveConfig.getState();
    const cfg = this.liveConfig.firebaseConfig;

    // Status badge
    const badge = document.getElementById('adminLiveStatusBadge');
    if (badge) {
      if (this.liveConfig.hasFirebaseConfig()) {
        const isConn = this.liveConfig.lastSyncStatus === 'connected';
        badge.className = `status-chip ${isConn ? 'connected' : 'local'}`;
        badge.textContent = isConn ? '● Firebase En Vivo' : '○ Firebase Configurado';
      } else {
        badge.className = 'status-chip local';
        badge.textContent = '○ Respaldo Local';
      }
    }

    // Banner tab
    const bannerInput = document.getElementById('adminBannerInputText');
    if (bannerInput && !bannerInput.dataset.userEditing) {
      bannerInput.value = state.banner?.text || '';
    }
    this.adminSelectedBannerStyle = state.banner?.style || 'info';
    this.updateAdminBannerPreview();

    // Maintenance tab
    const maintMsgInput = document.getElementById('adminMaintInputMsg');
    if (maintMsgInput && !maintMsgInput.dataset.userEditing) {
      maintMsgInput.value = state.maintenance?.message || '';
    }
    const maintEstInput = document.getElementById('adminMaintInputEstimate');
    if (maintEstInput && !maintEstInput.dataset.userEditing) {
      maintEstInput.value = state.maintenance?.estimatedReturn || '';
    }
    const maintStateText = document.getElementById('adminMaintStateText');
    if (maintStateText) {
      const isMaint = state.maintenance?.active;
      maintStateText.textContent = isMaint ? 'CERRADO POR MANTENIMIENTO' : 'ABIERTO Y OPERATIVO';
      maintStateText.style.color = isMaint ? '#ef4444' : '#4ade80';
    }

    // Firebase tab
    const dbUrlInp = document.getElementById('adminFbDbUrl');
    const apiKeyInp = document.getElementById('adminFbApiKey');
    const projIdInp = document.getElementById('adminFbProjectId');
    const projNumInp = document.getElementById('adminFbProjectNum');
    const authDomInp = document.getElementById('adminFbAuthDomain');
    const appIdInp = document.getElementById('adminFbAppId');

    if (dbUrlInp) dbUrlInp.value = cfg.databaseURL || '';
    if (apiKeyInp) apiKeyInp.value = cfg.apiKey || '';
    if (projIdInp) projIdInp.value = cfg.projectId || 'pokeclasics-free';
    if (projNumInp) projNumInp.value = cfg.projectNumber || '891008734429';
    if (authDomInp) authDomInp.value = cfg.authDomain || 'pokeclasics-free.firebaseapp.com';
    if (appIdInp) appIdInp.value = cfg.appId || '';
  }

  setAdminBannerStyle(style) {
    this.adminSelectedBannerStyle = style;
    this.updateAdminBannerPreview();
    this.sound.playClick();
  }

  updateAdminBannerPreview() {
    const text = document.getElementById('adminBannerInputText')?.value || 'Texto de ejemplo del anuncio global...';
    const preview = document.getElementById('adminBannerPreview');
    const badge = document.getElementById('adminPreviewBadge');
    const previewText = document.getElementById('adminPreviewText');
    const style = this.adminSelectedBannerStyle || 'info';

    if (preview) {
      preview.className = `global-notice-banner notice-${style}`;
    }
    if (badge) {
      const labels = { info: 'INFO', event: 'EVENTO', alert: 'ALERTA' };
      badge.textContent = labels[style] || 'INFO';
    }
    if (previewText) {
      previewText.textContent = text;
    }

    // Highlight selected button
    const btnInfo = document.getElementById('btnStyleInfo');
    const btnEvent = document.getElementById('btnStyleEvent');
    const btnAlert = document.getElementById('btnStyleAlert');
    if (btnInfo) btnInfo.style.background = style === 'info' ? '#1d4ed8' : '';
    if (btnEvent) btnEvent.style.background = style === 'event' ? '#7e22ce' : '';
    if (btnAlert) btnAlert.style.background = style === 'alert' ? '#b91c1c' : '';
  }

  async publishAdminBanner() {
    const text = document.getElementById('adminBannerInputText')?.value?.trim();
    const fb = document.getElementById('adminBannerFeedback');
    if (!text) {
      if (fb) {
        fb.style.display = 'block';
        fb.className = 'admin-feedback error';
        fb.textContent = 'Introduce un texto para el anuncio antes de publicar.';
      }
      this.sound.playCancel();
      return;
    }

    const currentState = this.liveConfig.getState();
    const newState = {
      ...currentState,
      banner: {
        active: true,
        text,
        style: this.adminSelectedBannerStyle || 'info',
        updatedAt: Date.now()
      }
    };

    const res = await this.liveConfig.publishStateToRemote(newState);
    this.sound.playConfirm();
    if (fb) {
      fb.style.display = 'block';
      fb.className = 'admin-feedback success';
      fb.textContent = `¡Anuncio global publicado en vivo! (${res.message || 'Sincronizado'})`;
    }
    this.applyLiveConfigUI();
  }

  async removeAdminBanner() {
    const fb = document.getElementById('adminBannerFeedback');
    const currentState = this.liveConfig.getState();
    const newState = {
      ...currentState,
      banner: {
        active: false,
        text: '',
        style: this.adminSelectedBannerStyle || 'info',
        updatedAt: Date.now()
      }
    };

    const res = await this.liveConfig.publishStateToRemote(newState);
    this.sound.playConfirm();
    if (fb) {
      fb.style.display = 'block';
      fb.className = 'admin-feedback success';
      fb.textContent = 'El anuncio global ha sido desactivado y retirado.';
    }
    this.applyLiveConfigUI();
  }

  async setAdminMaintenance(active) {
    const msg = document.getElementById('adminMaintInputMsg')?.value?.trim() ||
      'Estamos realizando tareas de mantenimiento y optimización. Volvemos enseguida.';
    const estimate = document.getElementById('adminMaintInputEstimate')?.value?.trim() || '';
    const fb = document.getElementById('adminMaintFeedback');

    const currentState = this.liveConfig.getState();
    const newState = {
      ...currentState,
      maintenance: {
        active: Boolean(active),
        message: msg,
        estimatedReturn: estimate,
        updatedAt: Date.now()
      }
    };

    const res = await this.liveConfig.publishStateToRemote(newState);
    this.sound.playConfirm();
    if (fb) {
      fb.style.display = 'block';
      fb.className = 'admin-feedback success';
      fb.textContent = active
        ? 'Cierre de servidores por mantenimiento ACTIVADO en tiempo real.'
        : 'Servidores ABIERTOS con éxito. Los jugadores pueden acceder.';
    }
    this.syncAdminPanelFields();
    this.applyLiveConfigUI();
  }

  async saveAdminMaintenanceInfo() {
    const msg = document.getElementById('adminMaintInputMsg')?.value?.trim() || '';
    const estimate = document.getElementById('adminMaintInputEstimate')?.value?.trim() || '';
    const fb = document.getElementById('adminMaintFeedback');

    const currentState = this.liveConfig.getState();
    const newState = {
      ...currentState,
      maintenance: {
        ...currentState.maintenance,
        message: msg,
        estimatedReturn: estimate,
        updatedAt: Date.now()
      }
    };

    await this.liveConfig.publishStateToRemote(newState);
    this.sound.playConfirm();
    if (fb) {
      fb.style.display = 'block';
      fb.className = 'admin-feedback success';
      fb.textContent = 'Mensaje y tiempo estimado de mantenimiento guardados.';
    }
    this.applyLiveConfigUI();
  }

  previewMaintenanceScreen() {
    this.sound.playClick();
    const maintOverlay = document.getElementById('screen-maintenance');
    if (!maintOverlay) return;
    this.closeAllModals();
    maintOverlay.style.display = 'flex';
    this.showToast('PREVISUALIZACIÓN', 'Así ven los jugadores la pantalla de mantenimiento. Pulsa Acceso Admin para volver.');
  }

  async testFirebaseConnectionFromPanel() {
    const fb = document.getElementById('adminFbFeedback');
    const cfg = {
      databaseURL: document.getElementById('adminFbDbUrl')?.value?.trim() || 'https://pokeclasics-free-default-rtdb.firebaseio.com',
      apiKey: document.getElementById('adminFbApiKey')?.value?.trim(),
      projectId: document.getElementById('adminFbProjectId')?.value?.trim() || 'pokeclasics-free',
      projectNumber: document.getElementById('adminFbProjectNum')?.value?.trim() || '891008734429',
      authDomain: document.getElementById('adminFbAuthDomain')?.value?.trim() || 'pokeclasics-free.firebaseapp.com',
      appId: document.getElementById('adminFbAppId')?.value?.trim()
    };

    if (fb) {
      fb.style.display = 'block';
      fb.className = 'admin-feedback';
      fb.textContent = 'Probando conexión con Firebase...';
    }

    const res = await this.liveConfig.testConnection(cfg);
    if (res.ok) {
      this.sound.playConfirm();
      if (fb) {
        fb.className = 'admin-feedback success';
        fb.textContent = `✓ ${res.message}`;
      }
    } else {
      this.sound.playCancel();
      if (fb) {
        fb.className = 'admin-feedback error';
        fb.textContent = `✗ ${res.error}`;
      }
    }
  }

  async saveFirebaseConfigFromPanel() {
    const fb = document.getElementById('adminFbFeedback');
    const cfg = {
      databaseURL: document.getElementById('adminFbDbUrl')?.value?.trim() || 'https://pokeclasics-free-default-rtdb.firebaseio.com',
      apiKey: document.getElementById('adminFbApiKey')?.value?.trim(),
      projectId: document.getElementById('adminFbProjectId')?.value?.trim() || 'pokeclasics-free',
      projectNumber: document.getElementById('adminFbProjectNum')?.value?.trim() || '891008734429',
      authDomain: document.getElementById('adminFbAuthDomain')?.value?.trim() || 'pokeclasics-free.firebaseapp.com',
      appId: document.getElementById('adminFbAppId')?.value?.trim()
    };

    this.liveConfig.saveFirebaseConfig(cfg);
    const res = await this.liveConfig.publishStateToRemote(this.liveConfig.getState());
    this.sound.playJackpot();
    if (fb) {
      fb.style.display = 'block';
      fb.className = 'admin-feedback success';
      fb.textContent = `Credenciales de Firebase guardadas. ${res.message || 'Sincronizado.'}`;
    }
    this.syncAdminPanelFields();
    this.applyLiveConfigUI();
  }

  clearFirebaseConfigFromPanel() {
    const fb = document.getElementById('adminFbFeedback');
    this.liveConfig.clearFirebaseConfig();
    this.sound.playCancel();

    document.getElementById('adminFbDbUrl').value = '';
    document.getElementById('adminFbApiKey').value = '';
    document.getElementById('adminFbProjectId').value = '';
    document.getElementById('adminFbAuthDomain').value = '';
    document.getElementById('adminFbAppId').value = '';

    if (fb) {
      fb.style.display = 'block';
      fb.className = 'admin-feedback success';
      fb.textContent = 'Credenciales eliminadas. El juego ha regresado a modo de respaldo local.';
    }
    this.syncAdminPanelFields();
    this.applyLiveConfigUI();
  }

  adminToolAddCoins(amount) {
    this.data.addCoins(amount);
    this.sound.playBuy();
    this.updateGlobalCounters();
    const fb = document.getElementById('adminToolsFeedback');
    if (fb) {
      fb.style.display = 'block';
      fb.className = 'admin-feedback success';
      fb.textContent = `+${amount.toLocaleString('es-ES')} monedas añadidas. Saldo actual: ${this.formatNumber(this.data.meta.coins)}`;
    }
  }

  adminToolResetCoins() {
    this.data.meta.coins = 0;
    this.data.saveMeta();
    this.sound.playCancel();
    this.updateGlobalCounters();
    const fb = document.getElementById('adminToolsFeedback');
    if (fb) {
      fb.style.display = 'block';
      fb.className = 'admin-feedback';
      fb.textContent = 'Monedas restablecidas a 0.';
    }
  }

  adminToolAddTokens(amount) {
    this.data.addActivityTokens(amount);
    this.sound.playBuy();
    this.updateGlobalCounters();
    const fb = document.getElementById('adminToolsFeedback');
    if (fb) {
      fb.style.display = 'block';
      fb.className = 'admin-feedback success';
      fb.textContent = `+${amount} Fichas de Actividad añadidas. Saldo actual: ${this.formatNumber(this.data.meta.activityTokens)}`;
    }
  }

  adminToolAddTickets(amount) {
    this.data.addTickets(amount);
    this.sound.playJackpot();
    this.updateGlobalCounters();
    const fb = document.getElementById('adminToolsFeedback');
    if (fb) {
      fb.style.display = 'block';
      fb.className = 'admin-feedback success';
      fb.textContent = `+${amount} Tickets de Ruleta añadidos. Saldo actual: ${this.formatNumber(this.data.meta.rouletteTickets)}`;
    }
  }

  adminToolHealTeam() {
    let healed = 0;
    const healList = (list) => {
      for (const p of list || []) {
        if (!p) continue;
        p.hp = p.maxHp || p.hp || 100;
        p.status = null;
        p.statusTurns = 0;
        healed++;
      }
    };
    healList(this.data.party);
    healList(this.data.storyTeam);
    healList(this.engine?.playerParty);
    this.data.saveParty();
    this.data.saveStoryTeam();
    this.sound.playVictory();
    const fb = document.getElementById('adminToolsFeedback');
    if (fb) {
      fb.style.display = 'block';
      fb.className = 'admin-feedback success';
      fb.textContent = `¡Equipo curado al 100% PS y estados alterados curados (${healed} Pokémon)!`;
    }
  }

  adminToolUnlockBroken() {
    this.data.meta.broken = this.data.meta.broken || {};
    const brokenKeys = [
      'uncappedBoosts',
      'comboChain',
      'doubleStrike',
      'weatherDominance',
      'lethalItems',
      'priorityOverload'
    ];
    for (const k of brokenKeys) {
      this.data.meta.broken[k] = true;
    }
    this.data.saveMeta();
    this.sound.playJackpot();
    const fb = document.getElementById('adminToolsFeedback');
    if (fb) {
      fb.style.display = 'block';
      fb.className = 'admin-feedback success';
      fb.textContent = '¡Todas las mecánicas rotas han sido desbloqueadas!';
    }
  }
}
