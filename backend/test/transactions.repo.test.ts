import type pg from 'pg';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
  createTransaction, deleteTransaction, listByMonth, updateTransaction,
} from '../src/repositories/transactions.js';
import { freshDb } from './helpers.js';

let pool: pg.Pool;

beforeEach(async () => { pool = await freshDb(); });
afterEach(async () => { await pool.end(); });

const base = { date: '2026-11-15', amount: '-12.34', description: 'Padaria', categoryId: null };
const criar = (mudancas: object = {}) => createTransaction(pool, { ...base, ...mudancas });

describe('createTransaction', () => {
  test('devolve o lançamento completo, como manual, com valor e data em texto', async () => {
    expect(await criar()).toEqual({ id: expect.any(Number), ...base, source: 'manual' });
  });

  test('grava a descrição literalmente, mesmo com aspas e SQL dentro', async () => {
    const description = `x'; DROP TABLE transactions; --`;
    expect((await criar({ description })).description).toBe(description);
    expect(await listByMonth(pool, '2026-11')).toHaveLength(1);
  });

  test('o banco recusa valor zero (23514) e categoria inexistente (23503)', async () => {
    await expect(criar({ amount: '0' })).rejects.toMatchObject({ code: '23514' });
    await expect(criar({ categoryId: 999999 })).rejects.toMatchObject({ code: '23503' });
  });
});

describe('listByMonth', () => {
  test('o dia 1 entra no próprio mês e não no anterior', async () => {
    await criar({ date: '2026-11-01' });
    expect(await listByMonth(pool, '2026-11')).toHaveLength(1);
    expect(await listByMonth(pool, '2026-10')).toEqual([]);
  });

  test('o último dia do mês não vaza para o mês seguinte', async () => {
    await criar({ date: '2026-11-30' });
    expect(await listByMonth(pool, '2026-11')).toHaveLength(1);
    expect(await listByMonth(pool, '2026-12')).toEqual([]);
  });

  test('traz os mais recentes primeiro; no mesmo dia, o criado por último', async () => {
    await criar({ date: '2026-11-10', description: 'a' });
    await criar({ date: '2026-11-20', description: 'b' });
    await criar({ date: '2026-11-10', description: 'c' });
    const nomes = (await listByMonth(pool, '2026-11')).map((t) => t.description);
    expect(nomes).toEqual(['b', 'c', 'a']);
  });
});

describe('updateTransaction', () => {
  test('muda só os campos enviados', async () => {
    const { id } = await criar();
    const novo = await updateTransaction(pool, id, { description: 'Mercado', amount: '-20.00' });
    expect(novo).toEqual({ ...base, id, description: 'Mercado', amount: '-20.00', source: 'manual' });
  });

  test('define e depois remove a categoria', async () => {
    const { id } = await criar();
    const { rows } = await pool.query('SELECT id FROM categories ORDER BY id LIMIT 1');
    expect((await updateTransaction(pool, id, { categoryId: rows[0].id }))?.categoryId).toBe(rows[0].id);
    expect((await updateTransaction(pool, id, { categoryId: null }))?.categoryId).toBeNull();
  });

  test('sem nenhum campo, devolve o lançamento como está', async () => {
    const criado = await criar();
    expect(await updateTransaction(pool, criado.id, {})).toEqual(criado);
  });

  test('id que não existe devolve null', async () => {
    expect(await updateTransaction(pool, 999999, { description: 'x' })).toBeNull();
    expect(await updateTransaction(pool, 999999, {})).toBeNull();
  });
});

describe('deleteTransaction', () => {
  test('apaga só o lançamento pedido e diz se apagou', async () => {
    const { id } = await criar();
    await criar();
    expect(await deleteTransaction(pool, id)).toBe(true);
    expect(await listByMonth(pool, '2026-11')).toHaveLength(1);
    expect(await deleteTransaction(pool, id)).toBe(false);
  });
});
