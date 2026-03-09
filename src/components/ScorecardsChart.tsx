import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip,
} from 'recharts'

const SCORECARD_KEYS = [
  { key: 'catalog', label: 'Catalog' },
  { key: 'pricing', label: 'Pricing' },
  { key: 'experience', label: 'Experience' },
  { key: 'growth', label: 'Growth' },
  { key: 'operations', label: 'Operations' },
] as const

interface ScorecardsChartProps {
  scorecards: {
    catalogScore?: number
    pricingScore?: number
    experienceScore?: number
    growthScore?: number
    operationalScore?: number
  }
}

export function ScorecardsChart({ scorecards }: ScorecardsChartProps) {
  const data = SCORECARD_KEYS.map(({ key, label }) => ({
    subject: label,
    score: scorecards?.[`${key}Score` as keyof typeof scorecards] ?? 0,
    fullMark: 100,
  }))

  return (
    <div className="h-[220px] w-full">
      <ResponsiveContainer width="100%" height="100%">
        <RadarChart data={data}>
          <PolarGrid stroke="#e2e8f0" />
          <PolarAngleAxis
            dataKey="subject"
            tick={{ fill: '#64748b', fontSize: 11 }}
            tickLine={false}
          />
          <PolarRadiusAxis
            angle={90}
            domain={[0, 100]}
            tick={{ fill: '#94a3b8', fontSize: 10 }}
            tickCount={5}
          />
          <Radar
            name="Score"
            dataKey="score"
            stroke="#6366f1"
            fill="#6366f1"
            fillOpacity={0.2}
            strokeWidth={2}
          />
          <Tooltip
            contentStyle={{
              backgroundColor: 'white',
              border: '1px solid #e2e8f0',
              borderRadius: '8px',
              fontSize: '12px',
              boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.07)',
            }}
            formatter={(value: number) => [value, 'Score']}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  )
}
