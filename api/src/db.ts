import pg from 'pg';

/** Cria o pool de conexões. Colunas do tipo `date` devem voltar como texto "YYYY-MM-DD". */
export function createPool(url: string): pg.Pool {
  pg.types.setTypeParser(pg.types.builtins.DATE, (valor) => valor)
  return new pg.Pool({ connectionString: url })
}
