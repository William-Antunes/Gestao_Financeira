import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { buildApp } from '../src/app.js';
import { freshDb, loginAs, seedUser } from './helpers.js';

let pool: pg.Pool;
let app: FastifyInstance;

beforeEach(async () => {
  pool = await freshDb();
  await seedUser(pool);
  app = buildApp(pool);
});

afterEach(async () => {
  await app.close();
  await pool.end();
});

describe('GET /api/export', () => {
  test('entrega o backup como arquivo para baixar', async () => {
    const cookie = await loginAs(app);
    const res = await app.inject({ method: 'GET', url: '/api/export', headers: { cookie } });
    expect(res.statusCode).toBe(200);
    expect(res.headers['content-disposition'])
      .toMatch(/^attachment; filename="financeiro-backup-\d{4}-\d{2}-\d{2}\.json"$/);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.json()).toMatchObject({ version: 1, transactions: [], category_rules: [] });
    expect(res.json().categories).toHaveLength(11);
  });

  test('sem login dá 401', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/export' })).statusCode).toBe(401);
  });
});
