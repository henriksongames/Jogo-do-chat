// Ponte entre a sua live do TikTok e a Pista de Dança do Chat.
// No Render: defina a variável TIKTOK_USER (seu usuário, sem @).
// No computador: node server.js SEU_USUARIO
const http = require('http');
const fs = require('fs');
const path = require('path');

// Nunca deixa o servidor cair por um erro solto
process.on('uncaughtException', (e) => console.log('Erro inesperado:', e && e.message ? e.message : e));
process.on('unhandledRejection', (e) => console.log('Erro inesperado:', e && e.message ? e.message : e));

const username = (process.argv[2] || process.env.TIKTOK_USER || '').trim().replace('@', '');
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
      'X-Accel-Buffering': 'no',
    });
    res.write('retry: 2000\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  if (req.url.startsWith('/health')) {
    res.writeHead(200, { 'Content-Type': 'text/plain' });
    return res.end('ok');
  }
  fs.readFile(path.join(__dirname, 'index.html'), (err, data) => {
    if (err) { res.writeHead(500); return res.end('index.html nao encontrado'); }
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(data);
  });
});

// mantém a conexão aberta mesmo sem eventos
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 15000);

server.listen(PORT, '0.0.0.0', () => {
  console.log('Jogo no ar na porta ' + PORT);
  console.log('Teste sem live: adicione /?demo=1 no endereço');
});

function who(d) {
  const u = d.user || {};
  return {
    user: d.uniqueId || u.uniqueId || 'anonimo',
    nick: d.nickname || u.nickname || d.uniqueId || u.uniqueId || 'anonimo',
  };
}

if (!username) {
  console.log('Sem usuário do TikTok: rodando só em modo demo. Defina TIKTOK_USER para ligar na live.');
} else {
  let Conn;
  try {
    const tlc = require('tiktok-live-connector');
    Conn = tlc.TikTokLiveConnection || tlc.WebcastPushConnection;
  } catch (e) {
    console.log('Biblioteca do TikTok não instalada. O jogo segue em modo demo.', e.message);
  }

  if (Conn) {
    const conn = new Conn(username);
    conn.on('chat', (d) => send({ type: 'chat', ...who(d), text: d.comment || '' }));
    conn.on('like', (d) => send({ type: 'like', ...who(d), count: d.likeCount || 1 }));
    conn.on('follow', (d) => send({ type: 'follow', ...who(d) }));
    conn.on('member', (d) => send({ type: 'join', ...who(d) }));
    conn.on('gift', (d) => {
      const gd = d.giftDetails || d;
      const tipo = gd.giftType !== undefined ? gd.giftType : d.giftType;
      // presente em sequência só conta quando a sequência termina
      if (tipo === 1 && !d.repeatEnd) return;
      send({
        type: 'gift', ...who(d),
        gift: gd.giftName || d.giftName || 'presente',
        diamonds: (gd.diamondCount || d.diamondCount || 1) * (d.repeatCount || 1),
      });
    });

    const conectar = () => {
      conn.connect()
        .then(() => console.log('Conectado à live de @' + username))
        .catch((e) => {
          console.log('Não consegui conectar (a live está ligada?). Tentando de novo em 20s.', e && e.message ? e.message : e);
          setTimeout(conectar, 20000);
        });
    };
    conn.on('disconnected', () => { console.log('Live desconectada. Reconectando em 20s.'); setTimeout(conectar, 20000); });
    conn.on('error', (e) => console.log('Erro:', e && e.message ? e.message : e));
    conectar();
  }
}
