import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createPool } from '../src/db.js';
import { runMigrations } from '../src/migrate.js';
import { restoreData, type Backup } from '../src/repositories/backup.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Defina DATABASE_URL (veja backend/.env.example)');

const arquivo = process.argv[2];
if (!arquivo) throw new Error('Uso: npm run restore -w backend -- <arquivo-do-backup.json>');

// O npm roda o script dentro de backend/; INIT_CWD é a pasta onde o comando foi digitado.
const caminho = resolve(process.env.INIT_CWD ?? '.', arquivo);
const backup = JSON.parse(await readFile(caminho, 'utf-8')) as Backup;

const pool = createPool(url);
try {
  await runMigrations(pool, fileURLToPath(new URL('../migrations', import.meta.url)));
  await restoreData(pool, backup);
  console.log(`Restaurados ${backup.transactions.length} lançamentos e ${backup.categories.length} categorias.`);
} finally {
  await pool.end();
}
