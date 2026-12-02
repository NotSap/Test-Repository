import AbstractSource from './abstract.js'

const BASE_URL = 'https://torrentio.strem.fun'
const REQUEST_TIMEOUT_MS = 20_000
const MAX_RESULTS = 60
const INFO_HASH = /^[a-f\d]{40}$/i

function cleanText(value) {
  return String(value || '').replace(/[\r\n\t]+/g, ' ').replace(/\s{2,}/g, ' ').trim()
}

function getImdbId(query) {
  const trakt = query?.media?.trakt
  const ids = trakt?.movie?.ids || trakt?.show?.ids || trakt?.episode?.ids || {}
  const id = query?.imdbAid || ids.imdb
  return typeof id === 'string' && /^tt\d+$/i.test(id) ? id : null
}

function getSeeders(text) {
  const match = String(text || '').match(/👤\s*([\d,]+)/u) || String(text || '').match(/([\d,]+)\s*seeders?/i)
  return match ? Number(match[1].replace(/,/g, '')) || 0 : 0
}

function getSize(text) {
  const match = String(text || '').match(/(?:💾\s*)?([\d]+(?:[.,][\d]+)?)\s*(B|KB|KIB|MB|MIB|GB|GIB|TB|TIB)\b/i)
  if (!match) return 0
  const amount = Number(match[1].replace(',', '.'))
  const unit = match[2].toUpperCase()
  const power = unit.startsWith('T') ? 4 : unit.startsWith('G') ? 3 : unit.startsWith('M') ? 2 : unit.startsWith('K') ? 1 : 0
  return Math.round(amount * (1024 ** power))
}

function makeMagnet(stream, hash, filename) {
  const displayName = encodeURIComponent(filename || stream.title || 'Torrentio result')
  let magnet = `magnet:?xt=urn:btih:${hash}&dn=${displayName}`
  const trackers = [...new Set((stream.sources || [])
    .filter(source => typeof source === 'string' && source.startsWith('tracker:'))
    .map(source => source.slice('tracker:'.length))
    .filter(source => /^(https?|udp):\/\//i.test(source)))].slice(0, 6)
  for (const tracker of trackers) magnet += `&tr=${encodeURIComponent(tracker)}`
  return magnet
}

export default new class TorrentioSource extends AbstractSource {
  async #request(path) {
    const response = await fetch(`${BASE_URL}${path}`, {
      headers: { Accept: 'application/json' },
      cache: 'no-store',
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    })
    if (!response.ok) throw new Error(`Torrentio returned HTTP ${response.status}`)
    const data = await response.json()
    if (!Array.isArray(data?.streams)) throw new Error('Torrentio returned an invalid stream response')
    return data.streams
  }

  #toResults(streams, query) {
    const excluded = (query?.exclusions || []).map(value => String(value).toLowerCase()).filter(Boolean)
    const seen = new Set()
    const results = []
    for (const stream of streams) {
      const hash = String(stream?.infoHash || '').toLowerCase()
      if (!INFO_HASH.test(hash) || seen.has(hash)) continue
      const filename = cleanText(stream?.behaviorHints?.filename)
      const provider = cleanText(stream?.name)
      const description = cleanText(stream?.title)
      const title = [provider, description, filename && !description.includes(filename) ? filename : ''].filter(Boolean).join(' — ')
      if (!title || excluded.some(term => title.toLowerCase().includes(term))) continue
      seen.add(hash)
      results.push({
        title,
        link: makeMagnet(stream, hash, filename || description),
        seeders: getSeeders(description),
        leechers: 0,
        downloads: 0,
        hash,
        size: getSize(description),
        accuracy: 'medium',
        date: new Date()
      })
      if (results.length >= MAX_RESULTS) break
    }
    return results
  }

  async single(query = {}) {
    if (query?.media?.format === 'MOVIE' || query?.media?.traktType === 'movie') return []
    const imdbId = getImdbId(query)
    const season = Number(query?.season)
    const episode = Number(query?.episode)
    if (!imdbId || !Number.isSafeInteger(season) || season < 0 || !Number.isSafeInteger(episode) || episode < 1) return []
    const streams = await this.#request(`/stream/series/${imdbId}:${season}:${episode}.json`)
    return this.#toResults(streams, query)
  }

  async batch() {
    return []
  }

  async movie(query = {}) {
    const imdbId = getImdbId(query)
    if (!imdbId) return []
    const streams = await this.#request(`/stream/movie/${imdbId}.json`)
    return this.#toResults(streams, query)
  }

  async validate() {
    try {
      const response = await fetch(`${BASE_URL}/manifest.json`, {
        headers: { Accept: 'application/json' },
        cache: 'no-store',
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
      })
      if (!response.ok) return false
      const manifest = await response.json()
      return Array.isArray(manifest?.resources) && manifest.resources.some(resource => resource === 'stream' || resource?.name === 'stream')
    } catch {
      return false
    }
  }
}()
