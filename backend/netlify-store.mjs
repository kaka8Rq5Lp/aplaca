import { getDatabase } from '@netlify/database';

const transactions = new WeakMap();
let pool;

function getPool() {
  if (!pool) pool = getDatabase().pool;
  return pool;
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

export async function readNetlifyStore(lock = false) {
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

export async function saveNetlifyStore(store) {
  const client = transactions.get(store);
  if (!client) throw new Error('A transação da base VENDE não está ativa.');
  await client.query(
    'UPDATE vende_state SET payload = $1::jsonb, updated_at = NOW() WHERE id = 1',
    [JSON.stringify(store)],
  );
}

export async function finishNetlifyStore(store, success) {
  const client = store && transactions.get(store);
  if (!client) return;
  transactions.delete(store);
  try {
    await client.query(success ? 'COMMIT' : 'ROLLBACK');
  } finally {
    client.release();
  }
}
