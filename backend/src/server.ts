import { buildApp } from './app.js';
import { createPool } from './db.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Defina DATABASE_URL (veja backend/.env.example)');

const app = buildApp(createPool(url));

await app.listen({ port: Number(process.env.PORT ?? 3000), host: '0.0.0.0' });
console.log(`API em http://localhost:${process.env.PORT ?? 3000}`);
