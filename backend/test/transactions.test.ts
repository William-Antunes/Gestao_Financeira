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

const base = { date: '2026-11-15', amount: '-12.34', description: 'Padaria', categoryId: null };
const listar = (query = '?month=2026-11') =>
  app.inject({ method: 'GET', url: `/api/transactions${query}`, headers: { cookie } });
const criar = (mudancas: object = {}) =>
  app.inject({ method: 'POST', url: '/api/transactions', headers: { cookie }, payload: { ...base, ...mudancas } });
const editar = (id: number | string, payload: object) =>
  app.inject({ method: 'PATCH', url: `/api/transactions/${id}`, headers: { cookie }, payload });
const apagar = (id: number | string) =>
  app.inject({ method: 'DELETE', url: `/api/transactions/${id}`, headers: { cookie } });

test('sem login, todas as rotas dão 401', async () => {
  for (const [method, url] of [
    ['GET', '/api/transactions?month=2026-11'],
    ['POST', '/api/transactions'],
    ['PATCH', '/api/transactions/1'],
    ['DELETE', '/api/transactions/1'],
  ] as const) {
    const res = await app.inject({ method, url, payload: method === 'POST' || method === 'PATCH' ? base : undefined });
    expect(res.statusCode, `${method} ${url}`).toBe(401);
  }
});

describe('GET /api/transactions', () => {
  test('devolve os lançamentos do mês pedido', async () => {
    await criar({ date: '2026-11-01' });
    expect((await listar()).json()).toHaveLength(1);
    expect((await listar('?month=2026-10')).json()).toEqual([]);
  });

  test('sem mês ou com mês inválido dá 400', async () => {
    for (const query of ['', '?month=2026', '?month=2026-13', '?month=2026-1', '?month=abc']) {
      expect((await listar(query)).statusCode, query).toBe(400);
    }
  });
});

describe('POST /api/transactions', () => {
  test('cria um lançamento manual e responde 201', async () => {
    const res = await criar();
    expect(res.statusCode).toBe(201);
    expect(res.json()).toEqual({ id: expect.any(Number), ...base, source: 'manual' });
  });

  test('ignora um source enviado pelo cliente', async () => {
    expect((await criar({ source: 'ofx' })).json().source).toBe('manual');
  });

  test('data inválida dá 400', async () => {
    for (const date of ['15/11/2026', '2026-02-31', '2026-13-01', '']) {
      expect((await criar({ date })).statusCode, date).toBe(400);
    }
  });

  test('valor inválido ou zero dá 400', async () => {
    for (const amount of ['abc', '12,50', '1.234', '', '0', '0.00', '99999999999']) {
      expect((await criar({ amount })).statusCode, amount).toBe(400);
    }
  });

  test('descrição vazia, campo faltando ou categoria inexistente dão 400', async () => {
    expect((await criar({ description: '' })).statusCode).toBe(400);
    expect((await criar({ description: undefined })).statusCode).toBe(400);
    expect((await criar({ categoryId: 999999 })).statusCode).toBe(400);
  });
});

describe('PATCH /api/transactions/:id', () => {
  test('muda só os campos enviados', async () => {
    const { id } = (await criar()).json();
    const res = await editar(id, { description: 'Mercado' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ...base, id, description: 'Mercado', source: 'manual' });
  });

  test('id que não existe dá 404', async () => {
    expect((await editar(999999, { description: 'x' })).statusCode).toBe(404);
  });

  test('valores inválidos dão 400', async () => {
    const { id } = (await criar()).json();
    for (const payload of [{ date: '2026-02-31' }, { amount: '0' }, { description: '' }, { categoryId: 999999 }]) {
      expect((await editar(id, payload)).statusCode, JSON.stringify(payload)).toBe(400);
    }
    expect((await editar('abc', { description: 'x' })).statusCode).toBe(400);
  });
});

describe('DELETE /api/transactions/:id', () => {
  test('apaga, responde 204, e a segunda vez dá 404', async () => {
    const { id } = (await criar()).json();
    expect((await apagar(id)).statusCode).toBe(204);
    expect((await listar()).json()).toEqual([]);
    expect((await apagar(id)).statusCode).toBe(404);
  });
});
