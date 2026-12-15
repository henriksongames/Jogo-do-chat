# Briga de Rua (abre em /briga)

Jogo de duelos: lutador contra lutador, quem perde volta pro fim da fila, quem ganha segue lutando.

## Como atualizar (pelo celular)
1. No GitHub, envie estes arquivos na raiz do repositório (substitua): `briga.html`, `server.js`, `package.json`.
2. O Render atualiza sozinho. Depois abra: `https://SEU-SITE.onrender.com/briga`
3. Chave `SIGN_API_KEY` continua só no Render (Environment). Nunca no GitHub.

## Regras
- Rosa: cria um lutador (o nome de quem mandou). Outros presentes criam e/ou sobem o nível dele.
- Nível maior = mais vida, golpes mais fortes e golpes novos (chute, giratório, fúria, meteoro).
- Curtir: enche a barra de TORCIDA do lutador do lado do espectador; cheia = golpe especial.
- Comentar "1" ou "2": escolhe o lado. Qualquer comentário também enche a torcida.
- Sem textos de instrução na tela (só nomes, vida, nível, ranking e avisos de luta).
- Seguir: cura quem está perdendo.
- Sem lutador na fila, entra um valentão da rua (NPC).
- Teste: `/briga?demo=1`. Sem som: `?som=0`.
