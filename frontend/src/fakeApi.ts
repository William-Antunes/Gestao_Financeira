import { vi } from 'vitest';

export interface Call { method: string; path: string; body: unknown }
type Reply = [status: number, body?: unknown];

// Troca o fetch por uma API de mentira: a chave é "MÉTODO /caminho".
export function fakeApi(routes: Record<string, Reply | (() => Reply)>): Call[] {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (path: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET';
    const body = typeof init?.body === 'string' ? JSON.parse(init.body) : init?.body;
    calls.push({ method, path, body });
    const route = routes[`${method} ${path}`];
    if (!route) throw new Error(`Rota não prevista no teste: ${method} ${path}`);
    const [status, reply] = typeof route === 'function' ? route() : route;
    return new Response(reply === undefined ? null : JSON.stringify(reply), { status });
  });
  return calls;
}
