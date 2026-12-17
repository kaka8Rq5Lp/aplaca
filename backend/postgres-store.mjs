import pg from 'pg';

const { Pool } = pg;
const transactions = new WeakMap();
let pool;
let schemaReady;

function getPool() {
  if (!pool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) throw new Error('DATABASE_URL não está definida.');
    const ssl = process.env.DATABASE_SSL === 'false' || /@(localhost|127\.0\.0\.1)[:/]/.test(connectionString)
      ? undefined
      : { rejectUnauthorized: false };
    pool = new Pool({ connectionString, ssl, max: 5 });
  }
  return pool;
}

async function ensureSchema() {
  if (!schemaReady) {
    schemaReady = (async () => {
      const client = await getPool().connect();
      try {
        await client.query(`
          CREATE TABLE IF NOT EXISTS vende_state (
            id integer PRIMARY KEY CHECK (id = 1),
            payload jsonb NOT NULL DEFAULT '{}'::jsonb,
            updated_at timestamptz NOT NULL DEFAULT NOW()
          )
        `);
        await client.query(`INSERT INTO vende_state (id) VALUES (1) ON CONFLICT (id) DO NOTHING`);
      } finally {
        client.release();
      }
    })().catch((error) => {
      schemaReady = undefined;
      throw error;
    });
  }
  return schemaReady;
}

function normalizeStore(value = {}) {
  value.products ||= [];
  value.interests ||= [];
  value.opportunities ||= [];
  value.leads ||= [];
  value.users ||= [];
  value.sessions ||= [];
  value.passwordResets ||= [];
  value.imageRemovalRequests ||= [];
  value.settings ||= {};
  return value;
}

export async function readPostgresStore(lock = false) {
  await ensureSchema();
  const client = await getPool().connect();
  try {
    await client.query('BEGIN');
    if (lock) await client.query('SELECT pg_advisory_xact_lock($1::bigint)', ['741928410']);
    const result = await client.query(`SELECT payload FROM vende_state WHERE id = 1${lock ? ' FOR UPDATE' : ''}`);
    const store = normalizeStore(result.rows[0]?.payload || {});
    transactions.set(store, client);
    return store;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    client.release();
    throw error;
  }
}

export async function savePostgresStore(store) {
  const client = transactions.get(store);
  if (!client) throw new Error('A transação da base VENDE não está ativa.');
  await client.query(
    'UPDATE vende_state SET payload = $1::jsonb, updated_at = NOW() WHERE id = 1',
    [JSON.stringify(store)],
  );
}

export async function finishPostgresStore(store, success) {
  const client = store && transactions.get(store);
  if (!client) return;
  transactions.delete(store);
  try {
    await client.query(success ? 'COMMIT' : 'ROLLBACK');
  } finally {
    client.release();
  }
}
