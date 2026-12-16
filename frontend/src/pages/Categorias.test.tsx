// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { fakeApi } from '../fakeApi.js';
import { Categorias } from './Categorias.js';

afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
const lista: [number, unknown] = [200, [{ id: 1, name: 'Mercado', kind: 'despesa' }]];
const escrever = (rotulo: string, valor: string) =>
  fireEvent.change(screen.getByLabelText(rotulo), { target: { value: valor } });

describe('categorias', () => {
  test('cria e renomeia', async () => {
    const calls = fakeApi({
      'GET /api/categories': lista,
      'POST /api/categories': [201, {}],
      'PATCH /api/categories/1': [200, {}],
    });
    render(<Categorias onUnauthorized={() => {}} />);
    await screen.findByDisplayValue('Mercado');
    escrever('Nova categoria', 'Pets');
    fireEvent.click(screen.getByRole('button', { name: 'Criar' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'POST')).toBe(true));
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({ name: 'Pets', kind: 'despesa' });

    escrever('Nome de Mercado', 'Supermercado');
    fireEvent.click(screen.getByRole('button', { name: 'Renomear' }));
    await waitFor(() => expect(calls.some((c) => c.method === 'PATCH')).toBe(true));
    expect(calls.find((c) => c.method === 'PATCH')?.body).toEqual({ name: 'Supermercado' });
  });

  test('nome repetido mostra o aviso da API', async () => {
    fakeApi({ 'GET /api/categories': lista, 'POST /api/categories': [409, { error: 'Já existe uma categoria com esse nome' }] });
    render(<Categorias onUnauthorized={() => {}} />);
    await screen.findByDisplayValue('Mercado');
    escrever('Nova categoria', 'Mercado');
    fireEvent.click(screen.getByRole('button', { name: 'Criar' }));
    expect((await screen.findByRole('alert')).textContent).toBe('Já existe uma categoria com esse nome');
  });
});
