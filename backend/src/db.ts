import pg from 'pg';

export function createPool(url: string): pg.Pool {
  pg.types.setTypeParser(pg.types.builtins.DATE, (valor) => valor)
  const pool = new pg.Pool({ connectionString: url })
  pool.on('error', (erro) => console.error('Conexão com o banco perdida:', erro.message))
  return pool
}
