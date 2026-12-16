// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { App } from './App.js';

const resumo = {
  income: '3500.00',
  expense: '2680.00',
  result: '820.00',
  byCategory: [
    { categoryId: 1, name: 'Mercado', total: '900.00' },
    { categoryId: null, name: 'Sem categoria', total: '300.00' },
  ],
};
const fetchFalso = vi.fn<typeof fetch>();
const json = (status: number, body?: unknown) =>
  new Response(body === undefined ? null : JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });

beforeEach(() => {
  vi.stubGlobal('fetch', fetchFalso);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 10, 15));
});
afterEach(() => {
  window.location.hash = '';
  cleanup();
  fetchFalso.mockReset();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const entrar = () => {
  fireEvent.change(screen.getByLabelText('Usuário'), { target: { value: 'ana' } });
  fireEvent.change(screen.getByLabelText('Senha'), { target: { value: 'segredo-123' } });
  fireEvent.click(screen.getByRole('button', { name: 'Entrar' }));
};

describe('resumo', () => {
  test('mostra o resultado, as receitas, as despesas e as categorias em ordem', async () => {
    fetchFalso.mockResolvedValue(json(200, resumo));
    render(<App />);
    expect(await screen.findByText('R$ 820,00')).toBeTruthy();
    expect(screen.getByText('R$ 3.500,00')).toBeTruthy();
    expect(screen.getByText('R$ 2.680,00')).toBeTruthy();
    const linhas = screen.getAllByRole('listitem').map((li) => li.textContent);
    expect(linhas[0]).toContain('Mercado');
    expect(linhas[1]).toContain('Sem categoria');
    expect(fetchFalso).toHaveBeenCalledWith('/api/summary?month=2026-11', undefined);
  });

  test('as setas trocam o mês, passando pela virada do ano', async () => {
    vi.setSystemTime(new Date(2026, 0, 31));
    fetchFalso.mockImplementation(async () => json(200, resumo));
    render(<App />);
    await screen.findByText('R$ 820,00');
    fireEvent.click(screen.getByRole('button', { name: 'Mês anterior' }));
    expect(await screen.findByText('dezembro de 2025')).toBeTruthy();
    expect(fetchFalso).toHaveBeenLastCalledWith('/api/summary?month=2025-12', undefined);
  });

  test('mês sem lançamentos convida a importar', async () => {
    fetchFalso.mockResolvedValue(json(200, { income: '0.00', expense: '0.00', result: '0.00', byCategory: [] }));
    render(<App />);
    expect(await screen.findByText(/Nenhuma despesa neste mês/)).toBeTruthy();
  });

  test.each([
    ['erro 500', () => Promise.resolve(json(500, {}))],
    ['falha de rede', () => Promise.reject(new TypeError('offline'))],
  ])('%s: avisa e não mostra valor nenhum', async (_nome, resposta) => {
    fetchFalso.mockImplementation(resposta);
    render(<App />);
    expect(await screen.findByText(/Não foi possível carregar/)).toBeTruthy();
    expect(screen.queryByText(/R\$/)).toBeNull();
  });
});

describe('maré', () => {
  const mostrar = async (income: string, expense: string, result: string) => {
    fetchFalso.mockResolvedValue(json(200, { income, expense, result, byCategory: [] }));
    const { container } = render(<App />);
    await screen.findByText('Importar extrato');
    await screen.findByTestId('legenda');
    return (container.querySelector('.agua') as HTMLElement).style.transform;
  };

  test('o nível da água é a parte da receita que sobrou', async () => {
    expect(await mostrar('1000.00', '250.00', '750.00')).toBe('translateY(25%)');
    expect(screen.getByText('Sobrou este mês')).toBeTruthy();
    expect(screen.getByTestId('legenda').textContent).toBe('75% do que entrou');
  });

  test('gastando mais do que entrou, o tanque esvazia e avisa quanto faltou', async () => {
    expect(await mostrar('100.00', '130.00', '-30.00')).toBe('translateY(100%)');
    expect(screen.getByText('Faltou este mês')).toBeTruthy();
    expect(screen.getByText('R$ 30,00')).toBeTruthy();
  });

  test('sem receita no mês, o tanque fica vazio e explica', async () => {
    expect(await mostrar('0.00', '0.00', '0.00')).toBe('translateY(100%)');
    expect(screen.getByTestId('legenda').textContent).toBe('Nenhuma receita neste mês');
  });
});

describe('login', () => {
  test('401 mostra o login, e entrar leva ao resumo', async () => {
    fetchFalso
      .mockResolvedValueOnce(json(401, { error: 'Não autenticado' }))
      .mockResolvedValueOnce(json(204))
      .mockResolvedValueOnce(json(200, resumo));
    render(<App />);
    await screen.findByLabelText('Usuário');
    entrar();
    expect(await screen.findByText('R$ 820,00')).toBeTruthy();
  });

  test.each([
    [401, 'Usuário ou senha incorretos.'],
    [429, 'Muitas tentativas. Espere um minuto e tente de novo.'],
    [500, 'Não foi possível entrar. Tente de novo.'],
  ])('resposta %i mostra: %s', async (status, mensagem) => {
    fetchFalso.mockResolvedValueOnce(json(401, {})).mockResolvedValueOnce(json(status, {}));
    render(<App />);
    await screen.findByLabelText('Usuário');
    entrar();
    expect(await screen.findByText(mensagem)).toBeTruthy();
  });
});
