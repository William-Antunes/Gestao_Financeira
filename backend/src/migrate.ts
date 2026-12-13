import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type pg from 'pg'

export async function runMigrations(pool: pg.Pool, dir: string): Promise<string[]>{
  await pool.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      nome    text PRIMARY KEY,
      aplicada_em timestamptz NOT NULL DEFAULT now()
    )
  `)
    const arquivos = (await readdir(dir)).filter((nome) => nome.endsWith('.sql')).sort()

    const res = await pool.query('SELECT nome FROM schema_migrations')
    const feitos = new Set(res.rows.map((linha) => linha.nome))
    const aplicados: string[] = []
    for(const nome of arquivos){
      if(feitos.has(nome)) continue

      const sql = await readFile(join(dir,nome), 'utf8')
      const client = await pool.connect();

      try {
        await client.query('BEGIN')
        await client.query(sql);
      await client.query('INSERT INTO schema_migrations (nome) VALUES ($1)', [nome]);
      await client.query('COMMIT');
      aplicados.push(nome);
    } catch (erro) {
      await client.query('ROLLBACK');
      throw erro;
    } finally {
      client.release();
    }
  }
  return aplicados
}