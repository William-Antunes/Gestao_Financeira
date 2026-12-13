# Projeto Financeiro

Aplicação pessoal de gestão financeira para o celular: importa o extrato OFX do banco, categoriza os lançamentos e mostra o resumo do mês. Uma etapa futura traz o acompanhamento de uma carteira de ações.

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `backend/` | API em Node + TypeScript (Fastify) e banco PostgreSQL com SQL escrito à mão |
| `frontend/` | Interface (PWA instalável no celular) |
| `docs/` | Especificação, plano de construção, telas e guia de estudo |

## Rodando o backend

Requer Node 22 e PostgreSQL 16.

```bash
npm install
cp backend/.env.example backend/.env   # preencha a senha do banco
npm run migrate -w backend             # cria as tabelas
npm test -w backend                    # testes (usam o banco *_test)
npm run dev -w backend                 # servidor em http://localhost:3000
```

Veja `docs/especificacao/` para o que o projeto faz e `docs/plano/` para a ordem de construção.
