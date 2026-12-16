import type { FastifyInstance, FastifyReply } from 'fastify';
import type pg from 'pg';
import {
  createTransaction, deleteTransaction, listByMonth, updateTransaction, type NewTransaction,
} from '../repositories/transactions.js';

const fields = {
  date: { type: 'string', format: 'date' },
  amount: { type: 'string', pattern: '^-?\\d{1,10}(\\.\\d{1,2})?$' },
  description: { type: 'string', minLength: 1, maxLength: 200 },
  categoryId: { type: ['integer', 'null'] },
} as const;

const newBody = {
  type: 'object',
  required: ['date', 'amount', 'description', 'categoryId'],
  properties: fields,
} as const;

const changesBody = { type: 'object', properties: fields } as const;

export const monthQuery = {
  type: 'object',
  required: ['month'],
  properties: { month: { type: 'string', pattern: '^\\d{4}-(0[1-9]|1[0-2])$' } },
} as const;

const idParams = {
  type: 'object',
  properties: { id: { type: 'integer' } },
} as const;

const notFound = { error: 'Lançamento não encontrado' };

// Erros do banco causados por dado ruim viram 400; o resto segue e vira 500.
function replyBadData(error: unknown, reply: FastifyReply) {
  const code = (error as { code?: string }).code;
  if (code === '23503') return reply.code(400).send({ error: 'Categoria não existe' });
  if (code === '23514') return reply.code(400).send({ error: 'O valor não pode ser zero' });
  throw error;
}

export function registerTransactions(app: FastifyInstance, pool: pg.Pool): void {
  app.get('/api/transactions', { schema: { querystring: monthQuery } }, async (req) => {
    const { month } = req.query as { month: string };
    return listByMonth(pool, month);
  });

  app.post('/api/transactions', { schema: { body: newBody } }, async (req, reply) => {
    try {
      const transaction = await createTransaction(pool, req.body as NewTransaction);
      return reply.code(201).send(transaction);
    } catch (error) {
      return replyBadData(error, reply);
    }
  });

  app.patch('/api/transactions/:id', { schema: { params: idParams, body: changesBody } }, async (req, reply) => {
    const { id } = req.params as { id: number };

    try {
      const transaction = await updateTransaction(pool, id, req.body as Partial<NewTransaction>);
      if (!transaction) return reply.code(404).send(notFound);
      return transaction;
    } catch (error) {
      return replyBadData(error, reply);
    }
  });

  app.delete('/api/transactions/:id', { schema: { params: idParams } }, async (req, reply) => {
    const { id } = req.params as { id: number };
    const deleted = await deleteTransaction(pool, id);
    if (!deleted) return reply.code(404).send(notFound);
    return reply.code(204).send();
  });
}
