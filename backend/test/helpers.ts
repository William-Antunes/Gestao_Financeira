import type pg from 'pg';

/**
 * Apaga tudo do schema public e o recria vazio.
 * Deve lançar erro, sem apagar nada, se o nome do banco não terminar em _test.
 */
export async function resetDb(pool: pg.Pool): Promise<void> {
  // 1. perguntar ao banco qual é o nome dele
  const res = await pool.query('SELECT current_database() AS nome');
  const nome: string = res.rows[0].nome;

  // 2. se não terminar em "_test", parar antes de apagar qualquer coisa
  if (!nome.endsWith('_test')) {
    throw new Error(`resetDb só roda em banco terminado em _test, não em "${nome}"`);
  }

  // 3. apagar o schema public com tudo dentro
  await pool.query('DROP SCHEMA public CASCADE');

  // 4. criar o schema public de novo
  await pool.query('CREATE SCHEMA public');
}
