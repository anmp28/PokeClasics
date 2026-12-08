const PEER_PREFIX = 'pokeclasics-1v1-';
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const PEERJS_CDNS = [
  'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js',
  'https://unpkg.com/peerjs@1.5.4/dist/peerjs.min.js'
];

export const P2P_ICE_STORAGE_KEY = 'pokeclasics_ice_config_v1';
export const P2P_BACKUP_STORAGE_KEY = 'pokeclasics_p2p_backup_v1';

export const PUBLIC_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun3.l.google.com:19302' },
  { urls: 'stun:stun4.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:global.stun.twilio.com:3478' }
];

export function loadIceConfig() {
  try {
    if (typeof localStorage === 'undefined') return { urls: '', username: '', credential: '' };
    const raw = localStorage.getItem(P2P_ICE_STORAGE_KEY);
    if (!raw) return { urls: '', username: '', credential: '' };
    const parsed = JSON.parse(raw);
    return {
      urls: String(parsed?.urls || '').trim(),
      username: String(parsed?.username || '').trim(),
      credential: String(parsed?.credential || '').trim()
    };
  } catch (e) {
    return { urls: '', username: '', credential: '' };
  }
}

export function saveIceConfig(cfg) {
  const clean = {
    urls: String(cfg?.urls || '').trim(),
    username: String(cfg?.username || '').trim(),
    credential: String(cfg?.credential || '').trim()
  };
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(P2P_ICE_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch (e) {}
  return clean;
}

export function resetIceConfig() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(P2P_ICE_STORAGE_KEY);
    }
  } catch (e) {}
  return { urls: '', username: '', credential: '' };
}

export function saveSessionBackup(data) {
  try {
    if (typeof localStorage === 'undefined' || !data) return;
    localStorage.setItem(P2P_BACKUP_STORAGE_KEY, JSON.stringify({
      savedAt: Date.now(),
      ...data
    }));
  } catch (e) {}
}

export function loadSessionBackup() {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(P2P_BACKUP_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - Number(parsed.savedAt || 0) > 1000 * 60 * 45) {
      localStorage.removeItem(P2P_BACKUP_STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch (e) {
    return null;
  }
}

export function clearSessionBackup() {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(P2P_BACKUP_STORAGE_KEY);
    }
  } catch (e) {}
}

export function encodeSdpToken(obj) {
  const json = JSON.stringify(obj);
  if (typeof TextEncoder !== 'undefined' && typeof btoa === 'function') {
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return `PC1:${btoa(bin)}`;
  }
  return `PC1:${Buffer.from(json, 'utf8').toString('base64')}`;
}

export function decodeSdpToken(raw) {
  const clean = String(raw || '').trim();
  if (!clean.startsWith('PC1:')) {
    throw new Error('El token SDP debe empezar por PC1:');
  }
  const b64 = clean.slice(4).replace(/\s+/g, '');
  let json = '';
  if (typeof atob === 'function' && typeof TextDecoder !== 'undefined') {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    json = new TextDecoder().decode(bytes);
  } else {
    json = Buffer.from(b64, 'base64').toString('utf8');
  }
  const parsed = JSON.parse(json);
  if (!parsed || typeof parsed.sdp !== 'string' || !parsed.type) {
    throw new Error('Token SDP incompleto o corrupto.');
  }
  return parsed;
}

