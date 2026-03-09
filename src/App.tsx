import { useChromeExtension } from '@/hooks/useChromeExtension'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { CollapsibleSection } from '@/components/CollapsibleSection'
import { StatCard } from '@/components/StatCard'
import { MetricCard } from '@/components/MetricCard'
import { ScoreRing } from '@/components/ScoreRing'
import { ScorecardsChart } from '@/components/ScorecardsChart'
import { PriceHistogram } from '@/components/PriceHistogram'
import { formatCurrency, formatNumber } from '@/utils/format'
import type { ScanResult, Signals } from '@/types'

const SIGNAL_BANNER: Record<string, { title: string; variant: 'secondary' | 'success' | 'muted' }> = {
  loyalty:   { title: 'Loyalty',         variant: 'secondary' },
  quizzes:   { title: 'Quizzes',         variant: 'secondary' },
  wishlists: { title: 'Wishlists',       variant: 'secondary' },
  reviews:   { title: 'Reviews',         variant: 'success'   },
  pixels:    { title: 'Pixels',          variant: 'secondary' },
  affiliates:{ title: 'Affiliates',      variant: 'secondary' },
  esps:      { title: 'ESPs',            variant: 'secondary' },
  sms:       { title: 'SMS',             variant: 'secondary' },
  popups:    { title: 'Popups / opt-in', variant: 'secondary' },
  shipping:  { title: 'Shipping offers', variant: 'success'   },
}

function flattenSignalItems(items: unknown[]): string[] {
  if (!items?.length) return []
  return items.map((item) =>
    typeof item === 'object' && item !== null && 'events' in item
      ? `${(item as { name?: string }).name} (${((item as { events?: string[] }).events ?? []).join(', ')})`
      : typeof item === 'object' && item !== null && 'name' in item
        ? String((item as { name?: string }).name)
        : String(item)
  )
}

function resolveShippingDisplay(
  metrics: ScanResult['metrics'],
  signals: ScanResult['signals']
): { value: string; meta: string; isPositive: boolean } {
  if (metrics?.freeShippingThreshold)
    return { value: formatCurrency(metrics.freeShippingThreshold), meta: 'Spend threshold detected', isPositive: true }
  if (metrics?.freeShippingItemThreshold)
    return { value: `${metrics.freeShippingItemThreshold}+ items`, meta: 'Item threshold detected', isPositive: true }

  const offers = signals?.shippingOffers ?? []
  const unconditional = offers.find(o =>
    /all orders|every order|always|unconditional/i.test(o)
  )
  if (unconditional)
    return { value: 'Always free', meta: unconditional, isPositive: true }
  if (offers.length > 0)
    return { value: 'Detected', meta: offers[0], isPositive: true }

  return { value: 'Not found', meta: 'No shipping offer detected', isPositive: false }
}

