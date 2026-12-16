import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { buildApp } from '../src/app.js';
import { freshDb, loginAs, seedUser } from './helpers.js';

let pool: pg.Pool;
let app: FastifyInstance;
let cookie: string;

beforeEach(async () => {
  pool = await freshDb();
  await seedUser(pool);
  app = buildApp(pool);
  cookie = await loginAs(app);
});

afterEach(async () => {
  await app.close();
  await pool.end();
});

const listar = (c?: string) =>
  app.inject({ method: 'GET', url: '/api/categories', headers: c ? { cookie: c } : {} });
const criar = (payload: object) =>
  app.inject({ method: 'POST', url: '/api/categories', headers: { cookie }, payload });
const renomear = (id: number | string, payload: object) =>
  app.inject({ method: 'PATCH', url: `/api/categories/${id}`, headers: { cookie }, payload });

describe('GET /api/categories', () => {
  test('sem login dá 401', async () => {
    expect((await listar()).statusCode).toBe(401);
  });

  test('com login devolve as 11 categorias iniciais', async () => {
    const res = await listar(cookie);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toHaveLength(11);
    expect(res.json()[0]).toEqual({ id: expect.any(Number), name: 'Mercado', kind: 'despesa' });
  });
});

describe('POST /api/categories', () => {
  test('cria e responde 201 com a categoria nova', async () => {
    const res = await criar({ name: 'Pets', kind: 'despesa' });
    expect(res.statusCode).toBe(201);
    expect(res.json()).toEqual({ id: expect.any(Number), name: 'Pets', kind: 'despesa' });
    expect((await listar(cookie)).json()).toHaveLength(12);
  });

  test('nome repetido dá 409', async () => {
    const res = await criar({ name: 'Mercado', kind: 'despesa' });
    expect(res.statusCode).toBe(409);
    expect(res.json()).toEqual({ error: 'Já existe uma categoria com esse nome' });
  });

  test('sem nome, nome vazio, sem tipo ou tipo inválido dão 400', async () => {
    expect((await criar({ kind: 'despesa' })).statusCode).toBe(400);
    expect((await criar({ name: '', kind: 'despesa' })).statusCode).toBe(400);
    expect((await criar({ name: 'Pets' })).statusCode).toBe(400);
    expect((await criar({ name: 'Pets', kind: 'outro' })).statusCode).toBe(400);
  });

  test('sem login dá 401', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/categories', payload: { name: 'Pets', kind: 'despesa' } });
    expect(res.statusCode).toBe(401);
  });
});

describe('PATCH /api/categories/:id', () => {
  const primeiroId = async () => (await listar(cookie)).json()[0].id as number;

  test('renomeia e devolve a categoria atualizada', async () => {
    const id = await primeiroId();
    const res = await renomear(id, { name: 'Supermercado' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ id, name: 'Supermercado', kind: 'despesa' });
  });

  test('id que não existe dá 404', async () => {
    const res = await renomear(999999, { name: 'Qualquer' });
    expect(res.statusCode).toBe(404);
    expect(res.json()).toEqual({ error: 'Categoria não encontrada' });
  });

  test('nome que já existe dá 409', async () => {
    const res = await renomear(await primeiroId(), { name: 'Saúde' });
    expect(res.statusCode).toBe(409);
  });

  test('id que não é número, ou corpo sem nome, dão 400', async () => {
    expect((await renomear('abc', { name: 'X' })).statusCode).toBe(400);
    expect((await renomear(await primeiroId(), {})).statusCode).toBe(400);
    expect((await renomear(await primeiroId(), { name: '' })).statusCode).toBe(400);
  });

  test('sem login dá 401', async () => {
    const res = await app.inject({ method: 'PATCH', url: '/api/categories/1', payload: { name: 'X' } });
    expect(res.statusCode).toBe(401);
  });
});
