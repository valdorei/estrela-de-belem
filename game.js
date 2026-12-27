// Estrela de Belém — A Jornada dos Reis Magos
// Core game engine, physics, AI, combat, HUD, and Nativity finale cutscene

(() => {
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const W = 1280;
  const H = 720;

  // UI elements
  const screenTitle = document.getElementById('screen-title');
  const screenStage = document.getElementById('screen-stage');
  const screenPause = document.getElementById('screen-pause');
  const screenGameOver = document.getElementById('screen-gameover');
  const screenVictory = document.getElementById('screen-victory');
  const screenRanking = document.getElementById('screen-ranking');
  const screenPlayers = document.getElementById('screen-players');
  const screenDuel = document.getElementById('screen-duel');
  const screenDuelResult = document.getElementById('screen-duel-result');
  const screenCountdown = document.getElementById('screen-countdown');
  const cornerControls = document.getElementById('corner-controls');
  const touchControls = document.getElementById('touch-controls');
  const magiGrid = document.getElementById('magi-grid');
  const progressBadge = document.getElementById('progress-badge');
  const playerNameInput = document.getElementById('player-name-input');
  const rankingTableWrap = document.getElementById('ranking-table-wrap');
  const onlineStatusPill = document.getElementById('online-status-pill');
  const onlineCountEl = document.getElementById('online-count');
  const liveTicker = document.getElementById('live-ticker');
  const playersListWrap = document.getElementById('players-list-wrap');
  const duelCodeInput = document.getElementById('duel-code-input');
  const duelModeSelect = document.getElementById('duel-mode-select');
  const duelSetupView = document.getElementById('duel-setup-view');
  const duelWaitingView = document.getElementById('duel-waiting-view');
  const duelSetupFooter = document.getElementById('duel-setup-footer');
  const duelOpenRoomsEl = document.getElementById('duel-open-rooms');

  let onlineScoresCache = null;
  let lastDuelSync = 0;
  let lastPresenceSync = 0;
  const duel = {
    active: false,
    code: null,
    mode: 'race_stage', // 'race_stage' | 'race_full'
    stageIdx: 0,
    isHost: false,
    host: null,
    guest: null,
    opponent: null, // { id, name, magiId, magiName, giftIcon, stageIdx, x, y, facing, progress, score, hp, lives, finished, finishTime, failed }
    startTime: 0,
    finished: false,
    resultShown: false,
    countdownActive: false,
  };

  // Persistence
  const STORAGE_KEY = 'estrela_de_belem_save_v1';
  let save = { bestScore: 0, completed: {}, lastPlayerName: '', history: [] };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      save = {
        ...save,
        ...parsed,
        completed: parsed.completed || {},
        history: Array.isArray(parsed.history) ? parsed.history : [],
      };
    }
  } catch {}
  const persist = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
    } catch {}
  };
  playerNameInput.value = save.lastPlayerName || '';

  const escapeHtml = (str) =>
    String(str).replace(/[&<>"']/g, (ch) => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    }[ch]));

  const getCleanPlayerName = () => {
    const raw = (playerNameInput.value || '').trim().slice(0, 24);
    return raw || 'Viajante';
  };

  const formatDateBR = (iso) => {
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) +
        ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  function getMergedHistory() {
    if (onlineScoresCache && onlineScoresCache.length) return onlineScoresCache;
    return save.history;
  }

  async function refreshOnlineScores() {
    if (!window.Online || Online.mode !== 'supabase') return;
    const remote = await Online.fetchScores(100);
    if (remote) {
      onlineScoresCache = remote;
      const note = document.getElementById('ranking-source-note');
      if (note) note.textContent = '🌐 Ranking global sincronizado pela internet em tempo real (celulares e computadores).';
      if (!screenRanking.classList.contains('hidden')) {
        rankingTableWrap.innerHTML = buildRankingTableHTML(getMergedHistory(), state.lastRunId, false);
      }
      renderMagiCards();
    }
  }

  function recordRun(reachedBethlehem, duelResult = null) {
    const entry = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: state.playerName || getCleanPlayerName(),
      score: state.score,
      stars: state.stars,
      kills: state.kills,
      magiName: state.magi.name,
      gift: state.magi.gift,
      giftIcon: state.magi.giftIcon,
      stage: state.stageIdx + 1,
      totalStages: LEVELS.length,
      reachedBethlehem: Boolean(reachedBethlehem),
      duelResult,
      at: new Date().toISOString(),
    };
    state.lastRunId = entry.id;
    save.history.push(entry);
    save.history.sort((a, b) => (b.score - a.score) || (b.stars - a.stars) || (b.at || '').localeCompare(a.at || ''));
    if (save.history.length > 100) save.history = save.history.slice(0, 100);
    if (entry.score > save.bestScore) save.bestScore = entry.score;
    persist();

    // Also submit to Supabase global ranking when online!
    if (window.Online) {
      Online.submitScore(entry).then((res) => {
        if (res && res.ok) {
          state.lastRunId = res.id;
          refreshOnlineScores();
        }
      });
    }
    return entry;
  }

  function buildRankingTableHTML(entries, highlightId = null, compact = false) {
    if (!entries.length) {
      return '<div class="ranking-empty">Nenhuma partida registrada ainda. Seja o primeiro viajante rumo a Belém!</div>';
    }
    const rows = entries
      .map((r, idx) => {
        const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}º`;
        const rowCls = [
          idx < 3 ? 'rank-top' : '',
          highlightId && r.id === highlightId ? 'is-current' : '',
        ].filter(Boolean).join(' ');
        const status = r.duelResult === 'win'
          ? '<span class="rank-status win">⚔️ Vitória</span>'
          : r.reachedBethlehem
          ? '<span class="rank-status win">✦ Belém</span>'
          : `<span class="rank-status stop">Fase ${r.stage}/${r.totalStages || 4}</span>`;
        return `
          <tr class="${rowCls}">
            <td>${medal}</td>
            <td>${escapeHtml(r.name)}</td>
            <td>${escapeHtml(r.giftIcon || '')} ${escapeHtml(r.magiName)}</td>
            <td class="rank-score">${r.score} pts</td>
            <td>★ ${r.stars}</td>
            ${compact ? '' : `<td>${r.kills ?? 0}</td>`}
            <td>${status}</td>
            ${compact ? '' : `<td>${formatDateBR(r.at)}</td>`}
          </tr>`;
      })
      .join('');
    return `
      <table class="ranking-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Jogador</th>
            <th>Rei Mago</th>
            <th>Score</th>
            <th>Estrelas</th>
            ${compact ? '' : '<th>Desafios</th>'}
            <th>Destino</th>
            ${compact ? '' : '<th>Data</th>'}
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;
  }

  function renderInlineRanking(elId) {
    const el = document.getElementById(elId);
    if (!el) return;
    const hist = getMergedHistory();
    if (!hist.length) {
      el.innerHTML = '';
      return;
    }
    const top = hist.slice(0, 5);
    const currentIdx = hist.findIndex((r) => r.id === state.lastRunId);
    const showSelfNote = currentIdx >= 5;
    const rankLine = currentIdx >= 0 ? ` — sua posição: ${currentIdx + 1}º de ${hist.length}` : '';
    el.innerHTML = `
      <div class="inline-ranking-title">🏆 Top 5 Geral${rankLine}</div>
      <div class="ranking-table-wrap">${buildRankingTableHTML(top, state.lastRunId, true)}</div>
      ${showSelfNote ? `<div class="inline-ranking-title" style="opacity:0.85">Você ficou em ${currentIdx + 1}º lugar com ${state.score} pts. Clique em "Ranking Geral" para ver a lista completa.</div>` : ''}
    `;
  }

  async function openRanking() {
    const note = document.getElementById('ranking-source-note');
    if (window.Online && Online.mode === 'supabase') {
      note.textContent = '🌐 Carregando ranking global da internet...';
      rankingTableWrap.innerHTML = buildRankingTableHTML(getMergedHistory(), state.lastRunId, false);
      screenRanking.classList.remove('hidden');
      await refreshOnlineScores();
    } else {
      note.textContent = '🟡 Modo Local: histórico salvo neste navegador. Configure online-config.js (Supabase) para ranking mundial.';
      rankingTableWrap.innerHTML = buildRankingTableHTML(save.history, state.lastRunId, false);
      screenRanking.classList.remove('hidden');
    }
  }

  function closeRanking() {
    screenRanking.classList.add('hidden');
  }

  // Input state
  const keys = {};
  const justPressed = {};
  const touchState = { left: false, right: false, jump: false, attack: false, special: false };

  const isDown = (action) => {
    if (action === 'left') return keys.ArrowLeft || keys.KeyA || touchState.left;
    if (action === 'right') return keys.ArrowRight || keys.KeyD || touchState.right;
    if (action === 'jump') return keys.ArrowUp || keys.KeyW || keys.Space || touchState.jump;
    if (action === 'attack') return keys.KeyZ || keys.KeyF || keys.KeyJ || touchState.attack;
    if (action === 'special') return keys.KeyX || keys.KeyE || keys.KeyK || keys.ShiftLeft || keys.ShiftRight || touchState.special;
    return false;
  };

  const consumePress = (codes) => {
    for (const c of codes) {
      if (justPressed[c]) {
        justPressed[c] = false;
        return true;
      }
    }
    return false;
  };

  window.addEventListener('keydown', (e) => {
    // Allow normal typing inside text inputs
    if (document.activeElement === playerNameInput || document.activeElement === duelCodeInput) {
      if (e.code === 'Enter') {
        e.preventDefault();
        if (document.activeElement === playerNameInput) {
          playerNameInput.blur();
          startGame();
        } else {
          joinDuelByInput();
        }
      }
      return;
    }
    if (!screenRanking.classList.contains('hidden')) {
      if (e.code === 'Escape') closeRanking();
      return;
    }
    if (!screenPlayers.classList.contains('hidden')) {
      if (e.code === 'Escape') screenPlayers.classList.add('hidden');
      return;
    }
    if (!screenDuel.classList.contains('hidden')) {
      if (e.code === 'Escape') closeDuelModal();
      return;
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!keys[e.code]) justPressed[e.code] = true;
    keys[e.code] = true;

    if (e.code === 'KeyM') {
      const m = Sound.toggleMute();
      document.getElementById('btn-mute').textContent = m ? '🔇' : '🔊';
    }
    if ((e.code === 'KeyP' || e.code === 'Escape') && (state.mode === 'playing' || state.mode === 'paused')) {
      togglePause();
    }
    if (state.mode === 'menu') {
      if (e.code === 'Digit1') selectMagi(0);
      if (e.code === 'Digit2') selectMagi(1);
      if (e.code === 'Digit3') selectMagi(2);
      if (e.code === 'ArrowLeft') selectMagi((selectedMagiIdx + 2) % MAGI.length);
      if (e.code === 'ArrowRight') selectMagi((selectedMagiIdx + 1) % MAGI.length);
      if (e.code === 'Enter') startGame();
    }
  });
  window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
  });

  // Touch support detection
  const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  touchControls.querySelectorAll('.touch-btn').forEach((btn) => {
    const key = btn.dataset.key;
    const on = (e) => {
      e.preventDefault();
      if (!touchState[key]) {
        if (key === 'jump') justPressed.TouchJump = true;
        if (key === 'attack') justPressed.TouchAttack = true;
        if (key === 'special') justPressed.TouchSpecial = true;
      }
      touchState[key] = true;
    };
    const off = (e) => {
      e.preventDefault();
      touchState[key] = false;
    };
    btn.addEventListener('touchstart', on, { passive: false });
    btn.addEventListener('touchend', off, { passive: false });
    btn.addEventListener('touchcancel', off, { passive: false });
    btn.addEventListener('mousedown', on);
    btn.addEventListener('mouseup', off);
    btn.addEventListener('mouseleave', off);
  });

  // Game State
  let selectedMagiIdx = 0;
  const state = {
    mode: 'menu', // menu | playing | paused | gameover | cutscene | victory
    magi: MAGI[0],
    stageIdx: 0,
    level: null,
    time: 0,
    camX: 0,
    shake: 0,
    hitstop: 0,
    score: 0,
    stars: 0,
    kills: 0,
    lives: 3,
    playerName: '',
    lastRunId: null,
    checkpointX: 120,
    bossDefeated: false,
    cutsceneTimer: 0,
    giftDropped: false,
    bannerTimer: 0,
    thirstDamageTimer: 0,
    player: null,
    enemies: [],
    items: [],
    blocks: [],
    fountains: [],
    projectiles: [],
    enemyProjectiles: [],
    particles: [],
    popups: [],
    rings: [],
  };

  // Build character select cards
  function renderMagiCards() {
    magiGrid.innerHTML = '';
    MAGI.forEach((m, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'magi-card' + (idx === selectedMagiIdx ? ' selected' : '');
      card.style.setProperty('--accent', m.accent);
      card.style.setProperty('--glow', m.glow);
      const done = Boolean(save.completed[m.attackType]);

      card.innerHTML = `
        ${done ? '<span class="magi-done-tag">✓ Entregue</span>' : ''}
        <div class="magi-top">
          <canvas class="magi-portrait" width="96" height="96"></canvas>
          <div class="magi-meta">
            <h3>${m.name}</h3>
            <div class="magi-kingdom">${m.kingdom}</div>
            <div class="gift-pill">${m.giftIcon} ${m.gift}</div>
          </div>
        </div>
        <div class="magi-desc"><strong>${m.weaponName}:</strong> ${m.weaponDesc}</div>
        <div class="magi-special">${m.specialDesc}</div>
        <div class="stat-bars">
          <div class="stat-bar-row"><span>Poder</span><div class="bar-track"><div class="bar-fill" style="width:${m.stats.uiPower}%"></div></div></div>
          <div class="stat-bar-row"><span>Velocidade</span><div class="bar-track"><div class="bar-fill" style="width:${m.stats.uiSpeed}%"></div></div></div>
          <div class="stat-bar-row"><span>Pulo</span><div class="bar-track"><div class="bar-fill" style="width:${m.stats.uiJump}%"></div></div></div>
        </div>
      `;
      card.addEventListener('click', () => {
        Sound.ensure();
        Sound.sfxCoin();
        selectMagi(idx);
      });
      magiGrid.appendChild(card);
      Art.drawPortrait(card.querySelector('canvas'), m);
    });

    const count = Object.values(save.completed).filter(Boolean).length;
    const hist = getMergedHistory();
    const champ = hist.length ? hist[0] : null;
    progressBadge.textContent = champ
      ? `Líder do Ranking: ${champ.name} (${champ.score} pts)  •  Partidas: ${hist.length}  •  Reis que chegaram: ${count}/3`
      : 'Dica: digite seu nome, escolha seu Rei Mago e inaugure o Ranking Geral!';
  }

  function selectMagi(idx) {
    selectedMagiIdx = idx;
    state.magi = MAGI[idx];
    document.querySelectorAll('.magi-card').forEach((el, i) => {
      el.classList.toggle('selected', i === idx);
    });
    if (window.Online) {
      Online.updatePresence({ magiName: state.magi.name, giftIcon: state.magi.giftIcon });
    }
  }

  // ========================
  // ONLINE PRESENCE & DUELS
  // ========================
  function duelFormatLabel(mode, stageIdx) {
    if (mode === 'race_full') return 'Jornada Completa (4 fases até Belém)';
    const lv = LEVELS[stageIdx] || LEVELS[0];
    return `Corrida Rápida — Fase ${lv.id}: ${lv.name}`;
  }

  function renderPresenceUI(players) {
    onlineCountEl.textContent = String(players.length);
    // Highlight active duels + individual players on title screen
    const duelPairs = new Map();
    players.forEach((p) => {
      if (p.roomCode && p.opponentName) {
        const key = p.roomCode;
        if (!duelPairs.has(key)) duelPairs.set(key, []);
        duelPairs.get(key).push(p);
      }
    });
    const duelChips = [...duelPairs.entries()].map(([code, list]) => {
      if (list.length >= 2) {
        return `<span class="live-chip" style="border-color:rgba(251,113,133,0.75);background:rgba(225,29,72,0.28);color:#ffe4e6;">⚔️ <strong>${escapeHtml(list[0].name)}</strong> (${list[0].score || 0}) vs <strong>${escapeHtml(list[1].name)}</strong> (${list[1].score || 0})</span>`;
      }
      const p = list[0];
      return `<span class="live-chip" style="border-color:rgba(251,113,133,0.75);background:rgba(225,29,72,0.28);color:#ffe4e6;">⚔️ <strong>${escapeHtml(p.name)}</strong> vs <strong>${escapeHtml(p.opponentName)}</strong> (${escapeHtml(p.status || 'Em Duelo')})</span>`;
    });
    const playerChips = players
      .filter((p) => !(p.roomCode && p.opponentName))
      .slice(0, 6)
      .map(
        (p) =>
          `<span class="live-chip">🟢 <strong>${escapeHtml(p.name)}</strong> (${escapeHtml(p.giftIcon || '')} ${escapeHtml(p.status || 'No menu')})</span>`
      );
    liveTicker.innerHTML = [...duelChips, ...playerChips].join('');

    if (!screenPlayers.classList.contains('hidden')) {
      const note = document.getElementById('players-source-note');
      note.textContent =
        Online.mode === 'supabase'
          ? `🌐 ${players.length} jogador(es) conectado(s) agora pela internet.`
          : `🟡 Modo Local: ${players.length} aba(s) aberta(s) neste navegador. Abra o jogo em outra aba para testar presença e duelo!`;
      playersListWrap.innerHTML = players
        .map((p) => {
          const isMe = p.id === Online.clientId;
          const joinBtn =
            p.openRoom && !isMe
              ? `<button type="button" class="secondary-btn copy-btn" data-join-room="${escapeHtml(p.openRoom.code)}">⚔️ Entrar (${escapeHtml(p.openRoom.code)})</button>`
              : '';
          return `
            <div class="player-row ${isMe ? 'is-me' : ''}">
              <div class="player-row-main">
                <strong>${escapeHtml(p.name)} ${isMe ? '(você)' : ''}</strong>
                <div class="player-row-sub">${escapeHtml(p.giftIcon || '')} ${escapeHtml(p.magiName || '')} • ${escapeHtml(p.status || 'No menu')}</div>
              </div>
              <div class="player-row-right">
                <div><strong>${p.score || 0} pts</strong></div>
                ${joinBtn}
              </div>
            </div>`;
        })
        .join('');
      playersListWrap.querySelectorAll('[data-join-room]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const code = btn.getAttribute('data-join-room');
          screenPlayers.classList.add('hidden');
          openDuelModal();
          joinDuelCode(code);
        });
      });
    }

    renderOpenRooms();
  }

  function renderOpenRooms() {
    if (!duelOpenRoomsEl || !window.Online) return;
    const rooms = Online.getOpenRooms().filter((r) => r.code !== duel.code);
    if (!rooms.length) {
      duelOpenRoomsEl.innerHTML = '<div class="ranking-empty" style="padding:10px">Nenhuma sala aberta agora. Crie uma sala ou peça o código a um amigo!</div>';
      return;
    }
    duelOpenRoomsEl.innerHTML =
      '<div class="inline-ranking-title">Salas abertas neste momento:</div>' +
      rooms
        .map(
          (r) => `
        <div class="open-room-item">
          <div>
            <strong>${escapeHtml(r.giftIcon || '')} ${escapeHtml(r.hostName)}</strong> — ${escapeHtml(duelFormatLabel(r.mode, r.stageIdx))}
          </div>
          <button type="button" class="primary-btn copy-btn" data-open-code="${escapeHtml(r.code)}">Entrar (${escapeHtml(r.code)})</button>
        </div>`
        )
        .join('');
    duelOpenRoomsEl.querySelectorAll('[data-open-code]').forEach((btn) => {
      btn.addEventListener('click', () => joinDuelCode(btn.getAttribute('data-open-code')));
    });
  }

  function openPlayersModal() {
    screenPlayers.classList.remove('hidden');
    if (window.Online) renderPresenceUI(Online.getPlayers());
  }

  function openDuelModal() {
    return Arena.open();
    screenDuel.classList.remove('hidden');
    if (!duel.code) {
      duelSetupView.classList.remove('hidden');
      duelWaitingView.classList.add('hidden');
      duelSetupFooter.classList.remove('hidden');
      renderOpenRooms();
    } else {
      updateDuelWaitingUI();
    }
  }

  function closeDuelModal() {
    screenDuel.classList.add('hidden');
  }

  function createDuelRoom() {
    Sound.ensure();
    state.playerName = getCleanPlayerName();
    save.lastPlayerName = state.playerName === 'Viajante' ? '' : state.playerName;
    persist();

    const [mode, idxStr] = (duelModeSelect.value || 'race_stage:0').split(':');
    const stageIdx = Number(idxStr) || 0;
    const room = Online.createRoom({
      mode,
      stageIdx,
      hostName: state.playerName,
      hostMagi: state.magi,
    });
    duel.code = room.code;
    duel.mode = mode;
    duel.stageIdx = stageIdx;
    duel.isHost = true;
    duel.host = room.host;
    duel.guest = null;
    duel.opponent = null;
    duel.active = false;
    duel.finished = false;
    duel.resultShown = false;
    updateDuelWaitingUI();
  }

  function joinDuelByInput() {
    joinDuelCode(duelCodeInput.value);
  }

  function joinDuelCode(code) {
    return Arena.join(code);
    Sound.ensure();
    const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 4);
    if (clean.length !== 4) {
      document.getElementById('duel-subtitle').textContent = 'Digite um código válido de 4 letras ou números.';
      return;
    }
    state.playerName = getCleanPlayerName();
    save.lastPlayerName = state.playerName === 'Viajante' ? '' : state.playerName;
    persist();

    duel.code = clean;
    duel.isHost = false;
    duel.host = null;
    duel.guest = { id: Online.clientId, name: state.playerName, magiId: state.magi.id, magiName: state.magi.name, giftIcon: state.magi.giftIcon };
    duel.opponent = null;
    duel.active = false;
    duel.finished = false;
    duel.resultShown = false;
    Online.joinRoom(clean, state.playerName, state.magi);
    updateDuelWaitingUI();
  }

  function leaveDuelRoom() {
    if (window.Online) Online.leaveRoom();
    duel.active = false;
    duel.code = null;
    duel.host = null;
    duel.guest = null;
    duel.opponent = null;
    duel.finished = false;
    duel.resultShown = false;
    duelSetupView.classList.remove('hidden');
    duelWaitingView.classList.add('hidden');
    duelSetupFooter.classList.remove('hidden');
    document.getElementById('duel-subtitle').textContent = 'Corra lado a lado com um amigo! Quem chegar primeiro ao destino vence o duelo.';
    if (window.Online) {
      Online.updatePresence({ status: state.mode === 'playing' ? `Fase ${state.stageIdx + 1}` : 'No menu', opponentName: null });
    }
  }

  function updateDuelWaitingUI() {
    duelSetupView.classList.add('hidden');
    duelWaitingView.classList.remove('hidden');
    duelSetupFooter.classList.add('hidden');
    document.getElementById('duel-room-code').textContent = duel.code || '----';
    document.getElementById('duel-room-format').textContent = duelFormatLabel(duel.mode, duel.stageIdx);

    const hostEl = document.getElementById('duel-slot-host');
    const guestEl = document.getElementById('duel-slot-guest');
    if (duel.host) {
      hostEl.classList.remove('waiting');
      hostEl.innerHTML = `<strong>${escapeHtml(duel.host.name)}</strong><div class="slot-sub">${escapeHtml(duel.host.giftIcon || '')} ${escapeHtml(duel.host.magiName)} (Anfitrião)</div>`;
    } else {
      hostEl.classList.add('waiting');
      hostEl.textContent = 'Procurando anfitrião...';
    }
    if (duel.guest) {
      guestEl.classList.remove('waiting');
      guestEl.innerHTML = `<strong>${escapeHtml(duel.guest.name)}</strong><div class="slot-sub">${escapeHtml(duel.guest.giftIcon || '')} ${escapeHtml(duel.guest.magiName)} (Desafiante)</div>`;
    } else {
      guestEl.classList.add('waiting');
      guestEl.textContent = 'Aguardando adversário...';
    }

    const startBtn = document.getElementById('btn-duel-start');
    const waitMsg = document.getElementById('duel-wait-msg');
    if (duel.isHost) {
      startBtn.classList.remove('hidden');
      startBtn.disabled = !duel.guest;
      waitMsg.textContent = duel.guest
        ? 'Adversário pronto! Clique em "Iniciar Duelo!" para largar juntos.'
        : 'Envie o código ou link para seu amigo entrar na sala.';
    } else {
      startBtn.classList.add('hidden');
      waitMsg.textContent = duel.host
        ? 'Conectado! Aguardando o anfitrião iniciar o duelo...'
        : 'Conectando à sala... (em modo local, abra em outra aba do mesmo navegador).';
    }
  }

  function copyDuelInvite() {
    if (!duel.code) return;
    const url = new URL(window.location.href);
    url.searchParams.set('sala', duel.code);
    const text = `Venha duelar comigo em Estrela de Belém! Código: ${duel.code} — ${url.toString()}`;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => {
        const btn = document.getElementById('btn-duel-copy');
        btn.textContent = '✓ Copiado!';
        setTimeout(() => (btn.textContent = '📋 Copiar Convite'), 1800);
      }).catch(() => prompt('Copie o convite abaixo:', text));
    } else {
      prompt('Copie o convite abaixo:', text);
    }
  }

  function hostStartDuel() {
    if (!duel.isHost || !duel.guest) return;
    const startAt = Date.now() + 300;
    Online.updatePresence({ openRoom: null, status: `Em Duelo (${duel.code})`, opponentName: duel.guest.name });
    Online.sendDuelEvent('start', {
      mode: duel.mode,
      stageIdx: duel.stageIdx,
      host: duel.host,
      guest: duel.guest,
      startAt,
    });
    launchDuelRun(duel.mode, duel.stageIdx);
  }

  function requestDuelRematch() {
    screenDuelResult.classList.add('hidden');
    if (duel.isHost && duel.guest) {
      hostStartDuel();
    } else {
      Online.sendDuelEvent('rematch', {});
      openDuelModal();
    }
  }

  function launchDuelRun(mode, stageIdx) {
    Sound.ensure();
    duel.active = true;
    duel.mode = mode;
    duel.stageIdx = stageIdx;
    duel.finished = false;
    duel.resultShown = false;
    duel.countdownActive = true;
    const oppInfo = duel.isHost ? duel.guest : duel.host;
    duel.opponent = {
      ...oppInfo,
      stageIdx,
      x: 120,
      y: LEVELS[stageIdx].groundY - 74,
      facing: 1,
      progress: 0,
      score: 0,
      hp: 4,
      lives: 3,
      finished: false,
      finishTime: null,
      failed: false,
    };

    screenDuel.classList.add('hidden');
    screenDuelResult.classList.add('hidden');
    screenTitle.classList.add('hidden');
    screenVictory.classList.add('hidden');
    screenGameOver.classList.add('hidden');
    screenPause.classList.add('hidden');
    cornerControls.classList.remove('hidden');
    if (isTouch) touchControls.classList.remove('hidden');

    state.magi = MAGI[selectedMagiIdx];
    state.score = 0;
    state.stars = 0;
    state.kills = 0;
    state.lives = 3;
    state.lastRunId = null;
    loadStage(stageIdx, true);
    state.mode = 'playing';
    Online.updatePresence({
      status: `Duelo vs ${oppInfo ? oppInfo.name : 'Rival'} • Fase ${stageIdx + 1}`,
      stage: stageIdx + 1,
      score: 0,
      openRoom: null,
      opponentName: oppInfo ? oppInfo.name : 'Rival',
    });

    // Countdown 3..2..1..VAI!
    const numEl = document.getElementById('countdown-num');
    screenCountdown.classList.remove('hidden');
    const seq = ['3', '2', '1', 'VAI!'];
    seq.forEach((lbl, i) => {
      setTimeout(() => {
        if (!duel.active) return;
        numEl.textContent = lbl;
        numEl.style.animation = 'none';
        void numEl.offsetWidth;
        numEl.style.animation = '';
        Sound.tone(i === 3 ? 880 : 440, 0.16, 'triangle', 0.08);
        if (i === 3) {
          duel.countdownActive = false;
          duel.startTime = performance.now();
          setTimeout(() => screenCountdown.classList.add('hidden'), 650);
        }
      }, i * 820);
    });
  }

  function finishDuelMine(wonByGoal, failed = false) {
    if (!duel.active || duel.finished) return;
    if (duel.arena) {
      duel.finished = true; duel.active = false; duel.arena = false;
      recordRun(wonByGoal && state.stageIdx === LEVELS.length - 1);
      Arena.finish(wonByGoal, (performance.now() - duel.startTime) / 1000);
      return;
    }
    duel.finished = true;
    const elapsed = (performance.now() - duel.startTime) / 1000;
    duel.myFinishTime = elapsed;
    Online.sendDuelEvent('finish', {
      score: state.score,
      stars: state.stars,
      kills: state.kills,
      elapsed,
      wonByGoal,
      failed,
    });
    checkShowDuelResult(wonByGoal, failed, elapsed);
  }

  function checkShowDuelResult(myGoal, myFail, myTime) {
    if (duel.resultShown || !duel.active) return;
    const opp = duel.opponent || {};
    let iWon = null;
    if (myGoal) iWon = true;
    else if (opp.finished && !opp.failed) iWon = false;
    else if (myFail && opp.failed) iWon = state.score >= (opp.score || 0);
    else if (opp.failed && !myFail) iWon = true;
    else if (myFail && !opp.failed) iWon = false;
    else return; // Wait for other event

    duel.resultShown = true;
    duel.active = false;
    state.mode = 'victory';
    Sound.stopMusic();
    if (iWon) Sound.sfxVictory();
    else Sound.sfxGameOver();

    recordRun(myGoal, iWon ? 'win' : 'loss');
    if (window.Online) {
      Online.updatePresence({ status: iWon ? 'Venceu o duelo! 🏆' : 'No fim do duelo', score: state.score, opponentName: null, openRoom: null });
    }

    document.getElementById('duel-result-badge').textContent = iWon ? '🏆 Vitória no Duelo!' : '⚔️ Fim do Duelo';
    document.getElementById('duel-result-title').textContent = iWon
      ? `${state.playerName} Venceu o Duelo!`
      : `${opp.name || 'Adversário'} Venceu Desta Vez!`;
    document.getElementById('duel-result-sub').textContent = myGoal
      ? `Você chegou ao destino em ${myTime.toFixed(1)}s com ${state.score} pontos!`
      : opp.finished
      ? `${opp.name} completou primeiro o desafio! Que tal pedir revanche?`
      : 'Bom duelo! Compare os resultados lado a lado:';

    document.getElementById('duel-result-compare').innerHTML = `
      <div class="duel-slot">
        <strong>${escapeHtml(state.playerName)} (você) ${iWon ? '👑' : ''}</strong>
        <div class="slot-sub">${state.magi.giftIcon} ${state.magi.name} • ★ ${state.stars}</div>
        <div class="slot-score">${state.score} pts</div>
      </div>
      <div class="duel-vs">VS</div>
      <div class="duel-slot">
        <strong>${escapeHtml(opp.name || 'Rival')} ${!iWon ? '👑' : ''}</strong>
        <div class="slot-sub">${escapeHtml(opp.giftIcon || '')} ${escapeHtml(opp.magiName || '')} • ${Math.round((opp.progress || 0) * 100)}%</div>
        <div class="slot-score">${opp.score || 0} pts</div>
      </div>`;

    screenDuelResult.classList.remove('hidden');
  }

  function handleDuelEvent(type, data) {
    if (type === 'join' && duel.isHost && data && data.guest) {
      duel.guest = data.guest;
      Online.sendDuelEvent('room_state', {
        mode: duel.mode,
        stageIdx: duel.stageIdx,
        host: duel.host,
        guest: duel.guest,
      });
      updateDuelWaitingUI();
    } else if (type === 'room_state' && !duel.isHost && data) {
      duel.mode = data.mode;
      duel.stageIdx = data.stageIdx;
      duel.host = data.host;
      duel.guest = data.guest;
      updateDuelWaitingUI();
    } else if (type === 'start' && data) {
      duel.mode = data.mode;
      duel.stageIdx = data.stageIdx;
      duel.host = data.host;
      duel.guest = data.guest;
      launchDuelRun(data.mode, data.stageIdx);
    } else if (type === 'progress' && duel.opponent && data) {
      Object.assign(duel.opponent, data);
    } else if (type === 'finish' && duel.opponent && data) {
      duel.opponent.finished = true;
      duel.opponent.failed = Boolean(data.failed);
      duel.opponent.score = data.score;
      duel.opponent.progress = data.wonByGoal ? 1 : duel.opponent.progress;
      duel.opponent.finishTime = data.elapsed;
      if (!duel.resultShown) {
        if (data.wonByGoal && !duel.finished) {
          checkShowDuelResult(false, false, 0);
        } else if (data.failed && !duel.finished) {
          addPopup(state.player.x + state.player.w / 2, state.player.y - 30, 'RIVAL CAIU! VOCÊ VENCEU!', '#fde047', 1.25);
          checkShowDuelResult(false, false, 0);
        } else if (duel.finished) {
          checkShowDuelResult(false, true, duel.myFinishTime || 0);
        }
      }
    } else if (type === 'rematch') {
      if (duel.isHost && duel.guest) hostStartDuel();
    } else if (type === 'leave') {
      if (duel.active && !duel.resultShown) {
        addPopup(state.player.x + state.player.w / 2, state.player.y - 24, 'RIVAL SAIU DA SALA', '#fecaca', 1.1);
        duel.opponent.failed = true;
        checkShowDuelResult(false, false, 0);
      } else {
        if (duel.isHost) duel.guest = null;
        else duel.host = null;
        updateDuelWaitingUI();
      }
    }
  }

  // Buttons
  document.getElementById('btn-start').addEventListener('click', startGame);
  document.getElementById('btn-leaderboard').addEventListener('click', openRanking);
  document.getElementById('btn-players-online').addEventListener('click', openPlayersModal);
  document.getElementById('btn-players-close').addEventListener('click', () => screenPlayers.classList.add('hidden'));
  document.getElementById('btn-players-duel').addEventListener('click', () => {
    screenPlayers.classList.add('hidden');
    openDuelModal();
  });
  document.getElementById('btn-duel').addEventListener('click', openDuelModal);
  document.getElementById('btn-duel-close').addEventListener('click', closeDuelModal);
  document.getElementById('btn-duel-create').addEventListener('click', createDuelRoom);
  document.getElementById('btn-duel-join').addEventListener('click', joinDuelByInput);
  document.getElementById('btn-duel-leave').addEventListener('click', leaveDuelRoom);
  document.getElementById('btn-duel-copy').addEventListener('click', copyDuelInvite);
  document.getElementById('btn-duel-start').addEventListener('click', hostStartDuel);
  document.getElementById('btn-duel-rematch').addEventListener('click', requestDuelRematch);
  document.getElementById('btn-duel-result-ranking').addEventListener('click', openRanking);
  document.getElementById('btn-duel-result-menu').addEventListener('click', () => {
    screenDuelResult.classList.add('hidden');
    leaveDuelRoom();
    goToMenu();
  });
  document.getElementById('btn-go-ranking').addEventListener('click', openRanking);
  document.getElementById('btn-vic-ranking').addEventListener('click', openRanking);
  document.getElementById('btn-ranking-close').addEventListener('click', closeRanking);
  document.getElementById('btn-ranking-clear').addEventListener('click', () => {
    if (!save.history.length) return;
    if (confirm('Tem certeza que deseja apagar o histórico local deste navegador?')) {
      save.history = [];
      save.bestScore = 0;
      state.lastRunId = null;
      persist();
      rankingTableWrap.innerHTML = buildRankingTableHTML(getMergedHistory(), null, false);
      renderInlineRanking('gameover-ranking');
      renderInlineRanking('victory-ranking');
      renderMagiCards();
    }
  });
  playerNameInput.addEventListener('input', () => {
    if (window.Online) {
      Online.updatePresence({ name: getCleanPlayerName() });
    }
  });
  document.getElementById('btn-mute').addEventListener('click', () => {
    const m = Sound.toggleMute();
    document.getElementById('btn-mute').textContent = m ? '🔇' : '🔊';
  });
  document.getElementById('btn-pause').addEventListener('click', togglePause);
  document.getElementById('btn-resume').addEventListener('click', togglePause);
  document.getElementById('btn-restart-stage').addEventListener('click', () => {
    screenPause.classList.add('hidden');
    loadStage(state.stageIdx, false);
    state.mode = 'playing';
  });
  document.getElementById('btn-back-menu').addEventListener('click', goToMenu);
  document.getElementById('btn-retry').addEventListener('click', () => {
    screenGameOver.classList.add('hidden');
    state.lives = 3;
    loadStage(state.stageIdx, false);
    state.mode = 'playing';
  });
  document.getElementById('btn-go-menu').addEventListener('click', goToMenu);
  document.getElementById('btn-vic-menu').addEventListener('click', goToMenu);
  document.getElementById('btn-vic-replay').addEventListener('click', startGame);

  function goToMenu() {
    state.mode = 'menu';
    screenPause.classList.add('hidden');
    screenGameOver.classList.add('hidden');
    screenVictory.classList.add('hidden');
    screenRanking.classList.add('hidden');
    screenPlayers.classList.add('hidden');
    screenDuel.classList.add('hidden');
    screenDuelResult.classList.add('hidden');
    screenCountdown.classList.add('hidden');
    if (duel.active && duel.arena) { duel.active = false; duel.arena = false; Arena.quit(); }
    if (duel.active) leaveDuelRoom();
    screenTitle.classList.remove('hidden');
    if (window.Online) Online.updatePresence({ status: 'No menu', stage: 0, score: 0, opponentName: null });
    cornerControls.classList.add('hidden');
    touchControls.classList.add('hidden');
    Sound.stopMusic();
    renderMagiCards();
  }

  function togglePause() {
    if (state.mode === 'playing') {
      state.mode = 'paused';
      screenPause.classList.remove('hidden');
    } else if (state.mode === 'paused') {
      state.mode = 'playing';
      screenPause.classList.add('hidden');
    }
  }

  function startGame() {
    Sound.ensure();
    state.playerName = getCleanPlayerName();
    save.lastPlayerName = state.playerName === 'Viajante' ? '' : state.playerName;
    persist();
    state.magi = MAGI[selectedMagiIdx];
    state.stageIdx = 0;
    state.score = 0;
    state.stars = 0;
    state.kills = 0;
    state.lives = 3;
    state.lastRunId = null;
    screenTitle.classList.add('hidden');
    screenVictory.classList.add('hidden');
    screenGameOver.classList.add('hidden');
    screenPause.classList.add('hidden');
    screenRanking.classList.add('hidden');
    cornerControls.classList.remove('hidden');
    if (isTouch) touchControls.classList.remove('hidden');
    loadStage(0, true);
    state.mode = 'playing';
  }

  function createEnemy(def, groundY) {
    const base = {
      type: def.type,
      x: def.x,
      y: def.y,
      vx: 0,
      vy: 0,
      facing: -1,
      dead: false,
      hitFlash: 0,
      fireTimer: 1.4 + Math.random() * 1.1,
      seed: Math.random() * 10,
      minX: def.minX ?? def.x - 160,
      maxX: def.maxX ?? def.x + 160,
      baseY: def.baseY ?? def.y,
      rangeY: def.rangeY ?? 50,
    };
    if (def.type === 'thief') {
      return { ...base, w: 40, h: 60, y: groundY - 60, hp: 2, speed: 95, points: 120 };
    }
    if (def.type === 'thief_thrower') {
      return { ...base, w: 40, h: 60, y: groundY - 60, hp: 2, speed: 70, points: 160 };
    }
    if (def.type === 'soldier') {
      return { ...base, w: 46, h: 66, y: groundY - 66, hp: 3, speed: 82, points: 180, shielded: true };
    }
    if (def.type === 'archer') {
      return { ...base, w: 40, h: 60, y: groundY - 60, hp: 2, speed: 55, points: 180 };
    }
    if (def.type === 'catapult') {
      return { ...base, w: 74, h: 62, y: groundY - 62, hp: 4, speed: 0, points: 260, fireTimer: 2.0 };
    }
    if (def.type === 'demon_imp') {
      return { ...base, w: 42, h: 48, hp: 2, speed: def.speed || 72, isDemon: true, points: 200 };
    }
    if (def.type === 'demon_brute') {
      return { ...base, w: 54, h: 74, y: groundY - 74, hp: 5, speed: 88, isDemon: true, points: 320 };
    }
    if (def.type === 'demon_boss') {
      return {
        ...base,
        w: 84,
        h: 112,
        y: groundY - 112,
        hp: 22,
        maxHp: 22,
        speed: 115,
        isDemon: true,
        isBoss: true,
        points: 1500,
        arenaMin: def.arenaMin || 3580,
        arenaMax: def.arenaMax || 4380,
        jumpTimer: 2.6,
        fireTimer: 1.6,
      };
    }
    return { ...base, w: 40, h: 56, y: groundY - 56, hp: 2, speed: 80, points: 100 };
  }

  function loadStage(idx, resetPower) {
    state.stageIdx = idx;
    const raw = LEVELS[idx];
    state.level = raw;
    state.blocks = raw.blocks.map((b) => ({ ...b, used: false, broken: false, bump: 0 }));
    state.items = raw.items.map((it) => ({ ...it, collected: false, vx: 0, vy: 0, free: false }));
    state.fountains = raw.fountains.map((f) => ({ ...f, used: false }));
    state.enemies = raw.enemies.map((e) => createEnemy(e, raw.groundY));
    state.projectiles = [];
    state.enemyProjectiles = [];
    state.particles = [];
    state.popups = [];
    state.rings = [];
    state.camX = 0;
    state.checkpointX = 120;
    state.bossDefeated = !raw.bossGateX;
    state.cutsceneTimer = 0;
    state.giftDropped = false;
    state.thirstDamageTimer = 0;

    const prevPower = state.player && !resetPower ? state.player.powerLevel : 1;
    state.player = {
      x: 120,
      y: raw.groundY - 78,
      w: 50,
      h: 74,
      vx: 0,
      vy: 0,
      facing: 1,
      onGround: false,
      coyote: 0,
      jumpBuf: 0,
      hp: 4,
      maxHp: 4,
      water: 100,
      maxWater: 100,
      special: 60,
      maxSpecial: 100,
      powerLevel: prevPower,
      fireCd: 0,
      invincible: 0,
      shieldTimer: 0,
      animTime: 0,
      dismounted: false,
    };

    showStageBanner(idx + 1, raw.name, raw.subtitle);
    Sound.playMusic(raw.music);
  }

  function showStageBanner(num, name, desc) {
    document.getElementById('stage-label').textContent = `Fase ${num} de ${LEVELS.length}`;
    document.getElementById('stage-name').textContent = name;
    document.getElementById('stage-desc').textContent = desc;
    screenStage.classList.remove('hidden');
    screenStage.style.animation = 'none';
    // Force reflow to restart animation
    void screenStage.offsetWidth;
    screenStage.style.animation = '';
    state.bannerTimer = 2.6;
  }

  // Particle & popup helpers
  function spawnBurst(x, y, color, count = 12, speed = 220, size = 5) {
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const spd = speed * (0.4 + Math.random() * 0.7);
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 60,
        size: size * (0.7 + Math.random() * 0.6),
        color,
        life: 0.45 + Math.random() * 0.35,
        maxLife: 0.8,
        gravity: 520,
      });
    }
  }

  function addPopup(x, y, text, color = '#ffe066', scale = 1) {
    state.popups.push({ x, y, text, color, scale, life: 1.05, maxLife: 1.05 });
  }

  function addRing(x, y, color, maxR = 220) {
    state.rings.push({ x, y, r: 18, maxR, color, life: 0.55, maxLife: 0.55 });
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function addScore(pts) {
    const mult = state.magi.stats.scoreMult || 1;
    state.score += Math.round(pts * mult);
    if (state.score > save.bestScore) {
      save.bestScore = state.score;
      persist();
    }
  }

  // Player attacks & specials
  function fireGiftPower() {
    const p = state.player;
    const m = state.magi;
    const cx = p.x + p.w / 2 + p.facing * 26;
    const cy = p.y + p.h * 0.42;
    const lvl = p.powerLevel;
    Sound.sfxAttack(m.attackType);

    if (m.attackType === 'gold') {
      const count = lvl >= 2 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        state.projectiles.push({
          kind: 'gold',
          x: cx,
          y: cy + (i === 1 ? -14 : 0),
          vx: p.facing * (590 + lvl * 45),
          vy: i === 1 ? -190 : -110,
          r: lvl >= 3 ? 16 : 12,
          damage: m.stats.damage * (lvl >= 3 ? 1.45 : 1),
          pierce: lvl >= 3 ? 2 : 1,
          bounces: 2,
          gravity: 920,
          life: 1.5,
          color: '#ffd447',
          hitSet: new Set(),
        });
      }
    } else if (m.attackType === 'incense') {
      state.projectiles.push({
        kind: 'incense',
        x: cx,
        y: cy,
        vx: p.facing * (410 + lvl * 40),
        vy: -25,
        r: lvl >= 3 ? 30 : lvl >= 2 ? 24 : 18,
        grow: 22,
        damage: m.stats.damage * (lvl >= 3 ? 1.4 : 1),
        demonBonus: m.stats.demonBonus || 2.0,
        pierce: 99,
        ignoreShield: true,
        bounces: 0,
        gravity: 0,
        life: 0.95 + lvl * 0.14,
        color: '#7dd3fc',
        hitSet: new Set(),
      });
    } else {
      // Myrrh: fast piercing blades
      const offsets = lvl >= 3 ? [-12, 0, 12] : lvl >= 2 ? [-8, 8] : [0];
      for (const off of offsets) {
        state.projectiles.push({
          kind: 'myrrh',
          x: cx,
          y: cy + off,
          vx: p.facing * 720,
          vy: off * 4,
          r: 12,
          damage: m.stats.damage * (lvl >= 3 ? 1.25 : 1),
          pierce: (m.stats.pierce || 2) + (lvl >= 3 ? 1 : 0),
          bounces: 0,
          gravity: 0,
          life: 0.95,
          color: '#c084fc',
          hitSet: new Set(),
        });
      }
    }
    p.fireCd = m.stats.fireCooldown;
    spawnBurst(cx, cy, m.accent, 6, 130, 4);
  }

  function castSpecialMiracle() {
    const p = state.player;
    const m = state.magi;
    if (p.special < 100) {
      addPopup(p.x + p.w / 2, p.y - 12, 'Carregando...', '#e2e8f0', 0.85);
      return;
    }
    p.special = 0;
    state.shake = 12;
    Sound.sfxSpecial();
    const px = p.x + p.w / 2;
    const py = p.y + p.h / 2;

    if (m.attackType === 'gold') {
      p.shieldTimer = 4.6;
      addRing(px, py, '#ffd447', 340);
      addPopup(px, p.y - 24, 'CHUVA DE OURO!', '#fde047', 1.25);
      // Clear nearby enemy projectiles & damage enemies in range
      state.enemyProjectiles = state.enemyProjectiles.filter((ep) => Math.hypot(ep.x - px, ep.y - py) > 360);
      for (const e of state.enemies) {
        if (!e.dead && Math.hypot(e.x + e.w / 2 - px, e.y + e.h / 2 - py) < 380) {
          damageEnemy(e, 7, false);
        }
      }
      // Golden shower burst
      for (let i = 0; i < 8; i++) {
        state.projectiles.push({
          kind: 'gold',
          x: px + (i - 3.5) * 44,
          y: p.y - 220 - Math.abs(i - 3.5) * 18,
          vx: (i - 3.5) * 28,
          vy: 280,
          r: 15,
          damage: 3.5,
          pierce: 2,
          bounces: 1,
          gravity: 500,
          life: 1.8,
          color: '#ffd447',
          hitSet: new Set(),
        });
      }
    } else if (m.attackType === 'incense') {
      addRing(px, py, '#38bdf8', 560);
      addPopup(px, p.y - 24, 'BRISA CELESTIAL!', '#7dd3fc', 1.25);
      state.enemyProjectiles = [];
      for (const e of state.enemies) {
        if (!e.dead && Math.abs(e.x - px) < 760) {
          damageEnemy(e, e.isDemon ? 9 : 6, true);
        }
      }
      spawnBurst(px, py, '#e0f2fe', 36, 360, 7);
    } else {
      // Myrrh: healing balm + water + protective shockwave
      p.hp = Math.min(p.maxHp, p.hp + 1);
      p.water = Math.min(p.maxWater, p.water + 45);
      p.shieldTimer = 2.6;
      addRing(px, py, '#c084fc', 360);
      addPopup(px, p.y - 24, 'BÁLSAMO DA VIDA!', '#d8b4fe', 1.25);
      state.enemyProjectiles = state.enemyProjectiles.filter((ep) => Math.hypot(ep.x - px, ep.y - py) > 360);
      for (const e of state.enemies) {
        if (!e.dead && Math.hypot(e.x + e.w / 2 - px, e.y + e.h / 2 - py) < 350) {
          damageEnemy(e, 5.5, true);
        }
      }
      spawnBurst(px, py, '#34d399', 26, 280, 6);
    }
  }

  function damageEnemy(e, amount, ignoreShield = false) {
    if (e.dead) return;
    if (e.shielded && !ignoreShield && e.facing !== state.player.facing) {
      // Deflected half damage on front shield unless incense!
      amount *= 0.45;
      addPopup(e.x + e.w / 2, e.y - 8, 'ESCUDO!', '#fbbf24', 0.8);
    }
    e.hp -= amount;
    e.hitFlash = 0.14;
    state.player.special = Math.min(state.player.maxSpecial, state.player.special + 5);
    Sound.sfxEnemyHit();
    spawnBurst(e.x + e.w / 2, e.y + e.h / 2, e.isDemon ? '#c084fc' : '#fbbf24', 8, 170, 4);

    if (e.hp <= 0) {
      e.dead = true;
      state.kills++;
      addScore(e.points);
      state.hitstop = e.isBoss ? 0.16 : 0.04;
      state.shake = Math.max(state.shake, e.isBoss ? 18 : 6);
      spawnBurst(e.x + e.w / 2, e.y + e.h / 2, e.isDemon ? '#f472b6' : '#fde047', e.isBoss ? 48 : 18, e.isBoss ? 360 : 230, e.isBoss ? 8 : 5);
      addPopup(
        e.x + e.w / 2,
        e.y,
        e.isDemon ? 'PURIFICADO!' : `+${Math.round(e.points * (state.magi.stats.scoreMult || 1))}`,
        e.isDemon ? '#f5d0fe' : '#fde047',
        e.isBoss ? 1.5 : 1.0
      );
      if (e.isBoss) {
        state.bossDefeated = true;
        Sound.sfxFountain();
        Sound.playMusic('nativity');
        addPopup(e.x + e.w / 2, e.y - 42, 'CAMINHO PARA BELÉM ABERTO!', '#ffe066', 1.35);
      } else {
        state.player.special = Math.min(state.player.maxSpecial, state.player.special + 10);
      }
    }
  }

  function hurtPlayer(reason = 'damage') {
    const p = state.player;
    if (p.invincible > 0 || p.shieldTimer > 0) return;
    p.hp -= 1;
    p.invincible = 1.65;
    p.vy = -420;
    state.shake = 10;
    Sound.sfxHurt();
    spawnBurst(p.x + p.w / 2, p.y + p.h / 2, '#f43f5e', 14, 210, 5);
    addPopup(p.x + p.w / 2, p.y - 10, reason === 'thirst' ? 'CAMELO COM SEDE!' : 'AI!', '#fda4af', 1.1);

    if (p.hp <= 0) {
      loseLife(reason === 'thirst' ? 'Seu camelo ficou sem água no deserto!' : 'Você foi derrotado pelos desafios do caminho!');
    }
  }

  function loseLife(reasonText) {
    state.lives -= 1;
    if (state.lives <= 0) {
      if (duel.active) {
        finishDuelMine(false, true);
        return;
      }
      state.mode = 'gameover';
      Sound.stopMusic();
      Sound.sfxGameOver();
      recordRun(false);
      document.getElementById('gameover-reason').textContent = `${state.playerName}, ${reasonText.charAt(0).toLowerCase() + reasonText.slice(1)}`;
      document.getElementById('go-score').textContent = state.score;
      document.getElementById('go-stars').textContent = state.stars;
      document.getElementById('go-stage').textContent = `${state.stageIdx + 1}/${LEVELS.length}`;
      renderInlineRanking('gameover-ranking');
      screenGameOver.classList.remove('hidden');
      return;
    }
    // Respawn safely at checkpoint
    const p = state.player;
    p.x = state.checkpointX;
    p.y = state.level.groundY - p.h - 24;
    p.vx = 0;
    p.vy = 0;
    p.hp = p.maxHp;
    p.water = Math.max(65, p.water);
    p.invincible = 2.0;
    state.enemyProjectiles = [];
    addPopup(p.x + p.w / 2, p.y - 18, `RECOMEÇANDO (${state.lives}♥)`, '#fde68a', 1.1);
  }

  // Main update
  function update(dt) {
    state.time += dt;
    if (state.mode === 'menu') {
      // Gentle desert panorama on title screen (stay safely over solid ground before first gap)
      state.camX = (Math.sin(state.time * 0.25) * 0.5 + 0.5) * 320;
      return;
    }
    if (state.mode === 'paused' || state.mode === 'gameover' || state.mode === 'victory') return;

    if (state.bannerTimer > 0) {
      state.bannerTimer -= dt;
      if (state.bannerTimer <= 0) screenStage.classList.add('hidden');
    }

    if (state.hitstop > 0) {
      state.hitstop -= dt;
      return;
    }

    if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 36);

    if (state.mode === 'cutscene') {
      updateCutscene(dt);
      return;
    }

    if (duel.active && duel.countdownActive) {
      return;
    }

    // Periodic live presence & duel sync
    if (window.Online && state.time - lastPresenceSync > 2.4) {
      lastPresenceSync = state.time;
      const oppName = duel.active && duel.opponent ? duel.opponent.name : null;
      Online.updatePresence({
        status: oppName ? `Duelo vs ${oppName} • Fase ${state.stageIdx + 1}` : `Fase ${state.stageIdx + 1}: ${state.level.name}`,
        stage: state.stageIdx + 1,
        score: state.score,
        opponentName: oppName,
      });
    }
    if (duel.active && state.player && state.time - lastDuelSync > 0.12) {
      lastDuelSync = state.time;
      const stageProg = Math.max(0, Math.min(1, state.player.x / state.level.goalX));
      if (duel.arena) Arena.progress({ x: Math.round(state.player.x), y: Math.round(state.player.y), facing: state.player.facing, progress: stageProg, stage: state.stageIdx });
      const totalProg = duel.mode === 'race_full' ? (state.stageIdx + stageProg) / LEVELS.length : stageProg;
      Online.sendDuelEvent('progress', {
        stageIdx: state.stageIdx,
        x: Math.round(state.player.x),
        y: Math.round(state.player.y),
        facing: state.player.facing,
        progress: Number(totalProg.toFixed(3)),
        score: state.score,
        hp: state.player.hp,
        lives: state.lives,
      });
    }

    const p = state.player;
    const m = state.magi;
    const lv = state.level;

    // Timers
    p.fireCd = Math.max(0, p.fireCd - dt);
    p.invincible = Math.max(0, p.invincible - dt);
    p.shieldTimer = Math.max(0, p.shieldTimer - dt);

    // Camel water drain
    const thirsty = p.water <= 0;
    const moveFactor = Math.abs(p.vx) > 60 ? 1.15 : 0.72;
    p.water = Math.max(0, p.water - lv.waterDrain * moveFactor * dt);
    if (thirsty) {
      state.thirstDamageTimer += dt;
      if (state.thirstDamageTimer >= 3.0) {
        state.thirstDamageTimer = 0;
        hurtPlayer('thirst');
      }
    } else {
      state.thirstDamageTimer = 0;
    }

    // Horizontal movement
    const speedMult = thirsty ? 0.68 : 1.0;
    const maxSpeed = m.stats.speed * speedMult;
    let dir = 0;
    if (isDown('left')) dir -= 1;
    if (isDown('right')) dir += 1;
    if (dir !== 0) {
      p.facing = dir;
      p.vx += dir * 2400 * dt;
      p.vx = Math.max(-maxSpeed, Math.min(maxSpeed, p.vx));
      if (p.onGround && Math.random() < 0.25) {
        state.particles.push({
          x: p.x + p.w / 2 - dir * 20,
          y: p.y + p.h - 2,
          vx: -dir * (40 + Math.random() * 50),
          vy: -30 - Math.random() * 35,
          size: 4 + Math.random() * 3,
          color: lv.theme === 'night' ? '#cbd5e1' : '#fde68a',
          life: 0.35,
          maxLife: 0.35,
          gravity: 120,
        });
      }
    } else {
      const friction = p.onGround ? 2100 : 720;
      if (Math.abs(p.vx) <= friction * dt) p.vx = 0;
      else p.vx -= Math.sign(p.vx) * friction * dt;
    }

    // Jump input buffering & coyote time
    if (consumePress(['ArrowUp', 'KeyW', 'Space', 'TouchJump'])) {
      p.jumpBuf = 0.13;
    } else {
      p.jumpBuf = Math.max(0, p.jumpBuf - dt);
    }
    if (p.onGround) p.coyote = 0.11;
    else p.coyote = Math.max(0, p.coyote - dt);

    if (p.jumpBuf > 0 && p.coyote > 0) {
      p.vy = -m.stats.jump;
      p.onGround = false;
      p.coyote = 0;
      p.jumpBuf = 0;
      Sound.sfxJump();
      spawnBurst(p.x + p.w / 2, p.y + p.h, '#fde68a', 6, 90, 4);
    }

    // Variable jump height & Gaspar's incense glide!
    if (!isDown('jump') && p.vy < -280) {
      p.vy += 2000 * dt;
    }
    let grav = 1850;
    if (m.stats.glide && p.vy > 0 && isDown('jump') && !p.onGround) {
      grav = 560; // gentle float on incense breeze
      if (Math.random() < 0.35) {
        state.particles.push({
          x: p.x + p.w / 2 + (Math.random() - 0.5) * 28,
          y: p.y + p.h,
          vx: (Math.random() - 0.5) * 30,
          vy: 40,
          size: 5,
          color: 'rgba(186, 230, 253, 0.85)',
          life: 0.35,
          maxLife: 0.35,
          gravity: 0,
        });
      }
    }
    p.vy = Math.min(920, p.vy + grav * dt);

    // Attack & Special
    if ((isDown('attack') || consumePress(['KeyZ', 'KeyF', 'KeyJ', 'TouchAttack'])) && p.fireCd <= 0) {
      fireGiftPower();
    }
    if (consumePress(['KeyX', 'KeyE', 'KeyK', 'ShiftLeft', 'ShiftRight', 'TouchSpecial'])) {
      castSpecialMiracle();
    }

    // Integrate X & block collisions
    p.x += p.vx * dt;
    p.x = Math.max(20, Math.min(lv.length - p.w - 20, p.x));
    if (lv.bossGateX && !state.bossDefeated && p.x + p.w > lv.bossGateX) {
      p.x = lv.bossGateX - p.w;
      p.vx = 0;
    }

    for (const b of state.blocks) {
      if (b.broken) continue;
      if (rectsOverlap(p, b)) {
        if (p.vx > 0) p.x = b.x - p.w;
        else if (p.vx < 0) p.x = b.x + b.w;
        p.vx = 0;
      }
    }

    // Integrate Y & solid ground / one-way platforms / blocks
    const prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.onGround = false;

    // Solid ground
    for (const seg of lv.groundSegs) {
      if (p.x + p.w > seg.x + 2 && p.x < seg.x + seg.w - 2) {
        if (p.vy >= 0 && prevBottom <= seg.y + 18 && p.y + p.h >= seg.y) {
          p.y = seg.y - p.h;
          p.vy = 0;
          p.onGround = true;
        }
      }
    }

    // One-way platforms
    for (const pl of lv.platforms) {
      if (p.x + p.w > pl.x + 6 && p.x < pl.x + pl.w - 6) {
        if (p.vy >= 0 && prevBottom <= pl.y + 16 && p.y + p.h >= pl.y) {
          p.y = pl.y - p.h;
          p.vy = 0;
          p.onGround = true;
        }
      }
    }

    // Blocks (? and crates)
    for (const b of state.blocks) {
      if (b.broken) continue;
      if (b.bump > 0) b.bump = Math.max(0, b.bump - dt * 65);
      if (rectsOverlap(p, b)) {
        if (p.vy >= 0 && prevBottom <= b.y + 18) {
          p.y = b.y - p.h;
          p.vy = 0;
          p.onGround = true;
        } else if (p.vy < 0 && p.y >= b.y + b.h - 24) {
          p.y = b.y + b.h;
          p.vy = 40;
          hitBlockFromBelow(b);
        }
      }
    }

    // Pit fall
    if (p.y > H + 110) {
      loseLife('Você caiu em um abismo do deserto!');
      return;
    }

    p.animTime += dt * (Math.abs(p.vx) > 25 ? 1.15 : 0.35);

    // Passive checkpoint update at fountains
    for (const f of state.fountains) {
      if (Math.hypot(p.x + p.w / 2 - f.x, p.y + p.h - f.y) < 76) {
        p.water = p.maxWater;
        p.hp = p.maxHp;
        p.special = p.maxSpecial;
        state.checkpointX = Math.max(state.checkpointX, f.x);
        if (!f.used) {
          f.used = true;
          state.lives += 1;
          addScore(350);
          Sound.sfxFountain();
          addRing(f.x, f.y - 42, '#38bdf8', 220);
          spawnBurst(f.x, f.y - 62, '#7dd3fc', 26, 260, 6);
          addPopup(f.x, f.y - 120, 'FONTE SAGRADA! +1 VIDA', '#7dd3fc', 1.25);
        } else if (Math.random() < 0.08) {
          spawnBurst(f.x, f.y - 54, '#e0f2fe', 3, 70, 3);
        }
      }
    }

    // Collect items
    for (const it of state.items) {
      if (it.collected) continue;
      if (it.free) {
        it.vy += 1200 * dt;
        it.x += it.vx * dt;
        it.y += it.vy * dt;
        if (it.y > lv.groundY - 22) {
          it.y = lv.groundY - 22;
          it.vy = -Math.abs(it.vy) * 0.35;
          it.vx *= 0.85;
        }
      }
      const dist = Math.hypot(p.x + p.w / 2 - it.x, p.y + p.h / 2 - it.y);
      if (dist < 42) {
        it.collected = true;
        if (it.type === 'star') {
          state.stars += 1;
          addScore(50);
          p.special = Math.min(p.maxSpecial, p.special + 4);
          Sound.sfxCoin();
          spawnBurst(it.x, it.y, '#ffd447', 8, 130, 4);
        } else if (it.type === 'water') {
          p.water = Math.min(p.maxWater, p.water + 38);
          addScore(60);
          Sound.sfxWater();
          addPopup(it.x, it.y - 16, 'ÁGUA +38%', '#38bdf8', 0.95);
          spawnBurst(it.x, it.y, '#38bdf8', 12, 160, 5);
        } else if (it.type === 'heart') {
          p.hp = Math.min(p.maxHp, p.hp + 1);
          addScore(100);
          Sound.sfxPowerUp();
          addPopup(it.x, it.y - 16, 'VIDA +1', '#fb7185', 1.0);
          spawnBurst(it.x, it.y, '#f43f5e', 12, 160, 5);
        } else if (it.type === 'essence') {
          p.powerLevel = Math.min(3, p.powerLevel + 1);
          p.special = Math.min(p.maxSpecial, p.special + 30);
          addScore(180);
          Sound.sfxPowerUp();
          addPopup(it.x, it.y - 20, `PODER NV.${p.powerLevel}!`, m.accent, 1.15);
          spawnBurst(it.x, it.y, m.accent, 18, 220, 6);
        }
      }
    }

    // Update player projectiles
    updateProjectiles(dt);
    // Update enemies
    updateEnemies(dt);
    // Update enemy projectiles
    updateEnemyProjectiles(dt);
    // Update effects
    updateEffects(dt);

    // Stage goal check
    if (lv.isFinal) {
      if (state.bossDefeated && p.x + p.w / 2 >= lv.goalX - 180) {
        if (duel.active) finishDuelMine(true, false);
        else startCutscene();
      }
    } else if (p.x + p.w / 2 >= lv.goalX - 30) {
      if (duel.active && duel.mode === 'race_stage') {
        finishDuelMine(true, false);
      } else {
        Sound.sfxVictory();
        addScore(500);
        loadStage(state.stageIdx + 1, false);
      }
    }

    // Smooth camera
    const targetCamX = Math.max(0, Math.min(lv.length - W, p.x - W * 0.36));
    state.camX += (targetCamX - state.camX) * Math.min(1, dt * 7);
  }

  function hitBlockFromBelow(b) {
    if (b.kind === 'crate') {
      b.broken = true;
      Sound.sfxBreak();
      addScore(40);
      spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#d97706', 14, 210, 6);
      return;
    }
    b.bump = 12;
    if (b.used) {
      Sound.sfxBlockBump();
      return;
    }
    b.used = true;
    Sound.sfxPowerUp();
    if (b.reward === 'star') {
      state.stars += 3;
      addScore(150);
      addPopup(b.x + b.w / 2, b.y - 12, '+3 ESTRELAS!', '#fde047', 1.0);
      spawnBurst(b.x + b.w / 2, b.y, '#ffd447', 14, 200, 5);
    } else {
      state.items.push({
        x: b.x + b.w / 2,
        y: b.y - 20,
        type: b.reward,
        collected: false,
        free: true,
        vx: state.player.facing * 65,
        vy: -280,
      });
    }
  }

  function updateProjectiles(dt) {
    const lv = state.level;
    for (const pr of state.projectiles) {
      pr.life -= dt;
      if (pr.gravity) pr.vy += pr.gravity * dt;
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;
      if (pr.grow) pr.r += pr.grow * dt;

      // Ground bounce for gold orbs
      if (pr.bounces > 0 && pr.y + pr.r >= lv.groundY) {
        pr.y = lv.groundY - pr.r;
        pr.vy = -Math.max(240, Math.abs(pr.vy) * 0.72);
        pr.bounces--;
        spawnBurst(pr.x, lv.groundY, '#ffd447', 4, 90, 3);
      }

      // Break crates
      for (const b of state.blocks) {
        if (b.kind === 'crate' && !b.broken) {
          if (pr.x + pr.r > b.x && pr.x - pr.r < b.x + b.w && pr.y + pr.r > b.y && pr.y - pr.r < b.y + b.h) {
            b.broken = true;
            Sound.sfxBreak();
            addScore(40);
            spawnBurst(b.x + b.w / 2, b.y + b.h / 2, '#d97706', 12, 200, 5);
            pr.pierce--;
          }
        }
      }

      // Hit enemies
      for (const e of state.enemies) {
        if (e.dead || pr.hitSet.has(e)) continue;
        const box = { x: pr.x - pr.r, y: pr.y - pr.r, w: pr.r * 2, h: pr.r * 2 };
        if (rectsOverlap(box, e)) {
          pr.hitSet.add(e);
          const dmg = pr.damage * (e.isDemon && pr.demonBonus ? pr.demonBonus : 1);
          damageEnemy(e, dmg, Boolean(pr.ignoreShield));
          pr.pierce--;
          if (pr.pierce <= 0) {
            pr.life = 0;
            break;
          }
        }
      }
    }
    state.projectiles = state.projectiles.filter((pr) => pr.life > 0);
  }

  function updateEnemies(dt) {
    const p = state.player;
    const lv = state.level;

    for (const e of state.enemies) {
      if (e.dead) continue;
      if (e.hitFlash > 0) e.hitFlash -= dt;

      // Only wake up nearby enemies
      const distX = Math.abs(e.x - p.x);
      if (distX > 1020 && !e.isBoss) continue;

      if (e.type === 'demon_imp') {
        e.x -= e.speed * dt * (Math.sin(state.time * 1.4 + e.seed) > 0 ? 0.45 : -0.45);
        e.y = e.baseY + Math.sin(state.time * 3.1 + e.seed) * e.rangeY;
        e.facing = p.x < e.x ? -1 : 1;
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && distX < 620) {
          e.fireTimer = 2.6;
          const a = Math.atan2(p.y + p.h / 2 - (e.y + e.h / 2), p.x + p.w / 2 - (e.x + e.w / 2));
          state.enemyProjectiles.push({
            kind: 'orb',
            x: e.x + e.w / 2,
            y: e.y + e.h / 2,
            vx: Math.cos(a) * 265,
            vy: Math.sin(a) * 265,
            r: 9,
            gravity: 0,
            life: 3,
            color: '#f43f5e',
          });
        }
      } else if (e.type === 'catapult') {
        e.fireTimer -= dt;
        if (e.fireTimer <= 0 && distX < 780) {
          e.fireTimer = 2.7;
          const dir = p.x < e.x ? -1 : 1;
          state.enemyProjectiles.push({
            kind: 'rock',
            x: e.x + e.w / 2,
            y: e.y + 8,
            vx: dir * Math.min(460, Math.max(220, distX * 0.85)),
            vy: -520,
            r: 13,
            gravity: 980,
            life: 3.2,
            color: '#f97316',
          });
        }
      } else if (e.isBoss) {
        if (p.x < e.arenaMin - 240) continue;
        e.facing = p.x < e.x ? -1 : 1;
        e.x += e.facing * e.speed * dt;
        e.x = Math.max(e.arenaMin, Math.min(e.arenaMax - e.w, e.x));
        // Jump periodically
        e.jumpTimer -= dt;
        if (e.jumpTimer <= 0 && e.y >= lv.groundY - e.h - 2) {
          e.vy = -590;
          e.jumpTimer = 2.5 + Math.random() * 1.1;
        }
        e.vy += 1300 * dt;
        e.y += e.vy * dt;
        if (e.y > lv.groundY - e.h) {
          e.y = lv.groundY - e.h;
          e.vy = 0;
        }
        // Dark orb fan
        e.fireTimer -= dt;
        if (e.fireTimer <= 0) {
          e.fireTimer = e.hp < e.maxHp * 0.5 ? 1.55 : 2.1;
          const baseA = Math.atan2(p.y + p.h / 2 - (e.y + 42), p.x + p.w / 2 - (e.x + e.w / 2));
          const spread = e.hp < e.maxHp * 0.5 ? [-0.26, 0, 0.26] : [-0.14, 0.14];
          for (const da of spread) {
            state.enemyProjectiles.push({
              kind: 'orb',
              x: e.x + e.w / 2,
              y: e.y + 42,
              vx: Math.cos(baseA + da) * 290,
              vy: Math.sin(baseA + da) * 290,
              r: 11,
              gravity: 0,
              life: 3.4,
              color: '#fb7185',
            });
          }
        }
      } else {
        // Ground patrol enemies
        e.x += e.facing * e.speed * dt;
        if (e.x <= e.minX) e.facing = 1;
        if (e.x + e.w >= e.maxX) e.facing = -1;

        if (e.type === 'thief_thrower' || e.type === 'archer') {
          e.fireTimer -= dt;
          if (e.fireTimer <= 0 && distX < 620) {
            e.fireTimer = e.type === 'archer' ? 2.2 : 2.4;
            const dir = p.x < e.x ? -1 : 1;
            e.facing = dir;
            if (e.type === 'archer') {
              state.enemyProjectiles.push({
                kind: 'arrow',
                x: e.x + e.w / 2,
                y: e.y + 24,
                vx: dir * 420,
                vy: -130,
                r: 8,
                gravity: 260,
                life: 2.6,
                color: '#fef08a',
              });
            } else {
              state.enemyProjectiles.push({
                kind: 'dagger',
                x: e.x + e.w / 2,
                y: e.y + 22,
                vx: dir * 320,
                vy: -180,
                r: 8,
                gravity: 440,
                life: 2.2,
                color: '#e2e8f0',
              });
            }
          }
        }
      }

      // Player vs Enemy collision (stomp or hurt!)
      if (rectsOverlap(p, e)) {
        const stomp = p.vy > 80 && p.y + p.h - 20 <= e.y + e.h * 0.48;
        if (p.shieldTimer > 0) {
          damageEnemy(e, 4, true);
          p.vy = -340;
        } else if (stomp && e.type !== 'catapult') {
          p.vy = -560;
          Sound.sfxStomp();
          damageEnemy(e, e.isBoss ? 2.5 : 2.2, true);
        } else {
          hurtPlayer('enemy');
        }
      }
    }
  }

  function updateEnemyProjectiles(dt) {
    const p = state.player;
    for (const ep of state.enemyProjectiles) {
      ep.life -= dt;
      if (ep.gravity) ep.vy += ep.gravity * dt;
      ep.x += ep.vx * dt;
      ep.y += ep.vy * dt;
      if (ep.y > state.level.groundY) ep.life = 0;

      const box = { x: ep.x - ep.r, y: ep.y - ep.r, w: ep.r * 2, h: ep.r * 2 };
      if (rectsOverlap(box, p)) {
        ep.life = 0;
        if (p.shieldTimer > 0) {
          spawnBurst(ep.x, ep.y, '#ffd447', 6, 120, 4);
        } else {
          hurtPlayer('projectile');
        }
      }
    }
    state.enemyProjectiles = state.enemyProjectiles.filter((ep) => ep.life > 0);
  }

  function updateEffects(dt) {
    for (const pt of state.particles) {
      pt.life -= dt;
      pt.vy += (pt.gravity || 0) * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    state.particles = state.particles.filter((pt) => pt.life > 0);

    for (const pp of state.popups) {
      pp.life -= dt;
      pp.y -= 42 * dt;
    }
    state.popups = state.popups.filter((pp) => pp.life > 0);

    for (const rg of state.rings) {
      rg.life -= dt;
      rg.r += ((rg.maxR - rg.r) * dt) * 6.5;
    }
    state.rings = state.rings.filter((rg) => rg.life > 0);
  }

  // Final Bethlehem Nativity cutscene
  function startCutscene() {
    state.mode = 'cutscene';
    state.cutsceneTimer = 0;
    state.giftDropped = false;
    state.player.vx = 0;
    state.player.vy = 0;
    state.player.dismounted = true;
    state.enemyProjectiles = [];
    Sound.playMusic('nativity');
  }

  function updateCutscene(dt) {
    state.cutsceneTimer += dt;
    const lv = state.level;
    const p = state.player;
    const targetX = lv.goalX - 115;
    if (p.x < targetX) {
      p.x += 120 * dt;
      p.facing = 1;
      p.animTime += dt * 1.1;
    } else if (!state.giftDropped) {
      state.giftDropped = true;
      Sound.sfxVictory();
      save.completed[state.magi.attackType] = true;
      addScore(1500 + state.lives * 300);
      persist();
      spawnBurst(lv.goalX, lv.groundY - 40, state.magi.accent, 42, 290, 7);
      spawnBurst(lv.goalX, lv.groundY - 120, '#fff7c2', 32, 240, 6);
      addPopup(lv.goalX, lv.groundY - 165, `${state.magi.gift.toUpperCase()} ENTREGUE!`, '#ffe066', 1.4);
    }

    p.y = lv.groundY - p.h;
    const targetCamX = Math.max(0, lv.length - W);
    state.camX += (targetCamX - state.camX) * Math.min(1, dt * 3);
    updateEffects(dt);

    if (state.cutsceneTimer > 4.4 && state.mode === 'cutscene') {
      state.mode = 'victory';
      recordRun(true);
      const doneCount = Object.values(save.completed).filter(Boolean).length;
      document.getElementById('victory-title').textContent = `${state.playerName} e ${state.magi.name} Entregaram o ${state.magi.gift}!`;
      document.getElementById('victory-text').textContent =
        doneCount === 3
          ? 'Parabéns! Todos os 3 Reis Magos venceram os desafios do Oriente Médio e entregaram Ouro, Incenso e Mirra ao Menino Jesus em Belém!'
          : `Você venceu o deserto, ladrões, guerras e demônios para presentear o Bebê Jesus! Que tal jogar agora com outro Rei Mago?`;
      document.getElementById('vic-score').textContent = state.score;
      document.getElementById('vic-stars').textContent = state.stars;
      document.getElementById('vic-kills').textContent = state.kills;
      document.getElementById('vic-magi').textContent = `${doneCount}/3`;

      const ribbons = document.getElementById('victory-ribbons');
      ribbons.innerHTML = MAGI.map(
        (m) =>
          `<span class="ribbon ${save.completed[m.attackType] ? 'done' : ''}">${
            save.completed[m.attackType] ? '✓' : '○'
          } ${m.name} (${m.gift})</span>`
      ).join('');
      renderInlineRanking('victory-ranking');
      screenVictory.classList.remove('hidden');
    }
  }

  // Rendering
  function render() {
    const lv = state.level || LEVELS[0];
    ctx.save();
    if (state.shake > 0) {
      ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
    }

    // Background
    Art.drawBackground(ctx, W, H, lv, state.camX, state.time);

    // World space
    ctx.save();
    ctx.translate(-Math.round(state.camX), 0);

    // Decor behind ground elements
    for (const d of lv.decor) {
      if (d.x > state.camX - 320 && d.x < state.camX + W + 320) {
        Art.drawDecor(ctx, d, lv.groundY, state.time);
      }
    }

    // Ground
    for (const seg of lv.groundSegs) {
      if (seg.x + seg.w > state.camX - 40 && seg.x < state.camX + W + 40) {
        Art.drawGround(ctx, seg, lv);
      }
    }

    // Platforms
    for (const pl of lv.platforms) {
      if (pl.x + pl.w > state.camX - 40 && pl.x < state.camX + W + 40) {
        Art.drawPlatform(ctx, pl);
      }
    }

    // Blocks
    for (const b of state.blocks) {
      if (!b.broken && b.x + b.w > state.camX - 40 && b.x < state.camX + W + 40) {
        Art.drawBlock(ctx, b, state.time);
      }
    }

    // Fountains
    for (const f of state.fountains) {
      if (f.x > state.camX - 140 && f.x < state.camX + W + 140) {
        Art.drawFountain(ctx, f, state.time);
      }
    }

    // Stage goal or Bethlehem Nativity
    if (lv.isFinal) {
      if (lv.bossGateX && !state.bossDefeated) {
        ctx.save();
        ctx.fillStyle = 'rgba(139, 92, 246, 0.32)';
        ctx.fillRect(lv.bossGateX - 10, 0, 20, lv.groundY);
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 4;
        ctx.strokeRect(lv.bossGateX - 10, 0, 20, lv.groundY);
        ctx.restore();
      }
      Art.drawNativity(ctx, lv.goalX, lv.groundY, state.time, {
        ...save.completed,
        ...(state.giftDropped ? { [state.magi.attackType]: true } : {}),
      });
    } else {
      Art.drawStageGoal(ctx, lv.goalX, lv.groundY, state.time);
    }

    // Items
    for (const it of state.items) {
      if (!it.collected && it.x > state.camX - 40 && it.x < state.camX + W + 40) {
        Art.drawItem(ctx, it, state.time);
      }
    }

    // Enemies
    for (const e of state.enemies) {
      if (!e.dead && e.x + e.w > state.camX - 100 && e.x < state.camX + W + 100) {
        Art.drawEnemy(ctx, e, state.time);
      }
    }

    if (duel.arena) Arena.draw(ctx, state, Art, MAGI);
    // Draw rival ghost during a Duel when in the same stage!
    if (duel.active && duel.opponent && duel.opponent.stageIdx === state.stageIdx) {
      const opp = duel.opponent;
      const oppMagi = MAGI.find((m) => m.id === opp.magiId) || MAGI[1];
      ctx.save();
      ctx.globalAlpha = 0.56;
      Art.drawPlayer(ctx, oppMagi, opp.x, opp.y, 50, 74, opp.facing || 1, state.time * 1.1, true, 0.8, 0, 0, false, false);
      ctx.globalAlpha = 0.92;
      ctx.font = 'bold 13px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = '#fecdd3';
      ctx.strokeStyle = 'rgba(20, 12, 42, 0.85)';
      ctx.lineWidth = 3;
      ctx.strokeText(`⚔ ${opp.name}`, opp.x + 25, opp.y - 12);
      ctx.fillText(`⚔ ${opp.name}`, opp.x + 25, opp.y - 12);
      ctx.restore();
    }

    // Player (and idle camel during menu or cutscene)
    if (state.mode === 'menu') {
      const demoX = state.camX + 220;
      Art.drawPlayer(ctx, state.magi, demoX, lv.groundY - 74, 50, 74, 1, state.time * 1.1, true, 0.85, 0, 0, false, false);
    } else if (state.player) {
      const p = state.player;
      if (p.dismounted) {
        // Draw faithful camel resting calmly behind the Magus at the Nativity
        Art.drawCamelOnly(ctx, state.magi, lv.goalX - 240, lv.groundY, state.time);
      }
      Art.drawPlayer(
        ctx,
        state.magi,
        p.x,
        p.y,
        p.w,
        p.h,
        p.facing,
        p.animTime,
        p.onGround,
        Math.min(1, Math.abs(p.vx) / 260),
        p.invincible,
        p.shieldTimer,
        p.water <= 20,
        p.dismounted
      );
    }

    // Player projectiles
    for (const pr of state.projectiles) {
      ctx.save();
      ctx.translate(pr.x, pr.y);
      if (pr.kind === 'gold') {
        const g = ctx.createRadialGradient(0, 0, 2, 0, 0, pr.r * 1.5);
        g.addColorStop(0, '#fffce0');
        g.addColorStop(0.55, '#ffd447');
        g.addColorStop(1, 'rgba(255, 190, 0, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(0, 0, pr.r * 1.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, pr.r * 0.85, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (pr.kind === 'incense') {
        const alpha = Math.min(0.85, pr.life * 1.2);
        ctx.fillStyle = `rgba(186, 230, 253, ${alpha})`;
        ctx.strokeStyle = `rgba(56, 189, 248, ${alpha})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(-8, 4, pr.r * 0.65, 0, Math.PI * 2);
        ctx.arc(8, -4, pr.r * 0.72, 0, Math.PI * 2);
        ctx.arc(0, 0, pr.r * 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // Myrrh blade
        ctx.rotate(Math.atan2(pr.vy, pr.vx));
        ctx.fillStyle = '#c084fc';
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(18, 0);
        ctx.lineTo(-10, -8);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-10, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Enemy projectiles
    for (const ep of state.enemyProjectiles) {
      ctx.save();
      ctx.translate(ep.x, ep.y);
      ctx.rotate(Math.atan2(ep.vy, ep.vx));
      if (ep.kind === 'arrow') {
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(-16, 0);
        ctx.lineTo(12, 0);
        ctx.stroke();
        ctx.fillStyle = '#f87171';
        ctx.beginPath();
        ctx.moveTo(15, 0);
        ctx.lineTo(6, -5);
        ctx.lineTo(6, 5);
        ctx.closePath();
        ctx.fill();
      } else if (ep.kind === 'dagger') {
        ctx.rotate(state.time * 14);
        ctx.fillStyle = '#e2e8f0';
        ctx.fillRect(-10, -3, 20, 6);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(-14, -5, 6, 10);
      } else if (ep.kind === 'rock') {
        ctx.fillStyle = '#ea580c';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, ep.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillStyle = ep.color;
        ctx.strokeStyle = '#fff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, ep.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }

    // Shockwave rings
    for (const rg of state.rings) {
      const a = Math.max(0, rg.life / rg.maxLife);
      ctx.save();
      ctx.strokeStyle = rg.color;
      ctx.globalAlpha = a;
      ctx.lineWidth = 10 * a;
      ctx.beginPath();
      ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Particles
    for (const pt of state.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Floating popups
    for (const pp of state.popups) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, (pp.life / pp.maxLife) * 1.4);
      ctx.font = `bold ${Math.round(20 * pp.scale)}px Fredoka, sans-serif`;
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(20, 14, 42, 0.85)';
      ctx.strokeText(pp.text, pp.x, pp.y);
      ctx.fillStyle = pp.color;
      ctx.fillText(pp.text, pp.x, pp.y);
      ctx.restore();
    }

    ctx.restore(); // end world transform

    // In-game HUD (drawn crisply in screen space)
    if (state.mode === 'playing' || state.mode === 'paused') {
      drawHUD();
    }

    ctx.restore();
  }

  function drawHUD() {
    const p = state.player;
    const m = state.magi;
    const lv = state.level;

    // Left glass panel
    ctx.save();
    ctx.fillStyle = 'rgba(18, 14, 44, 0.72)';
    ctx.strokeStyle = 'rgba(255, 212, 71, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(16, 14, 386, 100, 16);
    ctx.fill();
    ctx.stroke();

    // Name + hearts + lives
    ctx.fillStyle = m.accent;
    ctx.font = 'bold 16px Fredoka, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${m.giftIcon} ${m.name} • ${m.gift} Nv.${p.powerLevel}`, 30, 36);

    // Hearts
    let hx = 256;
    for (let i = 0; i < p.maxHp; i++) {
      ctx.fillStyle = i < p.hp ? '#fb7185' : 'rgba(255,255,255,0.18)';
      ctx.font = '18px sans-serif';
      ctx.fillText('❤', hx + i * 22, 37);
    }
    ctx.fillStyle = '#fde68a';
    ctx.font = 'bold 15px Fredoka, sans-serif';
    ctx.fillText(`x${state.lives}`, 352, 37);

    // Camel Water bar
    ctx.fillStyle = '#bae6fd';
    ctx.font = 'bold 12px Nunito, sans-serif';
    ctx.fillText('💧 Água Camelo', 30, 60);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.roundRect(136, 50, 244, 12, 6);
    ctx.fill();
    const wp = Math.max(0, p.water / p.maxWater);
    ctx.fillStyle = wp < 0.25 ? (Math.sin(state.time * 12) > 0 ? '#f43f5e' : '#38bdf8') : '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(136, 50, 244 * wp, 12, 6);
    ctx.fill();

    // Miracle Special bar
    const ready = p.special >= 100;
    ctx.fillStyle = ready ? '#fde047' : '#e9d5ff';
    ctx.fillText(ready ? '✦ Milagre PRONTO!' : '✦ Milagre [X]', 30, 84);
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.beginPath();
    ctx.roundRect(136, 74, 244, 12, 6);
    ctx.fill();
    ctx.fillStyle = ready ? '#ffd447' : m.accent;
    ctx.beginPath();
    ctx.roundRect(136, 74, 244 * (p.special / p.maxSpecial), 12, 6);
    ctx.fill();

    // Warning if thirsty
    if (p.water <= 20) {
      ctx.fillStyle = '#fecdd3';
      ctx.font = 'bold 12px Fredoka, sans-serif';
      ctx.fillText('⚠ Pegue água para o camelo!', 30, 104);
    }

    // Center journey progress bar to Bethlehem
    ctx.fillStyle = 'rgba(18, 14, 44, 0.72)';
    ctx.strokeStyle = 'rgba(255, 212, 71, 0.55)';
    ctx.beginPath();
    ctx.roundRect(450, 14, 380, 48, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 13px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Fase ${state.stageIdx + 1}/4: ${lv.name}`, 640, 34);

    const prog = Math.max(0, Math.min(1, p.x / lv.goalX));
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.roundRect(474, 42, 332, 8, 4);
    ctx.fill();
    ctx.fillStyle = '#ffd447';
    ctx.beginPath();
    ctx.roundRect(474, 42, 332 * prog, 8, 4);
    ctx.fill();
    ctx.font = '14px sans-serif';
    ctx.fillText('✦', 806, 51);

    // Right score panel
    ctx.fillStyle = 'rgba(18, 14, 44, 0.72)';
    ctx.strokeStyle = 'rgba(255, 212, 71, 0.65)';
    ctx.beginPath();
    ctx.roundRect(960, 14, 210, 56, 14);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd447';
    ctx.font = 'bold 18px Fredoka, sans-serif';
    ctx.fillText(`★ ${state.stars}`, 978, 42);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#fff';
    ctx.fillText(`${state.score} pts`, 1152, 42);
    ctx.font = 'bold 11px Nunito, sans-serif';
    ctx.fillStyle = '#fde68a';
    ctx.fillText(`${state.playerName || 'Viajante'} • ${state.kills} vencidos`, 1152, 60);

    // Boss HP bar if engaged
    const boss = state.enemies.find((e) => e.isBoss && !e.dead);
    if (boss && p.x > boss.arenaMin - 240) {
      ctx.fillStyle = 'rgba(30, 10, 44, 0.85)';
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(380, 76, 520, 34, 12);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fecdd3';
      ctx.font = 'bold 13px Fredoka, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('DEMÔNIO DAS TREVAS — GUARDIÃO DE BELÉM', 640, 92);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.roundRect(410, 98, 460, 7, 4);
      ctx.fill();
      ctx.fillStyle = '#f43f5e';
      ctx.beginPath();
      ctx.roundRect(410, 98, 460 * Math.max(0, boss.hp / boss.maxHp), 7, 4);
      ctx.fill();
    }

    // Live Duel Comparison Bar!
    if (duel.active && duel.opponent) {
      const opp = duel.opponent;
      const myStageProg = Math.max(0, Math.min(1, p.x / lv.goalX));
      const myProg = duel.mode === 'race_full' ? (state.stageIdx + myStageProg) / LEVELS.length : myStageProg;
      const oppProg = Math.max(0, Math.min(1, opp.progress || 0));
      const yBase = boss && p.x > boss.arenaMin - 240 ? 118 : 70;

      ctx.fillStyle = 'rgba(22, 12, 46, 0.86)';
      ctx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(420, yBase, 440, 48, 12);
      ctx.fill();
      ctx.stroke();

      ctx.font = 'bold 11.5px Fredoka, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#fde047';
      ctx.fillText(`VOCÊ (${state.score})`, 436, yBase + 18);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fda4af';
      ctx.fillText(`⚔ ${opp.name} (${opp.score || 0})`, 844, yBase + 18);

      // Dual progress track
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.roundRect(436, yBase + 25, 408, 7, 4);
      ctx.fill();
      ctx.fillStyle = '#ffd447';
      ctx.beginPath();
      ctx.roundRect(436, yBase + 25, 408 * myProg, 7, 4);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.roundRect(436, yBase + 35, 408, 7, 4);
      ctx.fill();
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.roundRect(436, yBase + 35, 408 * oppProg, 7, 4);
      ctx.fill();
    }

    ctx.restore();
  }

  // Main loop
  let lastTs = performance.now();
  function loop(ts) {
    const dt = Math.min(0.05, (ts - lastTs) / 1000);
    lastTs = ts;
    update(dt);
    render();
    // Clear leftover per-frame presses
    for (const k in justPressed) justPressed[k] = false;
    requestAnimationFrame(loop);
  }

  // Init
  state.level = LEVELS[0];
  renderMagiCards();

  window.GameAPI = {
    name: () => getCleanPlayerName(),
    magi: () => MAGI[selectedMagiIdx],
    menu: () => goToMenu(),
    launch(stageIdx) {
      duel.isHost = false; duel.host = null; duel.arena = true;
      launchDuelRun('race_stage', stageIdx);
      duel.opponent = null;
    },
  };

  if (window.Online) {
    Online.onStatusChange = (mode, label) => {
      onlineStatusPill.className = `online-pill ${mode}`;
      onlineStatusPill.textContent = mode === 'supabase' ? `🟢 ${label}` : `🟡 ${label}`;
      if (mode === 'supabase') refreshOnlineScores();
    };
    Online.onPresenceChange = renderPresenceUI;
    Online.onDuelEvent = handleDuelEvent;
    Online.onScoresUpdate = () => refreshOnlineScores();
    Online.init().then(() => {
      Online.updatePresence({
        name: getCleanPlayerName(),
        magiName: state.magi.name,
        giftIcon: state.magi.giftIcon,
        status: 'No menu',
      });
      // Auto-open Duel modal if arriving from an invite link (?sala=ABCD)
      const params = new URLSearchParams(window.location.search);
      const roomParam = params.get('sala');
      if (roomParam) {
        duelCodeInput.value = roomParam.toUpperCase().slice(0, 4);
        openDuelModal();
      }
    });
  }

  requestAnimationFrame(loop);
})();
