# Publicação: Render (app) e Neon (banco)

Os limites dos planos gratuitos mudam: confira-os no cadastro.

## 1. GitHub (no terminal do VS Code, na pasta do projeto)

1. O repositório pode ficar público, desde que senhas, extratos e backups continuem fora do git.
   O `.gitignore` já cuida disso; antes de um `git add` novo, confira o `git status`.
2. Enviar o código:

   ```bash
   git push -u origin master
   git push -u origin controle-de-gastos
   ```

## 2. Backup dos seus dados

No app do computador, toque em **Fazer backup**. Guarde o arquivo.

## 3. Neon (banco)

1. **New project**, PostgreSQL 16 ou mais novo, região **US East (Ohio)**, a mesma do app.
2. Em **Connect**, copie o endereço de conexão. Ele tem a senha do banco: não cole em conversa nem em arquivo do projeto.
3. Troque `sslmode=require` por `sslmode=verify-full`.

## 4. Levar os dados para o banco novo (no seu terminal)

```bash
read -s -p "Endereço do Neon: " DATABASE_URL; echo; export DATABASE_URL
npm run migrate -w backend
read -p "Usuário: " USUARIO
read -s -p "Senha nova, longa e só sua: " NOVA_SENHA; echo; export NOVA_SENHA
npm run create-user -w backend -- "$USUARIO"
npm run restore -w backend -- ~/Downloads/financeiro-backup-AAAA-MM-DD.json
unset DATABASE_URL NOVA_SENHA
```

Enquanto `DATABASE_URL` estiver definida no terminal, ela vale no lugar da do `.env`.
Por isso o `unset` no fim.

## 5. Render (app)

1. **New → Blueprint**, ligue a sua conta do GitHub e autorize **só este repositório**.
2. Escolha o repositório e a branch `controle-de-gastos`. O Render lê o arquivo `render.yaml`.
3. No campo `DATABASE_URL`, cole o endereço do Neon (com `verify-full`).
4. **Apply** e espere o build terminar.

## 6. Conferir

```bash
curl -i "https://SEU-APP.onrender.com/api/summary?month=2026-11"
```

Deve responder **401**. Depois abra o endereço, entre e confira os valores.

## 7. Instalar no Android

Abra o endereço no Chrome do celular, menu **⋮ → Instalar app** (ou "Adicionar à tela inicial").

## Depois

- Atualizar: `git push` e, no Render, **Manual Deploy**.
- A primeira abertura depois de 15 minutos parado leva cerca de 1 minuto.
- Faça backup de vez em quando, principalmente depois de importar.
- O limite de 5 tentativas de login por minuto vale para todos os visitantes juntos, porque o
  Render fica na frente do app. Se alguém ficar tentando, você pode ter que esperar.
