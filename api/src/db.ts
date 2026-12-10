import pg from 'pg';

/** Cria o pool de conexões. Colunas do tipo `date` devem voltar como texto "YYYY-MM-DD". */
export function createPool(url: string): pg.Pool {
  throw new Error('createPool: não implementado');
}
