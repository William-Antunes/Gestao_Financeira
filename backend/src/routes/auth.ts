import type { FastifyInstance } from 'fastify';
import type pg from 'pg';

/**
 * Registra no app:
 *  - POST /api/login  {username, password} -> 204 + cookie "session", ou 401, ou 400, ou 429
 *  - POST /api/logout -> 204 e apaga a sessão
 *  - um filtro que responde 401 em toda rota, exceto /api/login e /api/health, sem sessão válida
 */
export function registerAuth(app: FastifyInstance, pool: pg.Pool): void {
  // Tarefa 5: ainda não implementado.
}
