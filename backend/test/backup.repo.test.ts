import type pg from 'pg';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { exportData, restoreData, type Backup } from '../src/repositories/backup.js';
import { createCategory, listCategories, renameCategory } from '../src/repositories/categories.js';
import { createTransaction, updateTransaction } from '../src/repositories/transactions.js';
import { freshDb, seedUser } from './helpers.js';

let pool: pg.Pool;

beforeEach(async () => { pool = await freshDb(); });
afterEach(async () => { await pool.end(); });

// Dados com tudo que costuma quebrar uma restauração: categoria renomeada, categoria nova,
// lançamento do extrato, lançamento manual, regra e um buraco na numeração.
async function popular(): Promise<void> {
  const [mercado] = await listCategories(pool);
  await renameCategory(pool, mercado.id, 'Supermercado');
  const pets = await createCategory(pool, 'Pets', 'despesa');
  await pool.query(
    `INSERT INTO transactions (date, amount, description, memo, category_id, source, fitid, occurrence)
     VALUES ('2026-11-01', -12.34, 'PADARIA', 'Compra no debito', $1, 'ofx', 'abc', 1)`,
    [mercado.id],
  );
  const apagado = await createTransaction(pool, { date: '2026-11-02', amount: '-1.00', description: 'apagar', categoryId: null });
  const { id } = await createTransaction(pool, { date: '2026-11-03', amount: '-0.10', description: `ração 'boa'`, categoryId: null });
  await pool.query('DELETE FROM transactions WHERE id = $1', [apagado.id]);
  await updateTransaction(pool, id, { categoryId: pets.id });
}

// Apaga tudo e recria o banco vazio, como seria em uma máquina nova.
async function bancoNovo(): Promise<void> {
  await pool.end();
  pool = await freshDb();
}

const contar = async (tabela: string) => (await pool.query(`SELECT count(*)::int AS n FROM ${tabela}`)).rows[0].n;

describe('exportData', () => {
  test('traz a versão e as três tabelas, na ordem do id', async () => {
    await popular();
    const backup = await exportData(pool);
    expect(backup.version).toBe(1);
    expect(backup.categories).toHaveLength(12);
    expect(backup.transactions.map((t) => t.description)).toEqual(['PADARIA', `ração 'boa'`]);
    expect(backup.transactions[0]).toEqual({
      id: expect.any(Number), date: '2026-11-01', amount: '-12.34', description: 'PADARIA',
      memo: 'Compra no debito', category_id: expect.any(Number), source: 'ofx', fitid: 'abc', occurrence: 1,
    });
    expect(backup.category_rules).toEqual([{ description_key: `RACAO 'BOA'`, category_id: expect.any(Number) }]);
  });

  test('não leva usuário, senha nem sessão', async () => {
    await seedUser(pool);
    const texto = JSON.stringify(await exportData(pool));
    expect(texto).not.toMatch(/password|username|token|argon2/);
  });
});

describe('restoreData', () => {
  test('em um banco novo, exportar de novo dá exatamente o mesmo conteúdo', async () => {
    await popular();
    const original = await exportData(pool);
    await bancoNovo();
    await restoreData(pool, JSON.parse(JSON.stringify(original)));
    expect(await exportData(pool)).toEqual(original);
  });

  test('depois de restaurar, dá para criar lançamento e categoria novos', async () => {
    await popular();
    const original = await exportData(pool);
    await bancoNovo();
    await restoreData(pool, original);
    const t = await createTransaction(pool, { date: '2026-11-04', amount: '-2.00', description: 'novo', categoryId: null });
    const c = await createCategory(pool, 'Viagem', 'despesa');
    expect(t.id).toBeGreaterThan(Math.max(...original.transactions.map((x) => x.id)));
    expect(c.id).toBeGreaterThan(Math.max(...original.categories.map((x) => x.id)));
  });

  test('em um banco que já tem lançamentos, recusa e não altera nada', async () => {
    await popular();
    const antes = await exportData(pool);
    await expect(restoreData(pool, antes)).rejects.toThrow('já tem lançamentos');
    expect(await exportData(pool)).toEqual(antes);
  });

  test('se algo falha no meio, o banco fica como estava', async () => {
    await popular();
    const ruim = await exportData(pool);
    ruim.transactions[1].category_id = 999999;
    await bancoNovo();
    await expect(restoreData(pool, ruim)).rejects.toMatchObject({ code: '23503' });
    expect(await contar('transactions')).toBe(0);
    expect((await listCategories(pool))[0].name).toBe('Mercado');
    expect(await contar('categories')).toBe(11);
  });

  test('recusa um arquivo de versão desconhecida', async () => {
    const estranho = { version: 2, categories: [], transactions: [], category_rules: [] } as unknown as Backup;
    await expect(restoreData(pool, estranho)).rejects.toThrow('versão');
    expect(await contar('categories')).toBe(11);
  });
});
