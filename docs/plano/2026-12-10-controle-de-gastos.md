# Controle de gastos: plano de implementação

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.
>
> **Regra deste plano:** nas tarefas marcadas **[Você]**, o assistente NÃO escreve o SQL nem o código do backend. Ele cria os testes, explica o conceito, espera o dono implementar, revisa e dá pistas. Só escreve a solução se o dono pedir. Nas tarefas **[Claude]**, o assistente implementa e explica como a parte se liga ao backend. Uma tarefa [Você] por vez.

**Goal:** App instalável no Android para importar o extrato OFX do Inter, categorizar lançamentos e ver o resumo do mês.

**Architecture:** Um serviço Node (Fastify) expõe a API em `/api` e serve a PWA já compilada, na mesma origem. Só ele fala com o PostgreSQL, usando SQL escrito à mão.

**Tech Stack:** Node 22, TypeScript, Fastify, `pg`, argon2, PostgreSQL 16, Vitest, React, Vite, vite-plugin-pwa, npm workspaces.

**Spec:** `docs/especificacao/2026-12-10-gestao-financeira-design.md`

## Global Constraints

- Sem Prisma nem outro ORM; migrações SQL versionadas em `backend/migrations/`.
- Valores em `numeric(12,2)`; trafegam na API como texto com 2 casas (`"-12.34"`), nunca como `number` somado em JavaScript.
- Datas em `date`; trafegam como `"YYYY-MM-DD"`; mês como `"YYYY-MM"`.
- Toda consulta parametrizada (`$1`, `$2`); nunca montar SQL concatenando entrada.
- Toda rota de `/api`, exceto `/api/login` e `/api/health`, exige sessão (401).
- Um único usuário, sem cadastro aberto.
- Interface em português, valores em reais.
- Segredos só em variáveis de ambiente (`DATABASE_URL`, `DATABASE_URL_TEST`); `.env` fora do git.
- O OFX não é gravado no servidor.
- Sem scripts, fontes ou estatísticas de terceiros na interface.
- Dados reais só vão para a nuvem depois da Tarefa 11.

## Review Focus

1. Arquivo com acentos, em UTF-8 ou windows-1252: os nomes chegam corretos (Tarefa 4).
2. Duas compras idênticas no mesmo dia: ambas entram, e reimportar não duplica (Tarefa 7).
3. Lançamento do dia 1º não pode cair no mês anterior por fuso horário (Tarefa 6).
4. Testes ou restauração rodando contra o banco errado: recusam e não apagam nada (Tarefas 2 e 11).
5. Sessão expirada ou servidor fora: a tela mostra erro ou login, nunca "R$ 0,00" (Tarefa 9).

## Arquivos

```
backend/src/types.ts            tipos usados pela API e pela interface
backend/migrations/*.sql       esquema do banco
backend/src/{app,server,db,migrate}.ts
backend/src/routes/{auth,categories,transactions,summary,imports,export}.ts
backend/src/repositories/*.ts  todo o SQL das rotas, um arquivo por assunto
backend/src/ofx/parse.ts       leitura do OFX
backend/src/categorize.ts      normalização e sugestão por palavra-chave
backend/scripts/{create-user,restore}.ts
backend/test/                  testes e fixtures com dados inventados
frontend/src/                   telas
```

---

### Task 1: [Claude] Estrutura do projeto

**Files:** `package.json` (workspaces `api`, `web`), `backend/src/types.ts`, `backend/{package.json,tsconfig.json,vitest.config.ts,.env.example}`, `backend/src/{app.ts,server.ts}`, `backend/test/health.test.ts`, `.gitignore`

**Interfaces (Produces):**

```ts
// backend/src/types.ts
export type CategoryKind = 'despesa' | 'receita' | 'transferencia';
export interface Category { id: number; name: string; kind: CategoryKind }
export interface Transaction { id: number; date: string; amount: string; description: string; categoryId: number | null; source: 'ofx' | 'manual' }
export interface Summary { income: string; expense: string; result: string; byCategory: { categoryId: number | null; name: string; total: string }[] }
export interface ImportResult { imported: number; skipped: number; possibleDuplicates: { manual: Transaction; imported: Transaction }[] }
// backend/src/app.ts
export function buildApp(pool: pg.Pool): FastifyInstance;
```

- [ ] Criar a estrutura. Acrescentar ao `.gitignore`: `node_modules/`, `dist/`, `.env`, `financeiro-backup-*.json` e a exceção `!backend/test/fixtures/*.ofx`.
- [ ] Teste: `GET /api/health` responde 200 com `{ ok: true }`.
- [ ] Run: `npm test -w backend`. Expected: 1 passando.
- [ ] Commit `chore: estrutura do projeto`.

