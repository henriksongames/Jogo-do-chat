# Jogatrix 3 - Balada

Versão ajustada para lives interativas do TikTok.

## O que mudou
- Removida a faixa inferior com instruções para pedir curtidas e presentes.
- Bonecos começam dançando e continuam com animação mesmo quando não há interação.
- Curtidas aumentam o ritmo e provocam variações de dança/pulos.
- Comentários animam o boneco do espectador e mudam sua coreografia.
- Presentes mantêm os efeitos especiais, holofotes, lasers e celebrações conforme o valor do presente.
- Nome do app atualizado para Jogatrix 3 - Balada.

## No Render
- Build: `npm install`
- Start: `node server.js`
- Variável de ambiente: `TIKTOK_USER` = usuário do TikTok sem @.
- Teste sem live: acrescente `/?demo=1` ao endereço.

## Publicar
Substitua os arquivos do projeto pelos arquivos desta versão e faça um novo deploy no Render. Mantenha a variável `TIKTOK_USER` já configurada.
