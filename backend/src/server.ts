import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildApp } from './app.js';
import { createPool } from './db.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Defina DATABASE_URL (veja backend/.env.example)');

const telas = fileURLToPath(new URL('../../frontend/dist', import.meta.url));
const app = buildApp(createPool(url), existsSync(telas) ? telas : undefined);

await app.listen({ port: Number(process.env.PORT ?? 3000), host: '0.0.0.0' });
console.log(`API em http://localhost:${process.env.PORT ?? 3000}`);
