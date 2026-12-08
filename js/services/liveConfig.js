import { FIREBASE_CONFIG } from '../data/firebaseConfig.js';

// Service for Realtime Database / Firestore global state & maintenance sync

export const ADMIN_PASS_HASH = '6014d70f92105ea9b1e994e087288bfc8cbb0084b990664f8c5484bb1a411da2';

export const STORAGE_KEYS = {
  FIREBASE_CONFIG: 'pokeclasics_firebase_config_v1',
  LOCAL_STATE: 'pokeclasics_global_state_local_v1',
  DISMISSED_NOTICE_ID: 'pokeclasics_dismissed_notice_v1',
  ADMIN_SESSION: 'pokeclasics_admin_session_v1'
};

export const DEFAULT_GLOBAL_STATE = {
  banner: {
    active: false,
    text: '',
    style: 'info', // 'info' | 'event' | 'alert'
    updatedAt: 0
  },
  maintenance: {
    active: false,
    message: 'Los servidores se encuentran en mantenimiento para mejorar la experiencia. Volvemos en breve.',
    estimatedReturn: '',
    updatedAt: 0
  }
};

export async function verifyAdminPassword(password) {
  try {
    const encoder = new TextEncoder();
    const data = encoder.encode(String(password || ''));
    const hashBuf = await crypto.subtle.digest('SHA-256', data);
    const hashArr = Array.from(new Uint8Array(hashBuf));
    const hashHex = hashArr.map((b) => b.toString(16).padStart(2, '0')).join('');
    return hashHex === ADMIN_PASS_HASH;
  } catch (err) {
    console.error('Error verifying admin password hash:', err);
    return false;
  }
}

export class LiveConfigService {
  constructor() {
    this.firebaseConfig = this.loadFirebaseConfig();
    this.state = this.loadLocalState();
    this.listeners = new Set();
    this.pollTimer = null;
    this.eventSource = null;
    this.lastSyncTime = 0;
    this.lastSyncStatus = 'idle'; // 'idle' | 'connected' | 'local' | 'error'
    this.lastSyncError = '';

    this.initSync();
    this.initCrossTabListener();
  }

  loadFirebaseConfig() {
    try {
      if (typeof localStorage === 'undefined') return { ...FIREBASE_CONFIG };
      const raw = localStorage.getItem(STORAGE_KEYS.FIREBASE_CONFIG);
      if (!raw) return { ...FIREBASE_CONFIG };
      const parsed = JSON.parse(raw);
      return {
        apiKey: String(parsed?.apiKey !== undefined ? parsed.apiKey : (FIREBASE_CONFIG.apiKey || '')).trim(),
        authDomain: String(parsed?.authDomain || FIREBASE_CONFIG.authDomain || '').trim(),
        databaseURL: String(parsed?.databaseURL || FIREBASE_CONFIG.databaseURL || '').trim(),
        projectId: String(parsed?.projectId || FIREBASE_CONFIG.projectId || '').trim(),
        projectNumber: String(parsed?.projectNumber || FIREBASE_CONFIG.projectNumber || '').trim(),
        appId: String(parsed?.appId !== undefined ? parsed.appId : (FIREBASE_CONFIG.appId || '')).trim()
      };
    } catch {
      return { ...FIREBASE_CONFIG };
    }
  }

  getEmptyFirebaseConfig() {
    return { ...FIREBASE_CONFIG };
  }

