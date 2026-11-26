/**
 * Official MyAnimeList API v2 & Jikan Stats Utility
 * Uses the official MyAnimeList API v2 (/api/mal/v2/anime/{id}?fields=mean,rank,popularity,num_list_users)
 * via backend proxy with X-MAL-CLIENT-ID (Client ID only, public data).
 */

const JIKAN_BASE_URL = 'https://api.jikan.moe/v4'
const malStatsCache = new Map()

const isDev = typeof window !== 'undefined' && (
  window.location.hostname === 'localhost' ||
  window.location.hostname === '127.0.0.1' ||
  window.location.hostname.endsWith('.local')
)

const getStorageKey = (id) => `mal_v2_stats_${id}`

function getCached(numericId) {
  if (malStatsCache.has(numericId)) {
    return malStatsCache.get(numericId)
  }
  try {
    const raw = sessionStorage.getItem(getStorageKey(numericId))
    if (raw) {
      const parsed = JSON.parse(raw)
      if (parsed && typeof parsed.score !== 'undefined') {
        malStatsCache.set(numericId, parsed)
        return parsed
      }
    }
  } catch {
    // Ignore storage errors
  }
  return null
}

function setCached(numericId, data) {
  if (!numericId || !data) return
  malStatsCache.set(numericId, data)
  try {
    sessionStorage.setItem(getStorageKey(numericId), JSON.stringify(data))
  } catch {
    // Ignore storage quota
  }
}

/**
 * Parse MyAnimeList official AJAX hover preview (fallback)
 * @param {string} html 
 * @param {number} malId 
 */
