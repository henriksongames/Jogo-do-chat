// Ponte entre a sua live do TikTok e o jogo.
// Uso: node server.js SEU_USUARIO   (sem o @, e com a live ligada)
const http = require('http');
const fs = require('fs');
const path = require('path');

const username = (process.argv[2] || process.env.TIKTOK_USER || '').replace('@', '');
const PORT = Number(process.env.PORT || 3000);
const clients = new Set();

function send(ev) {
  const line = 'data: ' + JSON.stringify(ev) + '\n\n';
  for (const res of clients) res.write(line);
}

const server = http.createServer((req, res) => {
  if (req.url.startsWith('/events')) {
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    });
    res.write('retry: 2000\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  const file = path.join(__dirname, 'index.html');
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  fs.createReadStream(file).pipe(res);
});

server.listen(PORT, () => {
  console.log(`Jogo em http://localhost:${PORT}`);
  console.log(`Para testar sem live: http://localhost:${PORT}/?demo=1`);
});

if (!username) {
  console.log('\nNenhum usuário informado. Rodando só o jogo (modo demo).');
  console.log('Para ligar na live: node server.js SEU_USUARIO\n');
} else {
  const tlc = require('tiktok-live-connector');
  const Conn = tlc.TikTokLiveConnection || tlc.WebcastPushConnection;
  const conn = new Conn(username);
  const who = (d) => ({
    user: d.uniqueId || (d.user && d.user.uniqueId) || 'anonimo',
    nick: d.nickname || (d.user && d.user.nickname) || d.uniqueId || 'anonimo',
  });

  conn.on('chat', (d) => send({ type: 'chat', ...who(d), text: d.comment || '' }));
  conn.on('like', (d) => send({ type: 'like', ...who(d), count: d.likeCount || 1 }));
  conn.on('follow', (d) => send({ type: 'follow', ...who(d) }));
  conn.on('member', (d) => send({ type: 'join', ...who(d) }));
  conn.on('gift', (d) => {
    // presentes em sequência só contam quando a sequência termina
    if (d.giftType === 1 && !d.repeatEnd) return;
    send({
      type: 'gift', ...who(d),
      gift: d.giftName || 'presente',
      diamonds: (d.diamondCount || 1) * (d.repeatCount || 1),
    });
  });
  conn.on('disconnected', () => console.log('Live desconectada.'));
  conn.on('error', (e) => console.log('Erro:', e && e.message ? e.message : e));

  conn.connect()
    .then(() => console.log(`Conectado à live de @${username}. Mande um comentário para testar.`))
    .catch((e) => console.log('Não consegui conectar. A live está ligada? ', e && e.message ? e.message : e));
}
