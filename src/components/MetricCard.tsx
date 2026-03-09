import { cn } from '@/lib/utils'

type MetricCardVariant = 'default' | 'positive' | 'warning' | 'neutral'

interface MetricCardProps {
  label: string
  value: string
  meta?: string
  percent?: number
  variant?: MetricCardVariant
  className?: string
}

const variantStyles: Record<MetricCardVariant, { bar: string; value: string }> = {
  default:  { bar: 'bg-indigo-500',  value: 'text-slate-900' },
  positive: { bar: 'bg-emerald-500', value: 'text-emerald-700' },
  warning:  { bar: 'bg-amber-400',   value: 'text-amber-700'  },
  neutral:  { bar: 'bg-slate-300',   value: 'text-slate-900'  },
}

export function MetricCard({ label, value, meta, percent, variant = 'default', className }: MetricCardProps) {
  const styles = variantStyles[variant]
  const hasBar = percent !== undefined

  return (
    <div className={cn('flex flex-col gap-1 rounded-xl border border-slate-200 bg-white p-4', className)}>
      <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-600">
        {label}
      </span>

      <p className={cn('mt-0.5 text-xl font-semibold tabular-nums leading-tight', styles.value)}>
        {value}
      </p>

      {hasBar && (
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
          <div
            className={cn('h-full rounded-full transition-all duration-500', styles.bar)}
            style={{ width: `${Math.min(100, Math.max(0, percent!))}%` }}
          />
        </div>
      )}

      {meta && (
        <p className="mt-1 text-xs font-medium text-slate-600 text-pretty leading-snug">{meta}</p>
      )}
    </div>
  )
}
