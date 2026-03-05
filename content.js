const MAX_TEXT_PAYLOAD = 24000
const MYSHOPIFY_DOMAIN = /([a-zA-Z0-9-]+\.myshopify\.com)/gi

function cleanText(value) {
  if (!value) return ''
  return value.replace(/\s+/g, ' ').trim()
}

function extractPopupShippingThreshold(pageText) {
  const patterns = [
    /\$(\d+(?:\.\d{1,2})?)\s+(?:away\s+from\s+)?free\s+shipping/i,
    /free\s+shipping\s+(?:when\s+you\s+spend|for\s+orders\s+(?:over|above))\s+\$(\d+(?:\.\d{1,2})?)/i,
    /free\s+shipping\s+(?:on\s+)?orders?\s+(?:of\s+)?(\d+)\+?\s+items?/i,
    /buy\s+(\d+)\+?\s+items?\s+(?:to|get)\s+free\s+shipping/i,
    /spend\s+\$(\d+(?:\.\d{1,2})?)\s+(?:for|to|get)\s+free\s+shipping/i,
  ]

  const text = cleanText(pageText)
  for (const pattern of patterns) {
    const match = text.match(pattern)
    if (!match || !match[1]) continue

    const threshold = parseFloat(match[1])
    if (Number.isNaN(threshold) || threshold <= 0 || threshold >= 1000) continue
    if (pattern.source.includes('items') && match[1].includes('.')) continue
    return threshold
  }
  return null
}

