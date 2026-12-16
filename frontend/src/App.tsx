import { useCallback, useState } from 'react';
import { Login } from './pages/Login.js';
import { Resumo } from './pages/Resumo.js';

// Começa pelo resumo: se não houver sessão, a API responde 401 e aparece o login.
export function App() {
  const [logado, setLogado] = useState(true);
  const sair = useCallback(() => setLogado(false), []);
  return logado ? <Resumo onUnauthorized={sair} /> : <Login onLogin={() => setLogado(true)} />;
}
