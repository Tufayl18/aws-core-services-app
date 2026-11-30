const { Pool } = require('pg');
const { getDbCredentials } = require('../services/secrets');

let pool = null;

/**
 * Initializes and returns the PostgreSQL connection pool.
 * Fetches credentials from Secrets Manager during pool creation.
 */
async function getPool() {
  if (pool) {
    return pool;
  }

  if (!process.env.DB_HOST) {
    throw new Error('Environment variable DB_HOST is required but was not provided.');
  }

  const { username, password } = await getDbCredentials();

  pool = new Pool({
    host: process.env.DB_HOST,
    port: parseInt(process.env.DB_PORT || '5432', 10),
    database: process.env.DB_NAME || 'identitydb',
    user: username,
    password: password,
    ssl: {
      rejectUnauthorized: false, // Required for RDS SSL connection
    },
    max: 10, // Max clients in pool
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });

  pool.on('error', (err) => {
    console.error('Unexpected error on idle PostgreSQL client:', err);
  });

  return pool;
}

/**
 * Helper function to run a SQL query with parameter binding.
 */
async function query(text, params) {
  const p = await getPool();
  return p.query(text, params);
}

/**
 * Test DB connection helper on startup
 */
async function testConnection() {
  try {
    const res = await query('SELECT NOW()');
    console.log('Database connected successfully. Server time:', res.rows[0].now);
    return true;
  } catch (error) {
    console.error('Database connection test failed:', error.message);
    return false;
  }
}

module.exports = {
  getPool,
  query,
  testConnection,
};
