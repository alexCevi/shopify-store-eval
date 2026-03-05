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

function addMetric(container, label, value) {
  const row = document.createElement('div')
  row.className = 'metric'
  row.innerHTML = `
    <span class="metric__label">${label}</span>
    <span class="metric__value">${value}</span>
  `
  container.appendChild(row)
}

function renderHistogram(container, priceDistribution) {
  if (!priceDistribution?.length) return
  const maxCount = Math.max(...priceDistribution.map(b => b.count), 1)
  const wrap = document.createElement('div')
  wrap.className = 'histogram'
  const title = document.createElement('p')
  title.className = 'section-title'
  title.textContent = 'Price distribution'
  wrap.appendChild(title)
  priceDistribution.forEach(bucket => {
    const barWrap = document.createElement('div')
    barWrap.className = 'histogram__bar-wrap'
    const pct = maxCount > 0 ? (bucket.count / maxCount) * 100 : 0
    barWrap.innerHTML = `
      <span class="histogram__label">${bucket.label}</span>
      <div class="histogram__bar-bg">
        <div class="histogram__bar-fill" style="width: ${pct}%"></div>
      </div>
      <span class="histogram__count">${bucket.count}</span>
    `
    wrap.appendChild(barWrap)
  })
  container.appendChild(wrap)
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

function flattenSignalItems(items) {
  if (!items?.length) return []
  return items.map(item =>
    typeof item === 'object' && item.events
      ? `${item.name} (${item.events.join(', ')})`
      : typeof item === 'object' ? item.name : item,
  )
}

function renderSignalsTable(container, message) {
  const signals = message.signals || {}
  const metrics = message.metrics || {}
  const p = signals.personalization || {}
  const c = signals.channels || {}
  const e = signals.emailSms || {}
  const shippingOffers = signals.shippingOffers || []

  const shippingFromMetrics = []
  if (metrics.freeShippingThreshold) {
    shippingFromMetrics.push(`Free shipping over $${metrics.freeShippingThreshold}`)
  }
  if (metrics.freeShippingItemThreshold) {
    shippingFromMetrics.push(`Free shipping on ${metrics.freeShippingItemThreshold}+ items`)
  }
  const allShipping = [...new Set([...shippingOffers, ...shippingFromMetrics])]

  const rows = [
    { key: 'loyalty', values: p.loyalty || [] },
    { key: 'quizzes', values: p.quizzes || [] },
    { key: 'wishlists', values: p.wishlists || [] },
    { key: 'reviews', values: p.reviews || [] },
    { key: 'pixels', values: flattenSignalItems(c.pixels) },
    { key: 'affiliates', values: c.affiliates || [] },
    { key: 'esps', values: e.esps || [] },
    { key: 'sms', values: e.sms || [] },
    { key: 'popups', values: e.popups || [] },
    { key: 'shipping', values: allShipping },
  ]

  const wrap = document.createElement('div')
  wrap.className = 'signals-table-wrap'
  const title = document.createElement('p')
  title.className = 'section-title'
  title.textContent = 'Detected signals'
  wrap.appendChild(title)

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
    const className = row.className
    const display = values.length
      ? values.map(v => `<span class="signal-badge ${className}">${v}</span>`).join('')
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

  wrap.appendChild(table)
  container.appendChild(wrap)
}

function renderResult(message) {
  const container = elements.resultContent
  container.innerHTML = ''

  const metrics = message.metrics || {}
  addMetric(container, 'Products', metrics.productCount || 0)
  addMetric(container, 'SKUs', metrics.skuCount || 0)
  addMetric(container, 'Price min / max', `${formatCurrency(metrics.minPrice)} / ${formatCurrency(metrics.maxPrice)}`)
  addMetric(container, 'Median price', formatCurrency(metrics.medianPrice))
  addMetric(container, 'Average price', formatCurrency(metrics.avgPrice))
  addMetric(container, 'AOV estimate', formatCurrency(metrics.estimatedAOV))
  addMetric(container, 'AOV range', `${formatCurrency(metrics.estimatedAOVRange?.low)} - ${formatCurrency(metrics.estimatedAOVRange?.high)}`)
  addMetric(container, 'On-sale', `${metrics.onSaleCount || 0} (${metrics.onSalePercentage || 0}%)`)

  const shippingText = metrics.freeShippingThreshold
    ? `Free shipping threshold: ${formatCurrency(metrics.freeShippingThreshold)}`
    : metrics.freeShippingItemThreshold
      ? `Free shipping threshold: ${metrics.freeShippingItemThreshold} items`
      : 'Free shipping threshold not detected'
  addMetric(container, 'Shipping policy', shippingText)

  if (metrics.discountRange) {
    addMetric(
      container,
      'Discount % range',
      `${metrics.discountRange.minDiscount}% to ${metrics.discountRange.maxDiscount}% (${metrics.discountRange.discountedSkuCount} variants)`,
    )
  } else {
    addMetric(container, 'Discount % range', 'No active markdown detected')
  }

  renderHistogram(container, metrics.priceDistribution)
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
    <div class="chip">Canonical: <span class="chip__value">${message.canonicalDomain}</span></div>
    <div class="chip">Source: <span class="chip__value">${message.canonicalSource}</span></div>
    <div class="chip">Scan time: <span class="chip__value">${message.scanTime}ms</span></div>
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
    setStatus(`Ready to scan ${state.domain}`)
    await loadCachedResult()
  } catch {
    setStatus('Could not read active tab URL.')
    setButtonsEnabled(false)
  }
}

async function loadCachedResult() {
  const cached = await sendMessageToBackground({ action: 'getCached', domain: state.domain })
  if (cached && cached.success !== false) {
    showResult(cached)
    setStatus(`Loaded cached result for ${state.domain}`)
    return
  }
  elements.result.classList.add('hidden')
  setStatus(`No cached result for ${state.domain}. Run scan to compute signals.`)
}

async function handleScan() {
  setStatus('Collecting storefront page data…')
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

    if (result.error || result.success === false) throw new Error(result.error || 'Scan failed')

    showResult(result)
    setStatus(`Scan complete for ${state.domain}`)
  } catch (error) {
    showResult(error.message || 'Unexpected scan error', true)
    setStatus(`Scan failed for ${state.domain}`)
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
