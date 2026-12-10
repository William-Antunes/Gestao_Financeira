CREATE TABLE users (
  id            integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  username      text NOT NULL UNIQUE,
  password_hash text NOT NULL
);

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id    integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);

CREATE TABLE categories (
  id   integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL UNIQUE,
  kind text NOT NULL CHECK (kind IN ('despesa', 'receita', 'transferencia'))
);

CREATE TABLE transactions (
  id          integer GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  date        date NOT NULL,
  amount      numeric(12,2) NOT NULL CHECK (amount <> 0),
  description text NOT NULL,
  memo        text,
  category_id integer REFERENCES categories(id),
  source      text NOT NULL CHECK (source IN ('ofx', 'manual')),
  fitid       text,
  occurrence  integer,
  CHECK(source <> 'ofx' OR (memo IS NOT NULL AND occurrence IS NOT NULL))
);

CREATE UNIQUE INDEX transactions_ofx_unica
  ON transactions (date, amount, memo, occurrence)
  WHERE source = 'ofx';

CREATE TABLE category_rules (
  description_key text PRIMARY KEY,
  category_id     integer NOT NULL REFERENCES categories(id)
);

INSERT INTO categories (name, kind) VALUES
  ('Mercado', 'despesa'),
  ('Alimentação fora', 'despesa'),
  ('Contas', 'despesa'),
  ('Transporte', 'despesa'),
  ('Saúde', 'despesa'),
  ('Lazer', 'despesa'),
  ('Compras', 'despesa'),
  ('Outros', 'despesa'),
  ('Salário', 'receita'),
  ('Outras receitas', 'receita'),
  ('Transferência/Investimento', 'transferencia');