import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { getSummary } from '../repositories/summary.js';
import { monthQuery } from './transactions.js';

export function registerSummary(app: FastifyInstance, pool: pg.Pool): void {
  app.get('/api/summary', { schema: { querystring: monthQuery } }, async (req) => {
    const { month } = req.query as { month: string };
    return getSummary(pool, month);
  });
}
