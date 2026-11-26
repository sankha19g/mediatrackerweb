// AniList API Client
const ANILIST_API_URL = 'https://graphql.anilist.co'

const MEDIA_FIELDS = `
  id
  idMal
  title {
    romaji
    english
    native
    userPreferred
  }
  coverImage {
    extraLarge
    large
    medium
    color
  }
  bannerImage
  description
  episodes
  season
  seasonYear
  averageScore
  genres
  format
  status
  popularity
  nextAiringEpisode {
    episode
    airingAt
    timeUntilAiring
  }
`

async function fetchFromAnilist(query, variables = {}) {
  try {
    const response = await fetch(ANILIST_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({ query, variables })
    })

    if (!response.ok) {
      const err = await response.json().catch(() => ({}))
      throw new Error(err?.errors?.[0]?.message || `AniList API error: ${response.status}`)
    }

    const result = await response.json()
    return result.data
  } catch (error) {
    console.error('Error fetching from AniList:', error)
    throw error
  }
}

// Normalize common Japanese Romaji joined particles for AniList search
export const normalizeAnimeSearchQuery = (rawQuery) => {
  if (!rawQuery || typeof rawQuery !== 'string') return ''
  let q = rawQuery.trim()

  const particlePairs = [
    [/\bbokuno\b/gi, 'boku no'],
    [/\bshingekino\b/gi, 'shingeki no'],
    [/\bkimetsuno\b/gi, 'kimetsu no'],
    [/\bkurokono\b/gi, 'kuroko no'],
    [/\bnanatsuno\b/gi, 'nanatsu no'],
    [/\byakusokuno\b/gi, 'yakusoku no'],
    [/\btatenoyuusha\b/gi, 'tate no yuusha'],
    [/\bkonosuba\b/gi, 'kono suba'],
    [/\bjujutsukaisen\b/gi, 'jujutsu kaisen'],
    [/\bmushokutensei\b/gi, 'mushoku tensei'],
    [/\bonepunchman\b/gi, 'one punch man'],
    [/\bchainsawman\b/gi, 'chainsaw man'],
    [/\b(\w{3,})no\b/gi, '$1 no']
  ]

  for (const [pattern, replacement] of particlePairs) {
    q = q.replace(pattern, replacement)
  }

  return q.replace(/\s+/g, ' ').trim()
}

// Maps AniList Anime item to the schema expected by CineLog Tracker
export const mapAnilistItemToAppMedia = (media, customType) => {
  if (!media) return null
  const isMovie = media.format === 'MOVIE'
  const type = customType || (isMovie ? 'movie' : 'tv')
  const airedCount = media.episodes || (media.nextAiringEpisode ? media.nextAiringEpisode.episode - 1 : null)

  const englishTitle = media.title?.english || ''
  const romajiTitle = media.title?.romaji || ''
  const nativeTitle = media.title?.native || ''
  const userPreferredTitle = media.title?.userPreferred || ''
  const primaryTitle = englishTitle || romajiTitle || userPreferredTitle

  return {
    id: `anilist_${media.id}`,
    tmdb_id: `anilist_${media.id}`,
    anilist_id: media.id ? media.id.toString() : null,
    mal_id: media.idMal ? media.idMal.toString() : null,
    idMal: media.idMal || null,
    title: primaryTitle,
    title_english: englishTitle,
    title_romaji: romajiTitle,
    title_native: nativeTitle,
    title_japanese: romajiTitle || nativeTitle,
    type: type,
    poster_path: media.coverImage?.extraLarge || media.coverImage?.large || media.coverImage?.medium,
    backdrop_path: media.bannerImage || media.coverImage?.extraLarge,
    release_date: media.seasonYear ? `${media.seasonYear}-01-01` : '',
    release_year: media.seasonYear ? media.seasonYear.toString() : '',
    vote_average: media.averageScore ? (media.averageScore / 10).toFixed(1) : '0.0',
    overview: media.description ? media.description.replace(/<[^>]*>/g, '') : 'No description available.',
    genres: media.genres || [],
    episodes: airedCount || media.episodes || 1,
    status: 'planned',
    original_language: 'ja',
    country: 'JP'
  }
}

