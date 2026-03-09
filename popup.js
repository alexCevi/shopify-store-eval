const state = {
  domain: '',
  tabId: null,
}

const elements = {
  domain: document.getElementById('domain'),
  status: document.getElementById('status'),
  result: document.getElementById('result'),
  resultError: document.getElementById('resultError'),
  resultSuccess: document.getElementById('resultSuccess'),
  resultChips: document.getElementById('resultChips'),
  resultContent: document.getElementById('resultContent'),
  scanButton: document.getElementById('scanButton'),
  clearButton: document.getElementById('clearButton'),
}

const SIGNAL_BANNER = {
  loyalty: { title: 'Loyalty', className: 'signal-badge--loyalty' },
  quizzes: { title: 'Quizzes', className: 'signal-badge--quizzes' },
  wishlists: { title: 'Wishlists', className: 'signal-badge--wishlists' },
  reviews: { title: 'Reviews', className: 'signal-badge--reviews' },
  pixels: { title: 'Pixels', className: 'signal-badge--pixels' },
  affiliates: { title: 'Affiliates', className: 'signal-badge--affiliates' },
  esps: { title: 'ESPs', className: 'signal-badge--esps' },
  sms: { title: 'SMS', className: 'signal-badge--sms' },
  popups: { title: 'Popups / opt-in', className: 'signal-badge--popups' },
  shipping: { title: 'Shipping offers', className: 'signal-badge--shipping' },
}

function setStatus(text) {
  elements.status.textContent = text
}

function setButtonsEnabled(isEnabled) {
  elements.scanButton.disabled = !isEnabled
  elements.clearButton.disabled = !isEnabled
}

function formatCurrency(value) {
  if (Number.isNaN(value) || value === null || value === undefined) return '--'
  return `$${Number(value).toFixed(2)}`
}

function formatNumber(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) return '--'
  return Number(value).toLocaleString()
}

function flattenSignalItems(items) {
  if (!items?.length) return []
  return items.map(item =>
    typeof item === 'object' && item.events
      ? `${item.name} (${item.events.join(', ')})`
      : typeof item === 'object' ? item.name : item,
  )
}

function createSection(title, subtitle = '') {
  const section = document.createElement('section')
  section.className = 'panel-section'
  section.innerHTML = `
    <div class="section-head">
      <h2>${title}</h2>
      ${subtitle ? `<p>${subtitle}</p>` : ''}
    </div>
  `
  return section
}

function addStatGrid(section, stats) {
  const grid = document.createElement('div')
  grid.className = 'stat-grid'

  stats.forEach(stat => {
    const card = document.createElement('article')
    card.className = 'stat-card'
    card.innerHTML = `
      <span class="stat-card__label">${stat.label}</span>
      <strong class="stat-card__value">${stat.value}</strong>
      <span class="stat-card__meta">${stat.meta || ''}</span>
    `
    grid.appendChild(card)
  })

  section.appendChild(grid)
}

function renderHero(container, message) {
  const evaluation = message.evaluation || {}
  const scorecards = evaluation.scorecards || {}
  const confidence = evaluation.confidence || {}
  const metrics = message.metrics || {}
  const hero = document.createElement('section')
  hero.className = 'score-hero'
  hero.innerHTML = `
    <div class="score-hero__main">
      <div class="score-ring">
        <span class="score-ring__value">${scorecards.overallScore || 0}</span>
        <span class="score-ring__label">Overall</span>
      </div>
      <div class="score-hero__copy">
        <p class="kicker">${evaluation.verdict || 'Unrated'} store</p>
        <h2>${message.domain}</h2>
        <p class="hero-summary">
          ${evaluation.theme?.length ? evaluation.theme.join(' • ') : 'Catalog and merchandising profile unavailable'}
        </p>
      </div>
    </div>
    <div class="score-hero__aside">
      <div class="mini-kpi">
        <span>Confidence</span>
        <strong>${confidence.label || 'Low'} ${confidence.score || 0}</strong>
      </div>
      <div class="mini-kpi">
        <span>Est. AOV</span>
        <strong>${formatCurrency(metrics.estimatedAOV)}</strong>
      </div>
      <div class="mini-kpi">
        <span>Price position</span>
        <strong>${evaluation.summary?.pricePosition || '--'}</strong>
      </div>
    </div>
  `
  container.appendChild(hero)
}

