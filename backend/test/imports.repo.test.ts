import { readFileSync } from 'node:fs';
import type pg from 'pg';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { parseOfx, type ParsedTransaction } from '../src/ofx/parse.js';
import { importTransactions } from '../src/repositories/imports.js';
import { freshDb } from './helpers.js';

let pool: pg.Pool;

beforeEach(async () => { pool = await freshDb(); });
afterEach(async () => { await pool.end(); });

const cafe: ParsedTransaction = {
  fitid: '1', date: '2026-11-15', amount: '-5.00', name: 'CAFE', memo: 'Compra no debito: "CAFE"',
};
const contar = async () => (await pool.query('SELECT count(*)::int AS n FROM transactions')).rows[0].n;
const fixture = () => parseOfx(readFileSync(new URL('./fixtures/extrato.ofx', import.meta.url)));

describe('importTransactions', () => {
  test('grava tudo do extrato, como ofx, com o NAME como descrição', async () => {
    const linhas = fixture();
    expect(await importTransactions(pool, linhas)).toEqual({ imported: linhas.length, skipped: 0, possibleDuplicates: [] });

    const { rows } = await pool.query(
      'SELECT date, amount, description, memo, fitid, source, occurrence, category_id FROM transactions ORDER BY id',
    );
    const padaria = await pool.query("SELECT id FROM categories WHERE name = 'Alimentação fora'");
    expect(rows).toHaveLength(linhas.length);
    expect(rows[0]).toEqual({
      date: linhas[0].date, amount: linhas[0].amount, description: linhas[0].name,
      memo: linhas[0].memo, fitid: linhas[0].fitid, source: 'ofx', occurrence: 1, category_id: padaria.rows[0].id,
    });
  });

  test('importar o mesmo arquivo de novo não duplica nada', async () => {
    const linhas = fixture();
    await importTransactions(pool, linhas);
    expect(await importTransactions(pool, linhas)).toEqual({ imported: 0, skipped: linhas.length, possibleDuplicates: [] });
    expect(await contar()).toBe(linhas.length);
  });

  test('duas linhas idênticas entram as duas; um arquivo com três acrescenta só uma', async () => {
    expect(await importTransactions(pool, [cafe, cafe])).toEqual({ imported: 2, skipped: 0, possibleDuplicates: [] });
    expect(await importTransactions(pool, [cafe, cafe, cafe])).toEqual({ imported: 1, skipped: 2, possibleDuplicates: [] });
    const { rows } = await pool.query('SELECT occurrence FROM transactions ORDER BY occurrence');
    expect(rows.map((r) => r.occurrence)).toEqual([1, 2, 3]);
  });

  test('um lançamento manual igual não impede a importação', async () => {
    await pool.query(
      "INSERT INTO transactions (date, amount, description, source) VALUES ('2026-11-15', -5, 'CAFE', 'manual')",
    );
    const resultado = await importTransactions(pool, [cafe]);
    expect(resultado).toMatchObject({ imported: 1, skipped: 0 });
    expect(resultado.possibleDuplicates).toHaveLength(1);
  });

  test('sem NAME, usa o MEMO como descrição', async () => {
    await importTransactions(pool, [{ ...cafe, name: '' }]);
    const { rows } = await pool.query('SELECT description FROM transactions');
    expect(rows[0].description).toBe(cafe.memo);
  });

  test('se uma linha falha no meio, nada é gravado', async () => {
    const grande = { ...cafe, amount: '99999999999.00' }; // não cabe em numeric(12,2)
    await expect(importTransactions(pool, [cafe, grande])).rejects.toMatchObject({ code: '22003' });
    expect(await contar()).toBe(0);
  });
});
