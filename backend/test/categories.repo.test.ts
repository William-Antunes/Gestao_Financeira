import type pg from 'pg';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { createCategory, listCategories, renameCategory } from '../src/repositories/categories.js';
import { freshDb } from './helpers.js';

let pool: pg.Pool;

beforeEach(async () => {
  pool = await freshDb();
});

afterEach(async () => {
  await pool.end();
});

describe('listCategories', () => {
  test('devolve as 11 categorias iniciais, na ordem do id', async () => {
    const lista = await listCategories(pool);
    expect(lista).toHaveLength(11);
    expect(lista[0]).toEqual({ id: expect.any(Number), name: 'Mercado', kind: 'despesa' });
    const ids = lista.map((c) => c.id);
    expect(ids).toEqual([...ids].sort((a, b) => a - b));
  });
});

describe('createCategory', () => {
  test('cria e devolve a categoria com o id novo', async () => {
    const nova = await createCategory(pool, 'Pets', 'despesa');
    expect(nova).toEqual({ id: expect.any(Number), name: 'Pets', kind: 'despesa' });
    expect(await listCategories(pool)).toHaveLength(12);
  });

  test('nome repetido dá erro 23505 do banco', async () => {
    await expect(createCategory(pool, 'Mercado', 'despesa')).rejects.toMatchObject({ code: '23505' });
  });

  test('tipo inválido dá erro 23514 do banco', async () => {
    await expect(createCategory(pool, 'Estranha', 'outro' as never)).rejects.toMatchObject({ code: '23514' });
  });

  test('grava o nome literalmente, mesmo com aspas e SQL dentro', async () => {
    const nome = `x'; DROP TABLE categories; --`;
    const nova = await createCategory(pool, nome, 'despesa');
    expect(nova.name).toBe(nome);
    expect(await listCategories(pool)).toHaveLength(12);
  });
});

describe('renameCategory', () => {
  test('renomeia e devolve a categoria atualizada, sem mudar o tipo', async () => {
    const [primeira] = await listCategories(pool);
    const nova = await renameCategory(pool, primeira.id, 'Supermercado');
    expect(nova).toEqual({ id: primeira.id, name: 'Supermercado', kind: 'despesa' });
  });

  test('id que não existe devolve null', async () => {
    expect(await renameCategory(pool, 999999, 'Qualquer')).toBeNull();
  });

  test('renomear para um nome que já existe dá erro 23505', async () => {
    const [primeira, segunda] = await listCategories(pool);
    await expect(renameCategory(pool, primeira.id, segunda.name)).rejects.toMatchObject({ code: '23505' });
  });
});
