import { useState, useEffect, useCallback } from 'react'
import type { ScanResult } from '@/types'

declare global {
  interface Window {
    chrome?: {
      runtime: { sendMessage: (msg: unknown, cb: (r: unknown) => void) => void }
      tabs: { query: (q: object, cb: (tabs: { id?: number; url?: string }[]) => void) => void; sendMessage: (tabId: number, msg: unknown) => Promise<unknown> }
      scripting: { executeScript: (opts: { target: { tabId: number }; files: string[] }, cb: () => void) => void }
    }
  }
}

const chrome = typeof window !== 'undefined' ? window.chrome : undefined

function sendToBackground<T>(message: object): Promise<T> {
  return new Promise((resolve) => {
    if (!chrome?.runtime?.sendMessage) {
      resolve({ success: false, error: 'Chrome API unavailable' } as T)
      return
    }
    chrome.runtime.sendMessage(message, (response: T) => {
      resolve(response ?? ({ success: false, error: 'No response' } as T))
    })
  })
}

function sendToTab(tabId: number, message: object): Promise<unknown> {
  if (!chrome?.tabs?.sendMessage) return Promise.reject(new Error('Chrome API unavailable'))
  return chrome.tabs.sendMessage(tabId, message)
}

async function ensureContentScript(tabId: number): Promise<void> {
  return new Promise((resolve, reject) => {
    if (!chrome?.scripting?.executeScript) {
      reject(new Error('Content script injection unavailable'))
      return
    }
    chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] }, () => {
      if (chrome.runtime.lastError) reject(new Error(String(chrome.runtime.lastError?.message)))
      else resolve()
    })
  })
}

export function useChromeExtension() {
  const [domain, setDomain] = useState('')
  const [tabId, setTabId] = useState<number | null>(null)
  const [status, setStatus] = useState('Loading current tab…')
  const [result, setResult] = useState<ScanResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)

  const setButtonsEnabled = useCallback((enabled: boolean) => {
    // Handled via disabled prop in UI
  }, [])

  const loadActiveTab = useCallback(async () => {
    if (!chrome?.tabs?.query) {
      setStatus('Chrome extension API unavailable.')
      return
    }

    const tabs = await new Promise<{ id?: number; url?: string }[]>((resolve) =>
      chrome.tabs.query({ active: true, currentWindow: true }, resolve)
    )
    const activeTab = tabs?.[0]

    if (!activeTab?.id || !activeTab.url) {
      setStatus('Open a valid storefront tab to start scanning.')
      return
    }

    try {
      const parsedUrl = new URL(activeTab.url)
      if (!['http:', 'https:'].includes(parsedUrl.protocol)) {
        setStatus('Only HTTP/HTTPS pages can be scanned.')
        return
      }

      setTabId(activeTab.id)
      setDomain(parsedUrl.hostname)
      setStatus(`Ready to audit ${parsedUrl.hostname}`)

      const cached = await sendToBackground<ScanResult | null>({
        action: 'getCached',
        domain: parsedUrl.hostname,
      })
      if (cached && 'domain' in cached) {
        setResult(cached)
        setStatus(`Loaded cached audit for ${parsedUrl.hostname}`)
      } else {
        setResult(null)
        setError(null)
        setStatus(`No cached audit for ${parsedUrl.hostname}. Run a fresh audit.`)
      }
    } catch {
      setStatus('Could not read active tab URL.')
    }
  }, [])

  useEffect(() => {
    loadActiveTab()
  }, [loadActiveTab])

  const runScan = useCallback(async () => {
    if (!tabId) return

    setStatus('Collecting storefront data and computing evaluation…')
    setIsLoading(true)
    setError(null)

    try {
      let pageData: { pageContent?: string; canonicalDomain?: string; canonicalSource?: string; popupShippingThreshold?: number; signals?: unknown; error?: string }
      try {
        pageData = (await sendToTab(tabId, { action: 'collectPageData' })) as typeof pageData
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err)
        const isMissingReceiver =
          msg.includes('Receiving end does not exist') || msg.includes('Could not establish connection')
        if (!isMissingReceiver) throw err
        await ensureContentScript(tabId)
        pageData = (await sendToTab(tabId, { action: 'collectPageData' })) as typeof pageData
      }

      if (pageData?.error) throw new Error(pageData.error)

      const scanResult = await sendToBackground<ScanResult & { error?: string }>({
        action: 'scan',
        domain,
        pageContent: pageData?.pageContent ?? '',
        canonicalDomain: pageData?.canonicalDomain,
        canonicalSource: pageData?.canonicalSource,
        popupShippingThreshold: pageData?.popupShippingThreshold ?? null,
        signals: pageData?.signals ?? null,
      })

      if (scanResult?.error) throw new Error(scanResult.error)

      setResult(scanResult as ScanResult)
      setStatus(`Audit complete for ${domain}`)
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unexpected scan error'
      setError(msg)
      setStatus(`Audit failed for ${domain}`)
    } finally {
      setIsLoading(false)
    }
  }, [tabId, domain])

  const clearCache = useCallback(async () => {
    setIsLoading(true)
    setStatus('Clearing cache…')
    const response = await sendToBackground<{ success?: boolean; error?: string }>({
      action: 'clearCache',
      domain,
    })
    if (response?.success) {
      setResult(null)
      setError(null)
      setStatus(`Cache cleared for ${domain}`)
    } else {
      setStatus(`Could not clear cache: ${response?.error ?? 'Unknown error'}`)
    }
    setIsLoading(false)
  }, [domain])

  const canScan = Boolean(tabId) && !isLoading

  return {
    domain,
    status,
    result,
    error,
    isLoading,
    canScan,
    runScan,
    clearCache,
  }
}
