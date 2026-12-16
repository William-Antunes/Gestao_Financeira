import { expect, test, vi } from 'vitest';
import { createPool } from '../src/db.js';

test('uma conexão parada que cai não derruba o servidor', async () => {
  const aviso = vi.spyOn(console, 'error').mockImplementation(() => {});
  const pool = createPool(process.env.DATABASE_URL_TEST!);
  // É o que o pg faz quando o banco encerra uma conexão que estava esperando no pool.
  expect(() => pool.emit('error', new Error('Connection terminated unexpectedly'))).not.toThrow();
  expect(aviso).toHaveBeenCalled();
  await pool.end();
  aviso.mockRestore();
});
