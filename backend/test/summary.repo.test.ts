import type pg from 'pg';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { getSummary } from '../src/repositories/summary.js';
import { freshDb } from './helpers.js';

let pool: pg.Pool;

beforeEach(async () => { pool = await freshDb(); });
afterEach(async () => { await pool.end(); });

const idDe = async (nome: string): Promise<number> =>
  (await pool.query('SELECT id FROM categories WHERE name = $1', [nome])).rows[0].id;

async function lancar(amount: string, categoria: string | null = null, date = '2026-11-15') {
  await pool.query(
    `INSERT INTO transactions (date, amount, description, category_id, source)
     VALUES ($1, $2, 'x', $3, 'manual')`,
    [date, amount, categoria ? await idDe(categoria) : null],
  );
}
const resumo = () => getSummary(pool, '2026-11');

describe('totais do mês', () => {
  test('soma receitas e despesas, com a despesa positiva', async () => {
    await lancar('3500.00', 'Salário');
    await lancar('-2000.00', 'Contas');
    await lancar('-680.00', 'Mercado');
    expect(await resumo()).toMatchObject({ income: '3500.00', expense: '2680.00', result: '820.00' });
  });

  test('transferência não entra em nada', async () => {
    await lancar('-500.00', 'Transferência/Investimento');
    await lancar('200.00', 'Transferência/Investimento');
    expect(await resumo()).toEqual({ income: '0.00', expense: '0.00', result: '0.00', byCategory: [] });
  });

  test('lançamento sem categoria entra nos totais', async () => {
    await lancar('100.00');
    await lancar('-30.00');
    expect(await resumo()).toMatchObject({ income: '100.00', expense: '30.00', result: '70.00' });
  });

  test('centavos somam sem erro de arredondamento', async () => {
    await lancar('0.10');
    await lancar('0.20');
    expect((await resumo()).income).toBe('0.30');
  });

  test('resultado negativo quando se gasta mais do que entra', async () => {
    await lancar('-10.00');
    expect((await resumo()).result).toBe('-10.00');
  });

  test('mês vazio dá zeros e lista vazia', async () => {
    await lancar('-10.00', null, '2026-10-31');
    await lancar('-10.00', null, '2026-12-01');
    expect(await resumo()).toEqual({ income: '0.00', expense: '0.00', result: '0.00', byCategory: [] });
  });

  test('o primeiro e o último dia do mês entram', async () => {
    await lancar('-1.00', null, '2026-11-01');
    await lancar('-2.00', null, '2026-11-30');
    expect((await resumo()).expense).toBe('3.00');
  });
});

describe('byCategory', () => {
  test('soma por categoria, da maior despesa para a menor', async () => {
    await lancar('-50.00', 'Lazer');
    await lancar('-100.00', 'Mercado');
    await lancar('-80.00', 'Mercado');
    await lancar('-70.00');
    expect((await resumo()).byCategory).toEqual([
      { categoryId: await idDe('Mercado'), name: 'Mercado', total: '180.00' },
      { categoryId: null, name: 'Sem categoria', total: '70.00' },
      { categoryId: await idDe('Lazer'), name: 'Lazer', total: '50.00' },
    ]);
  });

  test('só tem despesas: receitas ficam de fora', async () => {
    await lancar('3500.00', 'Salário');
    await lancar('15.00', 'Mercado');
    await lancar('-20.00', 'Mercado');
    expect((await resumo()).byCategory).toEqual([
      { categoryId: await idDe('Mercado'), name: 'Mercado', total: '20.00' },
    ]);
  });
});
