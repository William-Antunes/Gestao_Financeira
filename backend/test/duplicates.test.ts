import type pg from 'pg';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { ParsedTransaction } from '../src/ofx/parse.js';
import { importTransactions } from '../src/repositories/imports.js';
import { createTransaction } from '../src/repositories/transactions.js';
import { freshDb } from './helpers.js';

let pool: pg.Pool;

beforeEach(async () => { pool = await freshDb(); });
afterEach(async () => { await pool.end(); });

const linha = (date = '2026-11-15', amount = '-12.50'): ParsedTransaction => ({
  fitid: '1', date, amount, name: 'PADARIA', memo: 'Compra no debito',
});
const manual = (date: string, amount = '-12.50') =>
  createTransaction(pool, { date, amount, description: 'pão', categoryId: null });
const pares = async (lines = [linha()]) => (await importTransactions(pool, lines)).possibleDuplicates;

describe('possíveis duplicatas', () => {
  test('devolve o par completo: o manual e o importado', async () => {
    const anotado = await manual('2026-11-14');
    const [par, ...resto] = await pares();
    expect(resto).toEqual([]);
    expect(par.manual).toEqual(anotado);
    expect(par.imported).toEqual({
      id: expect.any(Number), date: '2026-11-15', amount: '-12.50', description: 'PADARIA',
      categoryId: expect.any(Number), source: 'ofx',
    });
  });

  test.each([
    ['2026-11-12', 1], ['2026-11-18', 1], ['2026-11-11', 0], ['2026-11-19', 0],
  ])('manual em %s: %i par (até 3 dias, para os dois lados)', async (dia, esperado) => {
    await manual(dia);
    expect(await pares()).toHaveLength(esperado);
  });

  test('valor diferente, ou de sinal contrário, não é duplicata', async () => {
    await manual('2026-11-15', '-12.51');
    await manual('2026-11-15', '12.50');
    expect(await pares()).toEqual([]);
  });

  test('um lançamento de outro extrato não conta como manual', async () => {
    await importTransactions(pool, [linha('2026-11-14')]);
    expect(await pares()).toEqual([]);
  });

  test('reimportar não repete o aviso', async () => {
    await manual('2026-11-15');
    expect(await pares()).toHaveLength(1);
    expect(await pares()).toEqual([]);
  });

  test('um manual aparece em um par para cada importado parecido', async () => {
    await manual('2026-11-15');
    expect(await pares([linha(), linha()])).toHaveLength(2);
  });
});
