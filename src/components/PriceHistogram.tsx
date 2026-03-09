import { BarChart, Bar, XAxis, YAxis, ResponsiveContainer, Tooltip, Cell } from 'recharts'

interface PriceHistogramProps {
  data: { label: string; count: number }[]
}

const BAR_COLORS = [
  '#6366f1', '#818cf8', '#a5b4fc', '#c7d2fe',
  '#6366f1', '#818cf8', '#a5b4fc', '#c7d2fe',
]

export function PriceHistogram({ data }: PriceHistogramProps) {
  if (!data?.length) return null

  const max = Math.max(...data.map((d) => d.count))

  return (
    <div className="h-[200px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <XAxis
            dataKey="label"
            tick={{ fill: '#64748b', fontSize: 10 }}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            tick={{ fill: '#64748b', fontSize: 10 }}
            tickLine={false}
            axisLine={false}
            width={28}
            tickFormatter={(v) => (v >= 1000 ? `${v / 1000}k` : String(v))}
          />
          <Bar dataKey="count" radius={[4, 4, 0, 0]} maxBarSize={48}>
            {data.map((entry, index) => {
              const intensity = entry.count / max
              const opacity = 0.4 + intensity * 0.6
              return (
                <Cell
                  key={index}
                  fill={BAR_COLORS[index % BAR_COLORS.length]}
                  fillOpacity={opacity}
                />
              )
            })}
          </Bar>
          <Tooltip
            contentStyle={{
              backgroundColor: 'white',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              fontSize: '12px',
              boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.07)',
            }}
            formatter={(value: number) => [value, 'Variants']}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
