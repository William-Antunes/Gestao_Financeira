import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { exportData } from '../repositories/backup.js';

export function registerExport(app: FastifyInstance, pool: pg.Pool): void {
  app.get('/api/export', async (_req, reply) => {
    const today = new Date().toISOString().slice(0, 10);
    reply
      .header('content-disposition', `attachment; filename="financeiro-backup-${today}.json"`)
      .header('cache-control', 'no-store');
    return exportData(pool);
  });
}
