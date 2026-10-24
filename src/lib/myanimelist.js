/**
 * MyAnimeList (MAL) & Anime Sync Utility
 * Supports:
 * 1. Live MAL Profile Sync via animelist load.json API
 * 2. Official MAL XML Export File Import (.xml and .xml.gz)
 * 3. AniList Profile Sync (Public GraphQL API)
 * 4. AniList poster & metadata enrichment via idMal_in
 */

const MAL_STATUS_MAP = {
  1: 'watching',
  2: 'completed',
  3: 'onhold',
  4: 'dropped',
  6: 'planned'
}

const MAL_XML_STATUS_MAP = {
  'watching': 'watching',
  'completed': 'completed',
  'on-hold': 'onhold',
  'onhold': 'onhold',
  'paused': 'onhold',
  'dropped': 'dropped',
  'plan to watch': 'planned',
  'plantowatch': 'planned'
}

/**
 * Maps a single item from MyAnimeList load.json to CineLog schema
 */
export const mapMalJsonItemToCinelog = (item) => {
  if (!item) return null

  const malId = item.anime_id
  const englishTitle = item.anime_title_eng || ''
  const romajiTitle = item.anime_title || ''
  const title = englishTitle || romajiTitle || 'Untitled Anime'
  const watchedEps = Number(item.num_watched_episodes) || 0
  const totalEps = Number(item.anime_num_episodes) || (watchedEps > 0 ? watchedEps : 12)
  const score = Number(item.score) || 0
  const status = MAL_STATUS_MAP[item.status] || 'planned'

  // Image handling: get higher resolution if available
  let posterPath = item.anime_image_path || ''
  if (posterPath && posterPath.includes('/r/192x272/')) {
    posterPath = posterPath.replace('/r/192x272/', '/')
  }

  // Release year extraction
  let releaseYear = ''
  if (item.anime_start_date_string) {
    const parts = item.anime_start_date_string.split('-')
    if (parts[0]) {
      // Sometimes MAL returns '99-10-20' or '1999-10-20'
      const yr = parts[0].trim()
      releaseYear = yr.length === 2 ? (parseInt(yr, 10) > 40 ? `19${yr}` : `20${yr}`) : yr
    }
  }

  const updatedDate = item.updated_at
    ? new Date(item.updated_at * 1000).toISOString()
    : new Date().toISOString()

  return {
    id: `mal_${malId}`,
    tmdb_id: `mal_${malId}`,
    mal_id: malId,
    title: title,
    title_english: englishTitle,
    title_romaji: romajiTitle,
    title_japanese: romajiTitle,
    anime_title: romajiTitle,
    anime_title_eng: englishTitle,
    type: 'anime',
    status: status,
    rating: score,
    poster_path: posterPath,
    backdrop_path: posterPath,
    episodes: totalEps,
    seasons_watched: [1],
    season_progress: { 1: watchedEps },
    release_year: releaseYear,
    release_date: item.anime_start_date_string || '',
    vote_average: item.anime_score_val ? Number(item.anime_score_val).toFixed(1) : (score > 0 ? score.toFixed(1) : '0.0'),
    original_language: 'ja',
    country: 'Japan',
    review: item.editable_notes || item.notes || '',
    updated_at: updatedDate,
    watched_at: updatedDate,
    created_at: updatedDate
  }
}

/**
 * Fast MAL Sync:
 * 1. Fetches status=1 (Watching anime only - typically 5-20 titles in < 200ms)
 * 2. Fetches offset=0 of all anime to get the top 15 most recently modified titles
 * 3. Diffs against existing library items (smart delta diffing)
 * 4. Only returns the entries that ACTUALLY changed or are brand new
 * 5. Only enriches brand new items with AniList HD artwork
 */
