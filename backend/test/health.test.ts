import pg from 'pg';
import { expect, test } from 'vitest';
import { buildApp } from '../src/app.js';

test('GET /api/health responde que o servidor está de pé', async () => {
  const pool = new pg.Pool();
  const app = buildApp(pool);

  const res = await app.inject({ method: 'GET', url: '/api/health' });

  expect(res.statusCode).toBe(200);
  expect(res.json()).toEqual({ ok: true });
  await app.close();
  await pool.end();
});
