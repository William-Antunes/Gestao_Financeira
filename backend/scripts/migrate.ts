import { fileURLToPath } from 'node:url';
import { createPool } from '../src/db.js';
import { runMigrations } from '../src/migrate.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Defina DATABASE_URL (veja api/.env.example)');

const pool = createPool(url);
try {
  const pasta = fileURLToPath(new URL('../migrations', import.meta.url));
  const aplicadas = await runMigrations(pool, pasta);
  console.log(aplicadas.length ? `Aplicadas: ${aplicadas.join(', ')}` : 'Nada novo para aplicar.');
} finally {
  await pool.end();
}
