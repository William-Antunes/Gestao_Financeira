import type { FastifyInstance } from 'fastify';
import { fileURLToPath } from 'node:url';
import type pg from 'pg';
import { hashPassword } from '../src/auth/crypto.js';
import { createPool } from '../src/db.js';
import { runMigrations } from '../src/migrate.js';

export const migrationsDir = fileURLToPath(new URL('../migrations', import.meta.url));
export const TEST_USER = { username: 'ana', password: 'senha-boa-123' };

/** Pool do banco de testes, com o banco zerado e as migrações aplicadas. */
export async function freshDb(): Promise<pg.Pool> {
  const pool = createPool(process.env.DATABASE_URL_TEST!);
  await resetDb(pool);
  await runMigrations(pool, migrationsDir);
  return pool;
}

/** Cria o usuário TEST_USER direto no banco. */
export async function seedUser(pool: pg.Pool): Promise<void> {
  await pool.query('INSERT INTO users (username, password_hash) VALUES ($1, $2)', [
    TEST_USER.username,
    await hashPassword(TEST_USER.password),
  ]);
}

/** Faz login pela API e devolve o valor do cabeçalho Cookie ("session=..."), para usar em app.inject. */
export async function loginAs(app: FastifyInstance): Promise<string> {
  const res = await app.inject({ method: 'POST', url: '/api/login', payload: TEST_USER });
  if (res.statusCode !== 204) throw new Error(`login falhou nos testes: ${res.statusCode} ${res.body}`);
  return `${res.cookies[0].name}=${res.cookies[0].value}`;
}

/**
 * Apaga tudo do schema public e o recria vazio.
 * Deve lançar erro, sem apagar nada, se o nome do banco não terminar em _test.
 */
export async function resetDb(pool: pg.Pool): Promise<void> {
  // 1. perguntar ao banco qual é o nome dele
  const res = await pool.query('SELECT current_database() AS nome');
  const nome: string = res.rows[0].nome;

  // 2. se não terminar em "_test", parar antes de apagar qualquer coisa
  if (!nome.endsWith('_test')) {
    throw new Error(`resetDb só roda em banco terminado em _test, não em "${nome}"`);
  }

  // 3. apagar o schema public com tudo dentro
  await pool.query('DROP SCHEMA public CASCADE');

  // 4. criar o schema public de novo
  await pool.query('CREATE SCHEMA public');
}
