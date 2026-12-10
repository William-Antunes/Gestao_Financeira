export type CategoryKind = 'despesa' | 'receita' | 'transferencia';

export interface Category {
  id: number;
  name: string;
  kind: CategoryKind;
}

export interface Transaction {
  id: number;
  date: string; // YYYY-MM-DD
  amount: string; // "-12.34"
  description: string;
  categoryId: number | null;
  source: 'ofx' | 'manual';
}

export interface Summary {
  income: string;
  expense: string;
  result: string;
  byCategory: { categoryId: number | null; name: string; total: string }[];
}

export interface ImportResult {
  imported: number;
  skipped: number;
  possibleDuplicates: { manual: Transaction; imported: Transaction }[];
}
