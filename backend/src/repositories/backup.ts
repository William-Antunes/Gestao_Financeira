import type pg from 'pg';
import type { Category } from '../types.js';

export interface BackupTransaction {
  id: number;
  date: string;
  amount: string;
  description: string;
  memo: string | null;
  category_id: number | null;
  source: 'ofx' | 'manual';
  fitid: string | null;
  occurrence: number | null;
}

export interface Backup {
  version: 1;
  categories: Category[];
  transactions: BackupTransaction[];
  category_rules: { description_key: string; category_id: number }[];
}

export async function exportData(pool: pg.Pool): Promise<Backup> {
  const categories = await pool.query('SELECT id, name, kind FROM categories ORDER BY id');
  const transactions = await pool.query(
    `SELECT id, date, amount, description, memo, category_id, source, fitid, occurrence
     FROM transactions
     ORDER BY id`,
  );
  const rules = await pool.query(
    'SELECT description_key, category_id FROM category_rules ORDER BY description_key',
  );

  return {
    version: 1,
    categories: categories.rows,
    transactions: transactions.rows,
    category_rules: rules.rows,
  };
}

export async function restoreData(pool: pg.Pool, backup: Backup): Promise<void> {
  if (backup.version !== 1) throw new Error('Arquivo de backup de versão desconhecida');

  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const count = await client.query('SELECT count(*)::int AS n FROM transactions');
    if (count.rows[0].n > 0) {
      throw new Error('O banco já tem lançamentos: restaure apenas em um banco vazio');
    }

    await client.query('DELETE FROM category_rules');
    await client.query('DELETE FROM categories');

    for (const c of backup.categories) {
      await client.query(
        'INSERT INTO categories (id, name, kind) OVERRIDING SYSTEM VALUE VALUES ($1, $2, $3)',
        [c.id, c.name, c.kind],
      );
    }
    for (const t of backup.transactions) {
      await client.query(
        `INSERT INTO transactions (id, date, amount, description, memo, category_id, source, fitid, occurrence)
         OVERRIDING SYSTEM VALUE VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [t.id, t.date, t.amount, t.description, t.memo, t.category_id, t.source, t.fitid, t.occurrence],
      );
    }
    for (const r of backup.category_rules) {
      await client.query(
        'INSERT INTO category_rules (description_key, category_id) VALUES ($1, $2)',
        [r.description_key, r.category_id],
      );
    }

    // O contador de ids não viu os ids gravados acima: precisa ser acertado.
    for (const table of ['categories', 'transactions']) {
      await client.query(
        `SELECT setval(pg_get_serial_sequence('${table}', 'id'), COALESCE(MAX(id), 0) + 1, false) FROM ${table}`,
      );
    }

    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
