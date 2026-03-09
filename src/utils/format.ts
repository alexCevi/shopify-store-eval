export function formatCurrency(value: number | null | undefined): string {
  if (Number.isNaN(value as number) || value === null || value === undefined) return '--'
  return `$${Number(value).toFixed(2)}`
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '--'
  return Number(value).toLocaleString()
}
