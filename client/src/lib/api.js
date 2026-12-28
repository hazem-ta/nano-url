export const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '')

export const SHORT_BASE_URL = (
  import.meta.env.VITE_SHORT_BASE_URL ||
  API_URL ||
  (typeof window !== 'undefined' ? window.location.origin : '')
).replace(/\/+$/, '')

export function buildShortUrl(shortCode) {
  return `${SHORT_BASE_URL}/${shortCode}`
}

export function getDisplayShortUrl(shortCode) {
  const cleanHost = SHORT_BASE_URL.replace(/^https?:\/\//i, '')
  return `${cleanHost}/${shortCode}`
}

export function getHostname(rawUrl) {
  try {
    return new URL(rawUrl).hostname.replace(/^www\./i, '')
  } catch {
    return rawUrl
  }
}

export async function parseResponseBody(res) {
  const contentType = res.headers.get('content-type') || ''
  if (contentType.includes('application/json')) {
    return res.json()
  }
  const text = await res.text()
  return { error: text || `Request failed (${res.status})` }
}

const numberFormatter = new Intl.NumberFormat('en-US')

export function formatNumber(value) {
  return numberFormatter.format(Number(value) || 0)
}

export function formatShortDate(isoDate) {
  if (!isoDate) return ''
  const parts = isoDate.split('-')
  if (parts.length !== 3) return isoDate
  const date = new Date(Date.UTC(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])))
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })
}

export function formatRelativeDate(isoTimestamp) {
  if (!isoTimestamp) return 'Never'
  const time = new Date(isoTimestamp).getTime()
  if (Number.isNaN(time)) return 'Never'

  const diffSeconds = Math.floor((Date.now() - time) / 1000)
  if (diffSeconds < 60) return 'Just now'
  const diffMinutes = Math.floor(diffSeconds / 60)
  if (diffMinutes < 60) return `${diffMinutes}m ago`
  const diffHours = Math.floor(diffMinutes / 60)
  if (diffHours < 24) return `${diffHours}h ago`
  const diffDays = Math.floor(diffHours / 24)
  if (diffDays < 30) return `${diffDays}d ago`

  return new Date(time).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
}
