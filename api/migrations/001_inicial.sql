-- Tarefa 3: escreva aqui o esquema inicial.
-- Rode "npm test -w api" para conferir. Só rode "npm run migrate -w api" depois que todos passarem.

-- 1. users:          id, username (único), password_hash
-- 2. sessions:       token_hash (chave primária), user_id, expires_at
-- 3. categories:     id, name (único), kind
-- 4. transactions:   id, date, amount, description, memo, category_id, source, fitid, occurrence
-- 5. category_rules: description_key (chave primária), category_id
-- 6. categorias iniciais
