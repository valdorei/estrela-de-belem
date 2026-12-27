// Online service for Global Leaderboard, Live Presence ("who is playing now"), and Real-Time Duels
// Uses Supabase (Postgres + Realtime) when configured in online-config.js,
// and falls back seamlessly to localStorage + BroadcastChannel (same-browser tabs) when offline/unconfigured.

(() => {
  const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const genCode = () => {
    let s = '';
    for (let i = 0; i < 4; i++) s += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
    return s;
  };
  const genId = () => `p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

  class OnlineService {
    constructor() {
      this.clientId = genId();
      this.supabase = null;
      this.mode = 'local'; // 'supabase' | 'local'
      this.statusText = 'Modo Local (abas)';
      this.ready = false;

      // Presence
      this.lobbyChannel = null;
      this.lobbySubscribed = false;
      this.bcLobby = null;
      this.presenceMap = new Map(); // id -> payload
      this.myPresence = {
        id: this.clientId,
        name: 'Viajante',
        magiName: 'Melchior',
        giftIcon: '👑',
        status: 'No menu',
        stage: 0,
        score: 0,
        roomCode: null,
        openRoom: null, // { code, mode, stageIdx, hostName, createdAt }
        opponentName: null,
        ts: Date.now(),
      };

      // Duel room
      this.roomCode = null;
      this.roomChannel = null;
      this.bcRoom = null;
      this.isHost = false;
      this.roomState = null;

      // Callbacks
      this.onPresenceChange = () => {};
      this.onDuelEvent = () => {};
      this.onStatusChange = () => {};
      this.onScoresUpdate = () => {};

      this.localPresenceTimer = null;
    }

    async init() {
      const cfg = window.ONLINE_CONFIG || {};
      const hasConfig = Boolean(cfg.supabaseUrl && cfg.supabaseAnonKey && cfg.supabaseUrl.startsWith('http'));

      if (hasConfig && window.supabase && typeof window.supabase.createClient === 'function') {
        try {
          this.supabase = window.supabase.createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
            realtime: { params: { eventsPerSecond: 12 } },
          });
          this.mode = 'supabase';
          this.statusText = 'Online (Supabase)';
          this.setupSupabaseLobby();
          this.ready = true;
          this.onStatusChange(this.mode, this.statusText);
          return;
        } catch (err) {
          console.warn('Falha ao iniciar Supabase, usando modo local:', err);
        }
      }

      // Fallback: BroadcastChannel for instant multi-tab presence & duel testing
      this.mode = 'local';
      this.statusText = hasConfig ? 'Sem conexão (modo local)' : 'Modo Local (abas)';
      this.setupLocalLobby();
      this.ready = true;
      this.onStatusChange(this.mode, this.statusText);
    }

    // ========================
    // LOBBY PRESENCE
    // ========================
    setupSupabaseLobby() {
      this.lobbySubscribed = false;
      this.lobbyChannel = this.supabase.channel('belem-lobby', {
        config: {
          broadcast: { self: false },
          presence: { key: this.clientId },
        },
      });

      const mergePresenceFromSupabase = () => {
        const state = this.lobbyChannel.presenceState();
        const now = Date.now();
        Object.values(state).forEach((arr) => {
          if (Array.isArray(arr) && arr.length) {
            const p = arr[arr.length - 1];
            if (p && p.id) {
              this.presenceMap.set(p.id, { ...p, ts: now });
            }
          }
        });
        this.presenceMap.set(this.clientId, { ...this.myPresence, ts: now });
        this.onPresenceChange(this.getPlayers());
      };

      this.lobbyChannel
        .on('presence', { event: 'sync' }, mergePresenceFromSupabase)
        .on('presence', { event: 'join' }, mergePresenceFromSupabase)
        .on('presence', { event: 'leave' }, ({ key }) => {
          if (key && key !== this.clientId) {
            this.presenceMap.delete(key);
            this.onPresenceChange(this.getPlayers());
          }
        })
        // Reliable Broadcast heartbeat so players ALWAYS see everyone (menu, solo & active duels!)
        .on('broadcast', { event: 'lobby_ping' }, ({ payload }) => {
          if (!payload || !payload.id || payload.id === this.clientId) return;
          this.presenceMap.set(payload.id, { ...payload, ts: Date.now() });
          this.onPresenceChange(this.getPlayers());
          if (payload.hello) {
            this.sendLobbyBroadcast(false);
          }
        })
        .on('broadcast', { event: 'lobby_bye' }, ({ payload }) => {
          if (payload && payload.id && payload.id !== this.clientId) {
            this.presenceMap.delete(payload.id);
            this.onPresenceChange(this.getPlayers());
          }
        })
        .subscribe(async (status) => {
          if (status === 'SUBSCRIBED') {
            this.lobbySubscribed = true;
            this.presenceMap.set(this.clientId, { ...this.myPresence, ts: Date.now() });
            this.onPresenceChange(this.getPlayers());
            try {
              await this.lobbyChannel.track(this.myPresence);
            } catch {}
            this.sendLobbyBroadcast(true);
          } else if (status === 'CLOSED' || status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
            this.lobbySubscribed = false;
          }
        });

      // Heartbeat independent of requestAnimationFrame (works on menu, pause, mobile & duels)
      if (this.localPresenceTimer) clearInterval(this.localPresenceTimer);
      this.localPresenceTimer = setInterval(() => {
        if (this.lobbySubscribed) {
          this.sendLobbyBroadcast(false);
        }
        const now = Date.now();
        let changed = false;
        for (const [id, p] of this.presenceMap.entries()) {
          if (id !== this.clientId && now - (p.ts || 0) > 10000) {
            this.presenceMap.delete(id);
            changed = true;
          }
        }
        if (changed) this.onPresenceChange(this.getPlayers());
      }, 2600);

      window.addEventListener('pagehide', () => this.sendLobbyBye());
      window.addEventListener('beforeunload', () => this.sendLobbyBye());

      // Live updates when anyone submits a new score
      this.supabase
        .channel('belem-scores-feed')
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'scores' },
          () => this.onScoresUpdate()
        )
        .subscribe();
    }

    sendLobbyBroadcast(hello = false) {
      if (this.mode !== 'supabase' || !this.lobbyChannel || !this.lobbySubscribed) return;
      const payload = { ...this.myPresence, id: this.clientId, ts: Date.now(), hello };
      this.lobbyChannel.send({ type: 'broadcast', event: 'lobby_ping', payload }).catch(() => {});
    }

    sendLobbyBye() {
      if (this.mode === 'supabase' && this.lobbyChannel && this.lobbySubscribed) {
        this.lobbyChannel.send({ type: 'broadcast', event: 'lobby_bye', payload: { id: this.clientId } }).catch(() => {});
      }
      if (this.bcLobby) {
        this.bcLobby.postMessage({ type: 'bye', id: this.clientId });
      }
    }

    setupLocalLobby() {
      if (typeof BroadcastChannel !== 'undefined') {
        this.bcLobby = new BroadcastChannel('belem-lobby-local');
        this.bcLobby.onmessage = (e) => {
          const msg = e.data;
          if (!msg || !msg.type) return;
          if (msg.type === 'ping' && msg.payload) {
            this.presenceMap.set(msg.payload.id, { ...msg.payload, ts: Date.now() });
            this.emitLocalPlayers();
          } else if (msg.type === 'bye' && msg.id) {
            this.presenceMap.delete(msg.id);
            this.emitLocalPlayers();
          } else if (msg.type === 'scores-updated') {
            this.onScoresUpdate();
          }
        };
      }
      this.presenceMap.set(this.clientId, { ...this.myPresence, ts: Date.now() });
      this.broadcastLocalPing();
      this.localPresenceTimer = setInterval(() => {
        this.broadcastLocalPing();
        // Prune stale tabs (> 9s)
        const now = Date.now();
        let changed = false;
        for (const [id, p] of this.presenceMap.entries()) {
          if (id !== this.clientId && now - (p.ts || 0) > 9000) {
            this.presenceMap.delete(id);
            changed = true;
          }
        }
        if (changed) this.emitLocalPlayers();
      }, 2800);

      window.addEventListener('beforeunload', () => {
        if (this.bcLobby) this.bcLobby.postMessage({ type: 'bye', id: this.clientId });
      });
    }

    broadcastLocalPing() {
      this.myPresence.ts = Date.now();
      this.presenceMap.set(this.clientId, { ...this.myPresence });
      if (this.bcLobby) this.bcLobby.postMessage({ type: 'ping', payload: this.myPresence });
      this.emitLocalPlayers();
    }

    emitLocalPlayers() {
      this.onPresenceChange(this.getPlayers());
    }

    async updatePresence(patch) {
      this.myPresence = { ...this.myPresence, ...patch, id: this.clientId, ts: Date.now() };
      this.presenceMap.set(this.clientId, { ...this.myPresence });
      if (this.mode === 'supabase' && this.lobbyChannel) {
        this.onPresenceChange(this.getPlayers());
        if (this.lobbySubscribed) {
          this.sendLobbyBroadcast(false);
          try {
            await this.lobbyChannel.track(this.myPresence);
          } catch {}
        }
      } else {
        this.broadcastLocalPing();
      }
    }

    getPlayers() {
      return [...this.presenceMap.values()].sort((a, b) => {
        if (a.id === this.clientId) return -1;
        if (b.id === this.clientId) return 1;
        return (b.score || 0) - (a.score || 0);
      });
    }

    getOpenRooms() {
      const seen = new Set();
      const rooms = [];
      for (const p of this.presenceMap.values()) {
        if (p.openRoom && p.openRoom.code && !seen.has(p.openRoom.code)) {
          seen.add(p.openRoom.code);
          rooms.push({ ...p.openRoom, hostId: p.id });
        }
      }
      return rooms;
    }

    // ========================
    // GLOBAL LEADERBOARD
    // ========================
    async fetchScores(limit = 100) {
      if (this.mode === 'supabase' && this.supabase) {
        try {
          const { data, error } = await this.supabase
            .from('scores')
            .select('id, name, score, stars, kills, magi_name, gift, gift_icon, stage, total_stages, reached_bethlehem, duel_result, created_at')
            .order('score', { ascending: false })
            .order('stars', { ascending: false })
            .order('created_at', { ascending: false })
            .limit(limit);
          if (!error && Array.isArray(data)) {
            return data.map((r) => ({
              id: r.id,
              name: r.name,
              score: r.score,
              stars: r.stars,
              kills: r.kills,
              magiName: r.magi_name,
              gift: r.gift,
              giftIcon: r.gift_icon,
              stage: r.stage,
              totalStages: r.total_stages || 4,
              reachedBethlehem: r.reached_bethlehem,
              duelResult: r.duel_result || null,
              at: r.created_at,
              source: 'online',
            }));
          }
        } catch (err) {
          console.warn('Erro ao buscar ranking online:', err);
        }
      }
      return null; // Caller uses local fallback
    }

    async submitScore(entry) {
      if (this.mode === 'supabase' && this.supabase) {
        try {
          const { data, error } = await this.supabase
            .from('scores')
            .insert({
              name: entry.name.slice(0, 24),
              score: Math.max(0, Math.min(500000, Math.round(entry.score))),
              stars: Math.max(0, Math.round(entry.stars)),
              kills: Math.max(0, Math.round(entry.kills)),
              magi_name: entry.magiName,
              gift: entry.gift || '',
              gift_icon: entry.giftIcon || '',
              stage: entry.stage,
              total_stages: entry.totalStages || 4,
              reached_bethlehem: Boolean(entry.reachedBethlehem),
              duel_result: entry.duelResult || null,
            })
            .select('id')
            .single();
          if (!error && data) {
            return { ok: true, id: data.id };
          }
        } catch (err) {
          console.warn('Erro ao salvar score online:', err);
        }
      }
      if (this.bcLobby) this.bcLobby.postMessage({ type: 'scores-updated' });
      return { ok: false, id: entry.id };
    }

    // ========================
    // REAL-TIME DUEL ROOMS
    // ========================
    createRoom({ mode, stageIdx, hostName, hostMagi }) {
      this.leaveRoom();
      const code = genCode();
      this.roomCode = code;
      this.isHost = true;
      this.roomState = {
        code,
        mode, // 'race_stage' | 'race_full'
        stageIdx: stageIdx ?? 0,
        status: 'waiting',
        host: { id: this.clientId, name: hostName, magiId: hostMagi.id, magiName: hostMagi.name, giftIcon: hostMagi.giftIcon },
        guest: null,
      };
      this.connectRoomChannel(code);
      this.updatePresence({
        status: `Esperando duelo (${code})`,
        roomCode: code,
        openRoom: {
          code,
          mode,
          stageIdx: stageIdx ?? 0,
          hostName,
          magiName: hostMagi.name,
          giftIcon: hostMagi.giftIcon,
        },
      });
      return this.roomState;
    }

    joinRoom(code, guestName, guestMagi) {
      this.leaveRoom();
      const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
      if (clean.length !== 4) return false;
      this.roomCode = clean;
      this.isHost = false;
      this.roomState = { code: clean, status: 'joining' };
      this.connectRoomChannel(clean);
      this.updatePresence({
        status: `Entrando no duelo (${clean})`,
        roomCode: clean,
        openRoom: null,
      });
      const sendJoin = () => {
        this.sendDuelEvent('join', {
          guest: { id: this.clientId, name: guestName, magiId: guestMagi.id, magiName: guestMagi.name, giftIcon: guestMagi.giftIcon },
        });
      };
      // Send a couple of retries in case subscription finishes slightly later
      setTimeout(sendJoin, 250);
      setTimeout(sendJoin, 900);
      return true;
    }

    connectRoomChannel(code) {
      if (this.mode === 'supabase' && this.supabase) {
        this.roomChannel = this.supabase.channel(`belem-duel-${code}`, {
          config: { broadcast: { self: false } },
        });
        this.roomChannel
          .on('broadcast', { event: 'duel' }, ({ payload }) => {
            if (payload && payload.from !== this.clientId) {
              this.onDuelEvent(payload.type, payload.data, payload.from);
            }
          })
          .subscribe();
      } else if (typeof BroadcastChannel !== 'undefined') {
        this.bcRoom = new BroadcastChannel(`belem-duel-${code}`);
        this.bcRoom.onmessage = (e) => {
          const payload = e.data;
          if (payload && payload.from !== this.clientId) {
            this.onDuelEvent(payload.type, payload.data, payload.from);
          }
        };
      }
    }

    sendDuelEvent(type, data = {}) {
      if (!this.roomCode) return;
      const packet = { from: this.clientId, type, data, ts: Date.now() };
      if (this.mode === 'supabase' && this.roomChannel) {
        this.roomChannel.send({ type: 'broadcast', event: 'duel', payload: packet }).catch(() => {});
      } else if (this.bcRoom) {
        this.bcRoom.postMessage(packet);
      }
    }

    leaveRoom() {
      if (this.roomCode) {
        this.sendDuelEvent('leave', { id: this.clientId });
      }
      if (this.roomChannel && this.supabase) {
        try { this.supabase.removeChannel(this.roomChannel); } catch {}
      }
      if (this.bcRoom) {
        try { this.bcRoom.close(); } catch {}
      }
      this.roomChannel = null;
      this.bcRoom = null;
      this.roomCode = null;
      this.isHost = false;
      this.roomState = null;
      this.updatePresence({ roomCode: null, openRoom: null });
    }
  }

  window.Online = new OnlineService();
})();
