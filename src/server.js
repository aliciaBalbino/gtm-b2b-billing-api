const app = require('./app');
const env = require('./config/env');

app.listen(env.port, () => {
  console.log(`[server] Rodando em http://localhost:${env.port} (${env.nodeEnv})`);
});