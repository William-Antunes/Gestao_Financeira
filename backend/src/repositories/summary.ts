import type pg from 'pg';
import type { Summary } from '../types.js';

export async function getSummary(pool: pg.Pool, month: string): Promise<Summary> {
  const firstDay = `${month}-01`;

  // CONSULTA 1: uma linha com as colunas income, expense e result (texto com 2 casas).
  const totals = await pool.query(
    `SELECT COALESCE(SUM(t.amount) FILTER (WHERE t.amount > 0), 0)::numeric(14,2) AS income,
            COALESCE(-SUM(t.amount) FILTER (WHERE t.amount < 0), 0)::numeric(14,2) AS expense,
            COALESCE(SUM(t.amount), 0)::numeric(14,2) AS result
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE t.date >= $1::date AND t.date < $1::date + interval '1 month'
       AND c.kind IS DISTINCT FROM 'transferencia'`,
    [firstDay],
  );

  // CONSULTA 2: uma linha por categoria de despesa, com "categoryId", name e total.
  const byCategory = await pool.query(
    `SELECT t.category_id AS "categoryId", COALESCE(c.name, 'Sem categoria') AS name,
            (-SUM(t.amount))::numeric(14,2) AS total
     FROM transactions t
     LEFT JOIN categories c ON c.id = t.category_id
     WHERE t.date >= $1::date AND t.date < $1::date + interval '1 month'
       AND c.kind IS DISTINCT FROM 'transferencia'
       AND t.amount < 0
     GROUP BY t.category_id, c.name
     ORDER BY SUM(t.amount), name`,
    [firstDay],
  );

  return { ...totals.rows[0], byCategory: byCategory.rows };
}