function renderScorecards(container, evaluation) {
  const section = createSection('Scorecards', 'Weighted evaluation across catalog, pricing, experience, growth, and operations.')
  addStatGrid(section, [
    { label: 'Catalog', value: `${evaluation.scorecards?.catalogScore || 0}`, meta: 'Assortment breadth and SKU health' },
    { label: 'Pricing', value: `${evaluation.scorecards?.pricingScore || 0}`, meta: 'Price architecture and value framing' },
    { label: 'Experience', value: `${evaluation.scorecards?.experienceScore || 0}`, meta: 'Trust, discovery, and onsite UX signals' },
    { label: 'Growth', value: `${evaluation.scorecards?.growthScore || 0}`, meta: 'Acquisition, retention, and conversion signals' },
    { label: 'Operations', value: `${evaluation.scorecards?.operationalScore || 0}`, meta: 'Availability, shipping, and execution readiness' },
  ])
  container.appendChild(section)
}

function renderCatalogSection(container, message) {
  const metrics = message.metrics || {}
  const section = createSection('Catalog Snapshot', 'Core storefront metrics derived from Shopify catalog data.')
  addStatGrid(section, [
    { label: 'Products', value: formatNumber(metrics.productCount), meta: `${formatNumber(metrics.skuCount)} variants scanned` },
    { label: 'Median price', value: formatCurrency(metrics.medianPrice), meta: `Avg ${formatCurrency(metrics.avgPrice)}` },
    { label: 'Price range', value: `${formatCurrency(metrics.minPrice)} - ${formatCurrency(metrics.maxPrice)}`, meta: `Spread ${formatCurrency(metrics.priceSpread)}` },
    { label: 'Variant depth', value: formatNumber(metrics.variantPerProduct), meta: 'Average variants per product' },
    { label: 'Availability', value: `${metrics.availabilityRate || 0}%`, meta: `${formatNumber(metrics.availableSkuCount)} sellable variants` },
    { label: 'SKU coverage', value: `${metrics.skuCoverageRate || 0}%`, meta: `${formatNumber(metrics.skuCoverageCount)} variants carry SKU IDs` },
    { label: 'Discount coverage', value: `${metrics.onSalePercentage || 0}%`, meta: metrics.discountRange ? `${metrics.discountRange.avgDiscount}% avg markdown` : 'No compare-at pricing detected' },
    {
      label: 'Shipping threshold',
      value: metrics.freeShippingThreshold ? formatCurrency(metrics.freeShippingThreshold) : metrics.freeShippingItemThreshold ? `${metrics.freeShippingItemThreshold}+ items` : 'Not found',
      meta: 'Detected from storefront messaging',
    },
  ])
  container.appendChild(section)
}

function renderFindings(container, evaluation) {
  const section = createSection('Assessment', 'What looks strong now and where the storefront appears under-instrumented.')
  const wrap = document.createElement('div')
  wrap.className = 'insight-grid'

  const lists = [
    { title: 'Strengths', items: evaluation.findings?.strengths || [] },
    { title: 'Gaps', items: evaluation.findings?.gaps || [] },
  ]

  lists.forEach(group => {
    const card = document.createElement('article')
    card.className = 'insight-card'
    card.innerHTML = `
      <h3>${group.title}</h3>
      <ul>
        ${(group.items.length ? group.items : ['No clear findings.']).map(item => `<li>${item}</li>`).join('')}
      </ul>
    `
    wrap.appendChild(card)
  })

  section.appendChild(wrap)
  container.appendChild(section)
}

function renderOpportunities(container, evaluation) {
  const opportunities = evaluation.findings?.opportunities || []
  const section = createSection('Recommended Moves', 'Highest-leverage ideas suggested by the scan output.')
  const list = document.createElement('div')
  list.className = 'opportunity-list'

  if (!opportunities.length) {
    const empty = document.createElement('p')
    empty.className = 'empty-copy'
    empty.textContent = 'No immediate opportunities were generated from this scan.'
    section.appendChild(empty)
    container.appendChild(section)
    return
  }

  opportunities.forEach(item => {
    const row = document.createElement('article')
    row.className = 'opportunity-card'
    row.innerHTML = `
      <div class="opportunity-card__top">
        <h3>${item.title}</h3>
        <span class="pill">${item.impact}</span>
      </div>
      <p>${item.detail}</p>
    `
    list.appendChild(row)
  })

  section.appendChild(list)
  container.appendChild(section)
}

function renderPatterns(container, evaluation) {
  const section = createSection('Detected Patterns', 'Onsite merchandising and offer patterns inferred from the storefront.')
  const patterns = evaluation.patterns || []
  const list = document.createElement('div')
  list.className = 'pattern-list'

  if (!patterns.length) {
    const empty = document.createElement('p')
    empty.className = 'empty-copy'
    empty.textContent = 'No specific offer or merchandising patterns were confidently detected.'
    section.appendChild(empty)
    container.appendChild(section)
    return
  }

  patterns.forEach(pattern => {
    const item = document.createElement('article')
    item.className = 'pattern-card'
    item.innerHTML = `
      <h3>${pattern.label}</h3>
      <p>${pattern.evidence}</p>
    `
    list.appendChild(item)
  })

  section.appendChild(list)
  container.appendChild(section)
}

