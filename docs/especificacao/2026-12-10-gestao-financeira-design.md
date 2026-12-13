# Gestão financeira pessoal: documento do projeto

Data: 10/12/2026. Os itens marcados com **(proposta)** foram preenchidos pelo assistente e ainda não foram decididos pelo dono do projeto.

## Intenção

Uma aplicação de uso pessoal, usada principalmente no celular (Android), para controlar receitas e despesas e, depois, acompanhar uma carteira de ações. O projeto também serve para o dono **aprender mais, principalmente banco de dados**. Ele sabe programar e já fez um dashboard de faculdade com PostgreSQL e Prisma.

Situação atual: os gastos não são anotados em lugar nenhum, e as ações são vistas pelo app do Banco Inter. A conta e o cartão (somente débito) são do Inter.

**(proposta)** Sinal de sucesso: depois de três meses, os extratos continuam sendo importados, os totais conferem com o extrato do Inter, e o dono escreveu e entende o SQL do projeto.

## Objetivos

- Registrar gastos com pouco esforço, pela importação do extrato.
- Abrir e usar tudo pelo celular, de qualquer lugar.
- Aprender PostgreSQL na prática.
- Proteger os dados financeiros no servidor.
- Permitir, no futuro, outros tipos de investimento.

## Fora do escopo (primeira versão)

- Conexão automática com o banco (Open Finance).
- Fatura de cartão de crédito.
- FIIs, ETFs, renda fixa e ativos do exterior.
- **(proposta)** Cadastro público de usuários, uso sem internet, orçamentos e metas, cálculo de imposto de renda, envio de ordens.

## O que não pode acontecer

- Outra pessoa acessar os dados.
- Alimentar o app dar tanto trabalho que ele seja abandonado.
- **(proposta)** Mostrar um número errado ou desatualizado sem avisar.

## Restrições

- O app lê o extrato do Inter em **OFX**.
- OFX conferido em um arquivo de exemplo (em `backend/amostras/`, fora do git): versão 1.02 (formato SGML antigo); declara charset 1252, mas o conteúdo lê como UTF-8; cada lançamento tem FITID (único dentro do arquivo), NAME e MEMO. Falta confirmar se o FITID se mantém entre exportações do mesmo período.
- Banco de dados: **PostgreSQL em um servidor na nuvem** (decidido).
- Operações de ações vêm da Área do Investidor da B3, que exporta Excel (histórico desde novembro de 2019).
- Cotações vêm de um serviço gratuito. No plano gratuito da brapi: atraso de cerca de 30 minutos, 3 meses de histórico, 1 ação por consulta. O limite mensal aparece como 1.000 ou 15.000 em páginas diferentes do próprio site; projetar para 1.000.
- O gráfico da carteira pode começar com 3 meses de histórico (decidido).
- Hoje a carteira tem só ações brasileiras.

## Abordagens consideradas

| Abordagem | Ganha | Perde |
|---|---|---|
| **PWA + backend + PostgreSQL na nuvem (escolhida)** | Abre em qualquer lugar; aprende a publicar e proteger um banco real | Dados em uma empresa terceira; login e backend a construir; limites do plano gratuito |
| PostgreSQL no computador do dono | Dados em casa | Computador ligado; rede privada para usar fora |
| PostgreSQL dentro do navegador (PGlite) | Dados no celular, sem servidor | Não ensina a operar um servidor de banco |
| SQLite dentro do navegador | Maduro e leve | Tipagem frouxa; não aprofunda PostgreSQL |

O dono escolheu o PostgreSQL em servidor na nuvem. A interface continua sendo uma PWA (aplicativo nativo foi descartado pelo trabalho de publicação).

## Arquitetura

- **Interface:** PWA instalável. **(proposta)** TypeScript, React e Vite.
- **Backend:** API que é a única a falar com o banco. **(proposta)** TypeScript com Node.
- **Banco:** PostgreSQL. **(proposta)** Sem Prisma nem outro ORM: SQL escrito à mão, incluindo tabelas, restrições, consultas e migrações versionadas. Valores em `numeric`.
- **Divisão do trabalho:** o dono quer participar da construção do backend para entender o todo. Ele escreve o SQL e o código do backend, com orientação e revisão do assistente. **(proposta)** O assistente faz as telas, a configuração inicial do projeto e a leitura do arquivo OFX, explicando como se ligam ao backend. O plano deve dar ao dono uma tarefa pequena de cada vez, com o que fazer, o que aprender com ela e como testar.
- **Desenvolvimento:** PostgreSQL no computador do dono, com dados inventados. Dados reais só vão para a nuvem depois que o login e a proteção estiverem prontos.

