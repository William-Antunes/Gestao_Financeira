import fastifyStatic from '@fastify/static';
import Fastify, { type FastifyInstance } from 'fastify';
import type pg from 'pg';
import { registerAuth } from './routes/auth.js';
import { registerCategories } from './routes/categories.js';
import { registerExport } from './routes/export.js';
import { registerImports } from './routes/imports.js';
import { registerSummary } from './routes/summary.js';
import { registerTransactions } from './routes/transactions.js';

// O pool entra por parâmetro para os testes poderem usar o banco de testes.
export function buildApp(pool: pg.Pool, webDir?: string): FastifyInstance {
  const app = Fastify();

  registerAuth(app, pool);
  registerCategories(app, pool);
  registerTransactions(app, pool);
  registerImports(app, pool);
  registerSummary(app, pool);
  registerExport(app, pool);

  app.get('/api/health', async () => ({ ok: true }));

  // Em produção, o mesmo servidor entrega as telas já compiladas.
  if (webDir) app.register(fastifyStatic, { root: webDir });

  return app;
}
