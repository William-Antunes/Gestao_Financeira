import { fileURLToPath } from 'node:url';
import type pg from 'pg';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { createPool } from '../src/db.js';
import { runMigrations } from '../src/migrate.js';
import { resetDb } from './helpers.js';

const pasta = fileURLToPath(new URL('../migrations', import.meta.url));
let pool: pg.Pool;

// Códigos de erro do PostgreSQL.
const OBRIGATORIO = '23502'; // NOT NULL
const CHAVE_ESTRANGEIRA = '23503'; // REFERENCES
const REPETIDO = '23505'; // PRIMARY KEY ou UNIQUE
const CONDICAO = '23514'; // CHECK

async function recusa(sql: string, codigo: string) {
  await expect(pool.query(sql)).rejects.toMatchObject({ code: codigo });
}

const lancamentoOfx = `
  INSERT INTO transactions (date, amount, description, memo, source, fitid, occurrence)
  VALUES ('2026-11-01', -12.34, 'Padaria', 'Compra', 'ofx', '1', 1)`;

const lancamentoManual = `
  INSERT INTO transactions (date, amount, description, source)
  VALUES ('2026-11-01', -5.00, 'Feira', 'manual')`;

describe('esquema', () => {
  beforeEach(async () => {
    pool = createPool(process.env.DATABASE_URL_TEST!);
    await resetDb(pool);
    await runMigrations(pool, pasta);
  });

  afterEach(async () => {
    await pool.end();
  });

  test('cria as categorias iniciais', async () => {
    const res = await pool.query('SELECT name, kind FROM categories');
    const esperado = [
      ...['Mercado', 'Alimentação fora', 'Contas', 'Transporte', 'Saúde', 'Lazer', 'Compras', 'Outros']
        .map((name) => ({ name, kind: 'despesa' })),
      { name: 'Salário', kind: 'receita' },
      { name: 'Outras receitas', kind: 'receita' },
      { name: 'Transferência/Investimento', kind: 'transferencia' },
    ];
    expect(res.rows).toHaveLength(esperado.length);
    expect(res.rows).toEqual(expect.arrayContaining(esperado));
  });

  test('usa os tipos certos para data, valor e validade da sessão', async () => {
    const res = await pool.query(`
      SELECT table_name, column_name, data_type, numeric_precision, numeric_scale
      FROM information_schema.columns
      WHERE table_schema = 'public'`);
    const coluna = (t: string, c: string) =>
      res.rows.find((r) => r.table_name === t && r.column_name === c);

    expect(coluna('transactions', 'date')?.data_type).toBe('date');
    expect(coluna('transactions', 'amount')).toMatchObject({
      data_type: 'numeric', numeric_precision: 12, numeric_scale: 2,
    });
    expect(coluna('sessions', 'expires_at')?.data_type).toBe('timestamp with time zone');
  });

  test('o id é gerado pelo banco', async () => {
    const res = await pool.query(`${lancamentoManual} RETURNING id`);
    expect(res.rows[0].id).toBeTypeOf('number');
  });

  test('recusa campos obrigatórios vazios', async () => {
    await recusa("INSERT INTO users (username) VALUES ('a')", OBRIGATORIO);
    await recusa("INSERT INTO transactions (amount, description, source) VALUES (1, 'x', 'manual')", OBRIGATORIO);
    await recusa("INSERT INTO transactions (date, description, source) VALUES ('2026-11-01', 'x', 'manual')", OBRIGATORIO);
    await recusa("INSERT INTO transactions (date, amount, source) VALUES ('2026-11-01', 1, 'manual')", OBRIGATORIO);
  });

  test('recusa valor zero, origem e tipo de categoria desconhecidos', async () => {
    await recusa("INSERT INTO transactions (date, amount, description, source) VALUES ('2026-11-01', 0, 'x', 'manual')", CONDICAO);
    await recusa("INSERT INTO transactions (date, amount, description, source) VALUES ('2026-11-01', 1, 'x', 'pdf')", CONDICAO);
    await recusa("INSERT INTO categories (name, kind) VALUES ('Nova', 'outra')", CONDICAO);
  });

  test('recusa nomes repetidos', async () => {
    await recusa("INSERT INTO categories (name, kind) VALUES ('Mercado', 'despesa')", REPETIDO);
    await pool.query("INSERT INTO users (username, password_hash) VALUES ('a', 'h')");
    await recusa("INSERT INTO users (username, password_hash) VALUES ('a', 'h')", REPETIDO);
  });

  test('não importa duas vezes a mesma linha do extrato', async () => {
    await pool.query(lancamentoOfx);
    await recusa(lancamentoOfx, REPETIDO);
    // A segunda compra igual no mesmo dia tem occurrence 2 e deve entrar.
    await pool.query(lancamentoOfx.replace("'1', 1)", "'2', 2)"));
  });

  test('recusa linha do extrato sem memo ou sem occurrence', async () => {
    await recusa(lancamentoOfx.replace("'Compra'", 'NULL'), CONDICAO);
    await recusa(lancamentoOfx.replace("'1', 1)", "'1', NULL)"), CONDICAO);
  });

  test('aceita dois lançamentos manuais idênticos', async () => {
    await pool.query(lancamentoManual);
    await pool.query(lancamentoManual);
  });

  test('apagar o usuário apaga as sessões dele', async () => {
    const u = await pool.query("INSERT INTO users (username, password_hash) VALUES ('a', 'h') RETURNING id");
    await pool.query("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ('t', $1, now())", [u.rows[0].id]);

    await pool.query('DELETE FROM users');

    expect((await pool.query('SELECT * FROM sessions')).rows).toEqual([]);
  });

  test('não apaga categoria em uso nem aceita categoria inexistente', async () => {
    await pool.query(`
      INSERT INTO transactions (date, amount, description, source, category_id)
      SELECT '2026-11-01', -1, 'x', 'manual', id FROM categories WHERE name = 'Mercado'`);

    await recusa("DELETE FROM categories WHERE name = 'Mercado'", CHAVE_ESTRANGEIRA);
    await recusa("INSERT INTO category_rules (description_key, category_id) VALUES ('X', 9999)", CHAVE_ESTRANGEIRA);
  });
});
