import type pg from 'pg';

export interface UserRow { id: number; passwordHash: string }
export interface SessionRow { userId: number; username: string }

/** Cria o usuário e devolve o id. Nome repetido deixa o erro do banco (23505) passar. */
export async function createUser(pool: pg.Pool, username: string, passwordHash: string): Promise<number> {
  throw new Error('createUser: não implementado');
}

/** Busca pelo nome exato. null se não existir. */
export async function findUserByUsername(pool: pg.Pool, username: string): Promise<UserRow | null> {
  throw new Error('findUserByUsername: não implementado');
}

export async function createSession(pool: pg.Pool, userId: number, tokenHash: string, expiresAt: Date): Promise<void> {
  throw new Error('createSession: não implementado');
}

/** A sessão e o nome do dono dela, só se ainda não venceu. null se não existir ou tiver vencido. */
export async function findValidSession(pool: pg.Pool, tokenHash: string): Promise<SessionRow | null> {
  throw new Error('findValidSession: não implementado');
}

/** Apaga a sessão. Não é erro se ela não existir. */
export async function deleteSession(pool: pg.Pool, tokenHash: string): Promise<void> {
  throw new Error('deleteSession: não implementado');
}
