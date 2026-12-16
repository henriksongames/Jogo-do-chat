// Configuração do servidor.
// Uso:  node server.js SEU_USUARIO      (sem o @)
//       node server.js --demo           (modo teste, sem TikTok)
// Ou use variáveis de ambiente: TIKTOK_USER, PORT, DEMO=1, EULER_API_KEY

const args = process.argv.slice(2);
const userArg = args.find((a) => !a.startsWith('--'));

module.exports = {
  tiktokUser: (process.env.TIKTOK_USER || userArg || '').replace(/^@/, ''),
  port: Number(process.env.PORT) || 3000,
  host: process.env.HOST || '127.0.0.1',
  demo: process.env.DEMO === '1' || args.includes('--demo'),
  // Opcional: chave da Euler Stream (https://www.eulerstream.com) caso a conexão
  // gratuita comece a falhar ou limitar.
  eulerApiKey: process.env.EULER_API_KEY || '',
};
