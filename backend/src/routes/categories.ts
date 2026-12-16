import type { FastifyInstance, FastifyReply } from 'fastify';
import type pg from 'pg';
import { createCategory, listCategories, renameCategory } from '../repositories/categories.js';
import type { CategoryKind } from '../types.js';

const newCategoryBody = {
  type: 'object',
  required: ['name', 'kind'],
  properties: {
    name: { type: 'string', minLength: 1 },
    kind: { type: 'string', enum: ['despesa', 'receita', 'transferencia'] },
  },
} as const;

const renameBody = {
  type: 'object',
  required: ['name'],
  properties: { name: { type: 'string', minLength: 1 } },
} as const;

const idParams = {
  type: 'object',
  properties: { id: { type: 'integer' } },
} as const;

// Nome repetido (23505) vira 409; qualquer outro erro segue adiante e vira 500.
function replyDuplicateName(error: unknown, reply: FastifyReply) {
  if ((error as { code?: string }).code !== '23505') throw error;
  return reply.code(409).send({ error: 'Já existe uma categoria com esse nome' });
}

export function registerCategories(app: FastifyInstance, pool: pg.Pool): void {
  app.get('/api/categories', async () => listCategories(pool));

  app.post('/api/categories', { schema: { body: newCategoryBody } }, async (req, reply) => {
    const { name, kind } = req.body as { name: string; kind: CategoryKind };

    try {
      const category = await createCategory(pool, name, kind);
      return reply.code(201).send(category);
    } catch (error) {
      return replyDuplicateName(error, reply);
    }
  });

  app.patch('/api/categories/:id', { schema: { params: idParams, body: renameBody } }, async (req, reply) => {
    const { id } = req.params as { id: number };
    const { name } = req.body as { name: string };

    try {
      const category = await renameCategory(pool, id, name);
      if (!category) return reply.code(404).send({ error: 'Categoria não encontrada' });
      return category;
    } catch (error) {
      return replyDuplicateName(error, reply);
    }
  });
}
