import type pg from 'pg';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { ParsedTransaction } from '../src/ofx/parse.js';
import { importTransactions } from '../src/repositories/imports.js';
import { createTransaction, listByMonth, updateTransaction } from '../src/repositories/transactions.js';
import { freshDb } from './helpers.js';

let pool: pg.Pool;

beforeEach(async () => { pool = await freshDb(); });
afterEach(async () => { await pool.end(); });

const linha = (name: string, amount = '-10.00', date = '2026-11-15'): ParsedTransaction => ({
  fitid: '1', date, amount, name, memo: name,
});
const idDe = async (nome: string): Promise<number> =>
  (await pool.query('SELECT id FROM categories WHERE name = $1', [nome])).rows[0].id;
const categoriaDe = async (descricao: string) =>
  (await listByMonth(pool, '2026-11')).find((t) => t.description === descricao)!.categoryId;
const salvarRegra = (chave: string, categoria: number) =>
  pool.query('INSERT INTO category_rules (description_key, category_id) VALUES ($1, $2)', [chave, categoria]);
const regras = async () =>
  (await pool.query('SELECT description_key, category_id FROM category_rules')).rows;

describe('categoria na importação', () => {
  test('sem regra, usa a sugestão por palavra; sem as duas, fica sem categoria', async () => {
    await importTransactions(pool, [linha('Padaria São João'), linha('Fulano de Tal')]);
    expect(await categoriaDe('Padaria São João')).toBe(await idDe('Alimentação fora'));
    expect(await categoriaDe('Fulano de Tal')).toBeNull();
  });

  test('a regra salva vence a sugestão, mesmo com acento e caixa diferentes', async () => {
    const lazer = await idDe('Lazer');
    await salvarRegra('PADARIA SAO JOAO', lazer);
    await importTransactions(pool, [linha('Padaria  São João')]);
    expect(await categoriaDe('Padaria  São João')).toBe(lazer);
  });

  test('se a categoria sugerida foi renomeada, fica sem categoria', async () => {
    await pool.query("UPDATE categories SET name = 'Comer fora' WHERE name = 'Alimentação fora'");
    await importTransactions(pool, [linha('Padaria')]);
    expect(await categoriaDe('Padaria')).toBeNull();
  });
});

describe('aprender com a correção', () => {
  const novo = (description: string, categoryId: number | null = null) =>
    createTransaction(pool, { date: '2026-11-15', amount: '-10.00', description, categoryId });

  test('trocar a categoria salva a regra pela descrição padronizada', async () => {
    const { id } = await novo('Fulano de Tal');
    const contas = await idDe('Contas');
    await updateTransaction(pool, id, { categoryId: contas });
    expect(await regras()).toEqual([{ description_key: 'FULANO DE TAL', category_id: contas }]);
  });

  test('trocar de novo atualiza a mesma regra', async () => {
    const { id } = await novo('Fulano');
    await updateTransaction(pool, id, { categoryId: await idDe('Contas') });
    const lazer = await idDe('Lazer');
    await updateTransaction(pool, id, { categoryId: lazer });
    expect(await regras()).toEqual([{ description_key: 'FULANO', category_id: lazer }]);
  });

  test('aplica aos de mesma descrição ainda sem categoria, e só a eles', async () => {
    const mercado = await idDe('Mercado');
    const { id } = await novo('Zé da Feira');
    await novo('ze da  feira');
    await novo('Zé da Feira Ltda');
    await novo('ZE DA FEIRA', mercado);
    const lazer = await idDe('Lazer');

    await updateTransaction(pool, id, { categoryId: lazer });

    expect(await categoriaDe('ze da  feira')).toBe(lazer);
    expect(await categoriaDe('Zé da Feira Ltda')).toBeNull();
    expect(await categoriaDe('ZE DA FEIRA')).toBe(mercado);
  });

  test('tirar a categoria, ou mudar outro campo, não cria regra', async () => {
    const { id } = await novo('Fulano', await idDe('Contas'));
    await updateTransaction(pool, id, { categoryId: null });
    await updateTransaction(pool, id, { description: 'Outro' });
    expect(await regras()).toEqual([]);
  });

  test('categoria inexistente não grava nada', async () => {
    const { id } = await novo('Fulano');
    await expect(updateTransaction(pool, id, { categoryId: 999999 })).rejects.toMatchObject({ code: '23503' });
    expect(await regras()).toEqual([]);
  });
});
