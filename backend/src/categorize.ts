export function normalizeDescription(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
}

// A ordem importa: "MERCADO LIVRE" precisa vir antes de "MERCADO".
const KEYWORDS: [RegExp, string][] = [
  [/\bMERCADO ?LIVRE\b/, 'Compras'],
  [/\b(SUPERMERCADO|MERCADO|ATACADAO)\b/, 'Mercado'],
  [/\b(RESTAURANTE|LANCHONETE|PADARIA|PIZZARIA|IFOOD)\b/, 'Alimentação fora'],
  [/\b(FARMACIA|DROGARIA)\b/, 'Saúde'],
  [/\b(UBER|99APP|POSTO|COMBUSTIVEL)\b/, 'Transporte'],
  [/\b(ENERGIA|INTERNET)\b/, 'Contas'],
  [/\b(CINEMA|NETFLIX|SPOTIFY)\b/, 'Lazer'],
];

/** Devolve o nome da categoria sugerida, ou null. Recebe a descrição já padronizada. */
export function suggestCategory(key: string, amount: string): string | null {
  if (!amount.startsWith('-')) return /\bSALARIO\b/.test(key) ? 'Salário' : null;
  return KEYWORDS.find(([pattern]) => pattern.test(key))?.[1] ?? null;
}
