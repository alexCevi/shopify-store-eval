const RATE_LIMIT_DELAY = 500
const MAX_PRODUCTS_PER_PAGE = 250
const MAX_RETRIES = 3
const MAX_PRODUCT_LIMIT = 10000

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function toValidNumber(value) {
  const number = parseFloat(value)
  return Number.isFinite(number) ? number : null
}

function normalizeDomain(rawDomain) {
  if (!rawDomain || typeof rawDomain !== 'string') return null
  const trimmed = rawDomain.trim()
  if (!trimmed) return null

  try {
    const url = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`)
    return url.hostname
  } catch {
    return trimmed.replace(/^https?:\/\//, '').split('/')[0]
  }
}

async function fetchWithRetry(url, retries = MAX_RETRIES) {
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const response = await fetch(url)

      if (response.ok) {
        return await response.json()
      }

      if (response.status === 429) {
        const waitMs = RATE_LIMIT_DELAY * (attempt + 2)
        await sleep(waitMs)
        continue
      }

      return null
    } catch (error) {
      console.error(`Fetch attempt ${attempt + 1} failed:`, error)

      if (attempt < retries - 1) {
        await sleep(RATE_LIMIT_DELAY)
      }
    }
  }

  return null
}

async function fetchAllProducts(baseUrl) {
  const allProducts = []
  let page = 1

  while (true) {
    const url = `${baseUrl}/products.json?limit=${MAX_PRODUCTS_PER_PAGE}&page=${page}`
    console.log(`Fetching products page ${page}:`, url)

    const data = await fetchWithRetry(url)

    if (!data || !Array.isArray(data.products) || data.products.length === 0) {
      break
    }

    allProducts.push(...data.products)
    page += 1

    if (data.products.length < MAX_PRODUCTS_PER_PAGE) {
      break
    }

    if (allProducts.length >= MAX_PRODUCT_LIMIT) {
      console.warn('Product limit reached, stopping pagination')
      break
    }

    await sleep(RATE_LIMIT_DELAY)
  }

  return allProducts
}

function extractVariants(products) {
  const variants = []

  for (const product of products) {
    if (!product || !Array.isArray(product.variants)) continue

    for (const variant of product.variants) {
      const price = toValidNumber(variant?.price)
      const compareAtPrice = variant?.compare_at_price ? toValidNumber(variant.compare_at_price) : null

      if (!price || price <= 0) continue

      variants.push({
        productId: product.id,
        variantId: variant.id,
        sku: variant.sku || null,
        price,
        compareAtPrice,
        available: Boolean(variant.available),
        title: variant.title || '',
        productTitle: product.title || '',
      })
    }
  }

  return variants
}

function computePriceDistribution(prices) {
  const buckets = {
    under25: { label: '<$25', count: 0, min: 0, max: 25 },
    '25to50': { label: '$25-$50', count: 0, min: 25, max: 50 },
    '50to100': { label: '$50-$100', count: 0, min: 50, max: 100 },
    '100to250': { label: '$100-$250', count: 0, min: 100, max: 250 },
    over250: { label: '$250+', count: 0, min: 250, max: Infinity },
  }

  for (const price of prices) {
    if (price < 25) buckets.under25.count += 1
    else if (price < 50) buckets['25to50'].count += 1
    else if (price < 100) buckets['50to100'].count += 1
    else if (price < 250) buckets['100to250'].count += 1
    else buckets.over250.count += 1
  }

  return Object.values(buckets)
}

function computeDiscountRange(variants) {
  const discountPercentages = []

  for (const variant of variants) {
    if (variant.compareAtPrice && variant.compareAtPrice > variant.price) {
      const discountPercent = Math.round(((variant.compareAtPrice - variant.price) / variant.compareAtPrice) * 100)

      if (discountPercent >= 1) {
        discountPercentages.push(discountPercent)
      }
    }
  }

  if (discountPercentages.length === 0) {
    return null
  }

  return {
    minDiscount: Math.min(...discountPercentages),
    maxDiscount: Math.max(...discountPercentages),
    discountedSkuCount: discountPercentages.length,
  }
}

function computeAOVRange(medianPrice, upperQuartile, freeShippingThreshold) {
  const baseAOV = medianPrice * 0.6 + upperQuartile * 0.4
  let aovLow = medianPrice
  let aovHigh = upperQuartile

  if (freeShippingThreshold && freeShippingThreshold > medianPrice) {
    aovLow = Math.max(aovLow, freeShippingThreshold * 0.9)
    aovHigh = Math.max(aovHigh, freeShippingThreshold * 1.1)
  }

  return {
    estimatedAOV: Math.round(baseAOV * 100) / 100,
    estimatedAOVRange: {
      low: Math.round(aovLow * 100) / 100,
      high: Math.round(aovHigh * 100) / 100,
    },
  }
}

function computeMetrics(products, variants, freeShippingThreshold = null) {
  if (variants.length === 0) {
    return null
  }

  const prices = variants.map(v => v.price).sort((a, b) => a - b)
  const minPrice = prices[0]
  const maxPrice = prices[prices.length - 1]
  const medianPrice = prices[Math.floor(prices.length / 2)]
  const avgPrice = prices.reduce((sum, price) => sum + price, 0) / prices.length

  const upperQuartileIndex = Math.floor(prices.length * 0.75)
  const upperQuartile = prices[Math.min(upperQuartileIndex, prices.length - 1)]
  const { estimatedAOV, estimatedAOVRange } = computeAOVRange(medianPrice, upperQuartile, freeShippingThreshold)
  const priceDistribution = computePriceDistribution(prices)
  const onSaleCount = variants.filter(v => v.compareAtPrice && v.compareAtPrice > v.price).length

  return {
    productCount: products.length,
    skuCount: variants.length,
    minPrice: Math.round(minPrice * 100) / 100,
    maxPrice: Math.round(maxPrice * 100) / 100,
    medianPrice: Math.round(medianPrice * 100) / 100,
    avgPrice: Math.round(avgPrice * 100) / 100,
    estimatedAOV,
    estimatedAOVRange,
    priceDistribution,
    onSaleCount,
    onSalePercentage: Math.round((onSaleCount / variants.length) * 100),
    discountRange: computeDiscountRange(variants),
  }
}

function detectFreeShippingThreshold(pageContent) {
  if (!pageContent) return { dollarThreshold: null, itemThreshold: null }

  const dollarPatterns = [
    /free\s+shipping\s+(?:on\s+(?:all\s+)?orders?\s+)?(?:over|above)\s+\$(\d+(?:\.\d{2})?)/i,
    /free\s+shipping\s+for\s+orders?\s+(?:over|above)\s+\$(\d+(?:\.\d{2})?)/i,
    /free\s+shipping\s+when\s+you\s+spend\s+\$(\d+(?:\.\d{2})?)/i,
    /spend\s+\$(\d+(?:\.\d{2})?)\s+(?:and\s+)?(?:get\s+|for\s+|to\s+(?:get\s+|enjoy\s+|earn\s+|unlock\s+)?)?free\s+shipping/i,
    /\$(\d+(?:\.\d{2})?)\s+(?:for|=)\s+free\s+shipping/i,
    /free\s+shipping\s+(?:at\s+)?\$(\d+(?:\.\d{2})?)\+?/i,
    /(?:enjoy|get|earn|unlock)\s+free\s+shipping\s+(?:on\s+orders?\s+)?\$(\d+(?:\.\d{2})?)\+?/i,
    /orders?\s+(?:over\s+|above\s+)?\$(\d+(?:\.\d{2})?)\+?\s+ship\s+free/i,
    /free\s+(?:standard\s+|ground\s+|domestic\s+)?shipping\s+(?:on\s+orders?\s+)?(?:over|above)\s+\$(\d+(?:\.\d{2})?)/i,
    /\$(\d+(?:\.\d{2})?)\s+away\s+from\s+free\s+shipping/i,
    /add\s+\$(\d+(?:\.\d{2})?)\s+(?:more\s+)?(?:for|to\s+(?:get|unlock|earn))?\s*free\s+shipping/i,
    /complimentary\s+shipping\s+(?:on\s+orders?\s+)?(?:over|above)\s+\$(\d+(?:\.\d{2})?)/i,
    /free\s+delivery\s+(?:on\s+(?:all\s+)?orders?\s+)?(?:over|above)\s+\$(\d+(?:\.\d{2})?)/i,
    /free\s+delivery\s+when\s+you\s+spend\s+\$(\d+(?:\.\d{2})?)/i,
    /(?:free.?shipping.?threshold|shipping.?threshold|threshold.?amount|free.?shipping.?goal|shipping.?goal)["\s:]+(\d+(?:\.\d{2})?)/i,
    /(?:shippingThreshold|freeShippingMin|freeShippingAmount)["\s:]+(\d+(?:\.\d{2})?)/i,
  ]

  let dollarThreshold = null
  for (const pattern of dollarPatterns) {
    const match = pageContent.match(pattern)
    if (!match || !match[1]) continue

    const threshold = toValidNumber(match[1])
    if (!threshold || threshold <= 0 || threshold >= 1000) continue
    if (pattern.source.includes('away') && threshold < 20) continue

    dollarThreshold = threshold
    break
  }

  const itemPatterns = [
    /free\s+(?:shipping|delivery)\s+(?:on\s+(?:orders?\s+(?:of\s+)?)?)?(\d+)\+?\s+(?:or\s+more\s+)?items?/i,
    /buy\s+(\d+)\+?\s+(?:or\s+more\s+)?items?\s*[,.]?\s*(?:and\s+)?(?:get\s+|for\s+|enjoy\s+)?free\s+(?:shipping|delivery)/i,
    /free\s+(?:shipping|delivery)\s+when\s+you\s+(?:buy|order|purchase)\s+(\d+)\+?\s+(?:or\s+more\s+)?items?/i,
    /(?:order|purchase)\s+(\d+)\+?\s+(?:or\s+more\s+)?items?\s+(?:for|and\s+(?:get|enjoy))\s+free\s+(?:shipping|delivery)/i,
    /(\d+)\+?\s+(?:or\s+more\s+)?items?\s+ship\s+free/i,
    /free\s+(?:shipping|delivery)\s+(?:on\s+)?(\d+)\+?\s+(?:or\s+more\s+)?(?:products?|pieces?)/i,
    /buy\s+(\d+)\s+(?:and\s+)?get\s+free\s+(?:shipping|delivery)/i,
    /(?:free.?shipping.?item.?(?:count|threshold|min)|item.?threshold|min.?items?.?free.?shipping)["\s:]+(\d+)/i,
  ]

  let itemThreshold = null
  for (const pattern of itemPatterns) {
    const match = pageContent.match(pattern)
    if (!match || !match[1]) continue

    const count = parseInt(match[1], 10)
    if (Number.isNaN(count) || count < 2 || count > 50) continue

    itemThreshold = count
    break
  }

  return { dollarThreshold, itemThreshold }
}

async function detectCanonicalFromEndpoints(baseUrl) {
  try {
    const metaUrl = `${baseUrl}/meta.json`
    const metaResponse = await fetchWithRetry(metaUrl, 1)

    if (metaResponse) {
      if (metaResponse.shop) {
        const shop = metaResponse.shop
        return {
          domain: shop.includes('.myshopify.com') ? shop : `${shop}.myshopify.com`,
          source: 'endpoint',
        }
      }

      if (metaResponse.url && metaResponse.url.includes('.myshopify.com')) {
        const match = metaResponse.url.match(/([a-zA-Z0-9-]+\.myshopify\.com)/)
        if (match) {
          return { domain: match[1], source: 'endpoint' }
        }
      }
    }

    const productsUrl = `${baseUrl}/products.json?limit=1`
    const productsResponse = await fetchWithRetry(productsUrl, 1)
    if (productsResponse?.products?.length > 0) {
      const product = productsResponse.products[0]
      const vendor = product?.vendor || ''
      const match = vendor.match(/([a-zA-Z0-9-]+)\.myshopify\.com/)
      if (match) {
        return { domain: match[0], source: 'endpoint' }
      }
    }
  } catch (error) {
    console.error('Error detecting canonical from endpoints:', error)
  }

  return null
}

async function handleScan(rawDomain, pageContent, canonicalDomain = null, canonicalSource = null, popupShippingThreshold = null, signals = null) {
  const startTime = Date.now()
  const domain = normalizeDomain(rawDomain)

  if (!domain) {
    return {
      success: false,
      error: 'Invalid or missing domain.',
      isShopify: false,
    }
  }

  const baseUrl = `https://${domain}`

  try {
    const products = await fetchAllProducts(baseUrl)

    if (products.length === 0) {
      return {
        success: false,
        error: 'No products found. This may not be a Shopify store or products.json is blocked.',
        isShopify: false,
      }
    }

    let finalCanonicalDomain = canonicalDomain
    let finalCanonicalSource = canonicalSource

    if (!finalCanonicalDomain) {
      const endpointResult = await detectCanonicalFromEndpoints(baseUrl)
      if (endpointResult) {
        finalCanonicalDomain = endpointResult.domain
        finalCanonicalSource = endpointResult.source
      } else {
        finalCanonicalDomain = domain
        finalCanonicalSource = 'fallback'
      }
    }

    const variants = extractVariants(products)

    const { dollarThreshold, itemThreshold } = detectFreeShippingThreshold(pageContent)
    let freeShippingThreshold = dollarThreshold
    const freeShippingItemThreshold = itemThreshold

    if (!freeShippingThreshold && popupShippingThreshold) {
      console.log('Using popup-detected shipping threshold:', popupShippingThreshold)
      freeShippingThreshold = popupShippingThreshold
    }

    const metrics = computeMetrics(products, variants, freeShippingThreshold)
    if (!metrics) {
      return {
        success: false,
        error: 'Could not compute metrics from product data.',
      }
    }

    const result = {
      success: true,
      isShopify: true,
      domain,
      canonicalDomain: finalCanonicalDomain,
      canonicalSource: finalCanonicalSource,
      metrics: {
        ...metrics,
        freeShippingThreshold,
        freeShippingItemThreshold,
      },
      signals: signals || null,
      scanTime: Date.now() - startTime,
      timestamp: new Date().toISOString(),
    }

    await chrome.storage.local.set({ [domain]: result })
    return result
  } catch (error) {
    console.error('Scan error:', error)
    return {
      success: false,
      error: error?.message || 'An unknown error occurred during scanning.',
    }
  }
}

async function getCachedScan(domain) {
  const norm = normalizeDomain(domain)
  const result = await chrome.storage.local.get(norm)
  return result[norm] || null
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  console.log('Background received message:', message)

  if (message?.action === 'scan') {
    handleScan(
      message.domain,
      message.pageContent,
      message.canonicalDomain,
      message.canonicalSource,
      message.popupShippingThreshold || null,
      message.signals || null,
    )
      .then(sendResponse)
    return true
  }

  if (message?.action === 'getCached') {
    getCachedScan(message.domain)
      .then(sendResponse)
    return true
  }

  if (message?.action === 'clearCache') {
    const norm = normalizeDomain(message.domain)
    if (norm) chrome.storage.local.remove(norm).then(() => sendResponse({ success: true }))
    else sendResponse({ success: true })
    return true
  }

  return false
})

async function configureSidePanel() {
  if (!chrome.sidePanel) return
  try {
    await chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true })
  } catch (error) {
    console.error('Failed to configure side panel behavior:', error)
  }
}

chrome.runtime.onInstalled.addListener(() => {
  configureSidePanel()
})

chrome.runtime.onStartup.addListener(() => {
  configureSidePanel()
})

chrome.action.onClicked.addListener(async tab => {
  if (!chrome.sidePanel || !tab?.id) return
  try {
    await chrome.sidePanel.open({ tabId: tab.id })
  } catch (error) {
    console.error('Failed to open side panel on action click:', error)
  }
})

configureSidePanel()

console.log('Shopify Snapshot background service worker initialized')