function renderHistogram(container, priceDistribution) {
  if (!priceDistribution?.length) return
  const section = createSection('Price Architecture', 'Variant distribution by price band.')
  const maxCount = Math.max(...priceDistribution.map(bucket => bucket.count), 1)
  const wrap = document.createElement('div')
  wrap.className = 'histogram'

  priceDistribution.forEach(bucket => {
    const row = document.createElement('div')
    row.className = 'histogram__row'
    const pct = maxCount > 0 ? (bucket.count / maxCount) * 100 : 0
    row.innerHTML = `
      <span class="histogram__label">${bucket.label}</span>
      <div class="histogram__bar-bg">
        <div class="histogram__bar-fill" style="width:${pct}%"></div>
      </div>
      <span class="histogram__count">${bucket.count}</span>
    `
    wrap.appendChild(row)
  })

  section.appendChild(wrap)
  container.appendChild(section)
}

function renderSignalsTable(container, message) {
  const signals = message.signals || {}
  const metrics = message.metrics || {}
  const personalization = signals.personalization || {}
  const channels = signals.channels || {}
  const emailSms = signals.emailSms || {}
  const shippingOffers = signals.shippingOffers || []

  const shippingFromMetrics = []
  if (metrics.freeShippingThreshold) shippingFromMetrics.push(`Free shipping over $${metrics.freeShippingThreshold}`)
  if (metrics.freeShippingItemThreshold) shippingFromMetrics.push(`Free shipping on ${metrics.freeShippingItemThreshold}+ items`)

  const rows = [
    { key: 'loyalty', values: personalization.loyalty || [] },
    { key: 'quizzes', values: personalization.quizzes || [] },
    { key: 'wishlists', values: personalization.wishlists || [] },
    { key: 'reviews', values: personalization.reviews || [] },
    { key: 'pixels', values: flattenSignalItems(channels.pixels) },
    { key: 'affiliates', values: channels.affiliates || [] },
    { key: 'esps', values: emailSms.esps || [] },
    { key: 'sms', values: emailSms.sms || [] },
    { key: 'popups', values: emailSms.popups || [] },
    { key: 'shipping', values: [...new Set([...shippingOffers, ...shippingFromMetrics])] },
  ]

  const section = createSection('Detected Stack', 'Tooling and channel signals collected from page markup and runtime assets.')
  const table = document.createElement('table')
  table.className = 'signals-table'
  table.innerHTML = `
    <thead>
      <tr>
        <th>Category</th>
        <th>Detected</th>
      </tr>
    </thead>
    <tbody>
      ${rows.map(({ key, values }) => {
    const row = SIGNAL_BANNER[key]
    const display = values.length
      ? values.map(value => `<span class="signal-badge ${row.className}">${value}</span>`).join('')
      : `<span class="signal-badge signal-badge--empty">None detected</span>`

    return `
      <tr>
        <td>${row.title}</td>
        <td class="signals-table__value">${display}</td>
      </tr>
    `
  }).join('')}
    </tbody>
  `

  section.appendChild(table)
  container.appendChild(section)
}

function renderResult(message) {
  const container = elements.resultContent
  container.innerHTML = ''
  renderHero(container, message)
  renderScorecards(container, message.evaluation || {})
  renderCatalogSection(container, message)
  renderFindings(container, message.evaluation || {})
  renderOpportunities(container, message.evaluation || {})
  renderPatterns(container, message.evaluation || {})
  renderHistogram(container, message.metrics?.priceDistribution || [])
  renderSignalsTable(container, message)
}

function showResult(message, isError = false) {
  elements.result.classList.remove('hidden')

  if (isError) {
    elements.resultError.classList.remove('hidden')
    elements.resultSuccess.classList.add('hidden')
    elements.resultError.innerHTML = `<p class="error">${message}</p>`
    return
  }

  elements.resultError.classList.add('hidden')
  elements.resultError.textContent = ''
  elements.resultSuccess.classList.remove('hidden')
  elements.resultChips.innerHTML = `
    <div class="meta-chip">Canonical <strong>${message.canonicalDomain}</strong></div>
    <div class="meta-chip">Source <strong>${message.canonicalSource}</strong></div>
    <div class="meta-chip">Scan time <strong>${message.scanTime}ms</strong></div>
    <div class="meta-chip">Updated <strong>${new Date(message.timestamp).toLocaleString()}</strong></div>
  `
  renderResult(message)
}

