// Sala em grupo (2 a 10), hall de espera e mural bíblico
(() => {
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
  const me = () => Online.clientId;
  const FASES = ['Deserto', 'Bandidos', 'Guerra', 'Noite + Chefe'];
  const MURAL = [
    ['🌍', 'gira', 'A Criação', 'Deus fez o céu, a terra, a luz, os bichos e as pessoas, e descansou no sétimo dia. (Gênesis 1–2)', 'A girafa ainda está procurando um cachecol do tamanho dela.'],
    ['🚢', 'balanca', 'Noé e a Arca', 'Noé construiu a arca, salvou sua família e os animais, e Deus pôs o arco-íris como sinal. (Gênesis 6–9)', 'Quarenta dias de chuva e dois macacos perguntando: “já chegou?”'],
    ['🌊', 'balanca', 'Moisés e o Mar', 'Deus abriu o mar, e o povo de Israel saiu do Egito em terra seca. (Êxodo 14)', 'Os peixes ficaram olhando da “janela” sem entender nada.'],
    ['🦁', 'pula', 'Sansão', 'Sansão recebeu de Deus uma força enorme, venceu um leão e, no fim, voltou a clamar ao Senhor. (Juízes 13–16)', 'Melhor não convidar o barbeiro para a festa.'],
    ['🪨', 'gira', 'Davi e Golias', 'O jovem pastor confiou em Deus e venceu o gigante com uma funda e uma pedra. (1 Samuel 17)', 'Golias não esperava levar uma “pedrada de informação”.'],
    ['🐳', 'pula', 'Jonas', 'Jonas fugiu, passou três dias dentro de um grande peixe e depois foi pregar em Nínive. (Jonas 1–3)', 'Hospedagem apertada, úmida e com cheiro de sardinha.'],
    ['⭐', 'pisca', 'O nascimento de Jesus', 'Jesus nasceu em Belém; pastores o visitaram e os magos seguiram a estrela levando presentes. (Mateus 2; Lucas 2)', 'O camelo jura que fez todo o trabalho sozinho.'],
  ];
  document.head.insertAdjacentHTML('beforeend', `<style>
  #arena{position:fixed;inset:0;z-index:60;background:#14123bf7;color:#fff4d6;overflow:auto;padding:16px;text-align:center;font-family:Fredoka,sans-serif}
  #arena button,#arena select,#arena input{font:inherit;padding:8px 14px;margin:4px;border-radius:10px;border:0}
  #arena button{background:#ffc93c;color:#2a1a4a;font-weight:bold}
  .ar-l{max-width:520px;margin:auto;text-align:left}.ar-b{height:8px;background:#fff3;border-radius:4px;margin:3px 0 10px}.ar-b i{display:block;height:100%;background:#ffd43b;border-radius:4px}
  .ar-m{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:12px;max-width:960px;margin:auto}
  .ar-m article{background:#2a1a4a;border:2px solid #ffd43b;border-radius:14px;padding:12px}.ar-m em{color:#74c0fc}
  .ar-m b{display:inline-block;font-size:54px;animation:pula 1.2s infinite alternate}
  .ar-m b.gira{animation:gira 5s linear infinite}.ar-m b.balanca{animation:balanca 1.4s ease-in-out infinite alternate}.ar-m b.pisca{animation:pisca .8s infinite alternate}
  @keyframes pula{to{transform:translateY(-14px) scale(1.1)}}@keyframes gira{to{transform:rotate(360deg)}}
  @keyframes balanca{from{transform:rotate(-18deg)}to{transform:rotate(18deg)}}@keyframes pisca{to{opacity:.4;transform:scale(1.3)}}
  </style>`);
  document.body.insertAdjacentHTML('beforeend', `<div id="arena" hidden>
  <h2>⭐ Sala dos Viajantes</h2>
  <div id="ar-ini"><p>Jogadores: <select id="ar-max">${[2,3,4,5,6,7,8,9,10].map((n) => `<option${n === 10 ? ' selected' : ''}>${n}</option>`).join('')}</select>
  Fase: <select id="ar-fase">${FASES.map((f, i) => `<option value="${i}">${f}</option>`).join('')}</select><button id="ar-criar">Criar sala</button></p>
  <p><input id="ar-cod" maxlength="4" placeholder="Código" aria-label="Código da sala"><button id="ar-entrar">Entrar</button></p></div>
  <div id="ar-hall"></div><button id="ar-go">Iniciar rodada</button><button id="ar-sair">Voltar</button>
  <h3>📜 Mural das Histórias</h3><div class="ar-m">${MURAL.map(([o, a, t, x, g]) => `<article><b class="${a}">${o}</b><h4>${t}</h4><p>${x}</p><em>😄 ${g}</em></article>`).join('')}</div></div>`);

  let code = null, host = false, cfg = null, others = {}, mine = {}, ch = null, timer = null, lastHost = 0, round = 0, roster = [];
  const open = () => { $('#arena').hidden = false; render(); };

  function send(msg) {
    if (!ch) return;
    if (ch.postMessage) ch.postMessage(msg);
    else ch.send({ type: 'broadcast', event: 'a', payload: msg }).catch(() => {});
  }
  function recv(m) {
    if (!m || m.id === me()) return;
    if (m.bye) { delete others[m.id]; roster = roster.filter((i) => i !== m.id); }
    else {
      const old = others[m.id];
      others[m.id] = { ...m, at: Date.now(), dx: old?.dx ?? m.x, dy: old?.dy ?? m.y };
      if (m.cfg) { cfg = m.cfg; lastHost = Date.now(); }
    }
    check(); render();
  }
  function beat() {
    const now = Date.now();
    for (const id in others) if (now - others[id].at > 8000) { delete others[id]; roster = roster.filter((i) => i !== id); }
    if (host) {
      for (const id in others) if (!roster.includes(id) && roster.length < cfg.max) roster.push(id);
      cfg.roster = roster;
      const busy = cfg.players.some((id) => id === me() ? mine.done !== cfg.round : others[id] && others[id].done !== cfg.round);
      if (cfg.running && !busy) cfg.running = false;
      if (!Online.myPresence.openRoom) Online.updatePresence({ roomCode: code, openRoom: { code, mode: 'race_stage', stageIdx: cfg.stage, hostName: GameAPI.name() } });
    } else if (cfg && now - lastHost > 9000) { leave(); alert('O anfitrião saiu da sala.'); return; }
    send({ id: me(), name: GameAPI.name(), magi: GameAPI.magi().id, ...mine, cfg: host ? cfg : undefined });
    check(); render();
  }
  function check() {
    if (!cfg) return;
    if (!host && cfg.roster.length >= cfg.max && !cfg.roster.includes(me())) { leave(); alert('Sala cheia.'); return; }
    if (cfg.running && cfg.round !== round && cfg.players.includes(me())) {
      round = cfg.round;
      mine = { playing: true, progress: 0, stage: cfg.stage };
      $('#arena').hidden = true;
      GameAPI.launch(cfg.stage);
    }
  }
  function connect(c) {
    code = c; others = {}; mine = {}; lastHost = Date.now(); round = 0;
    if (Online.mode === 'supabase') {
      ch = Online.supabase.channel(`belem-arena-${c}`, { config: { broadcast: { self: false } } });
      ch.on('broadcast', { event: 'a' }, ({ payload }) => recv(payload)).subscribe();
    } else {
      ch = new BroadcastChannel(`belem-arena-${c}`);
      ch.onmessage = (e) => recv(e.data);
    }
    timer = setInterval(beat, 700);
  }
  function leave() {
    if (!code) return;
    send({ id: me(), bye: true });
    clearInterval(timer);
    if (ch.postMessage) ch.close(); else Online.supabase.removeChannel(ch);
    ch = code = cfg = null; host = false; others = {};
    Online.updatePresence({ openRoom: null, roomCode: null });
    render();
  }
  function create() {
    leave();
    const c = Math.random().toString(36).slice(2, 6).toUpperCase().padEnd(4, 'X');
    host = true; roster = [me()];
    cfg = { max: +$('#ar-max').value, stage: +$('#ar-fase').value, running: false, round: 0, players: [], roster };
    connect(c);
    Online.updatePresence({ roomCode: c, openRoom: { code: c, mode: 'race_stage', stageIdx: cfg.stage, hostName: GameAPI.name() } });
    render();
  }
  function join(c) {
    c = String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
    open();
    if (c.length !== 4 || c === code) return;
    leave(); connect(c); render();
  }
  function render() {
    $('#ar-ini').hidden = !!code;
    $('#ar-go').hidden = !(host && cfg && !cfg.running);
    $('#ar-sair').textContent = code ? 'Sair da sala' : 'Voltar';
    if (!code) {
      $('#ar-hall').innerHTML = Online.getOpenRooms().map((r) => `<button data-c="${esc(r.code)}">Entrar na sala de ${esc(r.hostName)} (${esc(r.code)})</button>`).join('');
      return;
    }
    if (!cfg) { $('#ar-hall').innerHTML = `<p>Procurando a sala ${esc(code)}…</p>`; return; }
    const all = [{ id: me(), name: GameAPI.name(), ...mine }, ...Object.values(others)].filter((p) => cfg.roster.includes(p.id));
    $('#ar-hall').innerHTML = `<p>Código <b>${esc(code)}</b> • ${cfg.roster.length}/${cfg.max} jogadores • ${FASES[cfg.stage]}<br>${cfg.running ? '🏃 Rodada em andamento. Acompanhe abaixo e aguarde a próxima.' : '⏳ Aguardando o anfitrião iniciar.'}</p><div class="ar-l">${all.map((p) => {
      const inRound = cfg.players.includes(p.id);
      const st = !inRound ? 'no hall' : p.done === cfg.round ? (p.won ? `🏁 ${p.time}s` : '💥 caiu') : `${Math.round((p.progress || 0) * 100)}%`;
      return `${esc(p.name)} — ${st}<div class="ar-b"><i style="width:${inRound ? (p.progress || 0) * 100 : 0}%"></i></div>`;
    }).join('')}</div>`;
  }
  $('#ar-criar').onclick = create;
  $('#ar-entrar').onclick = () => join($('#ar-cod').value);
  $('#ar-cod').onkeydown = (e) => e.stopPropagation();
  $('#ar-hall').onclick = (e) => { if (e.target.dataset.c) join(e.target.dataset.c); };
  $('#ar-go').onclick = () => { cfg.players = [...roster]; cfg.round++; cfg.running = true; beat(); };
  $('#ar-sair').onclick = () => { if (code) leave(); else $('#arena').hidden = true; };

  window.Arena = {
    open, join,
    progress(data) { Object.assign(mine, data); },
    finish(won, time) {
      Object.assign(mine, { playing: false, done: round, won, time: time.toFixed(1), progress: won ? 1 : mine.progress });
      setTimeout(() => { GameAPI.menu(); open(); beat(); }, 900);
    },
    quit() { leave(); },
    draw(ctx, state, Art, MAGI) {
      for (const p of Object.values(others)) {
        if (!p.playing || p.stage !== state.stageIdx || p.x == null) continue;
        p.dx = p.dx == null ? p.x : p.dx + (p.x - p.dx) * 0.15;
        p.dy = p.dy == null ? p.y : p.dy + (p.y - p.dy) * 0.3;
        ctx.save();
        ctx.globalAlpha = 0.55;
        Art.drawPlayer(ctx, MAGI.find((m) => m.id === p.magi) || MAGI[0], p.dx, p.dy, 50, 74, p.facing || 1, state.time, true, 0.8, 0, 0, false, false);
        ctx.globalAlpha = 1; ctx.fillStyle = '#fff'; ctx.font = 'bold 13px Fredoka, sans-serif'; ctx.textAlign = 'center';
        ctx.fillText(p.name, p.dx + 25, p.dy - 12);
        ctx.restore();
      }
    },
  };
})();
