import { useCallback, useEffect, useState } from 'react';
import { toMonth } from './format.js';
import { Categorias } from './pages/Categorias.js';
import { Importar } from './pages/Importar.js';
import { Lancamentos } from './pages/Lancamentos.js';
import { Login } from './pages/Login.js';
import { Resumo } from './pages/Resumo.js';

// A tela atual fica no endereço (#/lancamentos), para o botão "voltar" do celular funcionar.
function useTela() {
  const [tela, setTela] = useState(() => window.location.hash);
  useEffect(() => {
    const mudou = () => setTela(window.location.hash);
    window.addEventListener('hashchange', mudou);
    return () => window.removeEventListener('hashchange', mudou);
  }, []);
  return tela;
}

// Começa logado: se não houver sessão, a API responde 401 e aparece o login.
export function App() {
  const [logado, setLogado] = useState(true);
  const [mes, setMes] = useState(() => toMonth(new Date()));
  const tela = useTela();
  const sair = useCallback(() => setLogado(false), []);

  if (!logado) return <Login onLogin={() => setLogado(true)} />;

  return (
    <>
      {tela === '#/lancamentos' ? <Lancamentos mes={mes} onUnauthorized={sair} />
        : tela === '#/importar' ? <Importar onUnauthorized={sair} />
        : tela === '#/categorias' ? <Categorias onUnauthorized={sair} />
        : <Resumo mes={mes} onMes={setMes} onUnauthorized={sair} />}
      <nav>
        <a href="#/" aria-current="page">Gastos</a>
        <span className="em-breve">Carteira, em breve</span>
      </nav>
    </>
  );
}
