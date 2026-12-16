import type pg from 'pg';
import { normalizeDescription } from '../categorize.js';
import type { Transaction } from '../types.js';

export type NewTransaction = Pick<Transaction, 'date' | 'amount' | 'description' | 'categoryId'>;

const COLUMNS = 'id, date, amount, description, category_id AS "categoryId", source';

const EDITABLE = {
  date: 'date',
  amount: 'amount',
  description: 'description',
  categoryId: 'category_id',
} as const;

export async function listByMonth(pool: pg.Pool, month: string): Promise<Transaction[]> {
  const res = await pool.query(
    `SELECT ${COLUMNS} FROM transactions
     WHERE date >= $1::date AND date < $1::date + interval '1 month'
     ORDER BY date DESC, id DESC`,
    [`${month}-01`],
  );
  return res.rows;
}

export async function createTransaction(pool: pg.Pool, data: NewTransaction): Promise<Transaction> {
  const res = await pool.query(
    `INSERT INTO transactions (date, amount, description, category_id, source)
     VALUES ($1, $2, $3, $4, 'manual')
     RETURNING ${COLUMNS}`,
    [data.date, data.amount, data.description, data.categoryId],
  );
  return res.rows[0];
}

// Guarda a escolha para descrições iguais e a aplica aos que ainda estão sem categoria.
async function learnRule(client: pg.PoolClient, description: string, categoryId: number): Promise<void> {
  const key = normalizeDescription(description);
  await client.query(
    `INSERT INTO category_rules (description_key, category_id) VALUES ($1, $2)
     ON CONFLICT (description_key) DO UPDATE SET category_id = EXCLUDED.category_id`,
    [key, categoryId],
  );

  // A padronização é feita no TypeScript, então a comparação também.
  const pending = await client.query('SELECT id, description FROM transactions WHERE category_id IS NULL');
  const ids = pending.rows.filter((t) => normalizeDescription(t.description) === key).map((t) => t.id);
  await client.query('UPDATE transactions SET category_id = $1 WHERE id = ANY($2::int[])', [categoryId, ids]);
}

export async function updateTransaction(
  pool: pg.Pool,
  id: number,
  changes: Partial<NewTransaction>,
): Promise<Transaction | null> {
  const sets: string[] = [];
  const values: unknown[] = [];

  for (const field of Object.keys(EDITABLE) as (keyof typeof EDITABLE)[]) {
    if (changes[field] === undefined) continue;
    values.push(changes[field]);
    sets.push(`${EDITABLE[field]} = $${values.length}`);
  }

  values.push(id);
  const where = `WHERE id = $${values.length}`;
  const sql = sets.length
    ? `UPDATE transactions SET ${sets.join(', ')} ${where} RETURNING ${COLUMNS}`
    : `SELECT ${COLUMNS} FROM transactions ${where}`;

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const res = await client.query(sql, values);
    const updated: Transaction | null = res.rows[0] ?? null;
    if (updated && typeof changes.categoryId === 'number') {
      await learnRule(client, updated.description, changes.categoryId);
    }
    await client.query('COMMIT');
    return updated;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function deleteTransaction(pool: pg.Pool, id: number): Promise<boolean> {
  const res = await pool.query('DELETE FROM transactions WHERE id = $1', [id]);
  return res.rowCount === 1;
}
