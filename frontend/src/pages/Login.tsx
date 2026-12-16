import { useState, type FormEvent } from 'react';
import { ApiError, request } from '../api.js';
import { Water } from '../Wave.js';

function mensagem(error: unknown): string {
  if (error instanceof ApiError && error.status === 401) return 'Usuário ou senha incorretos.';
  if (error instanceof ApiError && error.status === 429) return 'Muitas tentativas. Espere um minuto e tente de novo.';
  return 'Não foi possível entrar. Tente de novo.';
}

export function Login({ onLogin }: { onLogin: () => void }) {
  const [erro, setErro] = useState('');
  const [enviando, setEnviando] = useState(false);

  async function entrar(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const campos = new FormData(event.currentTarget);
    setErro('');
    setEnviando(true);
    try {
      await request('/api/login', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username: campos.get('username'), password: campos.get('password') }),
      });
      onLogin();
    } catch (error) {
      setErro(mensagem(error));
      setEnviando(false);
    }
  }

  return (
    <main className="login">
      <div className="fundo">
        <Water level={0.3} />
      </div>
      <h1>Meus gastos</h1>
      <form onSubmit={entrar}>
        <label>
          Usuário
          <input name="username" autoComplete="username" autoCapitalize="none" required />
        </label>
        <label>
          Senha
          <input name="password" type="password" autoComplete="current-password" required />
        </label>
        {erro && <p className="aviso" role="alert">{erro}</p>}
        <button className="principal" disabled={enviando}>Entrar</button>
      </form>
    </main>
  );
}