function sendMessageToBackground(message) {
  return new Promise(resolve => {
    chrome.runtime.sendMessage(message, response => {
      if (chrome.runtime.lastError) {
        resolve({ success: false, error: chrome.runtime.lastError.message })
        return
      }
      resolve(response || { success: false, error: 'No response from background service worker.' })
    })
  })
}

function sendMessageToTab(tabId, message) {
  return new Promise((resolve, reject) => {
    chrome.tabs.sendMessage(tabId, message, response => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message))
        return
      }
      resolve(response || {})
    })
  })
}

async function ensureContentScript(tabId) {
  if (!chrome.scripting) throw new Error('Content script injection is unavailable in this browser context.')

  return new Promise((resolve, reject) => {
    chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] }, () => {
      if (chrome.runtime.lastError) reject(new Error(chrome.runtime.lastError.message))
      else resolve()
    })
  })
}

function collectPageDataFromTab() {
  if (!state.tabId) return Promise.reject(new Error('No active tab is available for scanning.'))

  return sendMessageToTab(state.tabId, { action: 'collectPageData' }).catch(async error => {
    const isMissingReceiver =
      error.message.includes('Receiving end does not exist') || error.message.includes('Could not establish connection')

    if (!isMissingReceiver) throw error
    await ensureContentScript(state.tabId)
    return sendMessageToTab(state.tabId, { action: 'collectPageData' })
  })
}

async function loadCachedResult() {
  const cached = await sendMessageToBackground({ action: 'getCached', domain: state.domain })
  if (cached && cached.success !== false) {
    showResult(cached)
    setStatus(`Loaded cached audit for ${state.domain}`)
    return
  }

  elements.result.classList.add('hidden')
  setStatus(`No cached audit for ${state.domain}. Run a fresh audit.`)
}

async function loadActiveTab() {
  const tabs = await new Promise(resolve => chrome.tabs.query({ active: true, currentWindow: true }, resolve))
  const activeTab = tabs?.[0]

  if (!activeTab?.id || !activeTab.url) {
    setStatus('Open a valid storefront tab to start scanning.')
    setButtonsEnabled(false)
    return
  }

  try {
    const parsedUrl = new URL(activeTab.url)
    if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
      setStatus('Only HTTP/HTTPS pages can be scanned.')
      setButtonsEnabled(false)
      return
    }

    state.tabId = activeTab.id
    state.domain = parsedUrl.hostname
    elements.domain.textContent = state.domain
    setButtonsEnabled(true)
    setStatus(`Ready to audit ${state.domain}`)
    await loadCachedResult()
  } catch {
    setStatus('Could not read active tab URL.')
    setButtonsEnabled(false)
  }
}

async function handleScan() {
  setStatus('Collecting storefront data and computing evaluation…')
  setButtonsEnabled(false)

  try {
    if (!state.tabId) throw new Error('No active tab is selected. Open a storefront tab and try again.')

    const pageData = await collectPageDataFromTab()
    if (pageData.error) throw new Error(pageData.error)

    const result = await sendMessageToBackground({
      action: 'scan',
      domain: state.domain,
      pageContent: pageData.pageContent || '',
      canonicalDomain: pageData.canonicalDomain,
      canonicalSource: pageData.canonicalSource,
      popupShippingThreshold: pageData.popupShippingThreshold || null,
      signals: pageData.signals || null,
    })

    if (result.error || result.success === false) {
      throw new Error(result.error || 'Scan failed')
    }

    showResult(result)
    setStatus(`Audit complete for ${state.domain}`)
  } catch (error) {
    showResult(error.message || 'Unexpected scan error', true)
    setStatus(`Audit failed for ${state.domain}`)
  } finally {
    setButtonsEnabled(Boolean(state.tabId))
  }
}

async function handleClearCache() {
  setButtonsEnabled(false)
  setStatus('Clearing cache…')
  const response = await sendMessageToBackground({ action: 'clearCache', domain: state.domain })

  if (response?.success) {
    elements.result.classList.add('hidden')
    setStatus(`Cache cleared for ${state.domain}`)
  } else {
    setStatus(`Could not clear cache: ${response.error || 'Unknown error'}`)
  }

  setButtonsEnabled(Boolean(state.tabId))
}

elements.scanButton.addEventListener('click', handleScan)
elements.clearButton.addEventListener('click', handleClearCache)

loadActiveTab()
