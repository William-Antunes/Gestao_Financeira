const reais = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
const nomeDoMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric' });

// A API manda dinheiro como texto ("-12.34"); vira número só para mostrar.
export const formatMoney = (value: string) => reais.format(Number(value));

export const toMonth = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;

export function shiftMonth(month: string, step: number): string {
  const [year, number] = month.split('-').map(Number);
  return toMonth(new Date(year, number - 1 + step, 1));
}

export function monthLabel(month: string): string {
  const [year, number] = month.split('-').map(Number);
  return nomeDoMes.format(new Date(year, number - 1, 1));
}
