import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { OfxError, parseOfx } from '../ofx/parse.js';
import { importTransactions } from '../repositories/imports.js';

const MAX_BYTES = 5 * 1024 * 1024;

export function registerImports(app: FastifyInstance, pool: pg.Pool): void {
  // O Fastify só entende JSON e texto: este parser entrega o arquivo como bytes.
  app.addContentTypeParser('application/x-ofx', { parseAs: 'buffer' }, async (_req: unknown, body: Buffer) => body);

  app.post('/api/imports', { bodyLimit: MAX_BYTES }, async (req, reply) => {
    if (!Buffer.isBuffer(req.body)) {
      return reply.code(400).send({ error: 'Envie o arquivo OFX como application/x-ofx' });
    }

    try {
      return await importTransactions(pool, parseOfx(req.body));
    } catch (error) {
      if (error instanceof OfxError) return reply.code(400).send({ error: error.message });
      // 22003: número que não cabe na coluna numeric(12,2).
      if ((error as { code?: string }).code === '22003') {
        return reply.code(400).send({ error: 'O extrato tem um valor grande demais' });
      }
      throw error;
    }
  });
}
