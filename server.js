// Servidor: conecta na sua live do TikTok e repassa os eventos para o jogo (navegador).
const path = require('path');
const fs = require('fs');
const http = require('http');
const express = require('express');
const { Server } = require('socket.io');
const cfg = require('./config');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static(path.join(__dirname, 'public')));

// ---------- vitórias salvas em disco ----------
const WINS_FILE = path.join(__dirname, 'data', 'wins.json');
let wins = {};
try { wins = JSON.parse(fs.readFileSync(WINS_FILE, 'utf8')); } catch { /* primeira vez */ }
function saveWins() {
  fs.mkdirSync(path.dirname(WINS_FILE), { recursive: true });
  fs.writeFile(WINS_FILE, JSON.stringify(wins), () => {});
}

let status = { mode: cfg.demo ? 'demo' : 'tiktok', connected: cfg.demo, user: cfg.tiktokUser };
function setStatus(patch) {
  status = { ...status, ...patch };
  io.emit('status', status);
}

io.on('connection', (socket) => {
  socket.emit('status', status);
  socket.emit('wins', wins);

  socket.on('win', ({ id, name } = {}) => {
    if (!id) return;
    const w = wins[id] || { name, wins: 0 };
    w.name = name || w.name;
    w.wins += 1;
    wins[id] = w;
    saveWins();
    io.emit('wins', wins);
  });

  // Usado pelo painel /admin.html para simular eventos
  socket.on('sim', (evt) => { if (evt && evt.user) io.emit('evt', evt); });
});

// ---------- normalização dos dados do TikTok ----------
function firstUrl(p) {
  if (!p) return '';
  if (typeof p === 'string') return p;
  const arr = p.urls || p.url || p.urlList || p.url_list;
  return Array.isArray(arr) && arr.length ? arr[0] : '';
}

function userOf(d) {
  const u = d.user || {};
  const uniqueId = d.uniqueId || u.uniqueId || String(d.userId || u.userId || 'anon');
  return {
    id: String(d.userId || u.userId || uniqueId),
    uniqueId,
    name: d.nickname || u.nickname || uniqueId,
    avatar: d.profilePictureUrl || firstUrl(u.profilePicture) || firstUrl(d.profilePicture) || '',
  };
}

const send = (type, d, extra = {}) => io.emit('evt', { type, user: userOf(d), ...extra });

// ---------- TikTok ----------
let reconnectTimer = null;
function scheduleReconnect(ms = 8000) {
  if (reconnectTimer) return;
  reconnectTimer = setTimeout(() => { reconnectTimer = null; startTikTok(); }, ms);
}

function startTikTok() {
  let lib;
  try { lib = require('tiktok-live-connector'); } catch {
    console.error('Biblioteca não encontrada. Rode:  npm install');
    process.exit(1);
  }
  const { TikTokLiveConnection, WebcastEvent, SignConfig } = lib;
  if (cfg.eulerApiKey && SignConfig) SignConfig.apiKey = cfg.eulerApiKey;
  const ev = (k, fb) => (WebcastEvent && WebcastEvent[k]) || fb;

  const conn = new TikTokLiveConnection(cfg.tiktokUser);

  conn.on(ev('CHAT', 'chat'), (d) => send('chat', d, { comment: d.comment || '' }));
  conn.on(ev('MEMBER', 'member'), (d) => send('join', d));
  conn.on(ev('LIKE', 'like'), (d) => send('like', d, { count: d.likeCount || 1 }));
  conn.on(ev('FOLLOW', 'follow'), (d) => send('follow', d));
  conn.on(ev('SHARE', 'share'), (d) => send('share', d));
  conn.on(ev('GIFT', 'gift'), (d) => {
    const gd = d.giftDetails || {};
    const giftType = d.giftType ?? gd.giftType;
    // Presentes em sequência (ex.: rosas): só processa quando a sequência termina
    if (giftType === 1 && !d.repeatEnd) return;
    send('gift', d, {
      giftName: d.giftName || gd.giftName || 'Presente',
      diamonds: d.diamondCount ?? gd.diamondCount ?? 1,
      count: d.repeatCount || 1,
    });
  });

  conn.on('disconnected', () => { setStatus({ connected: false }); console.log('Desconectado. Tentando de novo...'); scheduleReconnect(); });
  conn.on('streamEnd', () => { setStatus({ connected: false }); console.log('A live terminou.'); });
  conn.on('error', (e) => console.error('Erro TikTok:', e && e.message ? e.message : e));

  conn.connect()
    .then((s) => { console.log(`Conectado na live de @${cfg.tiktokUser} (sala ${s && s.roomId})`); setStatus({ connected: true }); })
    .catch((err) => {
      console.error(`Não consegui conectar em @${cfg.tiktokUser}: ${err && err.message ? err.message : err}`);
      console.error('Confira se a live está ABERTA e se o usuário está certo. Nova tentativa em 8s...');
      setStatus({ connected: false });
      scheduleReconnect();
    });
}

// ---------- modo demo (sem TikTok) ----------
function startDemo() {
  const names = ['Ana', 'Bruno', 'Carla', 'Diego', 'Elisa', 'Fabio', 'Gabi', 'Hugo', 'Iris', 'João', 'Kaká', 'Lara', 'Mateus', 'Nina', 'Otávio', 'Paula', 'Quésia', 'Rafa', 'Sofia', 'Tiago', 'Uriel', 'Vitória', 'Wesley', 'Xuxa', 'Yuri', 'Zeca'];
  const fake = () => { const n = names[Math.floor(Math.random() * names.length)]; return { userId: 'demo_' + n, uniqueId: n.toLowerCase(), nickname: n }; };
  const gifts = [['Rose', 1], ['Rose', 1], ['TikTok', 1], ['Finger Heart', 5], ['Doughnut', 30], ['Galaxy', 1000], ['Rocket', 200], ['Lion', 29999], ['Perfume', 20], ['Boom', 99]];
  setInterval(() => {
    const d = fake(); const r = Math.random();
    if (r < 0.3) send('join', d);
    else if (r < 0.6) send('chat', d, { comment: Math.random() < 0.3 ? '!atacar' : Math.random() < 0.2 ? '!escudo' : 'oi live' });
    else if (r < 0.8) send('like', d, { count: 1 + Math.floor(Math.random() * 15) });
    else if (r < 0.95) { const g = gifts[Math.floor(Math.random() * gifts.length)]; send('gift', d, { giftName: g[0], diamonds: g[1], count: 1 + Math.floor(Math.random() * 3) }); }
    else send('follow', d);
  }, 700);
}

server.listen(cfg.port, cfg.host, () => {
  console.log('\n=== ARENA DA LIVE ===');
  console.log(`Jogo (OBS / TikTok LIVE Studio):  http://localhost:${cfg.port}`);
  console.log(`Painel de testes:                 http://localhost:${cfg.port}/admin.html\n`);
  if (cfg.demo) { console.log('Modo DEMO ligado (eventos falsos).'); startDemo(); }
  else if (!cfg.tiktokUser) { console.log('Nenhum usuário informado. Use:  node server.js SEU_USUARIO   (ou --demo para testar)'); }
  else startTikTok();
});
