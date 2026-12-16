import { useState } from 'react';
import { request } from './api.js';
import { useApiError } from './useApiError.js';

export function Backup({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [salvo, setSalvo] = useState(false);
  const { erro, setErro, falhar } = useApiError(onUnauthorized);

  async function baixar() {
    setErro('');
    setSalvo(false);
    try {
      // Pede antes de baixar: assim um erro vira aviso, e não um arquivo com a mensagem dentro.
      const dados = await request<unknown>('/api/export');
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify(dados)], { type: 'application/json' }));
      link.download = `financeiro-backup-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(link.href);
      setSalvo(true);
    } catch (error) {
      falhar(error);
    }
  }

  return (
    <>
      <button className="link" onClick={baixar}>Fazer backup</button>
      {erro && <p className="aviso" role="alert">{erro}</p>}
      {salvo && <p className="estado">Backup baixado. Ele tem todos os seus gastos: guarde em lugar seguro.</p>}
    </>
  );
}