function AuditResult({ result }: { result: ScanResult }) {
  const evaluation = result.evaluation ?? {}
  const scorecards = evaluation.scorecards ?? {}
  const metrics = result.metrics ?? {}
  const signals = result.signals ?? {}

  return (
    <div className="space-y-3">
      {/* Meta chips */}
      <div className="flex flex-wrap gap-1.5">
        <Badge variant="outline" className="text-slate-700">
          Canonical <strong className="ml-1">{result.canonicalDomain}</strong>
        </Badge>
        <Badge variant="outline" className="text-slate-700">
          Source <strong className="ml-1">{result.canonicalSource}</strong>
        </Badge>
        <Badge variant="outline" className="text-slate-700 tabular-nums">
          {result.scanTime}ms
        </Badge>
        <Badge variant="outline" className="text-slate-700">
          {new Date(result.timestamp as string | number).toLocaleString()}
        </Badge>
      </div>

      {/* Catalog snapshot — first */}
      <CollapsibleSection
        title="Catalog Snapshot"
        subtitle="Core storefront metrics derived from Shopify catalog data."
        defaultOpen={true}
      >
        {(() => {
          const shipping = resolveShippingDisplay(metrics, signals)
          return (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          <MetricCard
            label="Products"
            value={formatNumber(metrics.productCount)}
            meta={`${formatNumber(metrics.skuCount)} variants scanned`}
            variant="default"
          />
          <MetricCard
            label="Median price"
            value={formatCurrency(metrics.medianPrice)}
            meta={`Avg ${formatCurrency(metrics.avgPrice)}`}
            variant="default"
          />
          <MetricCard
            label="Price range"
            value={`${formatCurrency(metrics.minPrice)} – ${formatCurrency(metrics.maxPrice)}`}
            meta={`Spread ${formatCurrency(metrics.priceSpread)}`}
            variant="neutral"
          />
          <MetricCard
            label="Availability"
            value={`${metrics.availabilityRate ?? 0}%`}
            percent={metrics.availabilityRate ?? 0}
            meta={`${formatNumber(metrics.availableSkuCount)} sellable variants`}
            variant={(metrics.availabilityRate ?? 0) >= 85 ? 'positive' : 'warning'}
          />
          <MetricCard
            label="SKU coverage"
            value={`${metrics.skuCoverageRate ?? 0}%`}
            percent={metrics.skuCoverageRate ?? 0}
            meta={`${formatNumber(metrics.skuCoverageCount)} carry SKU IDs`}
            variant={(metrics.skuCoverageRate ?? 0) >= 70 ? 'positive' : 'warning'}
          />
          <MetricCard
            label="Discount coverage"
            value={`${metrics.onSalePercentage ?? 0}%`}
            percent={metrics.onSalePercentage ?? 0}
            meta={metrics.discountRange ? `${metrics.discountRange.avgDiscount}% avg markdown` : 'No compare-at pricing'}
            variant={(metrics.onSalePercentage ?? 0) > 0 ? 'positive' : 'neutral'}
          />
          <MetricCard
            label="Variant depth"
            value={formatNumber(metrics.variantPerProduct)}
            meta="Avg variants per product"
            variant="default"
          />
          <MetricCard
            label="Est. AOV"
            value={formatCurrency(metrics.estimatedAOV)}
            meta="Estimated average order value"
            variant="default"
          />
          <MetricCard
            label="Shipping"
            value={shipping.value}
            meta={shipping.meta}
            variant={shipping.isPositive ? 'positive' : 'warning'}
          />
        </div>
          )
        })()}
      </CollapsibleSection>

      {/* Overview */}
      <CollapsibleSection
        title="Overview"
        subtitle={`${evaluation.verdict ?? 'Unrated'} store`}
        defaultOpen={true}
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <ScoreRing score={scorecards.overallScore ?? 0} />
          <div className="flex-1 min-w-0">
            <h2 className="font-semibold text-slate-900 truncate">{result.domain}</h2>
            <p className="mt-1.5 text-sm font-medium text-slate-600 text-pretty">
              {evaluation.theme?.length
                ? evaluation.theme.join(' • ')
                : 'Catalog and merchandising profile unavailable'}
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-1">
            <StatCard
              label="Confidence"
              value={`${evaluation.confidence?.label ?? 'Low'} ${evaluation.confidence?.score ?? 0}`}
            />
            <StatCard label="Price position" value={evaluation.summary?.pricePosition ?? '--'} />
          </div>
        </div>
      </CollapsibleSection>

      {/* Scorecards */}
      <CollapsibleSection
        title="Scorecards"
        subtitle="Weighted evaluation across catalog, pricing, experience, growth, and operations."
        defaultOpen={true}
      >
        <div className="space-y-4">
          <ScorecardsChart scorecards={scorecards} />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {[
              { label: 'Catalog',     value: scorecards.catalogScore,     meta: 'Assortment & SKU health' },
              { label: 'Pricing',     value: scorecards.pricingScore,     meta: 'Price architecture' },
              { label: 'Experience',  value: scorecards.experienceScore,  meta: 'Trust & UX signals' },
              { label: 'Growth',      value: scorecards.growthScore,      meta: 'Acquisition & retention' },
              { label: 'Operations',  value: scorecards.operationalScore, meta: 'Availability & shipping' },
            ].map((s) => (
              <StatCard key={s.label} label={s.label} value={s.value ?? 0} meta={s.meta} />
            ))}
          </div>
        </div>
      </CollapsibleSection>

      {/* Assessment */}
      <CollapsibleSection
        title="Assessment"
        subtitle="What looks strong and where the storefront appears under-instrumented."
        defaultOpen={true}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Card>
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-semibold text-emerald-700 flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-emerald-500 inline-block" />
                Strengths
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-0">
              <ul className="space-y-2 text-sm text-pretty">
                {(evaluation.findings?.strengths?.length
                  ? evaluation.findings.strengths
                  : ['No clear findings.']
                ).map((item, i) => (
                  <li key={i} className="flex gap-2 text-slate-700">
                    <span className="mt-0.5 shrink-0 text-emerald-500 font-bold">✓</span>
                    {item}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
          <Card>
            <CardHeader className="pb-2 pt-4 px-4">
              <CardTitle className="text-sm font-semibold text-amber-700 flex items-center gap-1.5">
                <span className="size-1.5 rounded-full bg-amber-500 inline-block" />
                Gaps
              </CardTitle>
            </CardHeader>
            <CardContent className="px-4 pb-4 pt-0">
              <ul className="space-y-2 text-sm text-pretty">
                {(evaluation.findings?.gaps?.length
                  ? evaluation.findings.gaps
                  : ['No clear findings.']
                ).map((item, i) => (
                  <li key={i} className="flex gap-2 text-slate-700">
                    <span className="mt-0.5 shrink-0 text-amber-500 font-bold">→</span>
                    {item}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      </CollapsibleSection>

      {/* Recommended moves */}
      <CollapsibleSection
        title="Recommended Moves"
        subtitle="Highest-leverage ideas suggested by the scan output."
        defaultOpen={true}
      >
        {evaluation.findings?.opportunities?.length ? (
          <div className="space-y-2">
            {evaluation.findings.opportunities.map((item, i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-semibold text-slate-900">{item.title}</h3>
                    <Badge variant="secondary" className="shrink-0 font-semibold">{item.impact}</Badge>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-slate-600 text-pretty">{item.detail}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <p className="text-sm font-medium text-slate-600 text-pretty">
            No immediate opportunities were generated from this scan.
          </p>
        )}
      </CollapsibleSection>

      {/* Detected patterns */}
      <CollapsibleSection
        title="Detected Patterns"
        subtitle="Onsite merchandising and offer patterns inferred from the storefront."
        defaultOpen={false}
      >
        {evaluation.patterns?.length ? (
          <div className="space-y-2">
            {evaluation.patterns.map((p, i) => (
              <Card key={i}>
                <CardContent className="p-4">
                  <h3 className="font-semibold text-slate-900">{p.label}</h3>
                  <p className="mt-1 text-sm font-medium text-slate-600 text-pretty">{p.evidence}</p>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : (
          <p className="text-sm font-medium text-slate-600 text-pretty">
            No specific patterns were confidently detected.
          </p>
        )}
      </CollapsibleSection>

      {/* Price architecture */}
      {metrics.priceDistribution?.length ? (
        <CollapsibleSection
          title="Price Architecture"
          subtitle="Variant distribution by price band."
          defaultOpen={true}
        >
          <PriceHistogram data={metrics.priceDistribution} />
        </CollapsibleSection>
      ) : null}

      {/* Detected stack */}
      <SignalsTable signals={signals} metrics={metrics} />
    </div>
  )
}

function SignalsTable({ signals, metrics }: { signals: Signals; metrics: ScanResult['metrics'] }) {
  const personalization = signals?.personalization ?? {}
  const channels = signals?.channels ?? {}
  const emailSms = signals?.emailSms ?? {}
  const shippingOffers = signals?.shippingOffers ?? []

  const shippingFromMetrics: string[] = []
  if (metrics?.freeShippingThreshold)
    shippingFromMetrics.push(`Free shipping over $${metrics.freeShippingThreshold}`)
  if (metrics?.freeShippingItemThreshold)
    shippingFromMetrics.push(`Free shipping on ${metrics.freeShippingItemThreshold}+ items`)

  const rows = [
    { key: 'loyalty',    values: personalization.loyalty ?? [] },
    { key: 'quizzes',    values: personalization.quizzes ?? [] },
    { key: 'wishlists',  values: personalization.wishlists ?? [] },
    { key: 'reviews',    values: personalization.reviews ?? [] },
    { key: 'pixels',     values: flattenSignalItems((channels.pixels as unknown[]) ?? []) },
    { key: 'affiliates', values: (channels.affiliates as string[]) ?? [] },
    { key: 'esps',       values: emailSms.esps ?? [] },
    { key: 'sms',        values: emailSms.sms ?? [] },
    { key: 'popups',     values: emailSms.popups ?? [] },
    { key: 'shipping',   values: [...new Set([...shippingOffers, ...shippingFromMetrics])] },
  ]

  return (
    <CollapsibleSection
      title="Detected Stack"
      subtitle="Tooling and channel signals collected from page markup and runtime assets."
      defaultOpen={false}
    >
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/50">
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Category</th>
              <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-slate-600">Detected</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ key, values }) => {
              const banner = SIGNAL_BANNER[key] ?? { title: key, variant: 'muted' as const }
              const displayValues = values.length ? values : ['None detected']
              return (
                <tr key={key} className="border-b border-slate-100 last:border-0">
                  <td className="px-4 py-3 font-medium text-slate-700">{banner.title}</td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap gap-1.5">
                      {displayValues.map((v, i) => (
                        <Badge
                          key={i}
                          variant={values.length ? banner.variant : 'muted'}
                          className="font-normal"
                        >
                          {v}
                        </Badge>
                      ))}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </CollapsibleSection>
  )
}

export function App() {
  const { domain, status, result, error, canScan, runScan, clearCache } = useChromeExtension()

  return (
    <div className="min-h-dvh min-w-[360px] bg-slate-50">
      {/* Pre-result: inline controls */}
      {!result && (
        <div className="p-4">
          <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <p className="font-semibold text-slate-900 truncate">{domain || 'Waiting for active tab…'}</p>
            <p className="mt-1 min-h-[20px] text-sm font-medium text-slate-600">{status}</p>
            <div className="mt-3 flex gap-2">
              <Button variant="default" onClick={runScan} disabled={!canScan} className="flex-1">
                Run audit
              </Button>
              <Button variant="outline" onClick={clearCache} disabled={!canScan} className="flex-1">
                Clear cache
              </Button>
            </div>
          </section>

          {error && (
            <Card className="mt-3 border-red-200 bg-red-50/50">
              <CardContent className="p-4">
                <p className="text-sm text-red-700">{error}</p>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      {/* Post-result: content + fixed bottom bar */}
      {result && (
        <>
          <div className="p-4 pb-24">
            {error && (
              <Card className="mb-3 border-red-200 bg-red-50/50">
                <CardContent className="p-4">
                  <p className="text-sm text-red-700">{error}</p>
                </CardContent>
              </Card>
            )}
            <AuditResult result={result} />
          </div>

          <div className="fixed bottom-0 left-0 right-0 border-t border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-sm safe-area-inset-bottom">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-900">{domain}</p>
                <p className="text-xs font-medium text-slate-600">{status}</p>
              </div>
              <Button variant="outline" onClick={clearCache} disabled={!canScan} size="sm">
                Clear
              </Button>
              <Button variant="default" onClick={runScan} disabled={!canScan} size="sm">
                Re-run audit
              </Button>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
