import type pg from 'pg';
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

  const res = await pool.query(sql, values);
  return res.rows[0] ?? null;
}

export async function deleteTransaction(pool: pg.Pool, id: number): Promise<boolean> {
  const res = await pool.query('DELETE FROM transactions WHERE id = $1', [id]);
  return res.rowCount === 1;
}
