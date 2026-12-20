import type { FastifyInstance } from 'fastify';
import { fileURLToPath } from 'node:url';
import type pg from 'pg';
import { hashPassword } from '../src/auth/crypto.js';
import { createPool } from '../src/db.js';
import { runMigrations } from '../src/migrate.js';

export const migrationsDir = fileURLToPath(new URL('../migrations', import.meta.url));
export const TEST_USER = { username: 'ana', password: 'senha-boa-123' };

export async function freshDb(): Promise<pg.Pool> {
  const pool = createPool(process.env.DATABASE_URL_TEST!);
  await resetDb(pool);
  await runMigrations(pool, migrationsDir);
  return pool;
}

export async function seedUser(pool: pg.Pool): Promise<void> {
  await pool.query('INSERT INTO users (username, password_hash) VALUES ($1, $2)', [
    TEST_USER.username,
    await hashPassword(TEST_USER.password),
  ]);
}

export async function loginAs(app: FastifyInstance): Promise<string> {
  const res = await app.inject({ method: 'POST', url: '/api/login', payload: TEST_USER });
  if (res.statusCode !== 204) throw new Error(`login falhou nos testes: ${res.statusCode} ${res.body}`);
  return `${res.cookies[0].name}=${res.cookies[0].value}`;
}

export async function resetDb(pool: pg.Pool): Promise<void> {
  const res = await pool.query('SELECT current_database() AS nome');
  const nome: string = res.rows[0].nome;

  if (!nome.endsWith('_test')) {
    throw new Error(`resetDb só roda em banco terminado em _test, não em "${nome}"`);
  }

  await pool.query('DROP SCHEMA public CASCADE');

  await pool.query('CREATE SCHEMA public');
}
