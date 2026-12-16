const express = require('express');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');
const { WebcastPushConnection } = require('tiktok-live-connector');
const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 10000;
const TIKTOK_USER = process.env.TIKTOK_USER || 'SEU_ARROBA_AQUI';
app.use(express.static(__dirname));
app.get('/', (req,res)=> res.sendFile(path.join(__dirname,'index.html')));
let tiktok = new WebcastPushConnection(TIKTOK_USER);
async function ligarTikTok(){
  try{ await tiktok.connect(); console.log('✅ Conectado @'+TIKTOK_USER); io.emit('live',{msg:'LIVE CONECTADA @'+TIKTOK_USER}); }
  catch(e){ console.log('Tentando de novo em 10s...'); setTimeout(ligarTikTok,10000); }
}
tiktok.on('member', (data)=>{ io.emit('novo-jogador',{nome:data.nickname, foto:data.profilePictureUrl}); });
tiktok.on('chat', (data)=>{
  io.emit('chat',{nome:data.nickname, texto:data.comment, foto:data.profilePictureUrl});
  if(data.comment.toLowerCase().includes('entrar')) io.emit('novo-jogador',{nome:data.nickname, foto:data.profilePictureUrl});
});
tiktok.on('gift', (data)=>{ io.emit('presente',{tipo:data.giftName, quem:data.nickname, foto:data.profilePictureUrl, qtd:data.repeatCount}); });
io.on('connection', (socket)=>{ socket.emit('live',{msg:'AGUARDANDO LIVE...'}); });
server.listen(PORT, ()=>{ console.log('Rodando '+PORT); ligarTikTok(); });
