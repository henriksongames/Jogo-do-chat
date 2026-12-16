# Arena Live

Jogo de arena para lives do TikTok. Cada espectador vira uma bolinha com a foto de perfil, e todos lutam ate sobrar um. A arena encolhe na segunda metade da rodada, e o vencedor ganha a coroa.

## Como jogar (espectadores)

| Acao na live | Efeito |
|---|---|
| Comentar | Investida (cooldown de 1,2s) |
| `!atacar` | Investida na direcao do inimigo mais proximo |
| `!fugir` | Foge do inimigo mais proximo |
| Likes | Cura leve |
| Seguir | +15 de vida |
| Compartilhar | Escudo de 4s |
| Rosa | +30 de vida |
| Qualquer presente | Cura, escudo, vida maxima maior e revive quem caiu |
| Presente de 50+ moedas | Onda de choque que empurra e fere quem esta perto |
| Presente de 500+ moedas | Tira 40% da vida de todos os outros |

## Instalar e rodar

Requer [Node.js 18+](https://nodejs.org).

```bash
npm install
node server.js SEU_USUARIO_TIKTOK     # sem o @, com a live ja ao vivo
```

Abra `http://localhost:3000` no navegador.

Para testar sem live: `http://localhost:3000/?demo=1`

## Colocar na live

1. No OBS (ou TikTok LIVE Studio), adicione uma fonte **Navegador / Browser** com a URL `http://localhost:3000`.
2. Use resolucao vertical **1080 x 1920**.
3. Mantenha o terminal com o `node server.js` aberto durante a live.

## Hospedar no Render

1. Suba o projeto para o GitHub.
2. No Render: **New > Web Service**, escolha o repositorio.
3. Configure:
   - Runtime: **Node**
   - Build Command: `npm install`
   - Start Command: `node server.js`
4. Em **Environment**, crie a variavel `TIKTOK_USER` com seu usuario do TikTok (sem o @).
5. Depois do deploy, use a URL `https://seu-app.onrender.com` como fonte Navegador no OBS / LIVE Studio (1080 x 1920).

O repositorio ja inclui `render.yaml`, entao tambem funciona por **New > Blueprint**.

Observacoes:
- O plano gratis do Render **dorme apos 15 min sem acesso**. Abra a URL uns minutos antes da live, ou use um plano pago para ficar sempre ligado.
- O TikTok as vezes bloqueia conexoes vindas de servidores na nuvem. Se o log do Render mostrar falha de conexao, tente de novo mais tarde, ou rode `node server.js SEU_USUARIO` no seu PC como alternativa.
- O jogo e o servidor usam a mesma URL, entao o WebSocket (`wss://`) funciona sem configuracao extra.

## Personalizar

Edite o bloco `CFG` no inicio de `public/game.js` (duracao da rodada, vida inicial, limite de jogadores). Cores ficam em `public/style.css`.

## Estrutura

```
server.js          conecta no TikTok e repassa eventos por WebSocket
public/index.html  pagina do jogo
public/style.css   visual
public/game.js     fisica, regras e desenho
```

## Aviso

Usa a biblioteca nao oficial `tiktok-live-connector`, que pode quebrar quando o TikTok muda algo. Se der erro de conexao, rode `npm update tiktok-live-connector`.
