const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { WebcastPushConnection } = require('tiktok-live-connector');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
app.use(express.static('public'));

const USERNAME = process.env.TIKTOK_USERNAME || 'seu_usuario';
let conn;

function conectar() {
  conn = new WebcastPushConnection(USERNAME);
  conn.connect()
    .then(s => console.log('Conectado à live, sala', s.roomId))
    .catch(e => { console.log('Erro ao conectar, tentando em 30s:', e.message); setTimeout(conectar, 30000); });

  const user = d => ({ id: d.uniqueId, nome: d.nickname || d.uniqueId, foto: d.profilePictureUrl });

  conn.on('chat', d => io.emit('entrar', { ...user(d), texto: d.comment }));
  conn.on('member', d => io.emit('aviso', `${d.uniqueId} entrou`));
  conn.on('like', d => io.emit('like', { ...user(d), qtd: d.likeCount }));
  conn.on('social', d => io.emit('aviso', `${d.uniqueId} ${d.displayType?.includes('follow') ? 'seguiu' : 'compartilhou'}`));
  conn.on('gift', d => {
    // presentes em sequência (combo): só conta quando o combo termina
    if (d.giftType === 1 && !d.repeatEnd) return;
    io.emit('presente', { ...user(d), presente: d.giftName, qtd: d.repeatCount || 1, diamantes: d.diamondCount || 1 });
  });
  conn.on('disconnected', () => { console.log('Desconectado, reconectando...'); setTimeout(conectar, 10000); });
}
conectar();

app.get('/health', (_, res) => res.send('ok'));
server.listen(process.env.PORT || 3000, () => console.log('Servidor rodando'));
