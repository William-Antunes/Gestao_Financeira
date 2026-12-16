import Fastify, { type FastifyInstance } from 'fastify';
import type pg from 'pg';
import { registerAuth } from './routes/auth.js';
import { registerCategories } from './routes/categories.js';
import { registerImports } from './routes/imports.js';
import { registerSummary } from './routes/summary.js';
import { registerTransactions } from './routes/transactions.js';

// O pool entra por parâmetro para os testes poderem usar o banco de testes.
export function buildApp(pool: pg.Pool): FastifyInstance {
  const app = Fastify();

  registerAuth(app, pool);
  registerCategories(app, pool);
  registerTransactions(app, pool);
  registerImports(app, pool);
  registerSummary(app, pool);

  app.get('/api/health', async () => ({ ok: true }));

  return app;
}
