import { expect, test } from 'vitest';
import { normalizeDescription, suggestCategory } from '../src/categorize.js';

test('padroniza a descrição', () => {
  expect(normalizeDescription('  Padaria   São João ')).toBe('PADARIA SAO JOAO');
});

test('sugere a categoria pela palavra-chave', () => {
  expect(suggestCategory('SUPERMERCADO X', '-1.00')).toBe('Mercado');
  expect(suggestCategory('FARMACIA X', '-1.00')).toBe('Saúde');
  expect(suggestCategory('MERCADO LIVRE', '-1.00')).toBe('Compras');
});

test('não inventa categoria', () => {
  expect(suggestCategory('FULANO', '-1.00')).toBeNull();
  expect(suggestCategory('IMPOSTO X', '-1.00')).toBeNull();
  expect(suggestCategory('SUPERMERCADO X', '10.00')).toBeNull();
});