### Task 2: [Você] Bancos locais, conexão e migrações

**Aprende:** papéis e permissões, pool de conexões, transações (`BEGIN`/`COMMIT`/`ROLLBACK`).

**Files:** `backend/src/db.ts`, `backend/src/migrate.ts`, `backend/test/helpers.ts`, `backend/test/migrate.test.ts`

**Interfaces (Produces):**

```ts
export function createPool(url: string): pg.Pool;   // db.ts; colunas date voltam como string
export async function runMigrations(pool: pg.Pool, dir: string): Promise<string[]>; // devolve os arquivos aplicados agora
export async function resetDb(pool: pg.Pool): Promise<void>; // helpers.ts
```

- [ ] Criar no PostgreSQL um papel `financeiro` e os bancos `financeiro` e `financeiro_test`; preencher `backend/.env`.
- [ ] [Claude] escreve os testes: aplica `.sql` em ordem de nome e registra em `schema_migrations`; segunda execução devolve `[]`; arquivo com erro não deixa nada aplicado dele; `resetDb` lança erro se `current_database()` não termina em `_test`.
- [ ] Run: `npm test -w backend`. Expected: os novos falham.
- [ ] Implementar. Dica: uma transação por arquivo, no mesmo `client`; `pg.types.setTypeParser` para o tipo `date` (OID 1082).
- [ ] Run: todos passam. Commit `feat: conexão e migrações`.

### Task 3: [Você] Esquema do banco

**Aprende:** modelagem, chaves, `CHECK`, `UNIQUE` composto, `ON DELETE`, índices.

**Files:** `backend/migrations/001_inicial.sql`, `backend/test/schema.test.ts`

**Interfaces (Produces):** tabelas e colunas

```
users(id, username unique, password_hash)
sessions(token_hash primary key, user_id, expires_at timestamptz)
categories(id, name unique, kind)
transactions(id, date, amount, description, memo, category_id, source, fitid, occurrence)
category_rules(description_key primary key, category_id)
```

- [ ] [Claude] escreve os testes. O banco deve recusar: `amount` 0; `kind` fora dos três valores; `source` fora de `ofx`/`manual`; nome de categoria repetido; segundo lançamento `ofx` com mesmos `date, amount, memo, occurrence`. Deve aceitar dois manuais idênticos. Apagar um usuário apaga as sessões. Categoria em uso não pode ser apagada.
- [ ] Os testes também esperam as categorias iniciais: Mercado, Alimentação fora, Contas, Transporte, Saúde, Lazer, Compras, Outros (`despesa`); Salário, Outras receitas (`receita`); Transferência/Investimento (`transferencia`).
- [ ] Implementar. Dica: `UNIQUE` parcial (índice com `WHERE source = 'ofx'`).
- [ ] Run: todos passam. Commit `feat: esquema inicial`.

### Task 4: [Claude] Leitura do OFX e sugestão de categoria

**Files:** `backend/src/ofx/parse.ts`, `backend/src/categorize.ts`, `backend/test/ofx.test.ts`, `backend/test/categorize.test.ts`, `backend/test/fixtures/extrato.ofx`

**Interfaces (Produces):**

```ts
export interface ParsedTransaction { fitid: string; date: string; amount: string; name: string; memo: string }
export class OfxError extends Error {}
export function parseOfx(bytes: Uint8Array): ParsedTransaction[];
export function normalizeDescription(text: string): string;
export function suggestCategory(key: string, amount: string): string | null; // nome da categoria
```

OFX 1.02 (SGML). Decodificar como UTF-8 estrito e, se falhar, como windows-1252. A data são os 8 primeiros dígitos de `DTPOSTED`.

- [ ] Testes, com a fixture inventada: `parseOfx(fixture)[0]` é `{ fitid: '1', date: '2026-11-01', amount: '-12.34', name: 'PADARIA SÃO JOÃO', memo: 'Compra no debito: "PADARIA SÃO JOÃO"' }`; os mesmos bytes em windows-1252 dão o mesmo nome; `"20261101120000[-3:BRT]"` vira `2026-11-01`; `"-5"` vira `"-5.00"`; um PDF ou um OFX sem `STMTTRN` lança `OfxError`; um lançamento sem valor lança `OfxError` (nada é aproveitado pela metade).
- [ ] Testes: `normalizeDescription('  Padaria   São João ')` é `'PADARIA SAO JOAO'`; `suggestCategory('SUPERMERCADO X', '-1.00')` é `'Mercado'`; `suggestCategory('FARMACIA X', '-1.00')` é `'Saúde'`; `suggestCategory('FULANO', '-1.00')` é `null`.
- [ ] Rodar e ver falhar; implementar; rodar e ver passar. Conferir também o arquivo de `backend/amostras/` localmente, mostrando só a contagem.
- [ ] Commit `feat: leitura do OFX`.

