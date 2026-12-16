import { useCallback, useEffect, useState, type FormEvent } from 'react';
import type { Category } from '../../../backend/src/types.js';
import { request, sendJson } from '../api.js';
import { useApiError } from '../useApiError.js';

export function Categorias({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [lista, setLista] = useState<Category[]>([]);
  const { erro, setErro, falhar } = useApiError(onUnauthorized);

  const carregar = useCallback(
    () => request<Category[]>('/api/categories').then(setLista).catch(falhar),
    [falhar],
  );
  useEffect(() => { carregar(); }, [carregar]);

  async function salvar(event: FormEvent<HTMLFormElement>, method: string, path: string) {
    event.preventDefault();
    const form = event.currentTarget;
    const campos = Object.fromEntries(new FormData(form));
    setErro('');
    try {
      await sendJson(method, path, campos);
      if (method === 'POST') form.reset();
      await carregar();
    } catch (error) {
      falhar(error);
    }
  }

  return (
    <main>
      <header className="titulo">
        <a href="#/lancamentos">Voltar</a>
        <h1>Categorias</h1>
      </header>
      <div className="bloco">
        <form className="nova" onSubmit={(e) => salvar(e, 'POST', '/api/categories')}>
          <label>
            Nova categoria
            <input name="name" required />
          </label>
          <label>
            Tipo
            <select name="kind" defaultValue="despesa">
              <option value="despesa">Despesa</option>
              <option value="receita">Receita</option>
              <option value="transferencia">Transferência (fora dos totais)</option>
            </select>
          </label>
          <button className="principal">Criar</button>
        </form>
        {erro && <p className="aviso" role="alert">{erro}</p>}
        {lista.map((c) => (
          <form className="renomear" key={`${c.id}-${c.name}`} onSubmit={(e) => salvar(e, 'PATCH', `/api/categories/${c.id}`)}>
            <input name="name" aria-label={`Nome de ${c.name}`} defaultValue={c.name} required />
            <button className="link">Renomear</button>
          </form>
        ))}
      </div>
    </main>
  );
}
