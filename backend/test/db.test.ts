import { expect, test, vi } from 'vitest';
import { createPool } from '../src/db.js';

test('uma conexão parada que cai não derruba o servidor', async () => {
  const aviso = vi.spyOn(console, 'error').mockImplementation(() => {});
  const pool = createPool(process.env.DATABASE_URL_TEST!);
  expect(() => pool.emit('error', new Error('Connection terminated unexpectedly'))).not.toThrow();
  expect(aviso).toHaveBeenCalled();
  await pool.end();
  aviso.mockRestore();
});
