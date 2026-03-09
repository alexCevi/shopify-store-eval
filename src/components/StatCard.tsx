import { cn } from '@/lib/utils'

interface StatCardProps {
  label: string
  value: string | number
  meta?: string
  className?: string
}

export function StatCard({ label, value, meta, className }: StatCardProps) {
  return (
    <div className={cn('rounded-lg border border-slate-200 bg-slate-50 p-3.5', className)}>
      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
        {label}
      </span>
      <p className="mt-1.5 font-semibold tabular-nums text-slate-900">{value}</p>
      {meta && <p className="mt-1 text-xs font-medium text-slate-600 text-pretty">{meta}</p>}
    </div>
  )
}
