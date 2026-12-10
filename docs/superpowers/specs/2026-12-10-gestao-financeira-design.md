# Gestão financeira pessoal: documento do projeto

Data: 10/12/2026. Os itens marcados com **(proposta)** foram preenchidos pelo assistente e ainda não foram decididos pelo dono do projeto.

## Intenção

Uma aplicação de uso pessoal, usada principalmente no celular, para controlar receitas e despesas e acompanhar uma carteira de ações.

Situação atual: os gastos não são anotados em lugar nenhum, e as ações são vistas pelo app do Banco Inter. A conta e o cartão (somente débito) são do Inter.

O que se quer: ver o resumo do mês e para onde o dinheiro foi; acompanhar a evolução da carteira, o lucro ou prejuízo e a rentabilidade em gráficos.

**(proposta)** Sinal de sucesso: depois de três meses, os extratos continuam sendo importados e os números batem com os do Inter.

## Objetivos

- Registrar gastos com pouco esforço, pela importação do extrato.
- Abrir e usar tudo pelo celular.
- Manter os dados financeiros no próprio aparelho.
- Permitir, no futuro, outros tipos de investimento.

## Fora do escopo (primeira versão)

- Conexão automática com o banco (Open Finance).
- Login, servidor, sincronização entre aparelhos.
- Fatura de cartão de crédito.
- FIIs, ETFs, renda fixa e ativos do exterior.
- **(proposta)** Orçamentos e metas, cálculo de imposto de renda, envio de ordens.

## O que não pode acontecer

- Dados financeiros saírem do celular.
- Alimentar o app dar tanto trabalho que ele seja abandonado.
- **(proposta)** Mostrar um número errado ou desatualizado sem avisar.

## Restrições

- O dono baixa o extrato do Inter em PDF, OFX ou CSV. O app usa **OFX**.
- Operações de ações vêm da Área do Investidor da B3, que exporta Excel (histórico desde novembro de 2019).
- Cotações vêm de um serviço gratuito. No plano gratuito da brapi: atraso de cerca de 30 minutos, 3 meses de histórico, 1 ação por consulta. O limite mensal aparece como 1.000 ou 15.000 em páginas diferentes do próprio site; projetar para 1.000.
- O celular é **Android**.
- O gráfico da carteira pode começar com 3 meses de histórico (decidido).
- OFX do Inter conferido em um arquivo de exemplo: versão 1.02 (formato SGML antigo); declara charset 1252, mas o conteúdo lê como UTF-8; cada lançamento tem FITID (único dentro do arquivo), NAME e MEMO. Falta confirmar se o FITID se mantém entre exportações do mesmo período.

- Hoje a carteira tem só ações brasileiras (informado pelo dono).

## Abordagens consideradas

| Abordagem | Ganha | Perde |
|---|---|---|
| **PWA com dados no celular (escolhida)** | Funciona em qualquer lugar, sem servidor com dados, instala sem loja | Dados presos ao aparelho; depende de backup |
| Online com login | Mesmos dados em vários aparelhos | Dados em servidor, mais trabalho de segurança |
| Rodar no computador e acessar pelo celular | Dados em casa | Computador ligado; rede privada para usar fora |
| Aplicativo nativo | Armazenamento mais robusto | Publicar ou instalar por fora, sobretudo no iPhone |

A PWA com dados no celular foi escolhida por atender o uso no celular e a preocupação com segurança com menos peças.

## Como funciona

Interface em português, valores em reais. Barra inferior com duas áreas: **Gastos** e **Carteira**.

Entrega em duas etapas, cada uma utilizável sozinha: primeiro Gastos, depois Carteira. **Por enquanto só a etapa 1 será planejada e construída.**

### Etapa 1: Gastos

**Tela inicial (resumo do mês):** navegação entre meses, resultado do mês (receitas menos despesas, que não é o saldo da conta), total de receitas, total de despesas, barras por categoria e botão "Importar extrato". Os lançamentos ficam a um toque.

