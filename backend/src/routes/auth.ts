import cookie from '@fastify/cookie';
import rateLimit from '@fastify/rate-limit';
import type { FastifyInstance } from 'fastify';
import type pg from 'pg';
import { hashToken, newToken, verifyPassword } from '../auth/crypto.js';
import { createSession, deleteSession, findUserByUsername, findValidSession } from '../repositories/auth.js';

const PUBLIC_ROUTES = new Set(['/api/login', '/api/health']);
const SESSION_SECONDS = 30 * 24 * 60 * 60;

const loginBody = {
  type: 'object',
  required: ['username', 'password'],
  properties: { username: { type: 'string' }, password: { type: 'string' } },
} as const;

export function registerAuth(app: FastifyInstance, pool: pg.Pool): void {
  app.register(cookie);
  app.register(rateLimit, { global: false });

  // Roda depois que o plugin de cookies já leu o cabeçalho, antes de cada rota.
  app.addHook('preHandler', async (req, reply) => {
    // Só a API exige login; as telas são públicas. Vale a rota que casou, não o texto do endereço.
    const route = req.routeOptions.url ?? req.url;
    if (!route.startsWith('/api/') || PUBLIC_ROUTES.has(route)) return;

    const token = req.cookies.session;
    const session = token ? await findValidSession(pool, hashToken(token)) : null;
    if (!session) return reply.code(401).send({ error: 'Não autenticado' });
  });

  // O app.after espera o plugin de limite carregar, para a regra valer nesta rota.
  app.after(() => {
    app.post(
      '/api/login',
      { config: { rateLimit: { max: 5, timeWindow: '1 minute' } }, schema: { body: loginBody } },
      async (req, reply) => {
        const { username, password } = req.body as { username: string; password: string };

        const user = await findUserByUsername(pool, username);
        const passwordOk = user ? await verifyPassword(password, user.passwordHash) : false;
        if (!user || !passwordOk) {
          return reply.code(401).send({ error: 'Credenciais inválidas' });
        }

        const token = newToken();
        const expiresAt = new Date(Date.now() + SESSION_SECONDS * 1000);
        await createSession(pool, user.id, hashToken(token), expiresAt);

        reply.setCookie('session', token, {
          path: '/',
          httpOnly: true,
          sameSite: 'strict',
          secure: process.env.NODE_ENV === 'production',
          maxAge: SESSION_SECONDS,
        });
        return reply.code(204).send();
      },
    );
  });

  app.post('/api/logout', async (req, reply) => {
    // O filtro acima garante que o cookie existe e é válido.
    await deleteSession(pool, hashToken(req.cookies.session!));
    reply.clearCookie('session', { path: '/' });
    return reply.code(204).send();
  });
}