export class P2PManager {
  constructor(callbacks = {}) {
    this.callbacks = callbacks;
    this.peer = null;
    this.conn = null;
    this.manualPc = null;
    this.manualChannel = null;
    this.transport = 'peerjs'; // 'peerjs' | 'manual'
    this.role = null; // 'host' | 'guest'
    this.roomCode = '';
    this.status = 'idle'; // idle | connecting | waiting | connected | reconnecting | error | disconnected
    this.statusText = 'Sin conexión';
    this.rttMs = null;

    this.clientToken = this.generateToken(10);
    this.boundGuestToken = null;
    this.hasConnectedOnce = false;
    this.manualClose = false;

    this.heartbeatTimer = null;
    this.reconnectTimer = null;
    this.connectTimeoutTimer = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 6;
    this.lastSeenAt = 0;

    this.outSeq = 0;
    this.pendingAcks = new Map();
    this.recentMsgIds = new Set();

    if (typeof document !== 'undefined') {
      this._visibilityHandler = () => this.handleVisibilityResume();
      document.addEventListener('visibilitychange', this._visibilityHandler);
    } else {
      this._visibilityHandler = null;
    }
  }

  generateToken(len = 6) {
    let out = '';
    for (let i = 0; i < len; i++) {
      out += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
    }
    return out;
  }

