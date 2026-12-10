import type pg from 'pg';

/**
 * Apaga tudo do schema public e o recria vazio.
 * Deve lançar erro, sem apagar nada, se o nome do banco não terminar em _test.
 */
export async function resetDb(pool: pg.Pool): Promise<void> {
  throw new Error('resetDb: não implementado');
}