**Importação:**
- Lê o arquivo OFX do Inter.
- **(proposta)** Sugere uma categoria por lançamento; o dono confere e corrige; o app lembra a correção para descrições iguais.
- **(proposta)** Reimportar um período repetido não duplica lançamentos.
- **(proposta)** Um lançamento manual parecido com um importado (mesmo valor, data próxima) é apontado para o dono decidir.
- **(proposta)** Arquivo inválido não grava nada e mostra o motivo.

**(proposta)** Categorias iniciais: Mercado, Alimentação fora, Contas, Transporte, Saúde, Lazer, Compras, Outros; para entradas, Salário e Outras receitas. O dono pode criar e renomear. Existe a categoria **Transferência/Investimento**, que não entra nos totais, para que dinheiro enviado à corretora não conte como gasto.

**Lançamentos:** lista do mês, com edição, exclusão e lançamento manual.

**Backup:** botão que exporta todos os dados em um arquivo, e opção de restaurar a partir dele. **(proposta)** O app avisa quando o último backup tem mais de 30 dias.

### Etapa 2: Carteira

**Aba Evolução (abre primeiro):** patrimônio atual, lucro ou prejuízo em reais e em percentual, gráfico com o valor da carteira e o total investido ao longo do tempo, e proventos recebidos.

**Aba Ações:** por ação, quantidade, preço médio, cotação, valor atual e lucro ou prejuízo. **(proposta)** Também as vendas já realizadas e seu resultado.

**Entrada de dados:**
- Importa a planilha de negociações da B3.
- **(proposta)** Lançamento e correção manuais, inclusive de desdobramento, grupamento e bonificação.
- **(proposta)** Proventos vêm da planilha de movimentação da B3 ou são lançados à mão.
- **(proposta)** Cadastro de **posição inicial** (ação, quantidade, preço médio, data), para o que a planilha da B3 não explica: compras anteriores a novembro de 2019, transferências ou subscrições.
- **(proposta)** Se a planilha trouxer um ativo que ainda não é suportado (FII, ETF, BDR), o app o ignora e avisa que ele não está nos totais.
- **(proposta)** Códigos do mercado fracionário (PETR4F) contam como a ação normal (PETR4).
- Reimportar não duplica operações.

**(proposta) Cálculos:**
- Preço médio ponderado das compras.
- Lucro em aberto: valor atual menos o custo das ações que ainda estão na carteira.
- Rentabilidade: (lucro em aberto + lucro realizado + proventos) dividido pelo total comprado. É uma conta simples, que não pondera pelo tempo, e pode ser diferente da que o Inter mostra.

**Cotações:**
- Consultadas ao abrir a carteira e por botão de atualizar, respeitando o limite do serviço.
- **(proposta)** Os preços ficam guardados; o histórico começa com 3 meses e cresce com o uso. Períodos sem preço não são inventados.
- A tela mostra o horário da cotação. Sem internet, mostra o último preço guardado e avisa.
- Ao serviço vão apenas os códigos das ações, nunca quantidades ou valores.
- A chave de acesso do serviço é digitada no app e guardada no aparelho.

**Futuro:** cada ativo tem um tipo, para incluir outros investimentos sem refazer os dados.

## Segurança e privacidade

- O app nunca pede a senha do banco ou da B3.
- Só o código da aplicação é publicado na internet; os dados ficam no armazenamento do celular.
- **(proposta)** Sem estatísticas de uso, anúncios ou scripts carregados de terceiros.
- **(proposta)** Sem senha própria nem criptografia no app; a proteção é o bloqueio de tela do celular.
- Os arquivos de extrato e backup contêm dados pessoais; o app lembra de guardá-los com cuidado ou apagá-los.

## Fica a cargo de quem constrói

Linguagem, bibliotecas, forma de armazenamento no aparelho, hospedagem gratuita, aparência visual detalhada e testes. Antes de construir, confirmar o formato real do OFX do Inter e das planilhas da B3 com arquivos de exemplo fornecidos pelo dono (guardados fora do controle de versão).
