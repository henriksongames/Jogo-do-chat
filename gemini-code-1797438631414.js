const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { WebcastPushConnection } = require('tiktok-live-connector');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

// Defina seu @ nas variáveis de ambiente do Render (TIKTOK_USERNAME)
const tiktokUsername = process.env.TIKTOK_USERNAME || 'seu_usuario_aqui';
let tiktokConnection = null;

function connectToTikTok() {
  tiktokConnection = new WebcastPushConnection(tiktokUsername, {
    processInitialData: false,
    enableExtendedGiftInfo: true
  });

  tiktokConnection.connect()
    .then(state => {
      console.log(`Conectado à live de ${tiktokUsername} (Room ID: ${state.roomId})`);
    })
    .catch(err => {
      console.error('Erro ao conectar (live offline ou bloqueio). Tentando novamente em 15s...', err.message);
      setTimeout(connectToTikTok, 15000);
    });

  // Quando alguém entra ou comenta -> entra na arena
  tiktokConnection.on('chat', data => {
    io.emit('player_join', {
      id: data.uniqueId,
      nickname: data.nickname,
      avatar: data.profilePictureUrl
    });
  });

  // Quando alguém curte -> ganha um pequeno impulso/vida
  tiktokConnection.on('like', data => {
    io.emit('player_boost', {
      id: data.uniqueId,
      nickname: data.nickname,
      avatar: data.profilePictureUrl,
      likes: data.likeCount
    });
  });

  // Quando alguém envia presente -> ativa poder especial (Surge, Rocket, Laser, etc.)
  tiktokConnection.on('gift', data => {
    // Evita disparar múltiplas vezes durante combos não finalizados
    if (data.giftType === 1 && !data.repeatEnd) return;

    io.emit('player_gift', {
      id: data.uniqueId,
      nickname: data.nickname,
      avatar: data.profilePictureUrl,
      giftName: data.giftName,
      diamonds: data.diamondCount * (data.repeatCount || 1)
    });
  });

  tiktokConnection.on('disconnected', () => {
    console.log('Desconectado da live. Reconectando em 10s...');
    setTimeout(connectToTikTok, 10000);
  });
}

connectToTikTok();

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Servidor rodando na porta ${PORT}`);
});