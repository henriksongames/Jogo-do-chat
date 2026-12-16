# Arena Live Survival — versão 2

Jogo de sobrevivência para usar como overlay em lives. Os presentes concedem poderes defensivos/de sobrevivência; vence o último participante vivo.

## Poderes implementados
- 🌹 Rosa: escudo temporário que reduz dano.
- 🍩 Donut: recupera vida.
- 🚀 Foguete: energia, reduz dano recebido por algumas rodadas.
- 💎 Presente premium/diamante: mega poder, cura + escudos + vida extra.
- 👑 Coroa/universo: vida extra.
- Participantes entram por evento `join` ou `follow`.
- Likes em lote podem conceder energia.

O mapeamento de presentes por nome é um exemplo inicial. Ajuste `kindFromGift()` em `public/index.html` para os nomes exatos dos presentes enviados pelo seu conector.

## Rodar localmente
Requer Node.js 18+:
```bash
npm install
npm start
```
Abra `http://localhost:3000`.

## GitHub + Render
1. Extraia o ZIP e envie os arquivos para um repositório GitHub.
2. No Render: **New > Blueprint**, conecte o repositório e confirme o `render.yaml`.
3. O Render cria `EVENT_TOKEN` automaticamente.
4. Use a URL `.onrender.com` como Browser Source no OBS/TikTok LIVE Studio, idealmente em 1080×1920.

## Integração de eventos da LIVE
O servidor não captura TikTok LIVE diretamente. Configure um conector que encaminhe os eventos para:
`POST https://SUA-ARENA.onrender.com/api/event`

Cabeçalho:
`x-event-token: VALOR_DO_EVENT_TOKEN`

Exemplo:
```bash
curl -X POST https://SUA-ARENA.onrender.com/api/event \
  -H "Content-Type: application/json" \
  -H "x-event-token: SEU_TOKEN" \
  -d '{"type":"gift","username":"@pessoa","giftName":"Rose","coins":1,"count":1}'
```

Tipos: `gift`, `join`, `follow`, `like`, `share`.
O conector precisa suportar os eventos da live e enviar nome do usuário, nome do presente e moedas quando disponíveis. Não coloque credenciais TikTok no código. Proteja o token e não o publique.

## Regras da rodada
- Rodada de 3 minutos.
- Jogadores começam com 100 HP.
- A arena vai ficando perigosa e causa dano aos participantes.
- Dano pode ser reduzido por escudo/energia.
- Vida extra permite retornar uma vez com 45 HP.
- Último participante vivo vence; se o tempo acabar, a lógica atual encerra quando restar apenas um sobrevivente.
