// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { fakeApi } from '../fakeApi.js';
import { Importar } from './Importar.js';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const par = (id: number) => ({
  manual: { id, date: '2026-11-04', amount: '-12.50', description: `pão ${id}`, categoryId: null, source: 'manual' },
  imported: { id: id + 100, date: '2026-11-05', amount: '-12.50', description: 'PADARIA', categoryId: null, source: 'ofx' },
});

const enviar = () => {
  const arquivo = new File(['<STMTTRN>'], 'extrato.ofx');
  fireEvent.change(screen.getByLabelText('Arquivo OFX'), { target: { files: [arquivo] } });
  return arquivo;
};

describe('importação', () => {
  test('envia o arquivo, mostra as contagens e lembra de apagá-lo', async () => {
    const calls = fakeApi({ 'POST /api/imports': [200, { imported: 3, skipped: 2, possibleDuplicates: [] }] });
    render(<Importar onUnauthorized={() => {}} />);
    const arquivo = enviar();
    expect(await screen.findByText('3 lançamentos importados.')).toBeTruthy();
    expect(screen.getByText('2 já existiam e foram ignorados.')).toBeTruthy();
    expect(screen.getByText(/apague o arquivo/i)).toBeTruthy();
    expect(calls[0].body).toBe(arquivo);
  });

  test('cada possível duplicata deixa apagar o manual ou manter os dois', async () => {
    const calls = fakeApi({
      'POST /api/imports': [200, { imported: 2, skipped: 0, possibleDuplicates: [par(1), par(2)] }],
      'DELETE /api/transactions/1': [204],
    });
    render(<Importar onUnauthorized={() => {}} />);
    enviar();
    await screen.findByText('pão 1');
    fireEvent.click(screen.getAllByRole('button', { name: 'Apagar o manual' })[0]);
    await waitFor(() => expect(screen.queryByText('pão 1')).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: 'Manter os dois' }));
    expect(screen.queryByText('pão 2')).toBeNull();
    expect(calls.filter((c) => c.method === 'DELETE')).toHaveLength(1);
  });

  test('arquivo recusado mostra o motivo que a API mandou', async () => {
    fakeApi({ 'POST /api/imports': [400, { error: 'Nenhum lançamento encontrado.' }] });
    render(<Importar onUnauthorized={() => {}} />);
    enviar();
    expect((await screen.findByRole('alert')).textContent).toBe('Nenhum lançamento encontrado.');
  });
});
