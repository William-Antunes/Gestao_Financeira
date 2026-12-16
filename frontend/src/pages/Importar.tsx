import { useState } from 'react';
import type { ImportResult, Transaction } from '../../../backend/src/types.js';
import { request } from '../api.js';
import { dayLabel, formatMoney } from '../format.js';
import { useApiError } from '../useApiError.js';

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

export function Importar({ onUnauthorized }: { onUnauthorized: () => void }) {
  const [resultado, setResultado] = useState<ImportResult | null>(null);
  const [enviando, setEnviando] = useState(false);
  const { erro, setErro, falhar } = useApiError(onUnauthorized);

  async function enviar(arquivo: File) {
    setErro('');
    setResultado(null);
    setEnviando(true);
    try {
      setResultado(await request<ImportResult>('/api/imports', {
        method: 'POST',
        headers: { 'content-type': 'application/x-ofx' },
        body: arquivo,
      }));
    } catch (error) {
      falhar(error);
    }
    setEnviando(false);
  }

  const resolver = (id: number) => setResultado((atual) => atual && {
    ...atual,
    possibleDuplicates: atual.possibleDuplicates.filter((p) => p.manual.id !== id),
  });

  async function apagarManual(id: number) {
    setErro('');
    try {
      await request(`/api/transactions/${id}`, { method: 'DELETE' });
      resolver(id);
    } catch (error) {
      falhar(error);
    }
  }

  return (
    <main>
      <header className="titulo">
        <a href="#/">Voltar</a>
        <h1>Importar extrato</h1>
      </header>
      <div className="bloco">
        <label className="arquivo">
          Arquivo OFX
          <input type="file" accept=".ofx" disabled={enviando} onChange={(e) => {
            const arquivo = e.target.files?.[0];
            e.target.value = '';
            if (arquivo) enviar(arquivo);
          }} />
        </label>
        {enviando && <p className="estado">Importando…</p>}
        {erro && <p className="aviso" role="alert">{erro}</p>}

        {resultado && (
          <>
            <p>{plural(resultado.imported, 'lançamento importado.', 'lançamentos importados.')}</p>
            <p>{plural(resultado.skipped, 'já existia e foi ignorado.', 'já existiam e foram ignorados.')}</p>
            <p className="estado">Agora apague o arquivo baixado no celular: ele tem os seus dados do banco.</p>
            {resultado.possibleDuplicates.length > 0 && (
              <>
                <h2>Parecem repetidos</h2>
                {resultado.possibleDuplicates.map((par) => (
                  <div className="par" key={`${par.manual.id}-${par.imported.id}`}>
                    <Linha origem="Você anotou" t={par.manual} />
                    <Linha origem="No extrato" t={par.imported} />
                    <div className="acoes">
                      <button className="secundario" onClick={() => apagarManual(par.manual.id)}>Apagar o manual</button>
                      <button className="link" onClick={() => resolver(par.manual.id)}>Manter os dois</button>
                    </div>
                  </div>
                ))}
              </>
            )}
            <a href="#/lancamentos">Ver lançamentos</a>
          </>
        )}
      </div>
    </main>
  );
}

function Linha({ origem, t }: { origem: string; t: Transaction }) {
  return (
    <p className="linha">
      <span>{origem}, {dayLabel(t.date)}</span>
      <span>{t.description}</span>
      <span>{formatMoney(t.amount)}</span>
    </p>
  );
}