  saveFirebaseConfig(cfg) {
    const clean = {
      apiKey: String(cfg?.apiKey || '').trim(),
      authDomain: String(cfg?.authDomain || FIREBASE_CONFIG.authDomain || '').trim(),
      databaseURL: String(cfg?.databaseURL || FIREBASE_CONFIG.databaseURL || '').trim(),
      projectId: String(cfg?.projectId || FIREBASE_CONFIG.projectId || '').trim(),
      projectNumber: String(cfg?.projectNumber || FIREBASE_CONFIG.projectNumber || '').trim(),
      appId: String(cfg?.appId || '').trim()
    };
    this.firebaseConfig = clean;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEYS.FIREBASE_CONFIG, JSON.stringify(clean));
      }
    } catch (e) {
      console.warn('Could not save firebase config:', e);
    }
    this.restartSync();
    return clean;
  }

  clearFirebaseConfig() {
    this.firebaseConfig = this.getEmptyFirebaseConfig();
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(STORAGE_KEYS.FIREBASE_CONFIG);
      }
    } catch (e) {}
    this.restartSync();
  }

  hasFirebaseConfig() {
    return Boolean(
      this.firebaseConfig.databaseURL ||
      (this.firebaseConfig.projectId && this.firebaseConfig.apiKey)
    );
  }

  loadLocalState() {
    try {
      if (typeof localStorage === 'undefined') return { ...DEFAULT_GLOBAL_STATE };
      const raw = localStorage.getItem(STORAGE_KEYS.LOCAL_STATE);
      if (!raw) return { ...DEFAULT_GLOBAL_STATE };
      const parsed = JSON.parse(raw);
      return this.sanitizeState(parsed);
    } catch {
      return { ...DEFAULT_GLOBAL_STATE };
    }
  }

  saveLocalState(newState) {
    const sanitized = this.sanitizeState(newState);
    this.state = sanitized;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEYS.LOCAL_STATE, JSON.stringify(sanitized));
      }
    } catch (e) {
      console.warn('Could not save local state:', e);
    }
    this.notify(sanitized, 'local');
    return sanitized;
  }

  sanitizeState(raw) {
    return {
      banner: {
        active: Boolean(raw?.banner?.active),
        text: String(raw?.banner?.text || '').trim(),
        style: ['info', 'event', 'alert'].includes(raw?.banner?.style) ? raw.banner.style : 'info',
        updatedAt: Number(raw?.banner?.updatedAt) || 0
      },
      maintenance: {
        active: Boolean(raw?.maintenance?.active),
        message: String(raw?.maintenance?.message || DEFAULT_GLOBAL_STATE.maintenance.message).trim(),
        estimatedReturn: String(raw?.maintenance?.estimatedReturn || '').trim(),
        updatedAt: Number(raw?.maintenance?.updatedAt) || 0
      }
    };
  }

  getState() {
    return this.state;
  }

  isBannerActive() {
    if (!this.state.banner?.active || !this.state.banner?.text) return false;
    // Check if dismissed locally
    const dismissedKey = this.getDismissedNoticeId();
    const currentId = `${this.state.banner.updatedAt || '0'}_${this.state.banner.text}`;
    if (dismissedKey === currentId) {
      return false;
    }
    return true;
  }

  dismissBannerLocally() {
    if (!this.state.banner?.text) return;
    const currentId = `${this.state.banner.updatedAt || '0'}_${this.state.banner.text}`;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEYS.DISMISSED_NOTICE_ID, currentId);
      }
    } catch (e) {}
    this.notify(this.state, 'local');
  }

  getDismissedNoticeId() {
    try {
      if (typeof localStorage === 'undefined') return '';
      return localStorage.getItem(STORAGE_KEYS.DISMISSED_NOTICE_ID) || '';
    } catch {
      return '';
    }
  }

  isMaintenanceActive() {
    return Boolean(this.state.maintenance?.active);
  }

  // Multi-tab sync via storage events
  initCrossTabListener() {
    if (typeof window === 'undefined') return;
    window.addEventListener('storage', (e) => {
      if (e.key === STORAGE_KEYS.LOCAL_STATE && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          this.state = this.sanitizeState(parsed);
          this.notify(this.state, 'storage');
        } catch (err) {}
      }
    });

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.syncOnce();
      }
    });
  }

  initSync() {
    this.stopSync();
    if (!this.hasFirebaseConfig()) {
      this.lastSyncStatus = 'local';
      return;
    }

    // Try EventSource for Firebase Realtime Database
    this.setupEventSourceIfPossible();

    // Regular polling fallback (every 12 seconds)
    this.pollTimer = setInterval(() => {
      this.syncOnce();
    }, 12000);

    // Initial immediate fetch
    this.syncOnce();
  }

  stopSync() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
    if (this.eventSource) {
      try {
        this.eventSource.close();
      } catch (e) {}
      this.eventSource = null;
    }
  }

  restartSync() {
    this.stopSync();
    this.initSync();
  }

  setupEventSourceIfPossible() {
    const rtdbUrl = this.getRealtimeDbUrl();
    if (!rtdbUrl || typeof EventSource === 'undefined') return;

    try {
      const authParam = this.firebaseConfig.apiKey ? `?auth=${encodeURIComponent(this.firebaseConfig.apiKey)}` : '';
      const sseUrl = `${rtdbUrl}/pokeclasics_global.json${authParam}`;
      this.eventSource = new EventSource(sseUrl);

      this.eventSource.addEventListener('put', (e) => {
        try {
          const data = JSON.parse(e.data);
          if (data && data.data) {
            const sanitized = this.sanitizeState(data.data);
            this.state = sanitized;
            this.lastSyncTime = Date.now();
            this.lastSyncStatus = 'connected';
            this.notify(sanitized, 'sse');
          }
        } catch (err) {}
      });

      this.eventSource.addEventListener('patch', (e) => {
        this.syncOnce();
      });

      this.eventSource.onerror = () => {
        // Fallback to polling
        if (this.eventSource) {
          try { this.eventSource.close(); } catch (err) {}
          this.eventSource = null;
        }
      };
    } catch (e) {
      this.eventSource = null;
    }
  }

  getRealtimeDbUrl() {
    let url = this.firebaseConfig.databaseURL;
    if (!url && this.firebaseConfig.projectId) {
      // Common default RTDB format
      url = `https://${this.firebaseConfig.projectId}-default-rtdb.firebaseio.com`;
    }
    if (!url) return '';
    url = url.trim().replace(/\/+$/, '');
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      url = `https://${url}`;
    }
    return url;
  }

  async syncOnce() {
    if (!this.hasFirebaseConfig()) {
      this.lastSyncStatus = 'local';
      return this.state;
    }

    try {
      const rtdbUrl = this.getRealtimeDbUrl();
      if (rtdbUrl) {
        const authParam = this.firebaseConfig.apiKey ? `?auth=${encodeURIComponent(this.firebaseConfig.apiKey)}` : '';
        const url = `${rtdbUrl}/pokeclasics_global.json${authParam}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 6000);

        const res = await fetch(url, {
          method: 'GET',
          headers: { 'Accept': 'application/json' },
          signal: controller.signal
        });
        clearTimeout(timeout);

        if (res.ok) {
          const data = await res.json();
          if (data && typeof data === 'object') {
            const sanitized = this.sanitizeState(data);
            this.state = sanitized;
            this.lastSyncTime = Date.now();
            this.lastSyncStatus = 'connected';
            this.lastSyncError = '';
            this.notify(sanitized, 'firebase_rtdb');
            return sanitized;
          } else if (data === null) {
            // First time empty node, write default state so it's initialized
            await this.publishStateToRemote(this.state);
            this.lastSyncStatus = 'connected';
            return this.state;
          }
        } else if (res.status === 401 || res.status === 403) {
          this.lastSyncStatus = 'error';
          this.lastSyncError = 'Reglas de Firebase requieren permisos de lectura.';
        }
      } else if (this.firebaseConfig.projectId) {
        // Fallback to Firestore REST API
        const fsUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(this.firebaseConfig.projectId)}/databases/(default)/documents/settings/global?key=${encodeURIComponent(this.firebaseConfig.apiKey || '')}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 6000);

        const res = await fetch(fsUrl, { signal: controller.signal });
        clearTimeout(timeout);

        if (res.ok) {
          const doc = await res.json();
          const parsed = this.parseFirestoreDocument(doc);
          if (parsed) {
            const sanitized = this.sanitizeState(parsed);
            this.state = sanitized;
            this.lastSyncTime = Date.now();
            this.lastSyncStatus = 'connected';
            this.lastSyncError = '';
            this.notify(sanitized, 'firebase_firestore');
            return sanitized;
          }
        }
      }
    } catch (err) {
      this.lastSyncStatus = 'error';
      this.lastSyncError = err.message || 'Error de red';
    }

    return this.state;
  }

  parseFirestoreDocument(doc) {
    if (!doc?.fields) return null;
    const f = doc.fields;
    return {
      banner: {
        active: Boolean(f.bannerActive?.booleanValue),
        text: String(f.bannerText?.stringValue || ''),
        style: String(f.bannerStyle?.stringValue || 'info'),
        updatedAt: Number(f.bannerUpdatedAt?.integerValue || 0)
      },
      maintenance: {
        active: Boolean(f.maintenanceActive?.booleanValue),
        message: String(f.maintenanceMessage?.stringValue || ''),
        estimatedReturn: String(f.maintenanceEstimate?.stringValue || ''),
        updatedAt: Number(f.maintenanceUpdatedAt?.integerValue || 0)
      }
    };
  }

  toFirestoreFields(state) {
    return {
      fields: {
        bannerActive: { booleanValue: Boolean(state.banner?.active) },
        bannerText: { stringValue: String(state.banner?.text || '') },
        bannerStyle: { stringValue: String(state.banner?.style || 'info') },
        bannerUpdatedAt: { integerValue: String(state.banner?.updatedAt || Date.now()) },
        maintenanceActive: { booleanValue: Boolean(state.maintenance?.active) },
        maintenanceMessage: { stringValue: String(state.maintenance?.message || '') },
        maintenanceEstimate: { stringValue: String(state.maintenance?.estimatedReturn || '') },
        maintenanceUpdatedAt: { integerValue: String(state.maintenance?.updatedAt || Date.now()) }
      }
    };
  }

  async publishStateToRemote(stateToPublish) {
    const sanitized = this.sanitizeState(stateToPublish);
    // Always persist locally first so state is never lost
    this.saveLocalState(sanitized);

    if (!this.hasFirebaseConfig()) {
      return { ok: true, source: 'local', message: 'Guardado en almacenamiento local (modo sin credenciales).' };
    }

    try {
      const rtdbUrl = this.getRealtimeDbUrl();
      if (rtdbUrl) {
        const authParam = this.firebaseConfig.apiKey ? `?auth=${encodeURIComponent(this.firebaseConfig.apiKey)}` : '';
        const url = `${rtdbUrl}/pokeclasics_global.json${authParam}`;
        const res = await fetch(url, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(sanitized)
        });

        if (res.ok) {
          this.lastSyncTime = Date.now();
          this.lastSyncStatus = 'connected';
          this.lastSyncError = '';
          this.notify(sanitized, 'firebase_rtdb_publish');
          return { ok: true, source: 'firebase_rtdb', message: 'Sincronizado con éxito en Firebase Realtime Database.' };
        } else {
          const txt = await res.text();
          throw new Error(`Firebase respondió error HTTP ${res.status}: ${txt.slice(0, 80)}`);
        }
      } else if (this.firebaseConfig.projectId) {
        const fsUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(this.firebaseConfig.projectId)}/databases/(default)/documents/settings/global?key=${encodeURIComponent(this.firebaseConfig.apiKey || '')}`;
        const res = await fetch(fsUrl, {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(this.toFirestoreFields(sanitized))
        });

        if (res.ok) {
          this.lastSyncTime = Date.now();
          this.lastSyncStatus = 'connected';
          this.lastSyncError = '';
          this.notify(sanitized, 'firebase_firestore_publish');
          return { ok: true, source: 'firebase_firestore', message: 'Sincronizado con éxito en Firestore.' };
        } else {
          const txt = await res.text();
          throw new Error(`Firestore respondió error HTTP ${res.status}: ${txt.slice(0, 80)}`);
        }
      }
    } catch (err) {
      console.warn('Error publishing state to Firebase:', err);
      this.lastSyncStatus = 'error';
      this.lastSyncError = err.message || 'Error de conexión';
      return {
        ok: false,
        source: 'local_fallback',
        error: `Guardado localmente. Error con Firebase: ${err.message}`
      };
    }

    return { ok: true, source: 'local', message: 'Guardado localmente.' };
  }

  async testConnection(cfg) {
    const testConfig = {
      apiKey: String(cfg?.apiKey || '').trim(),
      authDomain: String(cfg?.authDomain || '').trim(),
      databaseURL: String(cfg?.databaseURL || '').trim(),
      projectId: String(cfg?.projectId || '').trim(),
      appId: String(cfg?.appId || '').trim()
    };

    let url = testConfig.databaseURL;
    if (!url && testConfig.projectId) {
      url = `https://${testConfig.projectId}-default-rtdb.firebaseio.com`;
    }

    if (!url && !testConfig.projectId) {
      return {
        ok: false,
        error: 'Debes proporcionar una Database URL de Realtime Database o un Project ID de Firebase.'
      };
    }

    try {
      if (url) {
        url = url.trim().replace(/\/+$/, '');
        if (!url.startsWith('http://') && !url.startsWith('https://')) url = `https://${url}`;
        const authParam = testConfig.apiKey ? `?auth=${encodeURIComponent(testConfig.apiKey)}` : '';
        const testEndpoint = `${url}/pokeclasics_global.json${authParam}`;

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 7000);
        const res = await fetch(testEndpoint, {
          method: 'GET',
          headers: { 'Accept': 'application/json' },
          signal: controller.signal
        });
        clearTimeout(timeout);

        if (res.ok) {
          return {
            ok: true,
            message: `¡Conexión exitosa con Firebase Realtime Database! (HTTP ${res.status})`
          };
        } else if (res.status === 401 || res.status === 403) {
          return {
            ok: false,
            error: `Conectó con el servidor de Firebase, pero el acceso fue denegado (HTTP ${res.status}). Comprueba que tus reglas de base de datos permitan lectura/escritura pública o usa una clave autorizada.`
          };
        } else {
          return {
            ok: false,
            error: `Firebase respondió con código HTTP ${res.status}. Verifica la URL del proyecto.`
          };
        }
      } else if (testConfig.projectId) {
        const fsUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(testConfig.projectId)}/databases/(default)/documents/settings/global?key=${encodeURIComponent(testConfig.apiKey || '')}`;
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 7000);
        const res = await fetch(fsUrl, { signal: controller.signal });
        clearTimeout(timeout);

        if (res.ok || res.status === 404) {
          return {
            ok: true,
            message: `¡Conexión exitosa con Google Firestore! (HTTP ${res.status})`
          };
        } else {
          return {
            ok: false,
            error: `Firestore respondió con código HTTP ${res.status}.`
          };
        }
      }
    } catch (err) {
      if (err.name === 'AbortError') {
        return { ok: false, error: 'Tiempo de espera agotado al contactar con Firebase (timeout de 7s).' };
      }
      return { ok: false, error: `Error de red o CORS al contactar con Firebase: ${err.message}` };
    }

    return { ok: false, error: 'Configuración no válida.' };
  }

  subscribe(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notify(state, source) {
    for (const listener of this.listeners) {
      try {
        listener(state, source);
      } catch (e) {
        console.error('Error in liveConfig listener:', e);
      }
    }
  }
}
