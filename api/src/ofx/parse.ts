export interface ParsedTransaction {
  fitid: string;
  date: string; // YYYY-MM-DD
  amount: string; // "-12.34"
  name: string;
  memo: string;
}

export class OfxError extends Error {}

// O Inter declara windows-1252, mas pode enviar UTF-8: tenta UTF-8 primeiro.
function decode(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}

function field(block: string, tag: string): string {
  const value = block.match(new RegExp(`<${tag}>([^<\\r\\n]*)`))?.[1] ?? '';
  return value.trim().replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&amp;', '&');
}

function toDate(raw: string): string {
  const iso = raw.replace(/^(\d{4})(\d{2})(\d{2}).*$/, '$1-$2-$3');
  const date = new Date(`${iso}T00:00:00Z`);
  // Comparar de volta recusa datas que não existem, como 31/02.
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== iso) {
    throw new OfxError(`Data inválida no extrato: "${raw}"`);
  }
  return iso;
}

// O valor é tratado como texto, para não passar por ponto flutuante.
function toAmount(raw: string): string {
  const parts = raw.match(/^\+?(-?)(\d+)(?:[.,](\d{1,2}))?$/);
  if (!parts) throw new OfxError(`Valor inválido no extrato: "${raw}"`);
  const [, sign, units, cents = ''] = parts;
  return `${sign}${units}.${cents.padEnd(2, '0')}`;
}

export function parseOfx(bytes: Uint8Array): ParsedTransaction[] {
  const blocks = [...decode(bytes).matchAll(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/g)];
  if (blocks.length === 0) throw new OfxError('Nenhum lançamento encontrado. O arquivo é um extrato OFX?');

  return blocks
    .map(([, block]) => ({
      fitid: field(block, 'FITID'),
      date: toDate(field(block, 'DTPOSTED')),
      amount: toAmount(field(block, 'TRNAMT')),
      name: field(block, 'NAME'),
      memo: field(block, 'MEMO'),
    }))
    .filter((t) => Number(t.amount) !== 0); // o banco de dados recusa valor zero
}