export function parseMalAjaxHtml(html, malId) {
  if (!html || typeof html !== 'string') return null

  const scoreMatch = html.match(/Score:<\/span>\s*([0-9.]+)/i)
  const scoredByMatch = html.match(/scored by\s*([0-9,]+)/i)
  const rankMatch = html.match(/Ranked:<\/span>\s*#?([0-9]+)/i)
  const popMatch = html.match(/Popularity:<\/span>\s*#?([0-9]+)/i)
  const memMatch = html.match(/Members:<\/span>\s*([0-9,]+)/i)

  const score = scoreMatch ? parseFloat(scoreMatch[1]) : null
  const scoredBy = scoredByMatch ? parseInt(scoredByMatch[1].replace(/,/g, ''), 10) : null
  const rank = rankMatch ? parseInt(rankMatch[1], 10) : null
  const popularity = popMatch ? parseInt(popMatch[1], 10) : null
  const members = memMatch ? parseInt(memMatch[1].replace(/,/g, ''), 10) : null

  if (score !== null || rank !== null || popularity !== null || members !== null) {
    return {
      mal_id: malId,
      score,
      scoredBy,
      rank,
      popularity,
      members,
      url: `https://myanimelist.net/anime/${malId}`
    }
  }
  return null
}

/**
 * Fetch MyAnimeList stats (score, rank, popularity, members) by MAL ID
 * Primary: Official MAL API v2 via backend proxy (/api/mal/v2) with X-MAL-CLIENT-ID (Dev/Local)
 * Fallbacks: Official MAL AJAX preview (Dev/Local) & Jikan v4 (Dev & Production)
 * @param {string|number} malId 
 */
export async function fetchJikanAnime(malId) {
  if (!malId) return null
  const cleanId = malId.toString().replace(/^mal_/, '').trim()
  const numericId = parseInt(cleanId, 10)
  if (isNaN(numericId) || numericId <= 0) return null

  const cached = getCached(numericId)
  if (cached) return cached

  const malClientId = import.meta.env?.VITE_MAL_CLIENT_ID || ''

  // 1. Primary (Local Dev with proxy): Official MyAnimeList API v2
  if (isDev) {
    try {
      const controller = new AbortController()
      const t = setTimeout(() => controller.abort(), 4000)

      const headers = { 'Accept': 'application/json' }
      if (malClientId) {
        headers['X-MAL-CLIENT-ID'] = malClientId
      }

      const res = await fetch(`/api/mal/v2/anime/${numericId}?fields=mean,rank,popularity,num_list_users,num_scoring_users,synopsis`, {
        signal: controller.signal,
        headers
      })
      clearTimeout(t)

      if (res.ok) {
        const text = await res.text()
        if (text && !text.trim().startsWith('<')) {
          const data = JSON.parse(text)
          if (data && (typeof data.mean === 'number' || typeof data.rank === 'number' || typeof data.popularity === 'number' || typeof data.num_list_users === 'number')) {
            const result = {
              mal_id: data.id || numericId,
              score: typeof data.mean === 'number' ? data.mean : null,
              scoredBy: typeof data.num_scoring_users === 'number' ? data.num_scoring_users : null,
              rank: typeof data.rank === 'number' ? data.rank : null,
              popularity: typeof data.popularity === 'number' ? data.popularity : null,
              members: typeof data.num_list_users === 'number' ? data.num_list_users : null,
              synopsis: data.synopsis || null,
              url: `https://myanimelist.net/anime/${numericId}`
            }
            setCached(numericId, result)
            return result
          }
        }
      }
    } catch {
      // Continue to fallbacks
    }

    // 2. Fallback 1 (Local Dev with proxy): Fast official MAL AJAX endpoint
    try {
      const controller = new AbortController()
      const t = setTimeout(() => controller.abort(), 3500)
      const res = await fetch(`/api/mal/includes/ajax.inc.php?t=64&id=${numericId}`, {
        signal: controller.signal,
        headers: {
          'Accept': 'text/html, */*',
          'X-Requested-With': 'XMLHttpRequest'
        }
      })
      clearTimeout(t)
      if (res.ok) {
        const text = await res.text()
        if (text && !text.trim().startsWith('<!DOCTYPE') && !text.trim().startsWith('<html')) {
          const parsed = parseMalAjaxHtml(text, numericId)
          if (parsed) {
            setCached(numericId, parsed)
            return parsed
          }
        }
      }
    } catch {
      // Continue
    }
  }

  // 3. Jikan API v4 (Works both locally and in production via public CORS)
  try {
    const controller = new AbortController()
    const t = setTimeout(() => controller.abort(), 6000)
    const res = await fetch(`${JIKAN_BASE_URL}/anime/${numericId}`, {
      signal: controller.signal,
      headers: { 'Accept': 'application/json' }
    })
    clearTimeout(t)
    if (res.ok) {
      const text = await res.text()
      if (text && !text.trim().startsWith('<')) {
        const json = JSON.parse(text)
        const data = json?.data
        if (data) {
          const result = {
            mal_id: data.mal_id || numericId,
            score: typeof data.score === 'number' ? data.score : null,
            scoredBy: typeof data.scored_by === 'number' ? data.scored_by : null,
            rank: typeof data.rank === 'number' ? data.rank : null,
            popularity: typeof data.popularity === 'number' ? data.popularity : null,
            members: typeof data.members === 'number' ? data.members : null,
            synopsis: data.synopsis || null,
            url: data.url || `https://myanimelist.net/anime/${numericId}`
          }
          setCached(numericId, result)
          return result
        }
      }
    }
  } catch {
    // Continue
  }

  return null
}

/**
 * Search MyAnimeList by title if malId is not known
 * Primary: Official MAL API v2 search endpoint (/api/mal/v2/anime?q=...)
 * @param {string} query 
 */
export async function searchJikanAnime(query) {
  if (!query || typeof query !== 'string' || !query.trim()) return null
  const cacheKey = `search_${query.trim().toLowerCase()}`
  if (malStatsCache.has(cacheKey)) {
    return malStatsCache.get(cacheKey)
  }

  const malClientId = import.meta.env?.VITE_MAL_CLIENT_ID || ''

  // 1. Primary (Local Dev with proxy): Official MAL API v2 search
  if (isDev) {
    try {
      const controller = new AbortController()
      const t = setTimeout(() => controller.abort(), 4000)
      const headers = { 'Accept': 'application/json' }
      if (malClientId) {
        headers['X-MAL-CLIENT-ID'] = malClientId
      }

      const res = await fetch(`/api/mal/v2/anime?q=${encodeURIComponent(query.trim())}&limit=1&fields=mean,rank,popularity,num_list_users,num_scoring_users,synopsis`, {
        signal: controller.signal,
        headers
      })
      clearTimeout(t)
      if (res.ok) {
        const text = await res.text()
        if (text && !text.trim().startsWith('<')) {
          const json = JSON.parse(text)
          const node = json?.data?.[0]?.node
          if (node && node.id) {
            const result = {
              mal_id: node.id,
              score: typeof node.mean === 'number' ? node.mean : null,
              scoredBy: typeof node.num_scoring_users === 'number' ? node.num_scoring_users : null,
              rank: typeof node.rank === 'number' ? node.rank : null,
              popularity: typeof node.popularity === 'number' ? node.popularity : null,
              members: typeof node.num_list_users === 'number' ? node.num_list_users : null,
              synopsis: node.synopsis || null,
              url: `https://myanimelist.net/anime/${node.id}`
            }
            malStatsCache.set(cacheKey, result)
            setCached(node.id, result)
            return result
          }
        }
      }
    } catch {
      // Continue
    }

    // 2. Fallback (Local Dev with proxy): Fast MAL prefix search via /api/mal
    try {
      const controller = new AbortController()
      const t = setTimeout(() => controller.abort(), 3500)
      const res = await fetch(`/api/mal/search/prefix.json?type=anime&keyword=${encodeURIComponent(query.trim())}`, {
        signal: controller.signal,
        headers: {
          'Accept': 'application/json',
          'X-Requested-With': 'XMLHttpRequest'
        }
      })
      clearTimeout(t)
      if (res.ok) {
        const text = await res.text()
        if (text && !text.trim().startsWith('<')) {
          const json = JSON.parse(text)
          const item = json?.categories?.[0]?.items?.[0]
          if (item && item.id) {
            const stats = await fetchJikanAnime(item.id)
            if (stats) {
              malStatsCache.set(cacheKey, stats)
              return stats
            }
          }
        }
      }
    } catch {
      // Continue
    }
  }

  // 3. Fallback / Production: Jikan search
  try {
    const controller = new AbortController()
    const t = setTimeout(() => controller.abort(), 6000)
    const res = await fetch(`${JIKAN_BASE_URL}/anime?q=${encodeURIComponent(query.trim())}&limit=1`, {
      signal: controller.signal,
      headers: { 'Accept': 'application/json' }
    })
    clearTimeout(t)
    if (res.ok) {
      const text = await res.text()
      if (text && !text.trim().startsWith('<')) {
        const json = JSON.parse(text)
        const first = json?.data?.[0]
        if (first) {
          const result = {
            mal_id: first.mal_id,
            score: typeof first.score === 'number' ? first.score : null,
            scoredBy: typeof first.scored_by === 'number' ? first.scored_by : null,
            rank: typeof first.rank === 'number' ? first.rank : null,
            popularity: typeof first.popularity === 'number' ? first.popularity : null,
            members: typeof first.members === 'number' ? first.members : null,
            synopsis: first.synopsis || null,
            url: first.url || `https://myanimelist.net/anime/${first.mal_id}`
          }
          malStatsCache.set(cacheKey, result)
          if (first.mal_id) {
            setCached(first.mal_id, result)
          }
          return result
        }
      }
    }
  } catch {
    // Continue
  }

  return null
}
