export interface ScanResult {
  domain: string
  canonicalDomain: string
  canonicalSource: string
  scanTime: number
  timestamp: number
  metrics?: Metrics
  evaluation?: Evaluation
  signals?: Signals
}

export interface Metrics {
  productCount?: number
  skuCount?: number
  medianPrice?: number
  avgPrice?: number
  minPrice?: number
  maxPrice?: number
  priceSpread?: number
  variantPerProduct?: number
  availabilityRate?: number
  availableSkuCount?: number
  skuCoverageRate?: number
  skuCoverageCount?: number
  onSalePercentage?: number
  estimatedAOV?: number
  freeShippingThreshold?: number
  freeShippingItemThreshold?: number
  discountRange?: { avgDiscount: number; discountedSkuCount: number }
  priceDistribution?: { label: string; count: number }[]
}

export interface Evaluation {
  verdict?: string
  theme?: string[]
  summary?: { pricePosition?: string }
  scorecards?: {
    overallScore?: number
    catalogScore?: number
    pricingScore?: number
    experienceScore?: number
    growthScore?: number
    operationalScore?: number
  }
  confidence?: { label?: string; score?: number }
  findings?: {
    strengths?: string[]
    gaps?: string[]
    opportunities?: { title: string; impact: string; detail: string }[]
  }
  patterns?: { label: string; evidence: string }[]
}

export interface Signals {
  personalization?: { loyalty?: string[]; quizzes?: string[]; wishlists?: string[]; reviews?: string[] }
  channels?: { pixels?: unknown[]; affiliates?: string[] }
  emailSms?: { esps?: string[]; sms?: string[]; popups?: string[] }
  shippingOffers?: string[]
}
