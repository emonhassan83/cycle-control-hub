export interface QuoteLine {
  label: string;
  detail?: string;
  amount: number;
}

export interface Quote {
  days: number;
  lines: QuoteLine[];
  total: number;
  deposit: number;
}
