import { cn } from '@/lib/utils'

interface SectionProps {
  title: string
  subtitle?: string
  children: React.ReactNode
  className?: string
}

export function Section({ title, subtitle, children, className }: SectionProps) {
  return (
    <section className={cn('rounded-xl border border-neutral-200 bg-white p-5', className)}>
      <div className="mb-4">
        <h2 className="font-semibold text-neutral-900 text-balance">{title}</h2>
        {subtitle && (
          <p className="mt-1.5 text-sm text-neutral-500 text-pretty">{subtitle}</p>
        )}
      </div>
      {children}
    </section>
  )
}
