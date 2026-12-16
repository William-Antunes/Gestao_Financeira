import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { buildApp } from '../src/app.js';
import { freshDb } from './helpers.js';

let pool: pg.Pool;
let app: FastifyInstance;
let pasta: string;

beforeAll(() => {
  pasta = mkdtempSync(join(tmpdir(), 'web-'));
  writeFileSync(join(pasta, 'index.html'), '<title>Meus gastos</title>');
});
afterAll(() => rmSync(pasta, { recursive: true }));
beforeEach(async () => {
  pool = await freshDb();
  app = buildApp(pool, pasta);
});
afterEach(async () => {
  await app.close();
  await pool.end();
});

const get = (url: string) => app.inject({ method: 'GET', url });

describe('telas servidas pelo backend', () => {
  test('a página inicial abre sem login', async () => {
    for (const url of ['/', '/index.html']) {
      const res = await get(url);
      expect(res.statusCode, url).toBe(200);
      expect(res.body).toContain('Meus gastos');
    }
  });

  test('toda a API continua pedindo login, mesmo com o endereço disfarçado', async () => {
    for (const url of ['/api/summary?month=2026-11', '/%61pi/export', '/api/export', '/api/categories']) {
      expect((await get(url)).statusCode, url).toBe(401);
    }
  });

  test('não entrega arquivos de fora da pasta das telas', async () => {
    for (const url of ['/../package.json', '/%2e%2e/%2e%2e/etc/passwd']) {
      const res = await get(url);
      expect(res.statusCode, url).not.toBe(200);
    }
  });
});
