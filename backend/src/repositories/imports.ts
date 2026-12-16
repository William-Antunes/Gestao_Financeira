import type pg from 'pg';
import { normalizeDescription, suggestCategory } from '../categorize.js';
import type { ParsedTransaction } from '../ofx/parse.js';
import type { ImportResult } from '../types.js';

// Devolve a função que escolhe a categoria: regra salva, depois sugestão, depois nenhuma.
async function loadCategoryPicker(client: pg.PoolClient) {
  const rules = await client.query('SELECT description_key, category_id FROM category_rules');
  const categories = await client.query('SELECT id, name FROM categories');

  const byKey = new Map<string, number>(rules.rows.map((r) => [r.description_key, r.category_id]));
  const byName = new Map<string, number>(categories.rows.map((c) => [c.name, c.id]));

  return (description: string, amount: string): number | null => {
    const key = normalizeDescription(description);
    const suggested = suggestCategory(key, amount);
    return byKey.get(key) ?? (suggested ? byName.get(suggested) : undefined) ?? null;
  };
}

// Junta a tabela com ela mesma: cada importado novo com os manuais de mesmo valor, até 3 dias dele.
async function findPossibleDuplicates(
  client: pg.PoolClient,
  importedIds: number[],
): Promise<ImportResult['possibleDuplicates']> {
  const res = await client.query(
    `SELECT o.amount,
            m.id AS manual_id, m.date AS manual_date,
            m.description AS manual_description, m.category_id AS manual_category,
            o.id AS imported_id, o.date AS imported_date,
            o.description AS imported_description, o.category_id AS imported_category
     FROM transactions o
     JOIN transactions m ON m.amount = o.amount
                        AND m.date BETWEEN o.date - 3 AND o.date + 3
                        AND m.source = 'manual'
     WHERE o.id = ANY($1::int[])
     ORDER BY o.date, o.id, m.id`,
    [importedIds],
  );

  return res.rows.map((r) => ({
    manual: {
      id: r.manual_id, date: r.manual_date, amount: r.amount,
      description: r.manual_description, categoryId: r.manual_category, source: 'manual',
    },
    imported: {
      id: r.imported_id, date: r.imported_date, amount: r.amount,
      description: r.imported_description, categoryId: r.imported_category, source: 'ofx',
    },
  }));
}

export async function importTransactions(
  pool: pg.Pool,
  lines: ParsedTransaction[],
): Promise<ImportResult> {
  const seen = new Map<string, number>();
  const importedIds: number[] = [];
  let possibleDuplicates: ImportResult['possibleDuplicates'] = [];

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const pickCategory = await loadCategoryPicker(client);

    for (const line of lines) {
      const key = JSON.stringify([line.date, line.amount, line.memo]);
      const occurrence = (seen.get(key) ?? 0) + 1;
      seen.set(key, occurrence);

      const description = line.name || line.memo;
      const res = await client.query(
        `INSERT INTO transactions (date, amount, description, memo, fitid, occurrence, category_id, source)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'ofx')
         ON CONFLICT (date, amount, memo, occurrence) WHERE source = 'ofx' DO NOTHING
         RETURNING id`,
        [line.date, line.amount, description, line.memo, line.fitid, occurrence,
          pickCategory(description, line.amount)],
      );
      if (res.rows[0]) importedIds.push(res.rows[0].id);
    }

    possibleDuplicates = await findPossibleDuplicates(client, importedIds);
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }

  const imported = importedIds.length;
  return { imported, skipped: lines.length - imported, possibleDuplicates };
}
