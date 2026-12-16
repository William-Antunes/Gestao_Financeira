export class ApiError extends Error {
  constructor(public status: number, message = `A API respondeu ${status}`) {
    super(message);
  }
}

export class UnauthorizedError extends ApiError {
  constructor() {
    super(401);
  }
}

export const sendJson = <T>(method: string, path: string, body: unknown) =>
  request<T>(path, { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

// Todo pedido ao backend passa por aqui. O navegador envia o cookie de sessão sozinho.
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  if (res.status === 401) throw new UnauthorizedError();
  if (!res.ok) {
    const corpo = (await res.json().catch(() => null)) as { error?: string; statusCode?: number } | null;
    // Só as mensagens escritas pelo nosso backend vão para a tela; as do Fastify vêm em inglês.
    throw new ApiError(res.status, corpo?.statusCode ? undefined : corpo?.error);
  }
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
