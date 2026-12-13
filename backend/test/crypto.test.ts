import { describe, expect, test } from 'vitest';
import { hashPassword, hashToken, newToken, verifyPassword } from '../src/auth/crypto.js';

describe('senhas', () => {
  test('o hash usa argon2 e não contém a senha', async () => {
    const hash = await hashPassword('senha-boa-123');
    expect(hash.startsWith('$argon2')).toBe(true);
    expect(hash).not.toContain('senha-boa-123');
  });

  test('a mesma senha gera hashes diferentes (sal)', async () => {
    expect(await hashPassword('igual')).not.toBe(await hashPassword('igual'));
  });

  test('confere a senha certa e recusa a errada', async () => {
    const hash = await hashPassword('senha-boa-123');
    expect(await verifyPassword('senha-boa-123', hash)).toBe(true);
    expect(await verifyPassword('senha-boa-124', hash)).toBe(false);
  });

  test('devolve false, sem lançar erro, para um hash inválido', async () => {
    expect(await verifyPassword('qualquer', 'isto-nao-e-um-hash')).toBe(false);
  });
});

describe('tokens', () => {
  test('o token tem 43 caracteres seguros para cookie e nunca se repete', () => {
    const a = newToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(newToken()).not.toBe(a);
  });

  test('o hash do token é sempre o mesmo, tem 64 caracteres hexadecimais e não é o token', () => {
    const token = newToken();
    expect(hashToken(token)).toBe(hashToken(token));
    expect(hashToken(token)).toMatch(/^[0-9a-f]{64}$/);
    expect(hashToken(token)).not.toBe(token);
  });
});
