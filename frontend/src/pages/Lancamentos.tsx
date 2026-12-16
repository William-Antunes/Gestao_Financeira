import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { Category, Transaction } from '../../../backend/src/types.js';
import { request, sendJson } from '../api.js';
import { dayLabel, formatMoney, monthLabel, parseAmount, toMonth } from '../format.js';
import { useApiError } from '../useApiError.js';

type Editando = Transaction | 'novo' | null;

export function Lancamentos({ mes, onUnauthorized }: { mes: string; onUnauthorized: () => void }) {
  const [lista, setLista] = useState<Transaction[] | null>(null);
  const [categorias, setCategorias] = useState<Category[]>([]);
  const [editando, setEditando] = useState<Editando>(null);
  const { erro, setErro, falhar } = useApiError(onUnauthorized);

  const carregar = useCallback(
    () => request<Transaction[]>(`/api/transactions?month=${mes}`).then(setLista).catch(falhar),
    [mes, falhar],
  );

  useEffect(() => {
    carregar();
    request<Category[]>('/api/categories').then(setCategorias).catch(falhar);
  }, [carregar, falhar]);

  // Depois de qualquer mudança a lista é recarregada: uma regra pode ter alterado outros lançamentos.
  async function mudar(acao: () => Promise<unknown>) {
    setErro('');
    try {
      await acao();
      setEditando(null);
      await carregar();
    } catch (error) {
      falhar(error);
    }
  }

  return (
    <main>
      <header className="titulo">
        <a href="#/">Voltar</a>
        <h1>Lançamentos de {monthLabel(mes)}</h1>
      </header>
      <div className="acoes">
        <button className="principal" onClick={() => { setErro(''); setEditando('novo'); }}>Novo lançamento</button>
        <a href="#/categorias">Categorias</a>
      </div>
      {erro && <p className="aviso" role="alert">{erro}</p>}

      {editando && (
        <Formulario
          key={editando === 'novo' ? 'novo' : editando.id}
          mes={mes}
          atual={editando === 'novo' ? null : editando}
          categorias={categorias}
          onErro={setErro}
          onFechar={() => setEditando(null)}
          onMudar={mudar}
        />
      )}

      {lista === null && !erro && <p className="estado">Carregando…</p>}
      {lista?.length === 0 && <p className="estado">Nenhum lançamento neste mês.</p>}
      <ul className="lancamentos">
        {lista?.map((t) => (
          <li key={t.id}>
            <span className="dia">{dayLabel(t.date)}</span>
            <span className="descricao">{t.description}</span>
            <span className={t.amount.startsWith('-') ? 'quantia' : 'quantia entrada'}>{formatMoney(t.amount)}</span>
            <select
              aria-label={`Categoria de ${t.description}`}
              value={t.categoryId ?? ''}
              onChange={(e) => mudar(() => sendJson('PATCH', `/api/transactions/${t.id}`,
                { categoryId: e.target.value ? Number(e.target.value) : null }))}
            >
              <option value="">Sem categoria</option>
              {categorias.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button className="link" aria-label={`Editar ${t.description}`} onClick={() => { setErro(''); setEditando(t); }}>
              Editar
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}

interface FormProps {
  mes: string;
  atual: Transaction | null;
  categorias: Category[];
  onErro: (mensagem: string) => void;
  onFechar: () => void;
  onMudar: (acao: () => Promise<unknown>) => void;
}

function Formulario({ mes, atual, categorias, onErro, onFechar, onMudar }: FormProps) {
  const [confirmando, setConfirmando] = useState(false);
  // Data e valor do extrato ficam travados: se mudassem, a próxima importação criaria o lançamento de novo.
  const doExtrato = atual?.source === 'ofx';
  const hoje = new Date();
  const dataInicial = atual?.date
    ?? (toMonth(hoje) === mes ? `${mes}-${String(hoje.getDate()).padStart(2, '0')}` : `${mes}-01`);

  function salvar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const campos = new FormData(event.currentTarget);
    const description = String(campos.get('description')).trim();
    if (!description) return onErro('Escreva uma descrição.');

    let dados: Partial<Transaction> = { description };
    if (!doExtrato) {
      const valor = parseAmount(String(campos.get('amount')));
      if (!valor) return onErro('Valor inválido. Use algo como 12,50.');
      const date = String(campos.get('date'));
      if (!date) return onErro('Escolha a data.');
      dados = { date, amount: campos.get('tipo') === 'despesa' ? `-${valor}` : valor, description };
    }

    if (!atual) {
      const categoria = String(campos.get('categoryId'));
      onMudar(() => sendJson('POST', '/api/transactions',
        { ...dados, categoryId: categoria ? Number(categoria) : null }));
      return;
    }
    const mudancas = Object.fromEntries(
      Object.entries(dados).filter(([campo, valor]) => valor !== atual[campo as keyof Transaction]));
    onMudar(() => sendJson('PATCH', `/api/transactions/${atual.id}`, mudancas));
  }

  return (
    <form className="formulario" onSubmit={salvar} noValidate>
      <label>
        Descrição
        <input name="description" defaultValue={atual?.description} maxLength={200} />
      </label>
      <label>
        Valor
        <input name="amount" inputMode="decimal" disabled={doExtrato}
          defaultValue={atual ? atual.amount.replace('-', '').replace('.', ',') : ''} />
      </label>
      <fieldset disabled={doExtrato}>
        <label><input type="radio" name="tipo" value="despesa" defaultChecked={!atual || atual.amount.startsWith('-')} />Despesa</label>
        <label><input type="radio" name="tipo" value="receita" defaultChecked={!!atual && !atual.amount.startsWith('-')} />Receita</label>
      </fieldset>
      <label>
        Data
        <input name="date" type="date" defaultValue={dataInicial} disabled={doExtrato} />
      </label>
      {!atual && (
        <label>
          Categoria
          <select name="categoryId" defaultValue="">
            <option value="">Sem categoria</option>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      )}
      {doExtrato && <p className="estado">Veio do extrato: data e valor não mudam. Se apagar, ele volta na próxima importação.</p>}
      <button className="principal">Salvar</button>
      <div className="acoes">
        <button type="button" className="link" onClick={onFechar}>Cancelar</button>
        {atual && (
          <button type="button" className="link perigo" onClick={() => {
            if (!confirmando) return setConfirmando(true);
            onMudar(() => request(`/api/transactions/${atual.id}`, { method: 'DELETE' }));
          }}>
            {confirmando ? 'Confirmar exclusão' : 'Apagar'}
          </button>
        )}
      </div>
    </form>
  );
}