### Task 5: [Você] Login e sessões

**Aprende:** hash de senha, token de sessão, expiração, cookies.

**Files:** `backend/src/routes/auth.ts`, `backend/src/repositories/auth.ts`, `backend/scripts/create-user.ts`, `backend/test/auth.test.ts`; modificar `app.ts`

**Interfaces:**
- Consumes: `buildApp`, `resetDb`, tabelas `users` e `sessions`.
- Produces: `POST /api/login {username,password}` → 204 + cookie `session`; `POST /api/logout` → 204; hook que responde 401 sem sessão válida; helper de teste `loginAs(app): Promise<string>` (cabeçalho cookie).

- [ ] [Claude] escreve os testes: senha certa dá 204 e cookie `HttpOnly; SameSite=Strict`; senha errada e usuário inexistente dão o mesmo 401; rota protegida sem cookie, com sessão vencida ou após logout dá 401; a sexta tentativa em um minuto dá 429; o banco não contém a senha nem o token em texto puro.
- [ ] Implementar: `argon2` para a senha, `crypto.randomBytes(32)` para o token, SHA-256 do token em `sessions`, validade de 30 dias, `@fastify/cookie`, `@fastify/rate-limit`. `Secure` quando `NODE_ENV=production`.
- [ ] Run: passam. Commit `feat: login`.

### Task 6: [Você] Categorias e lançamentos

**Aprende:** `INSERT/UPDATE/DELETE ... RETURNING`, filtro por intervalo de datas, validação, códigos HTTP.

**Files:** `backend/src/routes/{categories,transactions}.ts`, `backend/src/repositories/{categories,transactions}.ts`, testes correspondentes

**Interfaces (Produces):**
- `GET /api/categories`; `POST /api/categories {name,kind}` → 201; `PATCH /api/categories/:id {name}`
- `GET /api/transactions?month=YYYY-MM` → `Transaction[]`, mais recentes primeiro
- `POST /api/transactions {date,amount,description,categoryId}` → 201, `source: 'manual'`
- `PATCH /api/transactions/:id` (campos parciais); `DELETE /api/transactions/:id` → 204
- Repositório: `listByMonth(pool, month): Promise<Transaction[]>`

- [ ] [Claude] escreve os testes: lançamento em `2026-11-01` aparece em `month=2026-11` e não em `2026-10`; `2026-11-30` não aparece em `2026-12`; `amount` volta como `"-12.34"`; mês, data ou valor inválidos dão 400; nome de categoria repetido dá 409; id inexistente dá 404; `description` com aspas e `'; DROP TABLE` é gravada literalmente.
- [ ] Implementar. Dica: `date >= $1 AND date < $1::date + interval '1 month'`.
- [ ] Run: passam. Commit `feat: categorias e lançamentos`.

### Task 7: [Você] Importação e regras

**Aprende:** inserção em lote numa transação, `ON CONFLICT`, upsert, `JOIN`.

**Files:** `backend/src/routes/imports.ts`, `backend/src/repositories/imports.ts`, `backend/test/imports.test.ts`; modificar `transactions.ts`

**Interfaces:**
- Consumes: `parseOfx`, `normalizeDescription`, `suggestCategory`.
- Produces: `POST /api/imports` (corpo: bytes do arquivo, `application/x-ofx`) → `ImportResult`.

- [ ] [Claude] escreve os testes:
  - importar a fixture dá `imported` igual ao total; reimportar dá `imported: 0`;
  - duas linhas idênticas no mesmo dia entram as duas (`occurrence` 1 e 2), e um segundo arquivo com três acrescenta só uma;
  - arquivo inválido dá 400 e a contagem de lançamentos não muda; falha no meio também não grava nada;
  - categoria: regra salva vence a sugestão; sem as duas fica `null`;
  - `PATCH` de categoria salva a regra pela descrição normalizada e aplica aos de mesma descrição ainda sem categoria;
  - manual de mesmo valor a até 3 dias de um importado aparece em `possibleDuplicates`; a 4 dias, não.
- [ ] Implementar. `occurrence` = posição entre as linhas de mesmos `date, amount, memo` no arquivo.
- [ ] Run: passam. Commit `feat: importação do extrato`.

### Task 8: [Você] Resumo do mês

**Aprende:** `SUM`, `GROUP BY`, `FILTER`, `LEFT JOIN`, `COALESCE`.