function detectSignals() {
  const pageText = cleanText([
    document.title,
    document.body?.innerText,
    document.documentElement?.innerText,
  ].filter(Boolean).join(' '))
  const scriptText = Array.from(document.querySelectorAll('script[type="application/ld+json"], script')).map(script => script.textContent || '').join(' ')
  const scriptSrcs = Array.from(document.querySelectorAll('script[src]')).map(s => s.src || '').join(' ')
  const html = document.documentElement?.outerHTML || ''
  const haystack = cleanText([pageText, scriptText, scriptSrcs, html].join(' '))

  const personalization = {
    loyalty: [],
    quizzes: [],
    wishlists: [],
    reviews: [],
  }

  const loyaltyPatterns = [
    { name: 'LoyaltyLion', pattern: /loyaltylion|loyalty.?lion/i },
    { name: 'Smile.io', pattern: /cdn\.smile\.io|smile\.io/i },
    { name: 'Yotpo', pattern: /yotpo\.com|staticw2\.yotpo\.com/i },
    { name: 'Stamped', pattern: /stamped\.io|stamped\.io\/api/i },
    { name: 'Okendo', pattern: /okendo\.io|cdn\.okendo\.io/i },
    { name: 'Loyalty Genie', pattern: /loyaltygenie|loyalty.?genie/i },
  ]
  for (const { name, pattern } of loyaltyPatterns) {
    if (pattern.test(haystack)) personalization.loyalty.push(name)
  }

  const quizPatterns = [
    { name: 'Octane AI', pattern: /octaneai|octane\.ai/i },
    { name: 'Typeform', pattern: /typeform\.com|embed\.typeform/i },
    { name: 'Jebbit', pattern: /jebbit\.com|cdn\.jebbit/i },
    { name: 'Interact', pattern: /tryinteract\.com|interact\.io/i },
    { name: 'RevenueHunt', pattern: /revenuehunt|revenue.?hunt/i },
    { name: 'Prehook', pattern: /prehook\.com|prehook/i },
  ]
  for (const { name, pattern } of quizPatterns) {
    if (pattern.test(haystack)) personalization.quizzes.push(name)
  }

  const wishlistPatterns = [
    { name: 'Swym', pattern: /swym\.pw|swym\.io|swym-wishlist/i },
    { name: 'Wishlist Plus', pattern: /wishlist.?plus|wishlistplus/i },
    { name: 'Wishlist', pattern: /wishlist|add.?to.?wishlist/i },
  ]
  for (const { name, pattern } of wishlistPatterns) {
    if (pattern.test(haystack)) personalization.wishlists.push(name)
  }

  const reviewPatterns = [
    { name: 'Yotpo', pattern: /yotpo\.com|staticw2\.yotpo\.com/i },
    { name: 'Judge.me', pattern: /judge\.me|judge-me/i },
    { name: 'Okendo', pattern: /okendo\.io|cdn\.okendo\.io/i },
    { name: 'Stamped', pattern: /stamped\.io|stamped\.io\/api/i },
    { name: 'Loox', pattern: /loox\.io|loox\.app/i },
    { name: 'Trustpilot', pattern: /trustpilot\.com|widget\.trustpilot/i },
    { name: 'Reviews.io', pattern: /reviews\.io|cdn\.reviews\.io/i },
  ]
  for (const { name, pattern } of reviewPatterns) {
    if (pattern.test(haystack) && !personalization.reviews.includes(name)) personalization.reviews.push(name)
  }

  const channels = {
    pixels: [],
    affiliates: [],
  }

  const metaEvents = []
  if (/fbq\s*\(|connect\.facebook\.net|_fbp/i.test(haystack)) {
    if (/ViewContent|view_content/i.test(haystack)) metaEvents.push('ViewContent')
    if (/AddToCart|add_to_cart|AddToBasket/i.test(haystack)) metaEvents.push('AddToCart')
    if (/Purchase|purchase|InitiateCheckout/i.test(haystack)) metaEvents.push('Purchase')
    channels.pixels.push({ name: 'Meta', events: metaEvents.length ? metaEvents : ['pixel detected'] })
  }

  if (/gtag\s*\(|googletagmanager\.com|gtag\/js/i.test(haystack)) {
    const gEvents = []
    if (/conversion|AW-\d+/i.test(haystack)) gEvents.push('conversion')
    channels.pixels.push({ name: 'Google Ads', events: gEvents.length ? gEvents : ['tag detected'] })
  }

  if (/ttq\.|analytics\.tiktok\.com|ttq\(/i.test(haystack)) {
    const tEvents = []
    if (/ViewContent|view_content/i.test(haystack)) tEvents.push('ViewContent')
    if (/AddToCart|AddPaymentInfo/i.test(haystack)) tEvents.push('AddToCart')
    channels.pixels.push({ name: 'TikTok', events: tEvents.length ? tEvents : ['pixel detected'] })
  }

  if (/pintrk\s*\(|ct\.pinterest\.com|pinterest\.com\/ct/i.test(haystack)) {
    channels.pixels.push({ name: 'Pinterest', events: ['tag detected'] })
  }

  if (/snaptr\s*\(|sc-static\.net|snap\.licdn\.com/i.test(haystack)) {
    channels.pixels.push({ name: 'Snapchat', events: ['pixel detected'] })
  }

  if (/klaviyo\.com\/onsite\/js|klaviyo\.com\/onsite\/embed/i.test(haystack)) {
    channels.pixels.push({ name: 'Klaviyo', events: ['onsite'] })
  }

  const affiliatePatterns = [
    { name: 'Impact', pattern: /impact\.com|impact\.com\/track/i },
    { name: 'ShareASale', pattern: /shareasale\.com/i },
    { name: 'CJ Affiliate', pattern: /cj\.com|cjaffiliate/i },
    { name: 'Rakuten', pattern: /rakuten\.com|linksynergy/i },
    { name: 'Refersion', pattern: /refersion\.com/i },
    { name: 'Grin', pattern: /grin\.co|grin\.io/i },
    { name: 'Aspire', pattern: /aspireiq\.com|aspire\.io/i },
  ]
  for (const { name, pattern } of affiliatePatterns) {
    if (pattern.test(haystack)) channels.affiliates.push(name)
  }

  const emailSms = {
    esps: [],
    sms: [],
    popups: [],
  }

  const espPatterns = [
    { name: 'Klaviyo', pattern: /klaviyo\.com|static\.klaviyo\.com/i },
    { name: 'Mailchimp', pattern: /mailchimp\.com|chimpstatic\.com/i },
    { name: 'Omnisend', pattern: /omnisend\.com|omnisend\.io/i },
    { name: 'Drip', pattern: /getdrip\.com|drip\.com/i },
    { name: 'ActiveCampaign', pattern: /activecampaign\.com/i },
    { name: 'Sendlane', pattern: /sendlane\.com/i },
    { name: 'Postscript', pattern: /postscript\.io|postscript\.com/i },
  ]
  for (const { name, pattern } of espPatterns) {
    if (pattern.test(haystack)) emailSms.esps.push(name)
  }

  const smsPatterns = [
    { name: 'Attentive', pattern: /attentivemobile\.com|attentive\.io/i },
    { name: 'Postscript', pattern: /postscript\.io|postscript\.com/i },
    { name: 'SMSBump', pattern: /smsbump\.com/i },
    { name: 'Yotpo SMS', pattern: /yotpo.*sms|sms.*yotpo/i },
  ]
  for (const { name, pattern } of smsPatterns) {
    if (pattern.test(haystack) && !emailSms.sms.includes(name)) emailSms.sms.push(name)
  }

  const popupPatterns = [
    { name: 'Justuno', pattern: /justuno\.com|justuno/i },
    { name: 'Privy', pattern: /privy\.com|privy\.io/i },
    { name: 'Popupsmart', pattern: /popupsmart\.com/i },
    { name: 'Wheelio', pattern: /wheelio\.io|wheel\.io/i },
    { name: 'Spin-a-Sale', pattern: /spin.?a.?sale|spinasale/i },
    { name: 'Wisepops', pattern: /wisepops\.com/i },
    { name: 'Optimonk', pattern: /optimonk\.com/i },
  ]
  for (const { name, pattern } of popupPatterns) {
    if (pattern.test(haystack)) emailSms.popups.push(name)
  }

  const shippingOffers = []
  const dollarMatch = haystack.match(/free\s+(?:shipping|delivery)\s+(?:on\s+(?:all\s+)?orders?\s+)?(?:over|above)\s+\$(\d+(?:\.\d{2})?)/i)
    || haystack.match(/spend\s+\$(\d+(?:\.\d{2})?)\s+.*(?:free\s+shipping|free\s+delivery)/i)
    || haystack.match(/\$(\d+(?:\.\d{2})?)\s+(?:for|to\s+get)\s+free\s+(?:shipping|delivery)/i)
  if (dollarMatch?.[1]) {
    const amt = parseFloat(dollarMatch[1])
    if (amt > 0 && amt < 1000) shippingOffers.push(`Free shipping over $${amt}`)
  }
  const itemMatch = haystack.match(/free\s+(?:shipping|delivery)\s+.*?(\d+)\+?\s+(?:or\s+more\s+)?items?/i)
    || haystack.match(/buy\s+(\d+)\+?\s+items?\s+(?:to|get)\s+free\s+(?:shipping|delivery)/i)
    || haystack.match(/(\d+)\+?\s+(?:or\s+more\s+)?items?\s+ship\s+free/i)
  if (itemMatch?.[1]) {
    const n = parseInt(itemMatch[1], 10)
    if (n >= 2 && n <= 50) shippingOffers.push(`Free shipping on ${n}+ items`)
  }
  if (/free\s+(?:shipping|delivery)\s+on\s+(?:all\s+)?orders?/i.test(haystack)
    || /free\s+shipping\s+(?:on\s+)?(?:every|all)\s+orders?/i.test(haystack)) {
    shippingOffers.push('Free shipping on all orders')
  }
  if (/always\s+free\s+(?:shipping|delivery)/i.test(haystack)
    || /free\s+(?:shipping|delivery)\s+always/i.test(haystack)) {
    shippingOffers.push('Always free shipping')
  }
  if (/free\s+shipping\s+(?:on\s+)?(?:every|any)\s+order/i.test(haystack)) {
    shippingOffers.push('Free shipping on every order')
  }

  return {
    personalization,
    channels,
    emailSms,
    shippingOffers,
  }
}

function detectCanonicalFromPage() {
  const pageCandidates = []

  const canonical = document.querySelector("link[rel='canonical']")
  if (canonical?.href) pageCandidates.push(canonical.href)

  const scripts = Array.from(document.querySelectorAll('script')).map(script => script.textContent || '')
  const scriptText = scripts.join(' ')
  pageCandidates.push(scriptText)

  if (window.Shopify?.shop) {
    const shop = window.Shopify.shop
    if (shop.includes('.myshopify.com')) return { domain: shop, source: 'content-window' }
  }

  if (window.location?.hostname.includes('.myshopify.com')) {
    return { domain: window.location.hostname, source: 'content-location' }
  }

  pageCandidates.push(document.documentElement?.innerHTML || '')
  pageCandidates.push(scriptText)

  for (const candidate of pageCandidates) {
    if (!candidate) continue
    const match = candidate.match(MYSHOPIFY_DOMAIN)
    if (!match) continue
    return { domain: match[0], source: 'content-pattern' }
  }

  return { domain: window.location.hostname, source: 'content-fallback' }
}

function collectPageData() {
  const canonicalHint = detectCanonicalFromPage()
  const pageText = cleanText([
    document.title,
    document.body?.innerText,
    document.documentElement?.innerText,
  ].filter(Boolean).join(' '))
  const scriptText = Array.from(document.querySelectorAll('script[type="application/ld+json"], script')).map(script => script.textContent || '').join(' ')
  const dialogText = Array.from(document.querySelectorAll('[role="dialog"], .modal, .popup, [class*="popup"], [class*="modal"]'))
    .map(el => cleanText(el.textContent))
    .join(' ')

  const popupShippingThreshold = extractPopupShippingThreshold([pageText, scriptText, dialogText].join(' '))

  const allText = cleanText([pageText, scriptText, document.documentElement?.outerHTML || ''].join(' '))
  const signals = detectSignals()

  return {
    domain: window.location.hostname,
    pageContent: allText.slice(0, MAX_TEXT_PAYLOAD),
    canonicalDomain: canonicalHint.domain,
    canonicalSource: canonicalHint.source,
    popupShippingThreshold,
    signals,
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.action !== 'collectPageData') {
    return false
  }

  try {
    const payload = collectPageData()
    sendResponse(payload)
  } catch (error) {
    console.error('Content script collection error:', error)
    sendResponse({
      domain: window.location.hostname,
      error: error?.message || 'Failed to collect page data',
    })
  }

  return true
})