## Como funciona

Interface em português, valores em reais. Barra inferior com duas áreas: **Gastos** e **Carteira**.

Entrega em duas etapas, cada uma utilizável sozinha: primeiro Gastos, depois Carteira. **Por enquanto só a etapa 1 será planejada e construída.**

### Etapa 1: Gastos

**Entrada:** o app pede login.

**Tela inicial (resumo do mês):** navegação entre meses, resultado do mês (receitas menos despesas, que não é o saldo da conta), total de receitas, total de despesas, barras por categoria e botão "Importar extrato". Os lançamentos ficam a um toque.

**Importação:**
- Lê o arquivo OFX do Inter.
- **(proposta)** Sugere uma categoria por lançamento; o dono confere e corrige; o app lembra a correção para descrições iguais.
- **(proposta)** Reimportar um período repetido não duplica lançamentos.
- **(proposta)** Um lançamento manual parecido com um importado (mesmo valor, data próxima) é apontado para o dono decidir.
- **(proposta)** Arquivo inválido não grava nada e mostra o motivo.

**(proposta)** Categorias iniciais: Mercado, Alimentação fora, Contas, Transporte, Saúde, Lazer, Compras, Outros; para entradas, Salário e Outras receitas. O dono pode criar e renomear. Existe a categoria **Transferência/Investimento**, que não entra nos totais, para que dinheiro enviado à corretora não conte como gasto.

**Lançamentos:** lista do mês, com edição, exclusão e lançamento manual.

**(proposta) Backup:** botão que exporta todos os dados em um arquivo, além do que o provedor oferecer. Restaurar o backup é testado antes de os dados reais entrarem.

### Etapa 2: Carteira (referência, ainda não será planejada)

**Aba Evolução (abre primeiro):** patrimônio atual, lucro ou prejuízo em reais e em percentual, gráfico com o valor da carteira e o total investido ao longo do tempo, e proventos recebidos.

**Aba Ações:** por ação, quantidade, preço médio, cotação, valor atual e lucro ou prejuízo. **(proposta)** Também as vendas já realizadas e seu resultado.

**Entrada de dados:**
- Importa a planilha de negociações da B3.
- **(proposta)** Lançamento e correção manuais, inclusive de desdobramento, grupamento e bonificação.
- **(proposta)** Proventos vêm da planilha de movimentação da B3 ou são lançados à mão.
- **(proposta)** Cadastro de **posição inicial** (ação, quantidade, preço médio, data), para o que a planilha da B3 não explica: compras anteriores a novembro de 2019, transferências ou subscrições.
- **(proposta)** Ativo ainda não suportado (FII, ETF, BDR) é ignorado, com aviso de que não está nos totais.
- **(proposta)** Códigos do mercado fracionário (PETR4F) contam como a ação normal (PETR4).
- Reimportar não duplica operações.

**(proposta) Cálculos:**
- Preço médio ponderado das compras.
- Lucro em aberto: valor atual menos o custo das ações que ainda estão na carteira.
- Rentabilidade: (lucro em aberto + lucro realizado + proventos) dividido pelo total comprado. É uma conta simples, que não pondera pelo tempo, e pode ser diferente da que o Inter mostra.

**Cotações:**
- Consultadas pelo servidor ao abrir a carteira e por botão de atualizar, respeitando o limite do serviço.
- **(proposta)** Os preços ficam no banco; o histórico começa com 3 meses e cresce com o uso. Períodos sem preço não são inventados.
- A tela mostra o horário da cotação.
- Ao serviço de cotações vão apenas os códigos das ações.

**Futuro:** cada ativo tem um tipo, para incluir outros investimentos sem refazer os dados.

## Segurança e privacidade

- O app nunca pede a senha do banco ou da B3.
- **(proposta)** Um único usuário, criado pelo dono, sem cadastro aberto. Senha guardada apenas como hash; tentativas de login limitadas.
- Todo acesso aos dados exige login; o banco não é acessado direto pela interface.
- Conexões criptografadas (HTTPS e TLS com o banco).
- Consultas sempre parametrizadas, para impedir injeção de SQL.
- Senhas e chaves ficam em variáveis de ambiente no servidor, fora do código e do git.
- **(proposta)** O arquivo OFX é processado e não fica guardado no servidor.
- **(proposta)** Sem estatísticas de uso, anúncios ou scripts carregados de terceiros.

## Fica a cargo de quem constrói

Bibliotecas, provedores de hospedagem (com plano gratuito), forma do login, aparência visual detalhada e testes.
