/** Gera o hash argon2 da senha. O sal vem embutido no texto devolvido. */
export async function hashPassword(plain: string): Promise<string> {
  throw new Error('hashPassword: não implementado');
}

/** true se a senha confere com o hash. false se não conferir OU se o hash for inválido (nunca lança). */
export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  throw new Error('verifyPassword: não implementado');
}

/** Token aleatório de 32 bytes, em base64url (43 caracteres). */
export function newToken(): string {
  throw new Error('newToken: não implementado');
}

/** SHA-256 do token, em hexadecimal (64 caracteres). É isto que vai para o banco. */
export function hashToken(token: string): string {
  throw new Error('hashToken: não implementado');
}
