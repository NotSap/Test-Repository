import AbstractSource from './abstract.js'

const API_URL = 'https://apibay.org/q.php'
const REQUEST_TIMEOUT_MS = 20_000
const MAX_RESULTS = 60
const INFO_HASH = /^(?!0{40}$)[a-f\d]{40}$/i
const EMPTY_RESULT_NAMES = new Set(['no results returned', 'no results found'])
const MOVIE_CATEGORIES = ['201', '202', '207', '209', '211']
const TV_CATEGORIES = ['205', '208', '212']

function cleanText(value) {
  return String(value || '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim()
}

function getTitle(query = {}) {
  if (Array.isArray(query?.titles)) {
    const firstTitle = query.titles.map(cleanText).find(Boolean)
    if (firstTitle) return firstTitle
  }
  const title = query?.media?.title
  if (typeof title === 'string') return cleanText(title)
  return cleanText(title?.english || title?.userPreferred || title?.romaji || title?.native || query?.title)
}

function makeSearchTerm(query = {}, kind) {
  const title = getTitle(query)
  if (!title) return ''
  const media = query?.media || {}
  if (kind === 'movie') {
    const year = Number(media?.seasonYear || media?.year || media?.startDate?.year)
    return `${title}${Number.isSafeInteger(year) && year > 1800 ? ` ${year}` : ''}`
  }

  const rawSeason = query?.season
  const hasSeason = rawSeason !== undefined && rawSeason !== null && rawSeason !== ''
  const season = hasSeason ? Number(rawSeason) : NaN
  const validSeason = hasSeason && Number.isSafeInteger(season) && season >= 0

  if (kind === 'batch') {
    if (validSeason) return `${title} S${String(season).padStart(2, '0')}`
    return title
  }

  const episode = Number(query?.episode)
  const validEpisode = Number.isSafeInteger(episode) && episode >= 1
  if (validSeason && validEpisode) {
    return `${title} S${String(season).padStart(2, '0')}E${String(episode).padStart(2, '0')}`
  }
  if (validEpisode) {
    return `${title} ${String(episode).padStart(2, '0')}`
  }
  return title
}

function toResult(item) {
  const hash = String(item?.info_hash || '').trim().toLowerCase()
  const title = cleanText(item?.name)
  if (!INFO_HASH.test(hash) || !title || EMPTY_RESULT_NAMES.has(title.toLowerCase())) return null
  const link = `magnet:?xt=urn:btih:${hash}&dn=${encodeURIComponent(title)}`
  const added = Number(item?.added)
  return {
    title,
    link,
    seeders: Number(item?.seeders) || 0,
    leechers: Number(item?.leechers) || 0,
    downloads: 0,
    hash,
    size: Number(item?.size) || 0,
    accuracy: 'medium',
    date: Number.isFinite(added) && added > 0 ? new Date(added * 1_000) : new Date()
  }
}

export default new class PirateBaySource extends AbstractSource {
  async #search(query, categories) {
    const term = makeSearchTerm(query, query?.kind)
    if (!term) return []

    const excluded = (query?.exclusions || []).map(value => String(value).toLowerCase()).filter(Boolean)
    const params = new URLSearchParams({ q: term, cat: categories.join(',') })
    const response = await fetch(`${API_URL}?${params}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    })
    if (!response.ok) throw new Error(`The Pirate Bay API returned HTTP ${response.status}`)
    const data = await response.json()
    if (!Array.isArray(data)) throw new Error('The Pirate Bay API returned an invalid response')

    const seen = new Set()
    const results = []
    for (const item of data) {
      const result = toResult(item)
      if (!result || seen.has(result.hash)) continue
      if (excluded.some(termValue => result.title.toLowerCase().includes(termValue))) continue
      seen.add(result.hash)
      results.push(result)
      if (results.length >= MAX_RESULTS) break
    }
    return results
  }

  async single(query = {}) {
    if (query?.media?.format === 'MOVIE' || query?.media?.traktType === 'movie') return []
    return this.#search({ ...query, kind: 'tv' }, TV_CATEGORIES)
  }

  async batch(query = {}) {
    if (query?.media?.format === 'MOVIE' || query?.media?.traktType === 'movie') return []
    return this.#search({ ...query, kind: 'batch' }, TV_CATEGORIES)
  }

  async movie(query = {}) {
    return this.#search({ ...query, kind: 'movie' }, MOVIE_CATEGORIES)
  }

  async validate() {
    try {
      const params = new URLSearchParams({ q: 'test', cat: TV_CATEGORIES.join(',') })
      const response = await fetch(`${API_URL}?${params}`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      })
      if (!response.ok) return false
      const data = await response.json()
      return Array.isArray(data)
    } catch {
      return false
    }
  }
}()
