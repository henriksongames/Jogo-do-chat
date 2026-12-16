// Ponte TikTok LIVE -> jogo (navegador) via WebSocket.
// Uso: node server.js SEU_USUARIO_TIKTOK   (sem @)
const express = require('express');
const http = require('http');
const { WebSocketServer } = require('ws');
const { WebcastPushConnection } = require('tiktok-live-connector');

const user = (process.argv[2] || process.env.TIKTOK_USER || '').replace('@', '');
const PORT = process.env.PORT || 3000;

const app = express();
app.get('/health', (_, res) => res.send('ok'));
app.use(express.static('public'));
const server = http.createServer(app);
const wss = new WebSocketServer({ server });

const send = (o) => {
  const s = JSON.stringify(o);
  wss.clients.forEach((c) => c.readyState === 1 && c.send(s));
};
const who = (d) => ({ id: d.uniqueId, name: d.nickname || d.uniqueId, pic: d.profilePictureUrl });

server.listen(PORT, () => {
  console.log(`Jogo em http://localhost:${PORT}  (teste sem live: http://localhost:${PORT}/?demo=1)`);
  if (user) connect();
  else console.log('Nenhum usuario informado. Rode: node server.js SEU_USUARIO');
});

function connect() {
  const live = new WebcastPushConnection(user);
  live.connect()
    .then((s) => console.log(`Conectado na live de @${user} (sala ${s.roomId})`))
    .catch((e) => {
      console.error('Falha ao conectar (a live esta ao vivo?):', e.message || e);
      setTimeout(connect, 10000);
    });

  live.on('chat', (d) => send({ t: 'chat', ...who(d), text: d.comment }));
  live.on('member', (d) => send({ t: 'join', ...who(d) }));
  live.on('like', (d) => send({ t: 'like', ...who(d), count: d.likeCount }));
  live.on('follow', (d) => send({ t: 'follow', ...who(d) }));
  live.on('share', (d) => send({ t: 'share', ...who(d) }));
  live.on('gift', (d) => {
    // presentes em sequencia: contar so quando a sequencia termina
    if (d.giftType === 1 && !d.repeatEnd) return;
    send({ t: 'gift', ...who(d), gift: d.giftName, giftPic: d.giftPictureUrl,
           diamonds: d.diamondCount, count: d.repeatCount || 1 });
  });
  live.on('disconnected', () => setTimeout(connect, 5000));
}
