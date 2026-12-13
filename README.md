# Balada do Jogatrix (TikTok LIVE)

Arquivos: index.html, server.js, package.json, README.md

## Como atualizar
1. No GitHub, abra cada arquivo, toque no lápis, cole o conteúdo novo e salve (Commit).
2. No Render: Manual Deploy > Deploy latest commit.
3. Abra o endereço do Render e toque na tela uma vez (tela cheia).

## Variável no Render
TIKTOK_USER = seu usuário do TikTok, sem @ (Environment).

## O que aparece
Só a balada e os bonecos com o nome em cima. Nenhum painel ou texto na tela.

## Danças
- Todos dançam sempre, cada um com um estilo base.
- Curtida: pulão, disco ou robô (muda a cada curtida).
- Novo seguidor: giro com corações.
- Presente: mortal, estrela, break, moonwalk ou helicóptero (depende do presente). Presente grande faz todo mundo dançar junto.

## Voz do DJ
O DJ fala o nome de quem chega ("Seja bem-vindo, fulano!") e agradece curtidas, seguidores e presentes. Usa a voz do celular em português. A voz só liga depois do primeiro toque na tela. Para desligar, coloque ?voz=0 no final do endereço. O jogo procura uma voz masculina em português; se não houver, usa a que tiver com tom mais grave. Para escolher uma voz pelo nome: ?voice=felipe. Para mudar o tom: ?tom=0.6 (de 0.1 a 2).

## DJ agitando a festa
De tempos em tempos o DJ grita coisas como "Agita, agita!", "Mão pra cima!" e "Bora, bora, bora!", levanta os dois braços e dá energia para todos os bonecos. De vez em quando toca uma buzina de balada. Para desligar só essas falas: ?agito=0.

## Como entrar na pista
Regra de entrada: o espectador só ganha boneco ao mandar qualquer presente. Curtir, seguir, comentar ou só entrar na live não cria boneco. Para liberar por comentário: ?palavras=eu,oi. Para todo mundo entrar sozinho: ?modo=livre.

## Quem aparece
Se o TikTok informa mais espectadores do que o jogo conseguiu identificar, aparecem bonecos "visitante" para completar a conta. Quando a pessoa curte, comenta ou segue, ela ganha o boneco com o nome e um visitante some.

Só quem está na live naquele momento. O servidor lê a quantidade de espectadores que o TikTok informa; quando ela cai, somem os bonecos de quem está há mais tempo sem fazer nada. Quando a live termina, todos somem. O TikTok não avisa quem saiu, então a escolha é pelo mais parado. Sem a contagem, some quem ficar 10 minutos sem curtir, comentar ou entrar de novo (mude com ?ttl=minutos no endereço).

Quem entra, comenta, curte, segue, compartilha ou manda presente ganha um boneco. A pista comporta 56 bonecos; se encher, quem entra só pela lista de espectadores não tira ninguém.

## Conferir a ligação
Abra o endereço do jogo com ?debug=1 no final para ver o texto de status da conexão. Também dá para abrir /status.

## Se não conectar
1. A live precisa estar no ar. O jogo tenta de novo sozinho a cada 20 segundos.
2. No Render, em Environment, TIKTOK_USER pode ser o usuário, o @usuario ou o link da live.
3. Abra /status: o campo estado diz "aguardando a live ligar", "erro ao conectar" ou "conectado", e erro mostra o motivo.
4. Opcional: se o erro falar de limite ou assinatura, crie uma chave grátis em eulerstream.com e coloque em Environment com o nome SIGN_API_KEY.

## Chave grátis (resolve o erro de limite)
Se o /status mostrar "rate_limit_account_day" ou "limite diario atingido":
1. Entre em eulerstream.com, crie uma conta grátis e uma chave de API (API key).
2. No Render, em Environment, crie SIGN_API_KEY e cole a chave. Salve; o Render reinicia sozinho.
O jogo espera mais tempo entre as tentativas quando a live está desligada, para não gastar o limite.

## Visual (v14)
Balada inspirada em simuladores de night club: pista de LED vermelha em quadrados que pulsa no ritmo, chão preto brilhante, globo de espelhos grande com reflexos de luz, anéis de neon no teto, parede vermelha, câmera alta em 3/4 e bonecos com proporção mais humana (ternos, vestidos, shorts, cabelos variados). Se o celular ficar pesado, avise para reduzir os efeitos.

## Personagem realista (opcional)
Crie a pasta `modelos` no GitHub e coloque nela os personagens animados (`22block_dancing_rapper_girl.glb`, `rida_sidi_ben_ali_house_dancing.glb`, `susan.glb`, `chicago_dancing.glb` ou `pessoa.glb`) e opcionalmente o equipamento `pioneer_dj.glb` (ou `Pioneer DJ System by Tipatat Chennavasin - 2cMmIwTHoc-.glb`). O jogo distribui automaticamente os modelos diferentes entre os espectadores. Sem o arquivo, continua com os bonecos atuais. Com `?debug=1` aparece a lista de animações encontradas.

## Estilo GTA (v14)
O visual padrão agora é pixelado, com texturas originais de baixa resolução, bandanas e correntes. Para voltar ao visual limpo, use `?estilo=limpo` no fim do endereço.
