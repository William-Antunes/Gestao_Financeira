import type pg from 'pg';

/**
 * Aplica, em ordem de nome, os arquivos .sql de `dir` que ainda não estão em schema_migrations.
 * Devolve os nomes dos arquivos aplicados nesta execução.
 */
export async function runMigrations(pool: pg.Pool, dir: string): Promise<string[]> {
  throw new Error('runMigrations: não implementado');
}
