import Fastify, { type FastifyInstance } from 'fastify';
import type pg from 'pg';

// O pool entra por parâmetro para os testes poderem usar o banco de testes.
export function buildApp(pool: pg.Pool): FastifyInstance {
  const app = Fastify();

  app.get('/api/health', async () => ({ ok: true }));

  return app;
}