  normalizeRoomCode(raw) {
    let txt = String(raw || '').trim();
    const hashMatch = txt.match(/#?sala=([A-Za-z0-9-]+)/i);
    if (hashMatch) txt = hashMatch[1];
    txt = txt.toUpperCase().replace(/^POKECLASICS-1V1-/i, '').replace(/[^A-Z0-9]/g, '');
    return txt.slice(0, 8);
  }

  getIceServers() {
    const custom = loadIceConfig();
    const list = PUBLIC_ICE_SERVERS.map(s => ({ ...s }));
    if (custom.urls) {
      const urls = custom.urls.split(',').map(u => u.trim()).filter(Boolean);
      if (urls.length > 0) {
        const entry = { urls };
        if (custom.username) entry.username = custom.username;
        if (custom.credential) entry.credential = custom.credential;
        list.unshift(entry);
      }
    }
    return list;
  }

  setStatus(status, text) {
    this.status = status;
    this.statusText = text;
    if (typeof this.callbacks.onStatus === 'function') {
      this.callbacks.onStatus({
        status,
        text,
        role: this.role,
        roomCode: this.roomCode,
        rttMs: this.rttMs,
        transport: this.transport
      });
    }
  }

  async ensurePeerLibrary() {
    if (typeof window !== 'undefined' && typeof window.Peer === 'function') return window.Peer;

    for (const src of PEERJS_CDNS) {
      try {
        await new Promise((resolve, reject) => {
          const existing = document.querySelector(`script[src="${src}"]`);
          if (existing && typeof window.Peer === 'function') {
            resolve();
            return;
          }
          const s = document.createElement('script');
          s.src = src;
          s.async = true;
          s.onload = () => (typeof window.Peer === 'function' ? resolve() : reject(new Error('PeerJS no inicializó')));
          s.onerror = () => reject(new Error(`No se pudo cargar ${src}`));
          document.head.appendChild(s);
        });
        if (typeof window.Peer === 'function') return window.Peer;
      } catch (e) {}
    }
    throw new Error('No se pudo cargar PeerJS desde CDN. Usa el Respaldo Directo SDP.');
  }

  getPeerOptions() {
    return {
      debug: 1,
      pingInterval: 5000,
      config: {
        iceServers: this.getIceServers(),
        iceCandidatePoolSize: 8,
        sdpSemantics: 'unified-plan'
      }
    };
  }

  clearAckQueue() {
    for (const item of this.pendingAcks.values()) {
      clearTimeout(item.timer);
    }
    this.pendingAcks.clear();
  }

  clearTimers() {
    clearInterval(this.heartbeatTimer);
    clearTimeout(this.reconnectTimer);
    clearTimeout(this.connectTimeoutTimer);
    this.heartbeatTimer = null;
    this.reconnectTimer = null;
    this.connectTimeoutTimer = null;
    this.clearAckQueue();
  }

  destroy(silent = true) {
    this.manualClose = true;
    this.clearTimers();

    if (this.conn) {
      try {
        this.conn.removeAllListeners?.();
        this.conn.close();
      } catch (e) {}
      this.conn = null;
    }

    if (this.manualChannel) {
      try { this.manualChannel.close(); } catch (e) {}
      this.manualChannel = null;
    }
    if (this.manualPc) {
      try { this.manualPc.close(); } catch (e) {}
      this.manualPc = null;
    }

    if (this.peer) {
      try {
        this.peer.removeAllListeners?.();
        this.peer.destroy();
      } catch (e) {}
      this.peer = null;
    }

    this.transport = 'peerjs';
    this.role = null;
    this.roomCode = '';
    this.boundGuestToken = null;
    this.hasConnectedOnce = false;
    this.reconnectAttempts = 0;
    this.rttMs = null;
    this.recentMsgIds.clear();

    if (!silent) {
      this.setStatus('idle', 'Sin conexión');
    } else {
      this.status = 'idle';
      this.statusText = 'Sin conexión';
    }
  }

  leaveRoom(reason = 'El jugador salió de la sala.') {
    if (this.conn && this.conn.open) {
      try {
        this.sendRaw({ type: 'p2p_bye', reason });
      } catch (e) {}
    }
    clearSessionBackup();
    setTimeout(() => this.destroy(false), 60);
  }

  async createHostRoom(attempt = 0) {
    this.destroy(true);
    this.manualClose = false;
    this.transport = 'peerjs';
    this.role = 'host';
    this.setStatus('connecting', 'Creando sala P2P (STUN/WebRTC)...');

    const PeerCtor = await this.ensurePeerLibrary();
    const code = this.generateToken(6);
    const peerId = `${PEER_PREFIX}${code}`;

    return new Promise((resolve, reject) => {
      let settled = false;
      const peer = new PeerCtor(peerId, this.getPeerOptions());
      this.peer = peer;

      const openTimeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          this.setStatus('error', 'Tiempo agotado al conectar con señalización P2P.');
          this.destroy(true);
          reject(new Error('Tiempo agotado al crear sala. Prueba el respaldo manual SDP.'));
        }
      }, 10000);

      peer.on('open', () => {
        clearTimeout(openTimeout);
        if (settled) return;
        settled = true;
        this.roomCode = code;
        this.setStatus('waiting', `Sala lista (${code}). Esperando compañero/rival...`);
        this.attachPeerLifecycle(peer);
        resolve(code);
      });

      peer.on('connection', (incomingConn) => {
        this.handleHostIncomingConnection(incomingConn);
      });

      peer.on('error', async (err) => {
        clearTimeout(openTimeout);
        if (!settled && err?.type === 'unavailable-id' && attempt < 3) {
          settled = true;
          try {
            const retryCode = await this.createHostRoom(attempt + 1);
            resolve(retryCode);
          } catch (e2) {
            reject(e2);
          }
          return;
        }
        const msg = this.translatePeerError(err);
        if (!settled) {
          settled = true;
          this.setStatus('error', msg);
          reject(new Error(msg));
          return;
        }
        this.handlePeerErrorRuntime(err, msg);
      });
    });
  }

  async joinGuestRoom(rawCode) {
    const code = this.normalizeRoomCode(rawCode);
    if (!code || code.length < 4) {
      throw new Error('Introduce un código de sala válido.');
    }

    this.destroy(true);
    this.manualClose = false;
    this.transport = 'peerjs';
    this.role = 'guest';
    this.roomCode = code;
    this.setStatus('connecting', `Conectando con la sala ${code}...`);

    const PeerCtor = await this.ensurePeerLibrary();

    return new Promise((resolve, reject) => {
      let settled = false;
      const peer = new PeerCtor(undefined, this.getPeerOptions());
      this.peer = peer;

      const openTimeout = setTimeout(() => {
        if (!settled) {
          settled = true;
          const msg = 'No se pudo conectar con la sala a tiempo. Verifica el código o usa SDP directo.';
          this.setStatus('error', msg);
          this.destroy(true);
          reject(new Error(msg));
        }
      }, 11000);

      peer.on('open', () => {
        this.attachPeerLifecycle(peer);
        this.openGuestDataConnection(false)
          .then(() => {
            clearTimeout(openTimeout);
            if (!settled) {
              settled = true;
              resolve(code);
            }
          })
          .catch((err) => {
            clearTimeout(openTimeout);
            if (!settled) {
              settled = true;
              const msg = err?.message || 'No se encontró la sala o el Host no respondió.';
              this.setStatus('error', msg);
              this.destroy(true);
              reject(new Error(msg));
            }
          });
      });

      peer.on('error', (err) => {
        const msg = this.translatePeerError(err);
        if (!settled) {
          clearTimeout(openTimeout);
          settled = true;
          this.setStatus('error', msg);
          this.destroy(true);
          reject(new Error(msg));
          return;
        }
        this.handlePeerErrorRuntime(err, msg);
      });
    });
  }

  waitIceGathering(pc, timeoutMs = 3200) {
    if (pc.iceGatheringState === 'complete') return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        clearTimeout(timer);
        pc.removeEventListener('icegatheringstatechange', onState);
        pc.removeEventListener('icecandidate', onCand);
        resolve();
      };
      const onState = () => {
        if (pc.iceGatheringState === 'complete') done();
      };
      const onCand = (ev) => {
        if (!ev.candidate) done();
      };
      const timer = setTimeout(done, timeoutMs);
      pc.addEventListener('icegatheringstatechange', onState);
      pc.addEventListener('icecandidate', onCand);
    });
  }

  wrapManualDataChannel(pc, dc) {
    const listeners = new Map();
    const emit = (ev, arg) => {
      const arr = listeners.get(ev);
      if (!arr) return;
      for (const fn of [...arr]) {
        try { fn(arg); } catch (e) {}
      }
    };

    const adapter = {
      peerConnection: pc,
      get open() {
        return dc.readyState === 'open';
      },
      send(payload) {
        if (dc.readyState !== 'open') throw new Error('Canal cerrado');
        dc.send(JSON.stringify(payload));
      },
      close() {
        try { dc.close(); } catch (e) {}
        try { pc.close(); } catch (e) {}
      },
      on(ev, fn) {
        if (!listeners.has(ev)) listeners.set(ev, []);
        listeners.get(ev).push(fn);
      },
      removeAllListeners() {
        listeners.clear();
      }
    };

    dc.onopen = () => emit('open');
    dc.onclose = () => emit('close');
    dc.onerror = (err) => emit('error', err);
    dc.onmessage = (ev) => {
      try {
        const parsed = JSON.parse(ev.data);
        emit('data', parsed);
      } catch (e) {}
    };

    return adapter;
  }

  async createManualOffer() {
    if (typeof RTCPeerConnection === 'undefined') {
      throw new Error('WebRTC no disponible en este navegador.');
    }
    this.destroy(true);
    this.manualClose = false;
    this.transport = 'manual';
    this.role = 'host';
    this.roomCode = `SDP-${this.generateToken(4)}`;
    this.setStatus('connecting', 'Generando oferta WebRTC directa...');

    const pc = new RTCPeerConnection({
      iceServers: this.getIceServers(),
      iceCandidatePoolSize: 4
    });
    const dc = pc.createDataChannel('pokeclasics', { ordered: true });
    this.manualPc = pc;
    this.manualChannel = dc;

    const adapter = this.wrapManualDataChannel(pc, dc);
    this.conn = adapter;
    adapter.on('open', () => {
      if (!this.manualClose) this.onConnectionEstablished(adapter, false);
    });

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await this.waitIceGathering(pc, 3200);

    const token = encodeSdpToken({
      v: 1,
      type: pc.localDescription.type,
      sdp: pc.localDescription.sdp
    });
    this.setStatus('waiting', 'Oferta directa generada. Envíasela al invitado y pega su respuesta.');
    return token;
  }

  async acceptManualOfferAndCreateAnswer(offerToken) {
    if (typeof RTCPeerConnection === 'undefined') {
      throw new Error('WebRTC no disponible en este navegador.');
    }
    const parsed = decodeSdpToken(offerToken);
    if (parsed.type !== 'offer') {
      throw new Error('El token pegado no es una Oferta del Host.');
    }

    this.destroy(true);
    this.manualClose = false;
    this.transport = 'manual';
    this.role = 'guest';
    this.roomCode = 'SDP-DIRECT';
    this.setStatus('connecting', 'Procesando oferta directa del Host...');

    const pc = new RTCPeerConnection({
      iceServers: this.getIceServers(),
      iceCandidatePoolSize: 4
    });
    this.manualPc = pc;

    pc.ondatachannel = (ev) => {
      this.manualChannel = ev.channel;
      const adapter = this.wrapManualDataChannel(pc, ev.channel);
      this.conn = adapter;
      if (ev.channel.readyState === 'open') {
        this.onConnectionEstablished(adapter, false);
      } else {
        adapter.on('open', () => {
          if (!this.manualClose) this.onConnectionEstablished(adapter, false);
        });
      }
    };

    await pc.setRemoteDescription({ type: 'offer', sdp: parsed.sdp });
    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await this.waitIceGathering(pc, 3200);

    const token = encodeSdpToken({
      v: 1,
      type: pc.localDescription.type,
      sdp: pc.localDescription.sdp
    });
    this.setStatus('waiting', 'Respuesta lista. Envíala al Host para abrir el canal P2P.');
    return token;
  }

  async acceptManualAnswer(answerToken) {
    if (!this.manualPc || this.transport !== 'manual' || this.role !== 'host') {
      throw new Error('Genera primero la oferta directa como Host.');
    }
    const parsed = decodeSdpToken(answerToken);
    if (parsed.type !== 'answer') {
      throw new Error('El token pegado no es una Respuesta del invitado.');
    }
    await this.manualPc.setRemoteDescription({ type: 'answer', sdp: parsed.sdp });
    this.setStatus('connecting', 'Respuesta aplicada. Abriendo canal directo P2P...');
  }

  attachPeerLifecycle(peer) {
    peer.on('disconnected', () => {
      if (this.manualClose || this.status === 'disconnected') return;
      if (this.hasConnectedOnce || this.role === 'host') {
        this.setStatus('reconnecting', 'Señalización interrumpida. Reconectando...');
        try {
          if (!peer.destroyed && peer.disconnected) {
            peer.reconnect();
          }
        } catch (e) {}
      }
    });
  }

  openGuestDataConnection(isReconnect = false) {
    return new Promise((resolve, reject) => {
      if (!this.peer || this.peer.destroyed || this.manualClose) {
        reject(new Error('Peer desconectado.'));
        return;
      }

      if (this.conn) {
        try {
          this.conn.removeAllListeners?.();
          this.conn.close();
        } catch (e) {}
        this.conn = null;
      }

      const targetId = `${PEER_PREFIX}${this.roomCode}`;
      const conn = this.peer.connect(targetId, {
        reliable: true,
        serialization: 'json',
        metadata: {
          role: 'guest',
          clientToken: this.clientToken,
          reconnect: isReconnect
        }
      });
      this.conn = conn;

      let done = false;
      clearTimeout(this.connectTimeoutTimer);
      this.connectTimeoutTimer = setTimeout(() => {
        if (!done) {
          done = true;
          try { conn.close(); } catch (e) {}
          reject(new Error('Tiempo agotado estableciendo túnel WebRTC con el Host.'));
        }
      }, isReconnect ? 5000 : 8500);

      conn.on('open', () => {
        if (done) return;
        done = true;
        clearTimeout(this.connectTimeoutTimer);
        this.onConnectionEstablished(conn, isReconnect);
        resolve();
      });

      conn.on('error', (err) => {
        if (!done) {
          done = true;
          clearTimeout(this.connectTimeoutTimer);
          reject(new Error(this.translatePeerError(err)));
        }
      });

      conn.on('close', () => {
        if (!done) {
          done = true;
          clearTimeout(this.connectTimeoutTimer);
          reject(new Error('La conexión con la sala se cerró.'));
        }
      });
    });
  }

  handleHostIncomingConnection(incomingConn) {
    if (this.manualClose) {
      try { incomingConn.close(); } catch (e) {}
      return;
    }

    const token = incomingConn.metadata?.clientToken || null;
    const isReconnectAttempt = !!(this.hasConnectedOnce && this.boundGuestToken && token === this.boundGuestToken);

    if (this.conn && this.conn.open && this.boundGuestToken && token && token !== this.boundGuestToken) {
      incomingConn.on('open', () => {
        try {
          incomingConn.send({ type: 'p2p_room_busy', reason: 'La sala ya está completa.' });
        } catch (e) {}
        setTimeout(() => {
          try { incomingConn.close(); } catch (e) {}
        }, 120);
      });
      return;
    }

    if (this.conn && this.conn !== incomingConn) {
      try {
        this.conn.removeAllListeners?.();
        this.conn.close();
      } catch (e) {}
    }

    this.conn = incomingConn;
    if (token) this.boundGuestToken = token;

    const finalizeOpen = () => {
      this.onConnectionEstablished(incomingConn, isReconnectAttempt || this.status === 'reconnecting');
    };

    if (incomingConn.open) {
      finalizeOpen();
    } else {
      incomingConn.on('open', finalizeOpen);
    }
  }

  onConnectionEstablished(conn, isReconnect) {
    clearTimeout(this.reconnectTimer);
    this.reconnectTimer = null;
    this.reconnectAttempts = 0;
    this.lastSeenAt = Date.now();
    this.hasConnectedOnce = true;

    this.setStatus('connected', isReconnect ? 'Reconexión P2P completada' : 'Conectado P2P');
    this.bindActiveConnectionHandlers(conn);
    this.startHeartbeat();
    this.flushPendingAcks();

    if (typeof this.callbacks.onConnected === 'function') {
      this.callbacks.onConnected({ reconnected: isReconnect, role: this.role, transport: this.transport });
    }
  }

  flushPendingAcks() {
    if (!this.conn || !this.conn.open) return;
    for (const item of this.pendingAcks.values()) {
      try {
        this.conn.send(item.payload);
      } catch (e) {}
    }
  }

  bindActiveConnectionHandlers(conn) {
    conn.on('data', (payload) => {
      this.lastSeenAt = Date.now();
      if (!payload || typeof payload !== 'object') return;

      if (payload.type === 'p2p_ping') {
        this.sendRaw({ type: 'p2p_pong', ts: payload.ts });
        return;
      }
      if (payload.type === 'p2p_pong') {
        if (typeof payload.ts === 'number') {
          this.rttMs = Math.max(1, Date.now() - payload.ts);
          this.setStatus('connected', `Conectado P2P (${this.rttMs} ms)`);
        }
        return;
      }
      if (payload.type === 'p2p_ack') {
        const entry = this.pendingAcks.get(payload.ackId);
        if (entry) {
          clearTimeout(entry.timer);
          this.pendingAcks.delete(payload.ackId);
        }
        return;
      }
      if (payload.type === 'p2p_room_busy') {
        const msg = payload.reason || 'La sala ya está llena.';
        this.manualClose = true;
        this.setStatus('error', msg);
        if (typeof this.callbacks.onPermanentDisconnect === 'function') {
          this.callbacks.onPermanentDisconnect(msg);
        }
        this.destroy(true);
        return;
      }
      if (payload.type === 'p2p_bye') {
        const reason = payload.reason || 'El compañero/rival salió de la sala.';
        this.manualClose = true;
        this.clearTimers();
        this.setStatus('disconnected', reason);
        if (typeof this.callbacks.onPermanentDisconnect === 'function') {
          this.callbacks.onPermanentDisconnect(reason, true);
        }
        this.destroy(true);
        return;
      }

      if (payload._msgId) {
        this.sendRaw({ type: 'p2p_ack', ackId: payload._msgId });
        if (this.recentMsgIds.has(payload._msgId)) {
          return;
        }
        this.recentMsgIds.add(payload._msgId);
        if (this.recentMsgIds.size > 250) {
          const oldest = this.recentMsgIds.values().next().value;
          this.recentMsgIds.delete(oldest);
        }
      }

      if (typeof this.callbacks.onMessage === 'function') {
        this.callbacks.onMessage(payload);
      }
    });

    conn.on('close', () => {
      if (conn !== this.conn) return;
      this.handleTransportDrop('Conexión P2P cerrada');
    });

    conn.on('error', () => {
      if (conn !== this.conn) return;
      this.handleTransportDrop('Error en canal de datos P2P');
    });

    if (conn.peerConnection) {
      conn.peerConnection.addEventListener('iceconnectionstatechange', () => {
        if (conn !== this.conn || this.manualClose) return;
        const st = conn.peerConnection.iceConnectionState;
        if (st === 'failed' || st === 'closed') {
          this.handleTransportDrop('Enlace ICE interrumpido');
        }
      });
    }
  }

  startHeartbeat() {
    clearInterval(this.heartbeatTimer);
    this.lastSeenAt = Date.now();
    this.heartbeatTimer = setInterval(() => {
      if (this.manualClose || this.status === 'disconnected') return;
      if (this.conn && this.conn.open) {
        this.sendRaw({ type: 'p2p_ping', ts: Date.now() });
        if (Date.now() - this.lastSeenAt > 10000) {
          this.handleTransportDrop('Sin respuesta del par (microcorte)');
        }
      }
    }, 2500);
  }

  handleVisibilityResume() {
    if (typeof document === 'undefined' || document.hidden) return;
    if (this.manualClose || !this.hasConnectedOnce || this.status === 'idle') return;
    if (this.conn && this.conn.open) {
      this.sendRaw({ type: 'p2p_ping', ts: Date.now() });
    } else if (this.transport === 'peerjs' && this.status !== 'reconnecting') {
      this.handleTransportDrop('Reanudando conexión tras segundo plano...');
    }
  }

  forceReconnect() {
    if (this.manualClose || !this.hasConnectedOnce) return;
    if (this.transport === 'manual') {
      this.setStatus('error', 'En modo SDP manual genera un nuevo intercambio si se cerró el canal.');
      return;
    }
    this.reconnectAttempts = 0;
    this.attemptReconnect('Reconexión manual solicitada');
  }

  handlePeerErrorRuntime(err, friendlyMsg) {
    if (this.manualClose || this.status === 'disconnected') return;
    if (err?.type === 'peer-unavailable' && this.status === 'reconnecting') {
      return;
    }
    if (err?.type === 'network' || err?.type === 'server-error' || err?.type === 'socket-error') {
      this.handleTransportDrop(friendlyMsg);
      return;
    }
    this.setStatus('error', friendlyMsg);
  }

  handleTransportDrop(reason) {
    if (this.manualClose || this.status === 'disconnected' || this.status === 'idle') return;
    clearInterval(this.heartbeatTimer);
    this.heartbeatTimer = null;

    if (this.transport === 'manual') {
      this.setStatus('disconnected', `${reason} (Modo SDP directo cerrado).`);
      if (typeof this.callbacks.onPermanentDisconnect === 'function') {
        this.callbacks.onPermanentDisconnect(reason, false);
      }
      return;
    }

    if (!this.hasConnectedOnce) {
      this.setStatus('error', reason);
      if (typeof this.callbacks.onPermanentDisconnect === 'function') {
        this.callbacks.onPermanentDisconnect(reason);
      }
      this.destroy(true);
      return;
    }

    if (this.status === 'reconnecting' && this.reconnectTimer) return;
    this.attemptReconnect(reason);
  }

  attemptReconnect(reason) {
    if (this.manualClose || this.status === 'disconnected') return;
    this.reconnectAttempts += 1;

    if (this.reconnectAttempts > this.maxReconnectAttempts) {
      const failMsg = this.role === 'host'
        ? 'El compañero/rival no pudo reconectar tras varios intentos.'
        : 'Se perdió la conexión con el Host tras 6 intentos de reconexión.';
      this.manualClose = true;
      this.clearTimers();
      this.setStatus('disconnected', failMsg);
      if (typeof this.callbacks.onPermanentDisconnect === 'function') {
        this.callbacks.onPermanentDisconnect(failMsg, false);
      }
      this.destroy(true);
      return;
    }

    const label = this.role === 'host'
      ? `Microcorte detectado. Esperando reconexión (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`
      : `Microcorte detectado. Reconectando (${this.reconnectAttempts}/${this.maxReconnectAttempts})...`;
    this.setStatus('reconnecting', label);

    if (this.peer && !this.peer.destroyed && this.peer.disconnected) {
      try { this.peer.reconnect(); } catch (e) {}
    }

    const backoffMs = Math.min(10000, Math.round(1400 * Math.pow(1.55, this.reconnectAttempts - 1)));

    if (this.role === 'guest') {
      this.openGuestDataConnection(true).catch(() => {
        if (this.manualClose || this.status !== 'reconnecting') return;
        this.reconnectTimer = setTimeout(() => {
          this.reconnectTimer = null;
          this.attemptReconnect(reason);
        }, backoffMs);
      });
    } else {
      this.reconnectTimer = setTimeout(() => {
        this.reconnectTimer = null;
        if (this.status === 'reconnecting' && !this.manualClose) {
          this.attemptReconnect(reason);
        }
      }, backoffMs);
    }
  }

  sendRaw(payload) {
    if (!this.conn || !this.conn.open) return false;
    try {
      this.conn.send(payload);
      return true;
    } catch (e) {
      return false;
    }
  }

  send(payload) {
    if (!payload || typeof payload !== 'object') return false;
    const type = payload.type || '';
    const unacked = type === 'p2p_ping' || type === 'p2p_pong' || type === 'p2p_ack' || type === 'p2p_bye' || type === 'p2p_room_busy';
    if (unacked) {
      return this.sendRaw(payload);
    }

    const msgId = payload._msgId || `${++this.outSeq}-${this.clientToken.slice(0, 4)}`;
    const envelope = { ...payload, _msgId: msgId };

    const scheduleRetry = (entry) => {
      entry.timer = setTimeout(() => {
        if (this.manualClose || !this.pendingAcks.has(msgId)) return;
        if (entry.retries >= 4) {
          this.pendingAcks.delete(msgId);
          return;
        }
        entry.retries += 1;
        this.sendRaw(envelope);
        scheduleRetry(entry);
      }, 1400);
    };

    if (!this.pendingAcks.has(msgId)) {
      const entry = { payload: envelope, retries: 0, timer: null };
      this.pendingAcks.set(msgId, entry);
      scheduleRetry(entry);
    }

    return this.sendRaw(envelope);
  }

  translatePeerError(err) {
    const t = err?.type || '';
    if (t === 'peer-unavailable') return 'Sala no encontrada o cerrada por el Host.';
    if (t === 'unavailable-id') return 'Código de sala ocupado. Reintentando...';
    if (t === 'network') return 'Error de red con el servidor P2P.';
    if (t === 'browser-incompatible') return 'Tu navegador no soporta WebRTC.';
    if (t === 'webrtc') return 'Error de negociación WebRTC (NAT/ICE).';
    if (t === 'server-error' || t === 'socket-error') return 'No se pudo contactar con el servidor de señalización.';
    return err?.message || 'Error de conexión P2P.';
  }
}