**Files:** `backend/src/routes/summary.ts`, `backend/src/repositories/summary.ts`, `backend/test/summary.test.ts`

**Interfaces (Produces):** `GET /api/summary?month=YYYY-MM` → `Summary`.

Regras: `income` soma os positivos e `expense` os negativos (devolvido positivo), ambos sem `transferencia`; sem categoria entra nos totais com o nome `Sem categoria`; `byCategory` tem só despesas, da maior para a menor.

- [ ] [Claude] escreve os testes: receitas 3500.00 e despesas 2680.00 dão `result: "820.00"`; uma transferência de -500.00 não muda nada; `0.10 + 0.20` dá `"0.30"`; mês vazio dá `"0.00"` e `byCategory: []`.
- [ ] Implementar com a soma feita no SQL.
- [ ] Run: passam. Commit `feat: resumo do mês`.

### Task 9: [Claude] Interface: login e resumo

**Files:** `frontend/` (Vite + React), `frontend/src/{api.ts,App.tsx,pages/Login.tsx,pages/Resumo.tsx}`, testes ao lado

**Interfaces:**
- Consumes: rotas das tarefas 5 e 8.
- Produces: `request<T>(path: string, init?: RequestInit): Promise<T>`, que lança `UnauthorizedError` em 401.

- [ ] Testes (Testing Library, `fetch` simulado): 401 mostra o login; resumo mostra `R$ 820,00` e as barras em ordem; falha de rede ou 500 mostra "Não foi possível carregar" e nenhum valor.
- [ ] Implementar a tela A aprovada: ‹ mês ›, resultado, receitas, despesas, barras, "Importar extrato", barra inferior Gastos / Carteira ("em breve").
- [ ] Rodar testes; abrir no navegador em largura de celular. Commit `feat: tela de resumo`.

### Task 10: [Claude] Interface: lançamentos e importação

**Files:** `frontend/src/pages/{Lancamentos.tsx,Importar.tsx,Categorias.tsx}`, testes ao lado

**Interfaces:** Consumes: rotas das tarefas 6 e 7.

- [ ] Testes: trocar a categoria chama o `PATCH` e atualiza a lista; lançamento manual de despesa envia valor negativo (`"12,50"` vira `"-12.50"`); a importação mostra quantos entraram e foram ignorados; cada possível duplicata oferece "Apagar o manual" ou "Manter os dois"; erro da API aparece na tela.
- [ ] Implementar; após importar, avisar para apagar o arquivo baixado.
- [ ] Rodar testes; percorrer o fluxo com a fixture. Commit `feat: lançamentos e importação`.

### Task 11: [Você] Backup e restauração

**Aprende:** exportação, restauração em transação, sequências, `pg_dump`/`pg_restore`.

**Files:** `backend/src/routes/export.ts`, `backend/scripts/restore.ts`, `backend/test/backup.test.ts`; [Claude] acrescenta o botão na interface

**Interfaces (Produces):** `GET /api/export` → JSON com `categories`, `transactions`, `categoryRules`; `restore(pool, data): Promise<void>`.

- [ ] [Claude] escreve os testes: exportar, `resetDb`, restaurar e exportar de novo dá o mesmo JSON; criar um lançamento depois funciona (sequências ajustadas); `restore` em banco que já tem lançamentos lança erro e não altera nada; o export não contém `users` nem `sessions`.
- [ ] Implementar. Dica: `setval(pg_get_serial_sequence(...), ...)`.
- [ ] Run: passam. Depois, fazer um `pg_dump` do banco local e restaurar em um banco novo. Commit `feat: backup`.

### Task 12: [Você, com guia] PWA e publicação

**Aprende:** variáveis de ambiente, TLS com o banco, migrações em produção.

**Files:** `frontend/vite.config.ts` e ícones ([Claude]); `backend/src/app.ts` (servir `frontend/dist`); `docs/publicacao.md`

- [ ] [Claude] configura o `vite-plugin-pwa`, sem guardar respostas de `/api` em cache.
- [ ] Juntos: escolher hospedagem gratuita do serviço e do PostgreSQL, conferindo na página oficial os limites atuais (pausa por inatividade, validade do banco, backups). Criar as contas é com você.
- [ ] Publicar com `DATABASE_URL` usando `sslmode=verify-full` e `NODE_ENV=production`; rodar as migrações; criar o usuário.
- [ ] Verificar: `curl -i <url>/api/summary?month=2026-11` dá 401; o login funciona; o Chrome no Android oferece instalar.
- [ ] Testar a restauração do backup com dados inventados; só então importar o extrato real.
- [ ] Anotar os passos em `docs/publicacao.md`. Commit `docs: publicação`.
