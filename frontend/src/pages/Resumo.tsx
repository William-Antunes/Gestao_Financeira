import { useEffect, useState } from 'react';
import type { Summary } from '../../../backend/src/types.js';
import { request, UnauthorizedError } from '../api.js';
import { formatMoney, monthLabel, shiftMonth, toMonth } from '../format.js';
import { Water } from '../Wave.js';

type Estado = { tipo: 'carregando' } | { tipo: 'erro' } | { tipo: 'pronto'; resumo: Summary };

export function Resumo({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [mes, setMes] = useState(() => toMonth(new Date()));
  const [estado, setEstado] = useState<Estado>({ tipo: 'carregando' });
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    // Ignora a resposta de um mês que já não está na tela.
    let atual = true;
    setEstado({ tipo: 'carregando' });
    request<Summary>(`/api/summary?month=${mes}`)
      .then((resumo) => atual && setEstado({ tipo: 'pronto', resumo }))
      .catch((error) => {
        if (!atual) return;
        if (error instanceof UnauthorizedError) onUnauthorized();
        else setEstado({ tipo: 'erro' });
      });
    return () => {
      atual = false;
    };
  }, [mes, tentativa, onUnauthorized]);

  return (
    <>
      <main>
        <header className="mes">
          <button aria-label="Mês anterior" onClick={() => setMes(shiftMonth(mes, -1))}>‹</button>
          <h1 aria-live="polite">{monthLabel(mes)}</h1>
          <button aria-label="Próximo mês" onClick={() => setMes(shiftMonth(mes, 1))}>›</button>
        </header>

        {/* O tanque fica sempre na tela, para a água deslizar de um mês ao outro. */}
        <section className="tanque">
          <Water level={nivel(estado)} />
          <div className="texto">
            {estado.tipo === 'carregando' && <p>Carregando…</p>}
            {estado.tipo === 'erro' && (
              <>
                <p className="aviso" role="alert">Não foi possível carregar o resumo. Confira a conexão.</p>
                <button className="secundario" onClick={() => setTentativa(tentativa + 1)}>Tentar de novo</button>
              </>
            )}
            {estado.tipo === 'pronto' && <Resultado resumo={estado.resumo} />}
          </div>
        </section>

        {estado.tipo === 'pronto' && <Numeros resumo={estado.resumo} />}

        <div className="importar">
          <button className="principal" disabled>Importar extrato</button>
          <p>A importação pela tela chega na próxima etapa.</p>
        </div>
      </main>

      <nav>
        <span aria-current="page">Gastos</span>
        <span className="em-breve">Carteira, em breve</span>
      </nav>
    </>
  );
}

// Parte da receita que sobrou: é o nível da água.
function nivel(estado: Estado): number {
  if (estado.tipo !== 'pronto') return 0;
  const { income, result } = estado.resumo;
  return Number(income) > 0 ? Math.max(0, Number(result)) / Number(income) : 0;
}

function Resultado({ resumo }: { resumo: Summary }) {
  const { income, result } = resumo;
  const sobra = Number(result);
  const titulo = sobra > 0 ? 'Sobrou este mês' : sobra < 0 ? 'Faltou este mês' : 'Resultado do mês';
  const legenda =
    Number(income) === 0 ? 'Nenhuma receita neste mês'
    : sobra < 0 ? 'Você gastou mais do que entrou'
    : `${Math.round((sobra / Number(income)) * 100)}% do que entrou`;

  return (
    <>
      <h2>{titulo}</h2>
      <p className={sobra < 0 ? 'valor negativo' : 'valor'}>{formatMoney(String(Math.abs(sobra)))}</p>
      <p data-testid="legenda">{legenda}</p>
    </>
  );
}

function Numeros({ resumo }: { resumo: Summary }) {
  const { income, expense, byCategory } = resumo;

  return (
    <>
      <dl className="totais">
        <div>
          <dt>Receitas</dt>
          <dd>{formatMoney(income)}</dd>
        </div>
        <div>
          <dt>Despesas</dt>
          <dd>{formatMoney(expense)}</dd>
        </div>
      </dl>

      <section className="categorias">
        <h2>Para onde foi</h2>
        {byCategory.length === 0 ? (
          <p className="estado">Nenhuma despesa neste mês. Importe o extrato para começar.</p>
        ) : (
          <ul>
            {byCategory.map((c, ordem) => (
              <li key={c.categoryId ?? 'sem'} style={{ animationDelay: `${ordem * 70}ms` }}>
                <span>{c.name}</span>
                <span>{formatMoney(c.total)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