// Fetch lists of anime
export const fetchAnilistBrowse = async ({ sort, status, search, page = 1, perPage = 15 }) => {
  const query = `
    query ($sort: [MediaSort], $status: MediaStatus, $search: String, $page: Int, $perPage: Int) {
      Page (page: $page, perPage: $perPage) {
        pageInfo {
          total
          perPage
          currentPage
          lastPage
          hasNextPage
        }
        media (type: ANIME, sort: $sort, status: $status, search: $search) {
          ${MEDIA_FIELDS}
        }
      }
    }
  `

  const normalized = search ? normalizeAnimeSearchQuery(search) : undefined
  let variables = { sort, status, search: normalized || search, page, perPage }
  let data = await fetchFromAnilist(query, variables)
  let items = data?.Page?.media || []

  // If normalized search yielded 0 items and differs from raw search, retry with raw search
  if (items.length === 0 && search && normalized && normalized !== search.trim()) {
    try {
      variables = { sort, status, search: search.trim(), page, perPage }
      const fallbackData = await fetchFromAnilist(query, variables)
      if (fallbackData?.Page?.media && fallbackData.Page.media.length > 0) {
        data = fallbackData
        items = fallbackData.Page.media
      }
    } catch {
      // ignore fallback error
    }
  }

  return {
    items: items.map(m => mapAnilistItemToAppMedia(m)),
    pageInfo: data?.Page?.pageInfo || { total: 0, currentPage: 1, hasNextPage: false }
  }
}

// Fetch categories for dashboard
export const fetchAnilistDashboard = async () => {
  const query = `
    query {
      trending: Page(page: 1, perPage: 12) {
        media(type: ANIME, sort: [TRENDING_DESC, POPULARITY_DESC]) {
          ${MEDIA_FIELDS}
        }
      }
      popular: Page(page: 1, perPage: 12) {
        media(type: ANIME, sort: [POPULARITY_DESC]) {
          ${MEDIA_FIELDS}
        }
      }
      topRated: Page(page: 1, perPage: 12) {
        media(type: ANIME, sort: [SCORE_DESC]) {
          ${MEDIA_FIELDS}
        }
      }
      onAir: Page(page: 1, perPage: 12) {
        media(type: ANIME, status: RELEASING, sort: [POPULARITY_DESC]) {
          ${MEDIA_FIELDS}
        }
      }
    }
  `

  const data = await fetchFromAnilist(query)
  return {
    trending: (data?.trending?.media || []).map(m => mapAnilistItemToAppMedia(m)),
    popular: (data?.popular?.media || []).map(m => mapAnilistItemToAppMedia(m)),
    topRated: (data?.topRated?.media || []).map(m => mapAnilistItemToAppMedia(m)),
    onAir: (data?.onAir?.media || []).map(m => mapAnilistItemToAppMedia(m))
  }
}

