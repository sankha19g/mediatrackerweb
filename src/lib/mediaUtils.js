/**
 * Utility functions for media title resolution and comparison across
 * TMDB, AniList, MyAnimeList, and custom items.
 */

export const getTitleString = (val) => {
  if (!val) return ''
  if (typeof val === 'string') return val
  if (typeof val === 'object') {
    return val.english || val.romaji || val.userPreferred || val.native || val.title || val.name || ''
  }
  return String(val)
}

export const getItemTitle = (item) => {
  if (!item) return 'Untitled'
  if (typeof item.title === 'string' && item.title.trim()) return item.title
  if (item.title && typeof item.title === 'object') {
    return item.title.english || item.title.romaji || item.title.userPreferred || item.title.native || 'Untitled'
  }
  if (typeof item.name === 'string' && item.name.trim()) return item.name
  if (item.name && typeof item.name === 'object') {
    return item.name.english || item.name.romaji || item.name.userPreferred || item.name.native || 'Untitled'
  }
  return (item.title || item.name || 'Untitled').toString()
}

export const areTitlesMatching = (titleA, titleB) => {
  const strA = getTitleString(titleA).toLowerCase().trim()
  const strB = getTitleString(titleB).toLowerCase().trim()
  return Boolean(strA && strB && strA === strB)
}

export const normalizeTitle = (val) => {
  const s = getTitleString(val)
  if (!s) return ''
  return s
    .toLowerCase()
    .replace(/\s+x\s+/g, '')
    .replace(/×/g, '')
    .replace(/[\s\-_:–—~·!?,.'"`()[\]{}]/g, '')
    .trim()
}

export const isAnimeRecord = (item) => {
  if (!item) return false
  const idStr = (item.id || item.tmdb_id || '').toString()
  if (
    item.type === 'anime' ||
    item.media_type === 'anime' ||
    Boolean(item.mal_id) ||
    Boolean(item.idMal) ||
    Boolean(item.anilist_id) ||
    Boolean(item.anilistId) ||
    idStr.startsWith('anilist_') ||
    idStr.startsWith('mal_')
  ) {
    return true
  }
  const isJapanese =
    item.original_language === 'ja' ||
    (Array.isArray(item.origin_country) && item.origin_country.includes('JP')) ||
    item.origin_country === 'JP' ||
    item.origin_country?.[0] === 'JP'

  const isAnimation =
    (Array.isArray(item.genre_ids) && item.genre_ids.some(id => id === 16 || id === '16')) ||
    (Array.isArray(item.genres) && item.genres.some(g => g.id === 16 || g.id === '16' || (typeof g.name === 'string' && g.name.toLowerCase() === 'animation')))

  return Boolean(isJapanese && isAnimation)
}

export const findMatchingWatchlistItem = (item, watchedItems) => {
  if (!item || !Array.isArray(watchedItems) || watchedItems.length === 0) return null

  const isAnime = isAnimeRecord(item)
  const mediaType = item.media_type || item.type || (item.title ? 'movie' : 'tv')

  const itemId = item.id?.toString() || ''
  const itemTmdbId = item.tmdb_id?.toString() || ''
  const rawMalId = item.mal_id || item.idMal || (itemId.startsWith('mal_') ? itemId.replace('mal_', '') : (itemTmdbId.startsWith('mal_') ? itemTmdbId.replace('mal_', '') : ''))
  const itemMalId = rawMalId ? rawMalId.toString() : ''

  const rawAnilistId = item.anilist_id || item.anilistId || (itemId.startsWith('anilist_') ? itemId.replace('anilist_', '') : (itemTmdbId.startsWith('anilist_') ? itemTmdbId.replace('anilist_', '') : ''))
  const itemAnilistId = rawAnilistId ? rawAnilistId.toString() : ''

  // 1. Direct ID matching (MAL ID, AniList ID, TMDB ID, internal ID)
  for (const wi of watchedItems) {
    if (wi.status === 'list_only') continue

    const wiId = wi.id?.toString() || ''
    const wiTmdbId = wi.tmdb_id?.toString() || ''
    const rawWiMalId = wi.mal_id || (wiId.startsWith('mal_') ? wiId.replace('mal_', '') : (wiTmdbId.startsWith('mal_') ? wiTmdbId.replace('mal_', '') : ''))
    const wiMalId = rawWiMalId ? rawWiMalId.toString() : ''

    const rawWiAnilistId = wi.anilist_id || (wiId.startsWith('anilist_') ? wiId.replace('anilist_', '') : (wiTmdbId.startsWith('anilist_') ? wiTmdbId.replace('anilist_', '') : ''))
    const wiAnilistId = rawWiAnilistId ? rawWiAnilistId.toString() : ''

    // Exact direct ID comparisons
    if (itemId && (itemId === wiId || itemId === wiTmdbId)) return wi
    if (itemTmdbId && (itemTmdbId === wiTmdbId || itemTmdbId === wiId)) return wi

    if (isAnime || isAnimeRecord(wi)) {
      // MAL ID match
      if (itemMalId && wiMalId && itemMalId === wiMalId) return wi
      if (itemMalId && (wiId === `mal_${itemMalId}` || wiTmdbId === `mal_${itemMalId}` || wiId === itemMalId || wiTmdbId === itemMalId)) return wi
      if (wiMalId && (itemId === `mal_${wiMalId}` || itemTmdbId === `mal_${wiMalId}` || itemId === wiMalId || itemTmdbId === wiMalId)) return wi

      // AniList ID match
      if (itemAnilistId && wiAnilistId && itemAnilistId === wiAnilistId) return wi
      if (itemAnilistId && (wiId === `anilist_${itemAnilistId}` || wiTmdbId === `anilist_${itemAnilistId}` || wiId === itemAnilistId || wiTmdbId === itemAnilistId)) return wi
      if (wiAnilistId && (itemId === `anilist_${wiAnilistId}` || itemTmdbId === `anilist_${wiAnilistId}` || itemId === wiAnilistId || itemTmdbId === wiAnilistId)) return wi
    } else {
      // Non-anime: match by type and tmdb_id
      if (wi.type === mediaType && wiTmdbId && (wiTmdbId === itemId || wiTmdbId === itemTmdbId)) return wi
    }
  }

  // 2. Multi-title matching (covers different language naming between MAL and AniList)
  if (isAnime) {
    const itemTitles = [
      item.title,
      item.name,
      item.title_english,
      item.title_romaji,
      item.title_native,
      item.title_japanese
    ].map(normalizeTitle).filter(Boolean)

    if (itemTitles.length > 0) {
      for (const wi of watchedItems) {
        if (wi.status === 'list_only') continue
        if (!isAnimeRecord(wi)) continue

        const wiTitles = [
          wi.title,
          wi.name,
          wi.title_english,
          wi.title_romaji,
          wi.title_japanese,
          wi.title_native
        ].map(normalizeTitle).filter(Boolean)

        const match = itemTitles.some(it => wiTitles.some(wt => wt === it))
        if (match) return wi
      }
    }
  }

  return null
}
