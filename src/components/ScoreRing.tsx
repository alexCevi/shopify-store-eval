import { cn } from '@/lib/utils'

interface ScoreRingProps {
  score: number
  label?: string
  size?: 'sm' | 'md' | 'lg'
  className?: string
}

const sizeMap = {
  sm: { outer: 72, stroke: 6 },
  md: { outer: 96, stroke: 8 },
  lg: { outer: 120, stroke: 10 },
}

function scoreColor(score: number) {
  if (score >= 80) return '#22c55e'
  if (score >= 65) return '#6366f1'
  if (score >= 50) return '#f59e0b'
  return '#ef4444'
}

export function ScoreRing({ score, label = 'Overall', size = 'lg', className }: ScoreRingProps) {
  const { outer, stroke } = sizeMap[size]
  const radius = (outer - stroke) / 2
  const circumference = 2 * Math.PI * radius
  const progress = Math.min(100, Math.max(0, score)) / 100
  const strokeDashoffset = circumference * (1 - progress)
  const color = scoreColor(score)

  return (
    <div className={cn('relative flex flex-col items-center shrink-0', className)}>
      <svg width={outer} height={outer} className="-rotate-90">
        <circle
          cx={outer / 2}
          cy={outer / 2}
          r={radius}
          fill="none"
          stroke="#f1f5f9"
          strokeWidth={stroke}
        />
        <circle
          cx={outer / 2}
          cy={outer / 2}
          r={radius}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-[stroke-dashoffset] duration-500 ease-out"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span
          className="font-semibold tabular-nums"
          style={{ fontSize: size === 'lg' ? 28 : size === 'md' ? 22 : 18, color }}
        >
          {Math.round(score)}
        </span>
        <span className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
          {label}
        </span>
      </div>
    </div>
  )
}
