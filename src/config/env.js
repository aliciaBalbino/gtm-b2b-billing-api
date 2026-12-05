require('dotenv').config();

const env = {
  port: Number(process.env.PORT) || 3000,
  nodeEnv: process.env.NODE_ENV || 'development',
  databaseUrl: process.env.DATABASE_URL || '',
  juntosefaz: {
    baseUrl: process.env.JUNTOSEFAZ_BASE_URL || 'https://www.juntosefaz.com.br/gateway/api/v1',
    apiKey: process.env.JUNTOSEFAZ_API_KEY || '',
    webhookSecret: process.env.JUNTOSEFAZ_WEBHOOK_SECRET || ''
  }
};

module.exports = env;