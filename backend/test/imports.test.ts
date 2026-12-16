import { readFileSync } from 'node:fs';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { buildApp } from '../src/app.js';
import { parseOfx } from '../src/ofx/parse.js';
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

const extrato = readFileSync(new URL('./fixtures/extrato.ofx', import.meta.url));
const total = parseOfx(extrato).length;
const enviar = (payload: Buffer | string, contentType = 'application/x-ofx') =>
  app.inject({ method: 'POST', url: '/api/imports', headers: { cookie, 'content-type': contentType }, payload });
const contar = async () => (await pool.query('SELECT count(*)::int AS n FROM transactions')).rows[0].n;

describe('POST /api/imports', () => {
  test('importa o arquivo e responde com o resultado', async () => {
    const res = await enviar(extrato);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ imported: total, skipped: 0, possibleDuplicates: [] });
    expect(await contar()).toBe(total);
  });

  test('reimportar não duplica', async () => {
    await enviar(extrato);
    expect((await enviar(extrato)).json()).toMatchObject({ imported: 0, skipped: total });
    expect(await contar()).toBe(total);
  });

  test('arquivo que não é OFX dá 400 com o motivo, e nada é gravado', async () => {
    const res = await enviar(Buffer.from('%PDF-1.4 isto não é um extrato'));
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch('OFX');
    expect(await contar()).toBe(0);
  });

  test('uma linha estragada recusa o arquivo inteiro', async () => {
    const estragado = extrato.toString('utf-8').replace('<TRNAMT>', '<TRNAMT>abc');
    const res = await enviar(Buffer.from(estragado));
    expect(res.statusCode).toBe(400);
    expect(res.json().error).toMatch('Valor inválido');
    expect(await contar()).toBe(0);
  });

  test('valor grande demais para o banco dá 400, e nada é gravado', async () => {
    const enorme = extrato.toString('utf-8').replace('-12.34', '-99999999999.00');
    const res = await enviar(Buffer.from(enorme));
    expect(res.statusCode).toBe(400);
    expect(await contar()).toBe(0);
  });

  test('corpo vazio ou de outro tipo dá 400', async () => {
    expect((await enviar(Buffer.alloc(0))).statusCode).toBe(400);
    expect((await enviar('{"a":1}', 'application/json')).statusCode).toBe(400);
  });

  test('arquivo acima de 5 MB dá 413', async () => {
    expect((await enviar(Buffer.alloc(5 * 1024 * 1024 + 1))).statusCode).toBe(413);
  });

  test('sem login dá 401 e nada é gravado', async () => {
    const res = await app.inject({
      method: 'POST', url: '/api/imports', headers: { 'content-type': 'application/x-ofx' }, payload: extrato,
    });
    expect(res.statusCode).toBe(401);
    expect(await contar()).toBe(0);
  });
});