export const fastMalSync = async (username, existingLibraryItems = [], onProgress = () => {}, options = {}) => {
  const { updateOnly = false } = options
  let cleanUsername = (username || '').trim()
  if (!cleanUsername) return []

  cleanUsername = cleanUsername.replace(/^https?:\/\/(www\.)?myanimelist\.net\/(profile|animelist)\//i, '')
  cleanUsername = cleanUsername.replace(/[/?#].*$/, '').replace(/^@/, '').trim()
  if (!cleanUsername) return []

  onProgress({ stage: 'fetching', message: 'Checking MyAnimeList for watching & recent updates...', progress: 10 })

  const headers = {
    'Accept': 'application/json, text/javascript, */*; q=0.01',
    'X-Requested-With': 'XMLHttpRequest'
  }

  // 1. Fetch Watching list (status=1)
  let watchingData = []
  try {
    const res = await fetch(`/api/mal/animelist/${encodeURIComponent(cleanUsername)}/load.json?offset=0&status=1`, { headers })
    if (res.ok) {
      const text = await res.text()
      if (text && !text.trim().startsWith('<')) {
        const parsed = JSON.parse(text)
        if (Array.isArray(parsed)) watchingData = parsed
      }
    }
  } catch (e) {
    console.warn('Fast MAL watching sync fetch failed:', e)
  }

  onProgress({ stage: 'fetching', message: 'Checking recent status updates...', progress: 40 })

  // 2. Fetch page 1 of all items to catch recent status changes (e.g. moved to Completed or Planned)
  let recentData = []
  try {
    const res = await fetch(`/api/mal/animelist/${encodeURIComponent(cleanUsername)}/load.json?offset=0&status=7`, { headers })
    if (res.ok) {
      const text = await res.text()
      if (text && !text.trim().startsWith('<')) {
        const parsed = JSON.parse(text)
        if (Array.isArray(parsed)) {
          // Sort by updated_at descending and grab the top 15 most recent
          recentData = parsed
            .filter(i => i.updated_at)
            .sort((a, b) => (b.updated_at || 0) - (a.updated_at || 0))
            .slice(0, 15)
        }
      }
    }
  } catch (e) {
    console.warn('Fast MAL recent sync fetch failed:', e)
  }

  // Merge unique anime items from both responses
  const candidateMap = new Map()
  ;[...watchingData, ...recentData].forEach(it => {
    if (it && it.anime_id) {
      candidateMap.set(it.anime_id, it)
    }
  })

  if (candidateMap.size === 0) return []

  const candidates = Array.from(candidateMap.values()).map(mapMalJsonItemToCinelog).filter(Boolean)

  // Build lookup maps of existing anime in library
  const existingMap = new Map()
  const titleMap = new Map()
  ;(existingLibraryItems || []).forEach(item => {
    const isAnime = item.type === 'anime' ||
      item.tmdb_id?.toString().startsWith('mal_') ||
      item.tmdb_id?.toString().startsWith('anilist_') ||
      item.id?.toString().startsWith('mal_') ||
      item.id?.toString().startsWith('anilist_') ||
      item.original_language === 'ja'

    if (isAnime) {
      if (item.mal_id) existingMap.set(Number(item.mal_id), item)
      if (item.id && item.id.toString().startsWith('mal_')) {
        const idNum = Number(item.id.toString().replace('mal_', ''))
        if (idNum) existingMap.set(idNum, item)
      }
      if (item.tmdb_id && item.tmdb_id.toString().startsWith('mal_')) {
        const idNum = Number(item.tmdb_id.toString().replace('mal_', ''))
        if (idNum) existingMap.set(idNum, item)
      }
      const t = (item.title || item.name || '').toLowerCase().trim()
      if (t) titleMap.set(t, item)
      const tEng = (item.title_english || item.anime_title_eng || '').toLowerCase().trim()
      if (tEng) titleMap.set(tEng, item)
      const tRom = (item.title_romaji || item.title_japanese || item.anime_title || '').toLowerCase().trim()
      if (tRom) titleMap.set(tRom, item)
    }
  })

  const changedOrNewItems = []
  for (const candidate of candidates) {
    let existing = existingMap.get(candidate.mal_id)
    if (!existing && candidate.title) {
      existing = titleMap.get(candidate.title.toLowerCase().trim())
    }
    if (!existing && candidate.title_english) {
      existing = titleMap.get(candidate.title_english.toLowerCase().trim())
    }
    if (!existing && candidate.title_romaji) {
      existing = titleMap.get(candidate.title_romaji.toLowerCase().trim())
    }

    if (!existing) {
      // It's a new anime - ONLY add if NOT updateOnly
      if (!updateOnly) {
        changedOrNewItems.push(candidate)
      }
    } else {
      const currentWatched = existing.season_progress?.[1] || 0
      const newWatched = candidate.season_progress?.[1] || 0
      const statusChanged = existing.status !== candidate.status
      const progressChanged = currentWatched !== newWatched
      const scoreChanged = (existing.rating || 0) !== (candidate.rating || 0)

      if (statusChanged || progressChanged || scoreChanged) {
        changedOrNewItems.push({
          ...existing,
          status: candidate.status,
          season_progress: candidate.season_progress,
          rating: candidate.rating || existing.rating,
          vote_average: candidate.vote_average || existing.vote_average,
          updated_at: candidate.updated_at || new Date().toISOString(),
          poster_path: existing.poster_path || candidate.poster_path,
          backdrop_path: existing.backdrop_path || candidate.backdrop_path
        })
      }
    }
  }

  if (changedOrNewItems.length === 0) {
    onProgress({ stage: 'done', message: 'Everything is already up-to-date!', progress: 100 })
    return []
  }

  // Only enrich brand new items with AniList HD artwork
  const brandNewItems = changedOrNewItems.filter(i => !existingMap.has(i.mal_id))
  if (brandNewItems.length > 0) {
    onProgress({ stage: 'enriching', message: `Enriching ${brandNewItems.length} new anime with HD artwork...`, progress: 70 })
    await enrichMalItemsWithAnilist(brandNewItems, onProgress, true)
  }

  onProgress({ stage: 'done', message: `Updated ${changedOrNewItems.length} anime entries.`, progress: 100 })
  return changedOrNewItems
}

/**
 * Fetches all anime items from a MyAnimeList user profile via load.json (Hard Refresh)
 */
export const fetchMalUserList = async (username, onProgress = () => {}) => {
  let cleanUsername = (username || '').trim()
  if (!cleanUsername) {
    throw new Error('Please enter a valid MyAnimeList username.')
  }

  // Strip full profile or list URLs if pasted (e.g. https://myanimelist.net/profile/username or animelist/username)
  cleanUsername = cleanUsername.replace(/^https?:\/\/(www\.)?myanimelist\.net\/(profile|animelist)\//i, '')
  cleanUsername = cleanUsername.replace(/[/?#].*$/, '').replace(/^@/, '').trim()

  if (!cleanUsername) {
    throw new Error('Please enter a valid MyAnimeList username.')
  }

  const allItems = []
  let offset = 0
  const limit = 300
  let hasMore = true

  onProgress({ stage: 'fetching', message: `Connecting to MyAnimeList for "${cleanUsername}"...`, progress: 5 })

  while (hasMore) {
    const targetPath = `/api/mal/animelist/${encodeURIComponent(cleanUsername)}/load.json?offset=${offset}&status=7`
    
    let res
    try {
      res = await fetch(targetPath, {
        headers: {
          'Accept': 'application/json, text/javascript, */*; q=0.01',
          'X-Requested-With': 'XMLHttpRequest'
        }
      })
    } catch (networkErr) {
      throw new Error(`Failed to connect to MyAnimeList: ${networkErr.message}. Make sure your internet connection is active.`)
    }

    if (!res.ok) {
      if (res.status === 400 || res.status === 404) {
        throw new Error(`MyAnimeList profile "${cleanUsername}" was not found, or the anime list is set to Private. Please make sure your username is exact and your anime list is set to Public in your MyAnimeList profile privacy settings.`)
      }
      if (res.status === 403 || res.status === 429) {
        throw new Error(`MyAnimeList is temporarily rate-limiting automated requests (status ${res.status}). Please wait a moment before trying again.`)
      }
      throw new Error(`MyAnimeList responded with status ${res.status}. Please check your username in Settings.`)
    }

    const rawText = await res.text()
    if (!rawText || rawText.trim().startsWith('<')) {
      throw new Error(`MyAnimeList returned an HTML page instead of JSON for "${cleanUsername}". This happens when your anime list is set to Private in your MyAnimeList privacy settings, or automated access is restricted. Please set your list to Public in MAL Settings.`)
    }

    let data
    try {
      data = JSON.parse(rawText)
    } catch (parseErr) {
      throw new Error(`Could not parse data from MyAnimeList: ${parseErr.message}. Please check that your list is Public on MyAnimeList.`)
    }

    if (data && data.errors && data.errors.length > 0) {
      const errMsg = data.errors.map(e => e.message).join(', ')
      throw new Error(`MyAnimeList error: ${errMsg}. Please verify that "${cleanUsername}" is public and spelled correctly.`)
    }

    if (!Array.isArray(data) || data.length === 0) {
      hasMore = false
      break
    }

    for (const item of data) {
      const mapped = mapMalJsonItemToCinelog(item)
      if (mapped) allItems.push(mapped)
    }

    offset += data.length
    const fetchProgress = Math.min(45, Math.round((offset / Math.max(offset + 300, 600)) * 45))
    onProgress({
      stage: 'fetching',
      message: `Fetched ${allItems.length} anime from MyAnimeList...`,
      progress: fetchProgress
    })

    if (data.length < limit) {
      hasMore = false
    } else {
      // Gentle pause to avoid rate limiting
      await new Promise(r => setTimeout(r, 200))
    }
  }

  // Automatically enrich all items with high-definition AniList covers & banners
  if (allItems.length > 0) {
    onProgress({
      stage: 'enriching',
      message: `Upgrading ${allItems.length} anime to AniList HD cover artwork...`,
      progress: 45
    })
    await enrichMalItemsWithAnilist(allItems, (info) => {
      const enrichProgress = 45 + Math.round((info.progress || 0) * 0.55)
      onProgress({
        ...info,
        progress: enrichProgress
      })
    }, true)
  }

  onProgress({ stage: 'done', message: `Finished fetching ${allItems.length} anime entries.`, progress: 100 })
  return allItems
}

/**
 * Batch enriches a list of MAL items with AniList metadata (covers, banners, genres, etc.)
 */
export const enrichMalItemsWithAnilist = async (items, onProgress = () => {}, forceUpgradeAll = true) => {
  const itemsToEnrich = items.filter(i => {
    if (!i.mal_id) {
      const match = (i.id || i.tmdb_id || '').toString().match(/mal_(\d+)/)
      if (match) i.mal_id = parseInt(match[1], 10)
    }
    if (!i.mal_id) return false
    if (forceUpgradeAll) return true
    return !i.poster_path || i.poster_path.includes('cdn.myanimelist.net')
  })
  if (itemsToEnrich.length === 0) return items

  const malIdToItemMap = new Map()
  itemsToEnrich.forEach(it => {
    if (it.mal_id) malIdToItemMap.set(Number(it.mal_id), it)
  })

  const malIds = Array.from(malIdToItemMap.keys())
  const BATCH_SIZE = 50

  for (let i = 0; i < malIds.length; i += BATCH_SIZE) {
    const batch = malIds.slice(i, i + BATCH_SIZE)
    onProgress({
      stage: 'enriching',
      message: `Fetching HD AniList artwork (${Math.min(i + batch.length, malIds.length)}/${malIds.length})...`,
      progress: Math.round(((i + batch.length) / malIds.length) * 100)
    })

    const query = `
      query ($ids: [Int]) {
        Page (page: 1, perPage: 50) {
          media (idMal_in: $ids, type: ANIME) {
            id
            idMal
            title {
              english
              romaji
              native
              userPreferred
            }
            coverImage {
              extraLarge
              large
              medium
            }
            bannerImage
            averageScore
            seasonYear
            genres
            episodes
            description
          }
        }
      }
    `

    try {
      const res = await fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, variables: { ids: batch } })
      })

      if (res.ok) {
        const json = await res.json()
        const mediaList = json.data?.Page?.media || []
        for (const media of mediaList) {
          if (!media.idMal) continue
          const target = malIdToItemMap.get(media.idMal)
          if (target) {
            target.anilistId = media.id
            if (media.title?.english) target.title_english = media.title.english
            if (media.title?.romaji) {
              target.title_romaji = media.title.romaji
              target.title_japanese = media.title.romaji
            }
            if (media.title?.native) target.title_native = media.title.native
            if (media.coverImage?.extraLarge || media.coverImage?.large) {
              target.poster_path = media.coverImage.extraLarge || media.coverImage.large
            }
            if (media.bannerImage || media.coverImage?.extraLarge) {
              target.backdrop_path = media.bannerImage || media.coverImage?.extraLarge || target.poster_path
            }
            if (!target.release_year && media.seasonYear) target.release_year = media.seasonYear.toString()
            if (!target.overview && media.description) target.overview = media.description.replace(/<[^>]*>/g, '')
            if (media.genres && media.genres.length > 0) target.genres = media.genres
            if (!target.episodes && media.episodes) target.episodes = media.episodes
          }
        }
      }
    } catch (e) {
      console.warn('Enrichment batch failed:', e)
    }

    await new Promise(r => setTimeout(r, 250))
  }

  return items
}

/**
 * Upgrades existing anime library items with AniList HD covers and banners
 */
export const upgradeExistingLibraryCoversToAnilist = async (libraryItems, onProgress = () => {}) => {
  if (!libraryItems || libraryItems.length === 0) return []

  const animeItems = libraryItems
    .filter(i => {
      if (i.type !== 'anime') return false
      return i.mal_id || (i.id && i.id.toString().startsWith('mal_')) || (i.tmdb_id && i.tmdb_id.toString().startsWith('mal_'))
    })
    .map(item => ({ ...item }))

  if (animeItems.length === 0) return []

  await enrichMalItemsWithAnilist(animeItems, onProgress, true)
  return animeItems
}

/**
 * Parses raw MyAnimeList XML string (from official MAL export)
 */
export const parseMalXml = (xmlString) => {
  if (!xmlString || typeof xmlString !== 'string') {
    throw new Error('Invalid XML string provided.')
  }

  // Fallback regex extractor for tags
  const extractTag = (block, tag) => {
    const rx = new RegExp(`<${tag}>(?:<!\\[CDATA\\[)?(.*?)(?:\\]\\]>)?<\\/${tag}>`, 'is')
    const match = block.match(rx)
    return match ? match[1].trim() : ''
  }

  let animeBlocks = []
  
  // Try DOMParser first if in browser
  if (typeof DOMParser !== 'undefined') {
    try {
      const parser = new DOMParser()
      const doc = parser.parseFromString(xmlString, 'text/xml')
      const animeNodes = doc.querySelectorAll('anime')
      
      if (animeNodes && animeNodes.length > 0) {
        const items = []
        animeNodes.forEach(node => {
          const getVal = (tag) => {
            const el = node.querySelector(tag)
            return el ? el.textContent.trim() : ''
          }

          const malId = Number(getVal('series_animedb_id'))
          if (!malId) return

          const rawStatus = (getVal('my_status') || '').toLowerCase().trim()
          const status = MAL_XML_STATUS_MAP[rawStatus] || 'planned'
          const watchedEps = Number(getVal('my_watched_episodes')) || 0
          const totalEps = Number(getVal('series_episodes')) || (watchedEps > 0 ? watchedEps : 12)
          const score = Number(getVal('my_score')) || 0
          const comments = getVal('my_comments')
          const title = getVal('series_title') || 'Untitled Anime'
          const startDate = getVal('my_start_date') || ''
          const finishDate = getVal('my_finish_date') || ''
          const validDate = finishDate && finishDate !== '0000-00-00' ? finishDate : (startDate && startDate !== '0000-00-00' ? startDate : new Date().toISOString())

          items.push({
            id: `mal_${malId}`,
            tmdb_id: `mal_${malId}`,
            mal_id: malId,
            title: title,
            type: 'anime',
            status: status,
            rating: score,
            poster_path: '',
            backdrop_path: '',
            episodes: totalEps,
            seasons_watched: [1],
            season_progress: { 1: watchedEps },
            release_year: '',
            release_date: startDate !== '0000-00-00' ? startDate : '',
            vote_average: score > 0 ? score.toFixed(1) : '0.0',
            original_language: 'ja',
            country: 'Japan',
            review: comments,
            updated_at: validDate.includes('T') ? validDate : new Date(validDate).toISOString(),
            watched_at: validDate.includes('T') ? validDate : new Date(validDate).toISOString(),
            created_at: new Date().toISOString()
          })
        })

        if (items.length > 0) return items
      }
    } catch (e) {
      console.warn('DOMParser failed, falling back to regex parser:', e)
    }
  }

  // Regex fallback parser
  animeBlocks = xmlString.split(/<anime>/i).slice(1)
  if (animeBlocks.length === 0) {
    throw new Error('No <anime> records found in this XML file.')
  }

  return animeBlocks.map(block => {
    const malId = Number(extractTag(block, 'series_animedb_id'))
    const rawStatus = extractTag(block, 'my_status').toLowerCase().trim()
    const status = MAL_XML_STATUS_MAP[rawStatus] || 'planned'
    const watchedEps = Number(extractTag(block, 'my_watched_episodes')) || 0
    const totalEps = Number(extractTag(block, 'series_episodes')) || (watchedEps > 0 ? watchedEps : 12)
    const score = Number(extractTag(block, 'my_score')) || 0
    const comments = extractTag(block, 'my_comments')
    const title = extractTag(block, 'series_title') || 'Untitled Anime'

    return {
      id: `mal_${malId}`,
      tmdb_id: `mal_${malId}`,
      mal_id: malId,
      title: title,
      type: 'anime',
      status: status,
      rating: score,
      poster_path: '',
      backdrop_path: '',
      episodes: totalEps,
      seasons_watched: [1],
      season_progress: { 1: watchedEps },
      release_year: '',
      vote_average: score > 0 ? score.toFixed(1) : '0.0',
      original_language: 'ja',
      country: 'Japan',
      review: comments,
      updated_at: new Date().toISOString(),
      watched_at: new Date().toISOString(),
      created_at: new Date().toISOString()
    }
  }).filter(item => item.mal_id)
}

/**
 * Parses a File object (either .xml or .xml.gz) from MyAnimeList export
 */
export const parseMalXmlFile = async (file, onProgress = () => {}) => {
  if (!file) throw new Error('No file provided.')

  onProgress({ stage: 'reading', message: 'Reading export file...' })
  let xmlText = ''

  if (file.name.toLowerCase().endsWith('.gz')) {
    if (typeof DecompressionStream !== 'undefined') {
      try {
        const ds = new DecompressionStream('gzip')
        const stream = file.stream().pipeThrough(ds)
        xmlText = await new Response(stream).text()
      } catch (err) {
        throw new Error(`Failed to decompress .gz file: ${err.message}. Please extract the .xml file and upload that.`)
      }
    } else {
      throw new Error('Your browser does not support native gzip decompression. Please extract the .xml file and upload it.')
    }
  } else {
    xmlText = await file.text()
  }

  onProgress({ stage: 'parsing', message: 'Parsing anime records...' })
  const items = parseMalXml(xmlText)
  onProgress({ stage: 'parsed', message: `Found ${items.length} anime entries in file.`, count: items.length })

  // Auto-enrich with AniList cover artwork
  return await enrichMalItemsWithAnilist(items, onProgress, true)
}

/**
 * Sync from AniList username (Public GraphQL API)
 */
export const fetchAnilistUserList = async (username, onProgress = () => {}) => {
  const cleanUsername = (username || '').trim()
  if (!cleanUsername) throw new Error('Please enter a valid AniList username.')

  onProgress({ stage: 'fetching', message: `Querying AniList for user "${cleanUsername}"...` })

  const query = `
    query ($userName: String) {
      MediaListCollection (userName: $userName, type: ANIME) {
        lists {
          name
          isCustomList
          status
          entries {
            id
            status
            score(format: POINT_10)
            progress
            updatedAt
            createdAt
            notes
            media {
              id
              idMal
              title {
                english
                romaji
                userPreferred
              }
              coverImage {
                extraLarge
                large
              }
              bannerImage
              episodes
              seasonYear
              averageScore
              genres
              description
            }
          }
        }
      }
    }
  `

  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables: { userName: cleanUsername } })
  })

  if (!res.ok) {
    throw new Error(`AniList returned status ${res.status}. Please check your username.`)
  }

  const json = await res.json()
  const lists = json.data?.MediaListCollection?.lists || []
  if (lists.length === 0) {
    throw new Error(`No anime lists found for AniList user "${cleanUsername}".`)
  }

  const statusMap = {
    'CURRENT': 'watching',
    'COMPLETED': 'completed',
    'PAUSED': 'onhold',
    'DROPPED': 'dropped',
    'PLANNING': 'planned'
  }

  const results = []
  const seenIds = new Set()

  for (const list of lists) {
    for (const entry of (list.entries || [])) {
      const media = entry.media
      if (!media || seenIds.has(media.id)) continue
      seenIds.add(media.id)

      const status = statusMap[entry.status] || 'planned'
      const watchedEps = Number(entry.progress) || 0
      const totalEps = Number(media.episodes) || (watchedEps > 0 ? watchedEps : 12)
      const score = Number(entry.score) || 0
      const title = media.title.english || media.title.romaji || media.title.userPreferred || 'Untitled Anime'
      const poster = media.coverImage?.extraLarge || media.coverImage?.large || ''
      const updatedDate = entry.updatedAt ? new Date(entry.updatedAt * 1000).toISOString() : new Date().toISOString()

      results.push({
        id: `anilist_${media.id}`,
        tmdb_id: `anilist_${media.id}`,
        mal_id: media.idMal || null,
        title: title,
        type: 'anime',
        status: status,
        rating: score,
        poster_path: poster,
        backdrop_path: media.bannerImage || poster,
        episodes: totalEps,
        seasons_watched: [1],
        season_progress: { 1: watchedEps },
        release_year: media.seasonYear ? media.seasonYear.toString() : '',
        vote_average: media.averageScore ? (media.averageScore / 10).toFixed(1) : (score > 0 ? score.toFixed(1) : '0.0'),
        original_language: 'ja',
        country: 'Japan',
        overview: media.description ? media.description.replace(/<[^>]*>/g, '') : '',
        review: entry.notes || '',
        genres: media.genres || [],
        updated_at: updatedDate,
        watched_at: updatedDate,
        created_at: entry.createdAt ? new Date(entry.createdAt * 1000).toISOString() : updatedDate
      })
    }
  }

  return results
}
