// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { fakeApi } from '../fakeApi.js';
import { Lancamentos } from './Lancamentos.js';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });

const categorias = [{ id: 1, name: 'Mercado', kind: 'despesa' }, { id: 2, name: 'Lazer', kind: 'despesa' }];
const padaria = { id: 7, date: '2026-11-05', amount: '-12.34', description: 'PADARIA', categoryId: null, source: 'ofx' };
const feira = { id: 8, date: '2026-11-03', amount: '-30.00', description: 'Feira', categoryId: 1, source: 'manual' };
const LISTA = 'GET /api/transactions?month=2026-11';

const abrir = (extra: Parameters<typeof fakeApi>[0] = {}) => {
  const calls = fakeApi({
    'GET /api/categories': [200, categorias],
    [LISTA]: [200, [padaria, feira]],
    ...extra,
  });
  render(<Lancamentos mes="2026-11" onUnauthorized={() => {}} />);
  return calls;
};
const escrever = (rotulo: string, valor: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });

describe('lançamentos', () => {
  test('trocar a categoria chama o PATCH e recarrega a lista', async () => {
    const calls = abrir({ 'PATCH /api/transactions/7': [200, { ...padaria, categoryId: 2 }] });
    await screen.findByText('PADARIA');
    escrever('Categoria de PADARIA', '2');
    await waitFor(() => expect(calls.filter((c) => c.path.startsWith('/api/transactions?'))).toHaveLength(2));
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ categoryId: 2 });
  });

  test('despesa manual é enviada com valor negativo', async () => {
    const calls = abrir({ 'POST /api/transactions': [201, feira] });
    fireEvent.click(await screen.findByRole('button', { name: 'Novo lançamento' }));
    escrever('Descrição', 'Pão');
    escrever('Valor', '12,50');
    escrever('Data', '2026-11-10');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual(
      { date: '2026-11-10', amount: '-12.50', description: 'Pão', categoryId: null });
  });

  test('valor inválido avisa e não envia nada', async () => {
    const calls = abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Novo lançamento' }));
    escrever('Descrição', 'Pão');
    escrever('Valor', 'doze');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(screen.getByRole('alert').textContent).toContain('Valor inválido');
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  test('editar envia só o que mudou', async () => {
    const calls = abrir({ 'PATCH /api/transactions/8': [200, feira] });
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Feira' }));
    escrever('Descrição', 'Feira livre');
    fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ description: 'Feira livre' });
  });

  test('no importado, data e valor não podem ser mudados', async () => {
    abrir();
    fireEvent.click(await screen.findByRole('button', { name: 'Editar PADARIA' }));
    expect((screen.getByLabelText('Valor') as HTMLInputElement).disabled).toBe(true);
    expect((screen.getByLabelText('Data') as HTMLInputElement).disabled).toBe(true);
  });

  test('apagar pede confirmação', async () => {
    const calls = abrir({ 'DELETE /api/transactions/8': [204] });
    fireEvent.click(await screen.findByRole('button', { name: 'Editar Feira' }));
    fireEvent.click(screen.getByRole('button', { name: 'Apagar' }));
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar exclusão' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'DELETE')).toBe(true));
  });

  test('erro da API aparece na tela', async () => {
    abrir({ 'PATCH /api/transactions/7': [400, { error: 'Categoria não existe' }] });
    await screen.findByText('PADARIA');
    escrever('Categoria de PADARIA', '2');
    expect((await screen.findByRole('alert')).textContent).toBe('Categoria não existe');
  });
});
