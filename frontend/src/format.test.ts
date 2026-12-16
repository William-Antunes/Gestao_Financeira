import { describe, expect, test } from 'vitest';
import { parseAmount } from './format.js';

describe('parseAmount', () => {
  test.each([
    ['12,50', '12.50'], ['12.50', '12.50'], ['5', '5.00'], ['7,5', '7.50'],
    ['1.234,56', '1234.56'], ['1.234', '1234.00'], [' 3,00 ', '3.00'],
  ])('%s vira %s', (texto, esperado) => expect(parseAmount(texto)).toBe(esperado));

  test.each(['', 'abc', '0', '0,00', '-5', '1,234', '12,50,00'])('recusa "%s"', (texto) => {
    expect(parseAmount(texto)).toBeNull();
  });
});
