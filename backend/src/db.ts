import pg from 'pg';

export function createPool(url: string): pg.Pool {
  pg.types.setTypeParser(pg.types.builtins.DATE, (valor) => valor)
  return new pg.Pool({ connectionString: url })
}
