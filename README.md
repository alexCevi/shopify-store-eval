# Shopify Storefront Snapshot Chrome Extension

A Chrome extension that scans Shopify storefronts and surfaces catalog metrics, pricing intelligence, and marketing signals in a single side-panel view.

![Shopify Storefront Snapshot](assets/CleanShot_2026-03-05_at_09.25.01-1f5d2ceb-b272-4df1-aef6-342ef5bfd561.png)

## Features

- **Product & SKU Census** — Total products and variants at a glance
- **Price Analytics** — Min, max, median prices with a visual distribution histogram
- **Estimated AOV Range** — Average order value estimate from weighted pricing data
- **Sale & Discount Detection** — Percentage of items on sale and discount depth range
- **Free Shipping Threshold** — Shipping messaging and dollar/item thresholds
- **Detected Signals** — Table of loyalty programs, quizzes, wishlists, reviews, ad pixels (Meta, Google, TikTok, etc.), affiliates, ESPs, SMS, popups, and free shipping offers — each shown as colored tags

---

This workspace contains a complete MV3 extension that uses the provided
background logic to scan Shopify storefronts and produce product/variant metrics.

## Files

- `manifest.json`
  - Declares service worker, content script, permissions, and popup.
- `background.js`
  - Core scan flow with fetch + retry, pagination, metrics, discount logic,
    free-shipping detection, canonical domain handling, caching, and message
    passing.
- `content.js`
  - Collects page text, script content, canonical domain hints, and popup
    shipping hints from the current tab.
- `popup.html`, `popup.css`, `popup.js`
  - Extension UI to run scans, show cached results, and clear cache.

## Load in Chrome

1. Open `chrome://extensions`
2. Enable Developer mode
3. Click **Load unpacked**
4. Select this directory
5. Reload the extension after this change
6. Open a Shopify storefront tab and click the extension icon
7. The snapshot UI now opens in Chrome's side panel (requires Chrome support for Side Panel API)

## Notes

- Output is cached per domain in `chrome.storage.local`.
- If a canonical domain cannot be extracted from page hints, the extension falls
  back to endpoint detection and then current domain.
- All scan messages pass through `chrome.runtime` message handlers in the service
  worker.
