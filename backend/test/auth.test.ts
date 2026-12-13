import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { buildApp } from '../src/app.js';
import { freshDb, loginAs, seedUser, TEST_USER } from './helpers.js';

let pool: pg.Pool;
let app: FastifyInstance;

beforeEach(async () => {
  pool = await freshDb();
  await seedUser(pool);
  app = buildApp(pool);
  // Rota só dos testes: prova que o filtro de login protege qualquer rota nova.
  app.get('/api/protegida', async () => ({ ok: true }));
});

afterEach(async () => {
  await app.close();
  await pool.end();
});

const login = (payload: object) => app.inject({ method: 'POST', url: '/api/login', payload });
const protegida = (cookie?: string) =>
  app.inject({ method: 'GET', url: '/api/protegida', headers: cookie ? { cookie } : {} });

describe('login', () => {
  test('com a senha certa responde 204 e entrega o cookie de sessão', async () => {
    const res = await login(TEST_USER);
    expect(res.statusCode).toBe(204);
    expect(res.cookies[0]).toMatchObject({
      name: 'session', path: '/', httpOnly: true, sameSite: 'Strict', maxAge: 30 * 24 * 60 * 60,
    });
    expect(res.cookies[0].secure).toBeFalsy();
  });

  test('em produção o cookie é Secure', async () => {
    const antes = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    const prod = buildApp(pool);
    try {
      const res = await prod.inject({ method: 'POST', url: '/api/login', payload: TEST_USER });
      expect(res.cookies[0].secure).toBe(true);
    } finally {
      process.env.NODE_ENV = antes;
      await prod.close();
    }
  });

  test('senha errada e usuário inexistente dão exatamente a mesma resposta 401', async () => {
    const errada = await login({ username: TEST_USER.username, password: 'errada' });
    const inexistente = await login({ username: 'ninguem', password: TEST_USER.password });
    expect(errada.statusCode).toBe(401);
    expect(inexistente.statusCode).toBe(401);
    expect(inexistente.body).toBe(errada.body);
    expect(errada.cookies).toEqual([]);
  });

  test('campos ausentes dão 400; aspas e SQL no nome dão 401, nunca erro do servidor', async () => {
    expect((await login({})).statusCode).toBe(400);
    expect((await login({ username: TEST_USER.username })).statusCode).toBe(400);
    expect((await login({ username: "' OR '1'='1", password: 'x' })).statusCode).toBe(401);
  });

  test('a sexta tentativa em um minuto dá 429, mesmo com a senha certa', async () => {
    for (let i = 0; i < 5; i++) {
      expect((await login({ username: TEST_USER.username, password: 'errada' })).statusCode).toBe(401);
    }
    expect((await login(TEST_USER)).statusCode).toBe(429);
  });

  test('a sessão vale 30 dias', async () => {
    await loginAs(app);
    const res = await pool.query(
      `SELECT expires_at > now() + interval '29 days' AND expires_at < now() + interval '31 days' AS ok
       FROM sessions`);
    expect(res.rows).toEqual([{ ok: true }]);
  });

  test('o banco não guarda a senha nem o token em texto puro', async () => {
    const token = (await loginAs(app)).split('=')[1];
    const user = await pool.query('SELECT password_hash FROM users');
    expect(user.rows[0].password_hash.startsWith('$argon2')).toBe(true);
    expect(user.rows[0].password_hash).not.toContain(TEST_USER.password);
    const sessao = await pool.query('SELECT token_hash FROM sessions');
    expect(sessao.rows).toHaveLength(1);
    expect(sessao.rows[0].token_hash).toHaveLength(64);
    expect(sessao.rows[0].token_hash).not.toBe(token);
  });
});

describe('proteção das rotas', () => {
  test('/api/health continua aberto', async () => {
    expect((await app.inject({ method: 'GET', url: '/api/health' })).statusCode).toBe(200);
  });

  test('sem cookie ou com cookie inventado dá 401', async () => {
    expect((await protegida()).statusCode).toBe(401);
    expect((await protegida('session=inventado')).statusCode).toBe(401);
  });

  test('com a sessão válida a rota responde normalmente', async () => {
    const cookie = await loginAs(app);
    const res = await protegida(cookie);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({ ok: true });
  });

  test('sessão vencida dá 401', async () => {
    const cookie = await loginAs(app);
    await pool.query("UPDATE sessions SET expires_at = now() - interval '1 minute'");
    expect((await protegida(cookie)).statusCode).toBe(401);
  });

  test('logout responde 204, apaga a sessão e o cookie deixa de valer', async () => {
    const cookie = await loginAs(app);
    const res = await app.inject({ method: 'POST', url: '/api/logout', headers: { cookie } });
    expect(res.statusCode).toBe(204);
    expect((await pool.query('SELECT count(*)::int AS n FROM sessions')).rows[0].n).toBe(0);
    expect((await protegida(cookie)).statusCode).toBe(401);
  });

  test('logout sem sessão dá 401', async () => {
    expect((await app.inject({ method: 'POST', url: '/api/logout' })).statusCode).toBe(401);
  });
});
