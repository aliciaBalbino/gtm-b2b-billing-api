const { Pool } = require('pg');
const env = require('../config/env');

if (!env.databaseUrl) {
  console.warn('[db] AVISO: DATABASE_URL não configurada no .env');
}

const pool = new Pool({
  connectionString: env.databaseUrl,
  ssl: {
    rejectUnauthorized: false
  }
});

pool.on('error', (err) => {
  console.error('[db] Erro inesperado no pool do PostgreSQL:', err.message);
});

async function query(text, params = []) {
  return pool.query(text, params);
}

async function getClient() {
  return pool.connect();
}

module.exports = {
  pool,
  query,
  getClient
};