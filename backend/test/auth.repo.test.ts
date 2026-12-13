import type pg from 'pg';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
  createSession, createUser, deleteSession, findUserByUsername, findValidSession,
} from '../src/repositories/auth.js';
import { freshDb } from './helpers.js';

let pool: pg.Pool;
const minutos = (n: number) => new Date(Date.now() + n * 60_000);

beforeEach(async () => { pool = await freshDb(); });
afterEach(async () => { await pool.end(); });

describe('usuários', () => {
  test('cria o usuário e o encontra pelo nome', async () => {
    const id = await createUser(pool, 'ana', 'hash-1');
    expect(id).toBeTypeOf('number');
    expect(await findUserByUsername(pool, 'ana')).toEqual({ id, passwordHash: 'hash-1' });
  });

  test('devolve null para um nome que não existe', async () => {
    expect(await findUserByUsername(pool, 'ninguem')).toBeNull();
  });

  test('trata aspas e SQL no nome como texto comum', async () => {
    await createUser(pool, 'ana', 'hash-1');
    expect(await findUserByUsername(pool, "' OR '1'='1")).toBeNull();
  });

  test('recusa nome repetido com o erro 23505 do banco', async () => {
    await createUser(pool, 'ana', 'hash-1');
    await expect(createUser(pool, 'ana', 'hash-2')).rejects.toMatchObject({ code: '23505' });
  });
});

describe('sessões', () => {
  test('uma sessão válida devolve o dono dela', async () => {
    const userId = await createUser(pool, 'ana', 'h');
    await createSession(pool, userId, 'token-a', minutos(10));
    expect(await findValidSession(pool, 'token-a')).toEqual({ userId, username: 'ana' });
  });

  test('uma sessão vencida ou inexistente devolve null', async () => {
    const userId = await createUser(pool, 'ana', 'h');
    await createSession(pool, userId, 'vencido', minutos(-1));
    expect(await findValidSession(pool, 'vencido')).toBeNull();
    expect(await findValidSession(pool, 'nao-existe')).toBeNull();
  });

  test('apagar a sessão a invalida; apagar uma inexistente não dá erro', async () => {
    const userId = await createUser(pool, 'ana', 'h');
    await createSession(pool, userId, 'token-a', minutos(10));
    await deleteSession(pool, 'token-a');
    expect(await findValidSession(pool, 'token-a')).toBeNull();
    await expect(deleteSession(pool, 'token-a')).resolves.toBeUndefined();
  });
});
