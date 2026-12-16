const express = require('express');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');
const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 10000;
const TIKTOK_USER = process.env.TIKTOK_USER || '';

app.use(express.static(__dirname));
app.get('/', (req,res)=> res.sendFile(path.join(__dirname,'index.html')));
app.get('/health', (req,res)=> res.send('OK - Arena ligada'));

io.on('connection', (socket)=>{
  console.log('Alguém abriu o jogo');
  socket.emit('live',{msg:'JOGO LIGADO - AGUARDANDO LIVE...'});
});

// TIKTOK OPCIONAL - SE FALHAR, O JOGO CONTINUA LIGADO
let tiktok = null;
async function ligarTikTok(){
  if(!TIKTOK_USER || TIKTOK_USER === 'SEU_ARROBA_AQUI'){
    console.log('Sem TIKTOK_USER configurado, jogo vai rodar em modo manual');
    return;
  }
  try{
    const { WebcastPushConnection } = require('tiktok-live-connector');
    tiktok = new WebcastPushConnection(TIKTOK_USER);
    await tiktok.connect();
    console.log('✅ Conectado @'+TIKTOK_USER);
    io.emit('live',{msg:'LIVE CONECTADA @'+TIKTOK_USER});
    tiktok.on('member', (data)=>{ io.emit('novo-jogador',{nome:data.nickname, foto:data.profilePictureUrl}); });
    tiktok.on('chat', (data)=>{
      io.emit('chat',{nome:data.nickname, texto:data.comment, foto:data.profilePictureUrl});
      if(data.comment.toLowerCase().includes('entrar')) io.emit('novo-jogador',{nome:data.nickname, foto:data.profilePictureUrl});
    });
    tiktok.on('gift', (data)=>{ io.emit('presente',{tipo:data.giftName, quem:data.nickname, foto:data.profilePictureUrl}); });
    tiktok.on('disconnected', ()=>{ console.log('TikTok desconectou, tentando de novo...'); setTimeout(ligarTikTok, 10000); });
  }catch(e){
    console.log('TikTok falhou (live off ou bloqueio), tentando de novo em 15s:', e.message);
    setTimeout(ligarTikTok, 15000);
  }
}

server.listen(PORT, ()=>{
  console.log('✅ Arena rodando na porta '+PORT);
  ligarTikTok();
});
