export class ApiError extends Error {
  constructor(public status: number) {
    super(`A API respondeu ${status}`);
  }
}

export class UnauthorizedError extends ApiError {
  constructor() {
    super(401);
  }
}

// Todo pedido ao backend passa por aqui. O navegador envia o cookie de sessão sozinho.
export async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  if (res.status === 401) throw new UnauthorizedError();
  if (!res.ok) throw new ApiError(res.status);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}
