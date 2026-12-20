# Carteira, parte 1: ganhos e perdas

Data: 16/12/2026.

## Para que serve

Ver quanto ganhei ou perdi em cada ação e na carteira toda, pelo celular. É a base para a parte 2 (ações em alta e recomendações por pontuação de regras), que terá seu próprio documento.

## O que entra

- Importar a planilha de negociações da B3.
- Lançar e corrigir operações à mão, incluindo posição inicial, desdobramento, grupamento e bonificação.
- Por ação: quantidade, preço médio, cotação, valor atual, lucro em aberto (R$ e %) e lucro já realizado nas vendas.
- No total: valor investido, valor atual, lucro em aberto e lucro realizado.
- Gráfico da evolução: valor da carteira e total investido ao longo do tempo.
- Horário da cotação sempre visível.

## O que fica para depois

Ações em alta, recomendações, proventos, FIIs, ETFs, BDRs, imposto de renda.

## Abordagens consideradas

| Abordagem | Ganha | Perde |
|---|---|---|
| **Guardar cada operação e calcular a posição (escolhida)** | Preço médio e lucro realizado saem sozinhos; dá para montar o gráfico | Precisa das operações antigas ou de uma posição inicial |
| Guardar só a posição atual, digitada | Bem mais simples | Sem lucro realizado nem evolução; atualizar à mão a cada compra |

## Banco de dados

| Tabela | Guarda |
|---|---|
| `operacoes` | data, código, tipo (compra, venda, posição inicial, ajuste), quantidade, preço, origem |
| `cotacoes` | código, data, preço, horário da consulta; uma linha por código e dia |

## Cálculos

- Preço médio: média ponderada das compras. Venda não muda o preço médio.
- Lucro realizado: (preço de venda − preço médio) × quantidade vendida.
- Lucro em aberto: (cotação − preço médio) × quantidade atual.
- Taxas e impostos não entram, então os números podem diferir um pouco dos do Inter.
- No mesmo dia, as compras são contadas antes das vendas.
- O código fracionário (PETR4F) conta como a ação normal (PETR4).

## Cotações

- O servidor consulta a brapi ao abrir a carteira, se a última consulta tiver mais de 30 minutos.
- Se o serviço falhar, a tela mostra o último preço e o horário dele.
- A chave da brapi fica em variável de ambiente no servidor.
- Só os códigos das ações são enviados.
- O histórico começa com 3 meses e cresce com o uso.

## Quando algo não fecha

- Venda maior que a quantidade em carteira: a ação é marcada como incompleta, pedindo a posição inicial, e fica fora dos totais com aviso.
- Ação sem cotação: aparece sem valor atual, nunca como zero.
- Reimportar a mesma planilha não duplica operações.
- Ativo não suportado na planilha é ignorado, com aviso.

## Backup

O backup passa a incluir as duas tabelas novas e continua aceitando arquivos antigos na restauração.

## Ordem de construção

1. Tabelas.
2. Lançamento manual e posição por ação.
3. Importação da planilha da B3.
4. Cotações.
5. Telas.
6. Gráfico e backup.
