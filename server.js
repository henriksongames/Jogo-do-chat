const express = require('express');
const path = require('path');
const http = require('http');
const { Server } = require('socket.io');
const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 10000;
const TIKTOK_USER = (process.env.TIKTOK_USER || '').trim().replace(/^@/, '');

// Só a página e os sons ficam públicos (o código do servidor não)
app.get('/', (req,res)=> res.sendFile(path.join(__dirname,'index.html')));
app.get('/:nome.mp3', (req,res)=>{
  res.sendFile(path.basename(req.params.nome)+'.mp3', {root:__dirname}, err=>{ if(err && !res.headersSent) res.sendStatus(404); });
});
// arquivos para instalar como aplicativo
for(const arq of ['manifest.json','icone-192.png','icone-512.png'])
  app.get('/'+arq, (req,res)=> res.sendFile(arq, {root:__dirname}));
// página de diagnóstico: mostra se a live conectou e o que já chegou
const recebidos = { entradas:0, comentarios:0, curtidas:0, presentes:0 };
let ultimoErro = '';
app.get('/status', (req,res)=> res.type('text/plain; charset=utf-8').send([
  status,
  'Usuário do TikTok: ' + (TIKTOK_USER ? '@'+TIKTOK_USER : 'NÃO CONFIGURADO'),
  'Entradas na live: ' + recebidos.entradas,
  'Comentários: ' + recebidos.comentarios,
  'Curtidas (avisos): ' + recebidos.curtidas,
  'Presentes: ' + recebidos.presentes,
  'Último erro: ' + (ultimoErro || 'nenhum')
].join('\n')));
app.get('/health', (req,res)=> res.send('OK - Arena ligada'));

let status = 'JOGO LIGADO - AGUARDANDO LIVE...';
const avisar = (msg)=>{ status = msg; io.emit('live',{msg}); };

io.on('connection', (socket)=>{
  console.log('Alguém abriu o jogo');
  socket.emit('live',{msg:status});
});

// Funciona com os formatos antigo e novo da biblioteca do TikTok
function primeiraUrl(x){
  if(!x) return '';
  if(typeof x === 'string') return x;
  const lista = x.urlList || x.url || x.urls;
  return Array.isArray(lista) ? (lista[0] || '') : '';
}
function pessoa(d){
  const u = d.user || d;
  return {
    id:   String(u.uniqueId || u.displayId || u.userId || u.nickname || ''),
    nome: String(u.nickname || u.uniqueId || 'Anônimo'),
    foto: primeiraUrl(d.profilePictureUrl) || primeiraUrl(u.profilePictureUrl) || primeiraUrl(u.profilePicture) || primeiraUrl(u.avatarThumb)
  };
}

// TIKTOK OPCIONAL - SE FALHAR, O JOGO CONTINUA LIGADO
let tentativa = null;
function tentarDeNovo(ms){
  clearTimeout(tentativa);
  tentativa = setTimeout(ligarTikTok, ms);
}
async function ligarTikTok(){
  if(!TIKTOK_USER || TIKTOK_USER === 'SEU_ARROBA_AQUI'){
    console.log('Sem TIKTOK_USER configurado, jogo vai rodar em modo manual');
    avisar('MODO MANUAL (sem TIKTOK_USER)');
    return;
  }
  try{
    const lib = await import('tiktok-live-connector');
    const Conexao = lib.TikTokLiveConnection || lib.WebcastPushConnection ||
                    lib.default?.TikTokLiveConnection || lib.default?.WebcastPushConnection;
    const opcoes = process.env.SIGN_API_KEY ? { signApiKey: process.env.SIGN_API_KEY } : {};
    const tiktok = new Conexao(TIKTOK_USER, opcoes);

    // Os eventos são registrados antes de conectar
    tiktok.on('member', d => { recebidos.entradas++; io.emit('novo-jogador', pessoa(d)); });
    tiktok.on('chat', d => {
      recebidos.comentarios++;
      const p = pessoa(d), texto = String(d.comment || d.content || '');
      io.emit('chat', {...p, texto});
      // comentar "eu" (ou "entrar") coloca a pessoa na rodada
      const palavras = texto.toLowerCase().split(/[^\p{L}]+/u);
      if(palavras.some(x => /^eu+$/.test(x) || x === 'entrar')) io.emit('novo-jogador', {...p, voltar:true});
    });
    // curtida também coloca na rodada (sem aviso na tela)
    tiktok.on('like', d => { recebidos.curtidas++; io.emit('novo-jogador', pessoa(d)); });
    tiktok.on('gift', d => {
      const g = d.giftDetails || d.gift || d;
      const tipoPresente = g.giftType ?? g.type ?? d.giftType;
      if(tipoPresente === 1 && !d.repeatEnd) return; // espera o combo terminar
      recebidos.presentes++;
      io.emit('presente', {
        ...pessoa(d),
        tipo: String(g.giftName || g.name || d.giftName || ''),
        moedas: Number(g.diamondCount ?? d.diamondCount ?? 1),
        qtd: Number(d.repeatCount || 1)
      });
    });
    tiktok.on('disconnected', ()=>{
      console.log('TikTok desconectou, tentando de novo...');
      avisar('LIVE DESCONECTADA - RECONECTANDO...');
      tentarDeNovo(10000);
    });

    await tiktok.connect();
    ultimoErro = '';
    console.log('✅ Conectado @'+TIKTOK_USER);
    avisar('LIVE CONECTADA @'+TIKTOK_USER);
  }catch(e){
    ultimoErro = String(e.message || e).split(process.env.SIGN_API_KEY || '\0').join('***').slice(0,200);
    avisar('NÃO CONECTOU - TENTANDO DE NOVO...');
    console.log('TikTok falhou (live off ou bloqueio), tentando de novo em 15s:', e.message);
    tentarDeNovo(15000);
  }
}

server.listen(PORT, ()=>{
  console.log('✅ Arena rodando na porta '+PORT);
  ligarTikTok();
});
