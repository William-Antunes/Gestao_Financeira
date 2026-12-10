import { readFileSync } from 'node:fs';
import { describe, expect, test } from 'vitest';
import { OfxError, parseOfx } from '../src/ofx/parse.js';

const bytes = readFileSync(new URL('./fixtures/extrato.ofx', import.meta.url));
const texto = bytes.toString('utf8');
const com = (de: string, para: string) => Buffer.from(texto.replace(de, para), 'utf8');

describe('leitura do OFX', () => {
  test('lê os lançamentos do extrato', () => {
    const lidos = parseOfx(bytes);
    expect(lidos).toHaveLength(2);
    expect(lidos[0]).toEqual({
      fitid: '1', date: '2026-11-01', amount: '-12.34',
      name: 'PADARIA SÃO JOÃO', memo: 'Compra no debito: "PADARIA SÃO JOÃO"',
    });
  });

  test('mantém os acentos em arquivo windows-1252', () => {
    expect(parseOfx(Buffer.from(texto, 'latin1'))[0].name).toBe('PADARIA SÃO JOÃO');
  });

  test('aceita data com hora e fuso', () => {
    expect(parseOfx(com('20261101', '20261101120000[-3:BRT]'))[0].date).toBe('2026-11-01');
  });

  test('completa as casas decimais', () => {
    expect(parseOfx(com('-12.34', '-5'))[0].amount).toBe('-5.00');
  });

  test('ignora linha de valor zero', () => {
    expect(parseOfx(com('-12.34', '0.00'))).toHaveLength(1);
  });

  test('recusa o que não é um extrato OFX', () => {
    expect(() => parseOfx(Buffer.from('%PDF-1.4 qualquer coisa'))).toThrow(OfxError);
    expect(() => parseOfx(Buffer.from('<OFX></OFX>'))).toThrow(OfxError);
  });

  test('recusa o arquivo inteiro se um lançamento estiver incompleto ou inválido', () => {
    expect(() => parseOfx(com('<TRNAMT>-12.34</TRNAMT>', ''))).toThrow(OfxError);
    expect(() => parseOfx(com('20261101', '20261301'))).toThrow(OfxError);
    expect(() => parseOfx(com('-12.34', 'abc'))).toThrow(OfxError);
  });
});
