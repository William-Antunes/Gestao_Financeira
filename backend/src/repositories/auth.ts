import type pg from 'pg';

export interface UserRow { id: number; passwordHash: string }
export interface SessionRow { userId: number; username: string }

export async function createUser(pool: pg.Pool, username: string, passwordHash: string): Promise<number> {
  const res = await pool.query('INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id', [username, passwordHash]);
  return res.rows[0].id;
}

export async function findUserByUsername(pool: pg.Pool, username: string): Promise<UserRow | null> {
  const res = await pool.query('SELECT id, password_hash FROM users WHERE username = $1', [username]);
  return res.rows[0] ? { id: res.rows[0].id, passwordHash: res.rows[0].password_hash } : null;
}

export async function createSession(pool: pg.Pool, userId: number, tokenHash: string, expiresAt: Date): Promise<void> {
  await pool.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, $3)', [tokenHash, userId, expiresAt]);
}

export async function findValidSession(pool: pg.Pool, tokenHash: string): Promise<SessionRow | null> {
  const res = await pool.query(
    `SELECT u.id AS user_id, u.username FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token_hash = $1 AND s.expires_at > now()`, [tokenHash]);
  return res.rows[0] ? { userId: res.rows[0].user_id, username: res.rows[0].username } : null;
}

export async function deleteSession(pool: pg.Pool, tokenHash: string): Promise<void> {
  await pool.query('DELETE FROM sessions WHERE token_hash = $1', [tokenHash]);
}
