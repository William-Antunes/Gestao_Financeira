import { hashPassword } from '../src/auth/crypto.js';
import { createPool } from '../src/db.js';
import { createUser } from '../src/repositories/auth.js';

const url = process.env.DATABASE_URL;
if (!url) throw new Error('Defina DATABASE_URL (veja backend/.env.example)');

const username = process.argv[2];
const senha = process.env.NOVA_SENHA;
if (!username || !senha) {
  throw new Error('Uso: NOVA_SENHA="sua-senha" npm run create-user -w backend -- <usuario>');
}
if (senha.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres');

const pool = createPool(url);
try {
  const id = await createUser(pool, username, await hashPassword(senha));
  console.log(`Usuário "${username}" criado com id ${id}`);
} finally {
  await pool.end();
}