// Fetch full details of an anime (mapped to TMDB-like structure)
export const fetchAnilistAnimeDetails = async (id, fallbackTitle) => {
  const query = `
    query ($id: Int, $idMal: Int, $search: String) {
      Media (id: $id, idMal: $idMal, search: $search, type: ANIME) {
        id
        idMal
        siteUrl
        title {
          romaji
          english
          native
          userPreferred
        }
        coverImage {
          extraLarge
          large
          medium
          color
        }
        bannerImage
        description
        episodes
        season
        seasonYear
        averageScore
        meanScore
        rankings {
          rank
          type
          allTime
          context
        }
        stats {
          scoreDistribution {
            amount
          }
        }
        genres
        format
        status
        duration
        popularity
        nextAiringEpisode {
          episode
          airingAt
          timeUntilAiring
        }
        studios(isMain: true) {
          nodes {
            id
            name
          }
        }
        trailer {
          id
          site
        }
        relations {
          edges {
            relationType
            node {
              id
              title {
                romaji
                english
                native
                userPreferred
              }
              type
              format
              coverImage {
                large
              }
            }
          }
        }
        recommendations (perPage: 12) {
          nodes {
            mediaRecommendation {
              id
              title {
                romaji
                english
                native
                userPreferred
              }
              type
              format
              coverImage {
                large
              }
            }
          }
        }
        characters (sort: [ROLE, RELEVANCE], perPage: 15) {
          edges {
            role
            node {
              id
              name {
                full
                userPreferred
              }
              image {
                large
              }
            }
            voiceActors(language: JAPANESE) {
              id
              name {
                full
              }
              image {
                large
              }
            }
          }
        }
        streamingEpisodes {
          title
          url
          site
          thumbnail
        }
      }
    }
  `

  const idStr = (id || '').toString()
  const isMal = idStr.startsWith('mal_')
  const cleanId = idStr.replace(/^(anilist_|mal_)/, '')
  const parsedId = parseInt(cleanId, 10)
  const hasValidNumericId = !isNaN(parsedId) && parsedId > 0

  let media = null

  // 1. Try fetching by ID (idMal or id)
  if (hasValidNumericId) {
    try {
      const variables = isMal ? { idMal: parsedId } : { id: parsedId }
      const data = await fetchFromAnilist(query, variables)
      media = data?.Media
    } catch (err) {
      console.warn(`[AniList] Could not fetch by ${isMal ? 'idMal' : 'id'} (${parsedId}):`, err.message)
    }
  }

  // 2. If not found by ID, fallback to search by title
  const rawSearchParam = (fallbackTitle || (!hasValidNumericId && idStr ? idStr : '')).trim()
  const searchParam = normalizeAnimeSearchQuery(rawSearchParam)
  if (!media && searchParam) {
    try {
      const data = await fetchFromAnilist(query, { search: searchParam })
      media = data?.Media
    } catch (err) {
      console.warn(`[AniList] Could not search by title "${searchParam}":`, err.message)
    }
  }
  if (!media && rawSearchParam && rawSearchParam !== searchParam) {
    try {
      const data = await fetchFromAnilist(query, { search: rawSearchParam })
      media = data?.Media
    } catch {
      // ignore fallback error
    }
  }

  if (!media) return null

  // Map characters to cast list
  const cast = (media.characters?.edges || []).map(edge => ({
    id: edge.node.id,
    name: edge.node.name.full,
    character: edge.role === 'MAIN' ? `${edge.node.name.full} (Main)` : edge.node.name.full,
    profile_path: edge.node.image?.large || edge.node.image?.medium,
  }))

  const crew = []
  const studio = media.studios?.nodes?.[0]?.name
  if (studio) {
    crew.push({
      id: 'studio_main',
      name: studio,
      job: 'Director',
      department: 'Directing'
    })
  }

  const genres = (media.genres || []).map((g, idx) => ({
    id: idx.toString(),
    name: g
  }))

  const videos = media.trailer && media.trailer.site?.toLowerCase() === 'youtube'
    ? { results: [{ id: media.trailer.id, key: media.trailer.id, name: 'Official Trailer', site: 'YouTube', type: 'Trailer' }] }
    : { results: [] }

  const airedCount = media.episodes || (media.nextAiringEpisode ? media.nextAiringEpisode.episode - 1 : null)
  const resolvedEpisodeCount = airedCount || (media.streamingEpisodes?.length > 0 ? media.streamingEpisodes.length : 12)

  const seasons = [
    {
      season_number: 1,
      episode_count: resolvedEpisodeCount,
      name: 'Season 1',
      poster_path: media.coverImage?.large,
      air_date: media.seasonYear ? `${media.seasonYear}-01-01` : null
    }
  ]

  // Map relations & recommendations to TMDB-like recommendations / similar
  const mappedRecommendations = (media.recommendations?.nodes || [])
    .map(node => node.mediaRecommendation)
    .filter(Boolean)
    .map(m => mapAnilistItemToAppMedia(m))

  const mappedSimilar = (media.relations?.edges || [])
    .filter(edge => edge.node?.type === 'ANIME')
    .map(edge => mapAnilistItemToAppMedia(edge.node))

  const englishTitle = media.title?.english || ''
  const romajiTitle = media.title?.romaji || ''
  const nativeTitle = media.title?.native || ''
  const userPreferredTitle = media.title?.userPreferred || ''
  const primaryTitle = englishTitle || romajiTitle || userPreferredTitle

  const rankedAllTime = media.rankings?.find(r => r.type === 'RATED' && r.allTime)
  const rankedAny = media.rankings?.find(r => r.type === 'RATED')
  const rank = rankedAllTime?.rank || rankedAny?.rank || null

  const popAllTime = media.rankings?.find(r => r.type === 'POPULAR' && r.allTime)
  const popAny = media.rankings?.find(r => r.type === 'POPULAR')
  const popularityRank = popAllTime?.rank || popAny?.rank || null

  const scoredBy = media.stats?.scoreDistribution?.reduce((acc, curr) => acc + (curr.amount || 0), 0) || null

  return {
    id: id?.toString().startsWith('mal_') ? id : `anilist_${media.id}`,
    tmdb_id: id?.toString().startsWith('mal_') ? id : `anilist_${media.id}`,
    title: primaryTitle,
    name: primaryTitle,
    title_english: englishTitle,
    title_romaji: romajiTitle,
    title_native: nativeTitle,
    title_japanese: romajiTitle || nativeTitle,
    backdrop_path: media.bannerImage || media.coverImage?.extraLarge,
    poster_path: media.coverImage?.extraLarge || media.coverImage?.large,
    overview: media.description ? media.description.replace(/<[^>]*>/g, '') : 'No description available.',
    vote_average: media.averageScore ? (media.averageScore / 10) : 0,
    score: media.averageScore ? (media.averageScore / 10) : (media.meanScore ? (media.meanScore / 10) : null),
    averageScore: media.averageScore || null,
    meanScore: media.meanScore || null,
    rank: rank,
    popularityRank: popularityRank,
    scoredBy: scoredBy,
    members: media.popularity || null,
    genres: genres,
    status: media.status,
    episodes: resolvedEpisodeCount,
    rawEpisodes: media.episodes,
    nextAiringEpisode: media.nextAiringEpisode,
    credits: {
      cast: cast,
      crew: crew
    },
    videos: videos,
    seasons: seasons,
    homepage: media.siteUrl || `https://anilist.co/anime/${media.id}`,
    siteUrl: media.siteUrl || `https://anilist.co/anime/${media.id}`,
    anilistId: media.id,
    idMal: media.idMal || null,
    external_ids: {
      imdb_id: null
    },
    origin_country: ['JP'],
    original_language: 'ja',
    popularity: media.popularity || 0,
    first_air_date: media.seasonYear ? `${media.seasonYear}-01-01` : null,
    release_date: media.seasonYear ? `${media.seasonYear}-01-01` : null,
    recommendations: mappedRecommendations,
    similar: mappedSimilar,
    streamingEpisodes: media.streamingEpisodes || [],
    images: {
      posters: [
        media.coverImage?.extraLarge && { file_path: media.coverImage.extraLarge },
        media.coverImage?.large && media.coverImage.large !== media.coverImage.extraLarge && { file_path: media.coverImage.large },
        media.coverImage?.medium && !media.coverImage.large && { file_path: media.coverImage.medium }
      ].filter(Boolean),
      backdrops: [
        media.bannerImage && { file_path: media.bannerImage }
      ].filter(Boolean)
    }
  }
}
