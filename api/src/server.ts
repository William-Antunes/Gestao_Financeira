import pg from 'pg';
import { buildApp } from './app.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Defina DATABASE_URL (veja api/.env.example)');

// Na Tarefa 2 este Pool passa a vir de createPool, em db.ts.
const app = buildApp(new pg.Pool({ connectionString: url }));

await app.listen({ port: Number(process.env.PORT ?? 3000), host: '0.0.0.0' });
console.log(`API em http://localhost:${process.env.PORT ?? 3000}`);
