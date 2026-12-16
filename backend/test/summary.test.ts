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

const resumo = (query = '?month=2026-11') =>
  app.inject({ method: 'GET', url: `/api/summary${query}`, headers: { cookie } });

describe('GET /api/summary', () => {
  test('devolve o resumo do mês pedido', async () => {
    for (const [amount, date] of [['100.00', '2026-11-01'], ['-30.00', '2026-11-02'], ['-99.00', '2026-10-31']]) {
      await pool.query(
        "INSERT INTO transactions (date, amount, description, source) VALUES ($1, $2, 'x', 'manual')",
        [date, amount],
      );
    }
    const res = await resumo();
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      income: '100.00', expense: '30.00', result: '70.00',
      byCategory: [{ categoryId: null, name: 'Sem categoria', total: '30.00' }],
    });
  });

  test('sem mês ou com mês inválido dá 400', async () => {
    for (const query of ['', '?month=2026', '?month=2026-13', '?month=abc']) {
      expect((await resumo(query)).statusCode, query).toBe(400);
    }
  });

  test('sem login dá 401', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/summary?month=2026-11' });
    expect(res.statusCode).toBe(401);
  });
});
