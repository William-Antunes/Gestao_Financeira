import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type pg from 'pg';
import { afterAll, afterEach, beforeEach, describe, expect, test } from 'vitest';
import { createPool } from '../src/db.js';
import { runMigrations } from '../src/migrate.js';
import { resetDb } from './helpers.js';

const url = process.env.DATABASE_URL_TEST!;
let pool: pg.Pool;
let dir: string;

const sql = (name: string, content: string) => writeFile(join(dir, name), content);

async function tableExists(name: string): Promise<boolean> {
  const res = await pool.query('SELECT to_regclass($1) IS NOT NULL AS existe', [name]);
  return res.rows[0].existe;
}

describe('banco e migrações', () => {
  beforeEach(async () => {
    pool = createPool(url);
    dir = await mkdtemp(join(tmpdir(), 'migracoes-'));
    await resetDb(pool);
  });

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true });
    await pool?.end();
  });

  test('colunas date voltam como texto, sem mudar de dia', async () => {
    const res = await pool.query("SELECT DATE '2026-11-01' AS dia");
    expect(res.rows[0].dia).toBe('2026-11-01');
  });

  test('aplica os arquivos em ordem de nome e devolve os nomes', async () => {
    // O 002 depende da tabela criada no 001; o .txt deve ser ignorado.
    await sql('002_b.sql', 'INSERT INTO a (id) VALUES (1);');
    await sql('001_a.sql', 'CREATE TABLE a (id int);');
    await sql('leia-me.txt', 'isto não é SQL');

    expect(await runMigrations(pool, dir)).toEqual(['001_a.sql', '002_b.sql']);
    expect((await pool.query('SELECT id FROM a')).rows).toEqual([{ id: 1 }]);
    expect(await tableExists('schema_migrations')).toBe(true);
  });

  test('não aplica o mesmo arquivo duas vezes', async () => {
    await sql('001_a.sql', 'CREATE TABLE a (id int);');
    await runMigrations(pool, dir);

    expect(await runMigrations(pool, dir)).toEqual([]);
  });

  test('um arquivo com erro não deixa nada dele no banco', async () => {
    await sql('001_a.sql', 'CREATE TABLE a (id int);');
    await sql('002_b.sql', 'CREATE TABLE b (id int); SELECT 1/0;');

    await expect(runMigrations(pool, dir)).rejects.toThrow(/division by zero|divisão por zero/);

    expect(await tableExists('a')).toBe(true);
    expect(await tableExists('b')).toBe(false);
    const feitas = await pool.query('SELECT count(*)::int AS n FROM schema_migrations');
    expect(feitas.rows[0].n).toBe(1);
  });

  test('resetDb apaga as tabelas do banco de testes', async () => {
    await pool.query('CREATE TABLE sobra (id int)');
    await resetDb(pool);
    expect(await tableExists('sobra')).toBe(false);
  });

  test('resetDb recusa um banco que não termina em _test', async () => {
    // Usa o banco "postgres", onde o usuário financeiro não consegue apagar nada.
    const outro = new URL(url);
    outro.pathname = '/postgres';
    const perigoso = createPool(outro.toString());
    try {
      await expect(resetDb(perigoso)).rejects.toThrow(/_test/);
    } finally {
      await perigoso.end();
    }
  });
});
