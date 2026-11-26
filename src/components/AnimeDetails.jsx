import { useEffect, useState, useRef, useMemo } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Star, Film, Tv, Check, Play, Plus, Minus, X, Bookmark, Search, Layers, ChevronLeft, ChevronRight, Eye, Download, Clock } from 'lucide-react'
import { fetchAnilistAnimeDetails } from '../lib/anilist'
import { fetchJikanAnime, searchJikanAnime } from '../lib/jikan'
import { findKitsuAnime, fetchKitsuEpisodesRange } from '../lib/kitsu'
import { fetchTMDB } from '../lib/tmdb'
import { MediaDetailsSkeleton } from './PageSkeleton'
import { getTitleString, areTitlesMatching, findMatchingWatchlistItem } from '../lib/mediaUtils'

// Cast Carousel matching MovieTvDetails cast area exactly
const CastCarousel = ({ cast }) => {
  const scrollRef = useRef(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(true)
  const [showAll, setShowAll] = useState(false)

  const checkScroll = () => {
    if (scrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current
      setCanScrollLeft(scrollLeft > 10)
      setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 10)
    }
  }

  useEffect(() => {
    checkScroll()
    const el = scrollRef.current
    if (el) {
      el.addEventListener('scroll', checkScroll)
      window.addEventListener('resize', checkScroll)
    }
    return () => {
      if (el) el.removeEventListener('scroll', checkScroll)
      window.removeEventListener('resize', checkScroll)
    }
  }, [cast])

  const scroll = (direction) => {
    if (scrollRef.current) {
      const { scrollLeft, clientWidth } = scrollRef.current
      const amount = clientWidth * 0.75
      scrollRef.current.scrollTo({
        left: direction === 'left' ? scrollLeft - amount : scrollLeft + amount,
        behavior: 'smooth'
      })
    }
  }

  if (!cast || cast.length === 0) return null

  return (
    <div className="relative group/cast">
      <div className="flex items-center justify-between gap-3 mb-3">
        {/* Header */}
        <div className="flex items-center gap-3">
          <h3 className="text-lg font-bold text-white">Cast</h3>
        </div>

        {/* Action Controls (View All / Scroll Arrows) */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="text-xs font-semibold text-violet-400 hover:text-violet-300 transition-colors cursor-pointer"
          >
            {showAll ? 'Show Carousel' : `View All (${cast.length})`}
          </button>

          {!showAll && (
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => scroll('left')}
                disabled={!canScrollLeft}
                className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${canScrollLeft
                  ? 'bg-[#101424] border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                  : 'bg-[#090c15] border-slate-900 text-slate-700 cursor-not-allowed opacity-30'
                  }`}
                title="Scroll Left"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => scroll('right')}
                disabled={!canScrollRight}
                className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${canScrollRight
                  ? 'bg-[#101424] border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                  : 'bg-[#090c15] border-slate-900 text-slate-700 cursor-not-allowed opacity-30'
                  }`}
                title="Scroll Right"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Cards Display */}
      {showAll ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 max-h-[500px] overflow-y-auto pr-1">
          {cast.map(actor => (
            <div
              key={`${actor.id}-${actor.character}`}
              className="bg-[#101424] border border-slate-800 hover:border-violet-500/50 rounded-none overflow-hidden flex flex-col shadow-md group/actor transition-all duration-300"
            >
              <div className="aspect-[3/4] w-full bg-slate-950 relative overflow-hidden">
                {actor.profile_path ? (
                  <img
                    src={actor.profile_path}
                    alt={actor.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover/actor:scale-105"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-600 bg-slate-900 font-bold text-2xl">
                    {actor.name?.charAt(0)}
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-[#0d101d] via-[#0d101d]/90 to-transparent flex flex-col justify-end">
                  <span className="text-xs font-bold text-white truncate" title={actor.name}>
                    {actor.name}
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="relative">
          {canScrollLeft && (
            <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-[#0a0a0a] to-transparent z-10" />
          )}
          {canScrollRight && (
            <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-[#0a0a0a] to-transparent z-10" />
          )}

          <div
            ref={scrollRef}
            className="flex flex-nowrap gap-2.5 overflow-x-auto scrollbar-none py-1 scroll-smooth"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
          >
            {cast.map(actor => (
              <div
                key={`${actor.id}-${actor.character}`}
                className="w-[calc((100%-20px)/3)] sm:w-[calc((100%-50px)/6)] flex-shrink-0 bg-[#101424] hover:border-violet-500/50 rounded-none overflow-hidden flex flex-col shadow-md transition-all duration-300 hover:-translate-y-0.5 group/actor border border-slate-800/60"
              >
                <div className="aspect-[3/4] w-full bg-slate-950 relative overflow-hidden">
                  {actor.profile_path ? (
                    <img
                      src={actor.profile_path}
                      alt={actor.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover/actor:scale-105"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-600 bg-slate-900 font-bold text-2xl">
                      {actor.name?.charAt(0)}
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 p-1.5 sm:p-2 bg-gradient-to-t from-[#0d101d] via-[#0d101d]/90 to-transparent flex flex-col justify-end">
                    <span className="text-[11px] sm:text-xs font-bold text-white truncate" title={actor.name}>
                      {actor.name}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

const parseEpisodeNumber = (title) => {
  if (!title) return null
  const match = title.match(/Episode\s+(\d+)/i)
  return match ? parseInt(match[1], 10) : null
}

const cleanEpisodeName = (title, epNum) => {
  if (!title) return `Episode ${epNum}`
  const prefixRegex = new RegExp(`^Episode\\s+${epNum}\\s*(?:-|:|–|—)?\\s*`, 'i')
  const cleaned = title.replace(prefixRegex, '')
  if (!cleaned.trim()) {
    return title
  }
  return cleaned.trim()
}

const findStreamingEpisode = (epNum, streamingEpisodes) => {
  if (!streamingEpisodes || streamingEpisodes.length === 0) return null

  const match = streamingEpisodes.find(se => {
    const parsedNum = parseEpisodeNumber(se.title)
    return parsedNum === epNum
  })
  if (match) return match

  if (streamingEpisodes[epNum - 1]) {
    const parsedNum = parseEpisodeNumber(streamingEpisodes[epNum - 1].title)
    if (parsedNum === null || parsedNum === epNum) {
      return streamingEpisodes[epNum - 1]
    }
  }

  return null
}

export default function AnimeDetails({ items, onUpdateItem, onRemoveItem, onAddItem }) {
  const { id, tmdb_id } = useParams()
  const navigate = useNavigate()

  const [details, setDetails] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  // Navigation Tabs state
  const [activeAnimeTab, setActiveAnimeTab] = useState('overview')
  const [isTrailerOpen, setIsTrailerOpen] = useState(false)
  const [showImageModal, setShowImageModal] = useState(false)
  const [imageModalType, setImageModalType] = useState('posters')

  // Search state for Episodes tab
  const [searchQuery, setSearchQuery] = useState('')
  const [isSearchOpen, setIsSearchOpen] = useState(false)

  // View switcher state ('list', 'grid-small')
  const [episodeView, setEpisodeView] = useState('grid-small')

  // Tracker Logging Modal States
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false)
  const [addStatus, setAddStatus] = useState('planned')
  const [addReview, setAddReview] = useState('')
  const [addRating, setAddRating] = useState(8)

  // Kitsu Metadata & Pagination States
  const [kitsuAnime, setKitsuAnime] = useState(null)
  const [kitsuEpisodes, setKitsuEpisodes] = useState({})
  const [, setKitsuLoading] = useState(false)
  const [activeRangeStart, setActiveRangeStart] = useState(1)

  // Find if this anime is already logged in the watchlist
  const lookupId = id || tmdb_id

  const matchedWatchlistItem = useMemo(() => {
    if (!items || items.length === 0) return null

    // 0. Use shared robust matcher
    const probe = details || { id: lookupId, tmdb_id: lookupId, type: 'anime' }
    const sharedFound = findMatchingWatchlistItem(probe, items)
    if (sharedFound) return sharedFound

    // 1. Direct ID match
    let found = items.find(i => 
      i.id === lookupId || 
      (i.tmdb_id && i.tmdb_id.toString() === lookupId?.toString() && i.status !== 'list_only') ||
      (lookupId?.toString().startsWith('mal_') && (i.mal_id?.toString() === lookupId.toString().replace('mal_', '') || i.tmdb_id?.toString() === lookupId.toString())) ||
      (lookupId?.toString().startsWith('anilist_') && (i.id?.toString() === lookupId.toString() || i.tmdb_id?.toString() === lookupId.toString()))
    )
    if (found) return found

    // 2. If details is loaded, match by MAL ID or AniList ID
    if (details) {
      const isAnimeRecord = (i) => i.type === 'anime' ||
        i.id?.toString().startsWith('mal_') ||
        i.tmdb_id?.toString().startsWith('mal_') ||
        i.id?.toString().startsWith('anilist_') ||
        i.tmdb_id?.toString().startsWith('anilist_') ||
        i.original_language === 'ja'

      if (details.idMal) {
        found = items.find(i => 
          isAnimeRecord(i) && (
            i.mal_id?.toString() === details.idMal.toString() ||
            i.id === `mal_${details.idMal}` ||
            i.tmdb_id === `mal_${details.idMal}` ||
            (i.id && i.id.toString() === details.idMal.toString())
          )
        )
        if (found) return found
      }

      if (details.anilistId) {
        found = items.find(i => 
          isAnimeRecord(i) && (
            i.id === `anilist_${details.anilistId}` ||
            i.tmdb_id === `anilist_${details.anilistId}`
          )
        )
        if (found) return found
      }

      // 3. Match by Title (case-insensitive normalized)
      const detailTitles = [
        details.title,
        details.name,
        details.title_english,
        details.title_romaji
      ].map(t => getTitleString(t).toLowerCase().trim()).filter(Boolean)

      if (detailTitles.length > 0) {
        found = items.find(i => {
          if (!isAnimeRecord(i)) return false
          const iTitle = getTitleString(i.title || i.name).toLowerCase().trim()
          return iTitle && detailTitles.includes(iTitle)
        })
        if (found) return found
      }
    }

    return null
  }, [items, lookupId, details])

  let item = matchedWatchlistItem
  const listOnlyItem = !item && items.find(i => 
    i.tmdb_id && i.tmdb_id.toString() === lookupId?.toString() && i.status === 'list_only'
  )
  if (listOnlyItem) {
    item = { ...listOnlyItem, isExplore: true }
  } else if (item && item.status === 'list_only') {
    item = { ...item, isExplore: true }
  } else if (!item) {
    item = { tmdb_id: lookupId, type: 'anime', isExplore: true }
  }

  // Derive the best identifier and title for loading details
  const targetAnimeId = (
    (item?.mal_id ? `mal_${item.mal_id}` : null) ||
    (item?.tmdb_id && (item.tmdb_id.toString().startsWith('mal_') || item.tmdb_id.toString().startsWith('anilist_')) ? item.tmdb_id.toString() : null) ||
    (lookupId && (lookupId.toString().startsWith('mal_') || lookupId.toString().startsWith('anilist_')) ? lookupId.toString() : null) ||
    item?.tmdb_id ||
    lookupId
  )
  const targetTitle = item ? getTitleString(item.title || item.name) : ''

  // Load details from AniList
  useEffect(() => {
    let isMounted = true
    const loadDetails = async () => {
      setLoading(true)
      setError(null)
      try {
        let titleToQuery = targetTitle
        const isNumericOnly = !isNaN(Number(targetAnimeId)) && !targetAnimeId?.toString().startsWith('anilist_') && !targetAnimeId?.toString().startsWith('mal_')

        if (isNumericOnly && !titleToQuery) {
          try {
            const tmdbInfo = await fetchTMDB(`/tv/${targetAnimeId}`).catch(() => fetchTMDB(`/movie/${targetAnimeId}`).catch(() => null))
            if (tmdbInfo) {
              titleToQuery = tmdbInfo.name || tmdbInfo.original_name || tmdbInfo.title || tmdbInfo.original_title || ''
            }
          } catch (e) {
            console.warn('Could not fetch TMDB title for anime:', e)
          }
        }

        const data = await fetchAnilistAnimeDetails(isNumericOnly ? null : targetAnimeId, titleToQuery)
        if (!isMounted) return

        if (data) {
          setDetails(data)
        } else if (item && (item.title || item.name)) {
          // Fallback to item metadata if AniList doesn't have the entry
          const resolvedTitle = typeof item.title === 'string'
            ? item.title
            : (item.title?.english || item.title?.romaji || item.title?.userPreferred || item.name || 'Untitled Anime')
          setDetails({
            id: item.id || targetAnimeId,
            tmdb_id: item.tmdb_id || targetAnimeId,
            anilistId: targetAnimeId?.toString().startsWith('anilist_') ? targetAnimeId.toString().replace('anilist_', '') : null,
            idMal: item.mal_id || (targetAnimeId?.toString().startsWith('mal_') ? targetAnimeId.toString().replace('mal_', '') : null),
            title: resolvedTitle,
            name: resolvedTitle,
            title_english: item.title_english || item.anime_title_eng || '',
            title_romaji: item.title_romaji || item.title_japanese || item.anime_title || '',
            title_japanese: item.title_romaji || item.title_japanese || item.anime_title || '',
            title_native: item.title_native || '',
            overview: item.overview || item.review || 'No overview available.',
            poster_path: item.poster_path || '',
            backdrop_path: item.backdrop_path || item.poster_path || '',
            release_year: item.release_year || '',
            release_date: item.release_date || '',
            vote_average: item.vote_average ? Number(item.vote_average) : (item.rating ? Number(item.rating) : 0),
            episodes: item.episodes || 12,
            status: item.status || 'planned',
            genres: item.genres?.length
              ? (typeof item.genres[0] === 'string' ? item.genres.map((g, idx) => ({ id: idx.toString(), name: g })) : item.genres)
              : [{ id: '1', name: 'Anime' }],
            videos: { results: [] },
            credits: { cast: [], crew: [] },
            seasons: [
              {
                season_number: 1,
                episode_count: item.episodes || 12,
                name: 'Season 1',
                poster_path: item.poster_path,
                air_date: item.release_date || null
              }
            ],
            recommendations: { results: [] },
            similar: { results: [] },
            streamingEpisodes: []
          })
        } else {
          setError('No details found for this anime.')
        }
      } catch (err) {
        console.error('Failed to load anime details:', err)
        if (!isMounted) return
        if (item && (item.title || item.name)) {
          const resolvedTitle = typeof item.title === 'string'
            ? item.title
            : (item.title?.english || item.title?.romaji || item.title?.userPreferred || item.name || 'Untitled Anime')
          setDetails({
            id: item.id || targetAnimeId,
            tmdb_id: item.tmdb_id || targetAnimeId,
            anilistId: targetAnimeId?.toString().startsWith('anilist_') ? targetAnimeId.toString().replace('anilist_', '') : null,
            idMal: item.mal_id || (targetAnimeId?.toString().startsWith('mal_') ? targetAnimeId.toString().replace('mal_', '') : null),
            title: resolvedTitle,
            name: resolvedTitle,
            overview: item.overview || item.review || 'No overview available.',
            poster_path: item.poster_path || '',
            backdrop_path: item.backdrop_path || item.poster_path || '',
            release_year: item.release_year || '',
            release_date: item.release_date || '',
            vote_average: item.vote_average ? Number(item.vote_average) : (item.rating ? Number(item.rating) : 0),
            episodes: item.episodes || 12,
            status: item.status || 'planned',
            genres: [{ id: '1', name: 'Anime' }],
            videos: { results: [] },
            credits: { cast: [], crew: [] },
            seasons: [
              {
                season_number: 1,
                episode_count: item.episodes || 12,
                name: 'Season 1',
                poster_path: item.poster_path,
                air_date: item.release_date || null
              }
            ],
            recommendations: { results: [] },
            similar: { results: [] },
            streamingEpisodes: []
          })
        } else {
          setError(err.message || 'Failed to fetch details from AniList.')
        }
      } finally {
        if (isMounted) setLoading(false)
      }
    }
    if (targetAnimeId || targetTitle) {
      loadDetails()
    }
    return () => { isMounted = false }
  }, [lookupId, targetAnimeId, targetTitle])

  // Calculated Progress Variables
  const currentEpisodesWatched = item.season_progress?.[1] || 0
  const maxEpisodes = details?.seasons?.[0]?.episode_count
    || details?.episodes
    || (details?.nextAiringEpisode ? details.nextAiringEpisode.episode - 1 : (kitsuAnime?.episodeCount || 12))

  // Trailer key
  const trailerKey = details?.videos?.results?.[0]?.key
  const anilistNumericId = details?.anilistId || (lookupId?.toString().startsWith('anilist_') ? lookupId.toString().replace('anilist_', '') : '')
  const malId = details?.idMal || (lookupId?.toString().startsWith('mal_') ? lookupId.toString().replace('mal_', '') : item?.mal_id)

  // MyAnimeList stats via Jikan & MAL
  const [jikanData, setJikanData] = useState(null)
  const [jikanLoading, setJikanLoading] = useState(false)

  useEffect(() => {
    let isCancelled = false

    const loadJikan = async () => {
      const queryId = malId || (details?.idMal ? details.idMal : null)
      if (!queryId && !details?.title && !details?.title_english) {
        setJikanData(null)
        setJikanLoading(false)
        return
      }

      setJikanLoading(true)
      try {
        let res = null
        if (queryId) {
          res = await fetchJikanAnime(queryId)
        }
        if (!res && (details?.title || details?.title_english)) {
          const queryTitle = details.title_english || details.title
          res = await searchJikanAnime(queryTitle)
        }
        if (!isCancelled) {
          setJikanData(res)
        }
      } catch (err) {
        console.warn('[MAL] Load error:', err)
      } finally {
        if (!isCancelled) {
          setJikanLoading(false)
        }
      }
    }

    loadJikan()

    return () => {
      isCancelled = true
    }
  }, [malId, details?.idMal, details?.title, details?.title_english])

  // Resolved 4 Stats (Primary: MAL / Jikan, Fallback: AniList & Kitsu)
  const displayScore = jikanData?.score
    ? Number(jikanData.score).toFixed(2)
    : (details?.score
        ? Number(details.score).toFixed(2)
        : (details?.vote_average > 0
            ? (Number(details.vote_average) <= 10 ? Number(details.vote_average).toFixed(2) : (Number(details.vote_average) / 10).toFixed(2))
            : (details?.averageScore
                ? (Number(details.averageScore) / 10).toFixed(2)
                : (kitsuAnime?.attributes?.averageRating
                    ? (Number(kitsuAnime.attributes.averageRating) / 10).toFixed(2)
                    : 'N/A'))))

  const displayScoredBy = jikanData?.scoredBy
    ? `${Number(jikanData.scoredBy).toLocaleString()} users`
    : (details?.scoredBy
        ? `${Number(details.scoredBy).toLocaleString()} users`
        : (jikanData?.score || details?.vote_average ? 'Rating' : 'Score'))

  const displayRank = jikanData?.rank
    ? `#${Number(jikanData.rank).toLocaleString()}`
    : (details?.rank
        ? `#${Number(details.rank).toLocaleString()}`
        : (kitsuAnime?.attributes?.ratingRank ? `#${Number(kitsuAnime.attributes.ratingRank).toLocaleString()}` : 'N/A'))

  const displayPopularity = jikanData?.popularity
    ? `#${Number(jikanData.popularity).toLocaleString()}`
    : (details?.popularityRank
        ? `#${Number(details.popularityRank).toLocaleString()}`
        : (kitsuAnime?.attributes?.popularityRank
            ? `#${Number(kitsuAnime.attributes.popularityRank).toLocaleString()}`
            : (details?.popularity ? `#${Number(details.popularity).toLocaleString()}` : 'N/A')))

  const rawMembers = jikanData?.members || details?.members || details?.popularity || (kitsuAnime?.attributes?.userCount ? Number(kitsuAnime.attributes.userCount) : null)
  const formatMembersCompact = (num) => {
    if (!num) return 'N/A'
    if (num >= 1000000) return `${(num / 1000000).toFixed(1)}M`
    if (num >= 1000) return `${(num / 1000).toFixed(1)}K`
    return Number(num).toLocaleString()
  }
  const displayMembersFull = rawMembers ? Number(rawMembers).toLocaleString() : 'N/A'
  const displayMembersCompact = rawMembers ? formatMembersCompact(rawMembers) : 'N/A'
  const malPageUrl = jikanData?.url || (malId ? `https://myanimelist.net/anime/${malId}` : `https://myanimelist.net/anime.php?q=${encodeURIComponent(details?.title || '')}`)

  const cleanTitle = (details?.title || '')
    .replace(/[:\-_/\\#?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  // Data Array Config for EXTERNAL LINKS (matching MovieTvDetails)
  const externalLinksData = [
    {
      id: 'youtube',
      label: 'Trailer',
      show: true,
      url: trailerKey
        ? `https://www.youtube.com/watch?v=${trailerKey}`
        : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${details?.title || ''} official trailer`)}`,
      borderClass: 'border-red-500/30 hover:border-red-500',
      badge: (
        <img
          src="https://upload.wikimedia.org/wikipedia/commons/e/ef/Youtube_logo.png"
          alt="YouTube"
          className="w-6 h-5 object-contain flex-shrink-0"
        />
      )
    },
    {
      id: 'mal',
      label: 'MyAnimeList',
      show: true,
      url: malId
        ? `https://myanimelist.net/anime/${malId}`
        : `https://myanimelist.net/anime.php?q=${encodeURIComponent(details?.title || '')}`,
      borderClass: 'border-[#2e51a2]/30 hover:border-[#2e51a2]',
      badge: (
        <img
          src="https://upload.wikimedia.org/wikipedia/commons/7/7a/MyAnimeList_Logo.png"
          alt="MyAnimeList"
          className="w-6 h-5 object-contain flex-shrink-0"
        />
      )
    },
    {
      id: 'anilist',
      label: 'AniList',
      show: !!(anilistNumericId || details?.siteUrl || details?.homepage),
      url: details?.siteUrl || details?.homepage || `https://anilist.co/anime/${anilistNumericId}`,
      borderClass: 'border-sky-500/30 hover:border-sky-400',
      badge: (
        <img
          src="https://upload.wikimedia.org/wikipedia/commons/6/61/AniList_logo.svg"
          alt="AniList"
          className="w-5 h-5 object-contain flex-shrink-0"
        />
      )
    },
    {
      id: 'kitsu',
      label: 'Kitsu',
      show: true,
      url: kitsuAnime?.id
        ? `https://kitsu.app/anime/${kitsuAnime.id}`
        : `https://kitsu.app/anime?text=${encodeURIComponent(details?.title || '')}`,
      borderClass: 'border-orange-500/30 hover:border-orange-400',
      badge: (
        <span className="w-5 h-5 rounded bg-orange-600/20 text-orange-400 font-black text-[10px] flex items-center justify-center border border-orange-500/30">
          K
        </span>
      )
    },
    {
      id: '1337x',
      label: '1337x',
      show: true,
      url: `https://1337x.to/search/${cleanTitle.split(' ').join('+')}/1/`,
      borderClass: 'border-red-600/30 hover:border-red-500',
      badge: (
        <span className="w-5 h-5 rounded bg-red-600/20 text-red-400 font-black text-[10px] flex items-center justify-center border border-red-500/30">
          1337
        </span>
      )
    },
    {
      id: 'nyaa',
      label: 'Nyaa',
      show: true,
      url: `https://nyaa.si/?f=0&c=0_0&q=${cleanTitle.split(' ').join('+')}`,
      borderClass: 'border-[#00b3b3]/30 hover:border-[#00cccc]',
      badge: (
        <span className="w-5 h-5 rounded bg-[#00b3b3]/15 text-[#00cccc] font-black text-[9px] flex items-center justify-center border border-[#00b3b3]/30">
          Nyaa
        </span>
      )
    }
  ]

  // Resolve Kitsu anime metadata
  useEffect(() => {
    if (!details?.title) return
    let isMounted = true
    const resolveKitsu = async () => {
      const year = details.release_date ? details.release_date.split('-')[0] : null
      const matched = await findKitsuAnime(details.title, year)
      if (isMounted && matched) {
        setKitsuAnime(matched)
      }
    }
    resolveKitsu()
    return () => { isMounted = false }
  }, [details?.title, details?.release_date])

  // Fetch Kitsu episodes for the currently active range
  useEffect(() => {
    if (!kitsuAnime?.id) return
    let isMounted = true
    const rangeEnd = Math.min(activeRangeStart + 49, maxEpisodes)
    const loadKitsuEps = async () => {
      setKitsuLoading(true)
      try {
        const epsMap = await fetchKitsuEpisodesRange(kitsuAnime.id, activeRangeStart, rangeEnd)
        if (isMounted) {
          setKitsuEpisodes(prev => ({ ...prev, ...epsMap }))
        }
      } catch (err) {
        console.warn('Failed to load Kitsu range:', err)
      } finally {
        if (isMounted) setKitsuLoading(false)
      }
    }
    loadKitsuEps()
    return () => { isMounted = false }
  }, [kitsuAnime?.id, activeRangeStart, maxEpisodes])

  if (loading) {
    return <MediaDetailsSkeleton />
  }

  if (error || !details) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-12 text-center">
        <div className="text-rose-500 font-medium max-w-md mx-auto bg-rose-500/10 border border-rose-500/20 p-6 rounded-2xl mb-6">
          <p className="text-lg font-bold mb-2">Error Loading Details</p>
          <p className="text-sm text-slate-400">{error || 'Anime not found'}</p>
        </div>
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-white text-xs font-bold transition-all cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Go Back
        </button>
      </div>
    )
  }

  // Watched toggling
  const handleUpdateEpisodes = (newCount) => {
    if (item.isExplore) return
    const status = newCount >= maxEpisodes ? 'completed' : (newCount === 0 ? 'planned' : 'watching')
    onUpdateItem(item.id, {
      season_progress: { 1: newCount },
      status: status
    })
  }

  const handleOpenPlayer = (epNum) => {
    const anilistNumericId = details?.anilistId || (details?.id && details.id.toString().startsWith('anilist_') ? details.id.toString().replace('anilist_', '') : null)
    const playerId = anilistNumericId
      ? `anilist_${anilistNumericId}`
      : (details?.idMal ? `mal_${details.idMal}` : (targetAnimeId || lookupId))

    navigate(`/anime-player/${playerId}/${epNum}`, {
      state: {
        details,
        item: item || null,
        sourceAnimeId: lookupId
      }
    })
  }

  // Add Watchlist handler
  const handleAddConfirm = async () => {
    if (item && item.id && onUpdateItem) {
      const updates = {
        status: addStatus,
        rating: addRating,
        review: addReview.trim(),
        season_progress: { 1: addStatus === 'completed' ? maxEpisodes : (item.season_progress?.[1] || 0) }
      }
      await onUpdateItem(item.id, updates)
      setIsStatusModalOpen(false)
      return
    }

    const newItem = {
      tmdb_id: details.tmdb_id,
      title: details.title,
      type: 'tv', // Anime defaults to tv watchlist tab
      poster_path: details.poster_path,
      release_year: details.release_date ? details.release_date.split('-')[0] : 'N/A',
      status: addStatus,
      rating: addRating,
      review: addReview.trim(),
      season_progress: { 1: addStatus === 'completed' ? maxEpisodes : 0 }
    }
    await onAddItem(newItem)
    setIsStatusModalOpen(false)
  }

  const handleRedirectToMalEdit = () => {
    const editUrl = malId
      ? `https://myanimelist.net/ownlist/anime/${malId}/edit`
      : `https://myanimelist.net/anime.php?q=${encodeURIComponent(details?.title || item?.title || '')}`
    window.open(editUrl, '_blank')
  }

  const handleDeleteItem = () => {
    if (window.confirm(`Remove "${details.title}" from your watchlist?`)) {
      onRemoveItem(item.id)
      navigate(-1)
    }
  }

  const englishTitle = details?.title_english || 
    (details?.title && details?.title !== details?.title_romaji ? details.title : '') || 
    item?.title_english || 
    item?.anime_title_eng || 
    details?.title || 
    item?.title || 
    'Anime Details'

  const japaneseRomaji = details?.title_romaji || 
    details?.title_japanese || 
    item?.title_romaji || 
    item?.title_japanese || 
    item?.anime_title || 
    (details?.title && details.title !== details?.title_english ? details.title : '') ||
    ''

  const nativeTitle = details?.title_native || item?.title_native || ''
  const releaseYear = details?.release_date
    ? details.release_date.split('-')[0]
    : (details?.release_year || item?.release_year || '')

  return (
    <div className="animate-fade-in pb-16">
      {/* Hero Header Banner */}
      <div className="w-screen relative left-1/2 -translate-x-1/2 overflow-hidden border-0 bg-black shadow-2xl mb-6">
        {details.backdrop_path && (
          <div className="absolute right-0 top-0 bottom-0 w-full md:w-3/4 lg:w-2/3 h-full z-0 overflow-hidden pointer-events-none">
            <img
              src={details.backdrop_path}
              alt="Backdrop"
              className="w-full h-full object-cover object-center opacity-100"
              referrerPolicy="no-referrer"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-black via-black/60 to-transparent z-10" />
            <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black via-black/40 to-transparent z-10" />
          </div>
        )}

        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-6 relative z-10">
          <div className="flex items-center justify-between mb-6 w-full">
            <button
              onClick={() => navigate(-1)}
              className="inline-flex items-center justify-center gap-2 p-2 sm:px-4 sm:py-2 rounded-xl bg-slate-900/80 hover:bg-slate-855 border border-slate-800 text-slate-350 hover:text-white text-xs font-bold transition-all cursor-pointer shadow-md"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back</span>
            </button>

            {/* Mobile Status Badge for Anime */}
            <div className="sm:hidden flex items-center">
              {item.isExplore ? (
                <span className="text-xs font-bold text-slate-400 bg-slate-900/90 border border-slate-800 px-3 py-1 rounded-lg">
                  Not in List
                </span>
              ) : (
                <span className="text-xs font-bold px-3 py-1 rounded-lg border bg-violet-950/60 border-violet-500/30 text-violet-300 flex items-center gap-1.5">
                  <Check className="w-3.5 h-3.5" />
                  {item.status ? (item.status === 'planned' ? 'Plan to Watch' : item.status.charAt(0).toUpperCase() + item.status.slice(1)) : 'In Watchlist'}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col md:flex-row gap-6 sm:gap-8 items-center md:items-start pb-10 sm:pb-14 md:pb-16">
            <div className="w-36 sm:w-44 md:w-52 aspect-[2/3] rounded-none overflow-hidden border border-slate-800 shadow-2xl flex-shrink-0 bg-slate-950 mx-auto md:mx-0">
              <img
                src={details.poster_path}
                alt={englishTitle}
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
            </div>

            <div className="flex-1 min-w-0 flex flex-col justify-between w-full items-center md:items-start text-center md:text-left">
              {/* Top Meta Row */}
              <div className="flex items-center justify-center md:justify-start gap-2.5 sm:gap-3 flex-wrap text-xs w-full">
                {/* [ANIME] Capsule */}
                <span className="px-3 py-1 rounded-lg bg-[#181d36] border border-[#2b3566] text-[#818cf8] font-black uppercase tracking-wider text-[11px]">
                  Anime
                </span>

                {/* [Episodes] Capsule */}
                {maxEpisodes > 0 && (
                  <span className="px-3 py-1 rounded-lg bg-[#0e1220] border border-slate-800 text-slate-300 font-bold text-[11px]">
                    {maxEpisodes} Episodes
                  </span>
                )}

                {/* Vertical Separator */}
                <span className="text-slate-700 font-light select-none">|</span>

                {/* Release Year */}
                {releaseYear && (
                  <span className="text-slate-300 font-semibold text-xs sm:text-sm">
                    {releaseYear}
                  </span>
                )}

                {/* Genre badges */}
                {details.genres?.length > 0 && (
                  <>
                    <span className="text-slate-600 font-bold select-none">•</span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {details.genres.slice(0, 2).map((g) => {
                        const gName = typeof g === 'string' ? g : g.name
                        return (
                          <span
                            key={gName}
                            className="px-2.5 py-0.5 rounded-lg bg-[#181c2e] border border-slate-800 text-slate-300 font-semibold text-[11px]"
                          >
                            {gName}
                          </span>
                        )
                      })}
                    </div>
                  </>
                )}
              </div>

              {/* Title & Subtitle */}
              <div className="mt-3 text-center md:text-left w-full">
                <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight leading-tight">
                  {englishTitle}
                </h1>
                {japaneseRomaji && (
                  <p className="text-sm sm:text-base font-semibold text-slate-400 mt-1.5 tracking-wide">
                    {japaneseRomaji}
                  </p>
                )}
              </div>

              {/* Horizontal Divider Line */}
              <div className="w-full h-px bg-slate-850/80 my-5" />

              {/* Bottom Row: 4 MAL Stats on Left, Add to List on Right */}
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 w-full items-center md:items-start">
                {/* 4 Stats: SCORE, RANK, POPULARITY, MEMBERS */}
                <div className="grid grid-cols-2 sm:flex sm:items-center justify-center md:justify-start gap-5 sm:gap-8 md:gap-10 w-full sm:w-auto">
                  {/* 1. SCORE */}
                  <div className="flex flex-col min-w-[70px] items-center md:items-start text-center md:text-left">
                    <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 tracking-widest uppercase mb-1">
                      SCORE
                    </span>
                    <div className="flex items-center justify-center md:justify-start gap-1.5">
                      <Star className="w-4 h-4 fill-amber-400 text-amber-400 flex-shrink-0" />
                      {jikanLoading && !jikanData && displayScore === 'N/A' ? (
                        <div className="h-6 w-12 bg-slate-800 animate-pulse rounded" />
                      ) : (
                        <span className="text-lg sm:text-2xl font-black text-white">
                          {displayScore}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 2. RANK */}
                  <div className="flex flex-col min-w-[70px] items-center md:items-start text-center md:text-left">
                    <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 tracking-widest uppercase mb-1">
                      RANK
                    </span>
                    {jikanLoading && !jikanData && displayRank === 'N/A' ? (
                      <div className="h-6 w-12 bg-slate-800 animate-pulse rounded" />
                    ) : (
                      <span className="text-lg sm:text-2xl font-black text-white">
                        {displayRank}
                      </span>
                    )}
                  </div>

                  {/* 3. POPULARITY */}
                  <div className="flex flex-col min-w-[70px] items-center md:items-start text-center md:text-left">
                    <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 tracking-widest uppercase mb-1">
                      POPULARITY
                    </span>
                    {jikanLoading && !jikanData && displayPopularity === 'N/A' ? (
                      <div className="h-6 w-12 bg-slate-800 animate-pulse rounded" />
                    ) : (
                      <span className="text-lg sm:text-2xl font-black text-white">
                        {displayPopularity}
                      </span>
                    )}
                  </div>

                  {/* 4. MEMBERS */}
                  <div className="flex flex-col min-w-[70px] items-center md:items-start text-center md:text-left">
                    <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 tracking-widest uppercase mb-1">
                      MEMBERS
                    </span>
                    {jikanLoading && !jikanData && displayMembersCompact === 'N/A' ? (
                      <div className="h-6 w-14 bg-slate-800 animate-pulse rounded" />
                    ) : (
                      <span
                        className="text-lg sm:text-2xl font-black text-white"
                        title={rawMembers ? Number(rawMembers).toLocaleString() : ''}
                      >
                        {displayMembersCompact}
                      </span>
                    )}
                  </div>
                </div>

                {/* Right: + Add to List button */}
                <div className="flex items-center justify-center md:justify-start lg:justify-end flex-shrink-0 w-full sm:w-auto">
                  <button
                    onClick={() => setIsStatusModalOpen(true)}
                    className="px-6 py-3 rounded-2xl bg-[#4f46e5] hover:bg-[#4338ca] text-white font-bold text-sm sm:text-base flex items-center gap-2.5 shadow-xl shadow-indigo-600/35 transition-all hover:scale-[1.02] active:scale-[0.98] cursor-pointer"
                  >
                    {item.isExplore ? (
                      <>
                        <Plus className="w-4 h-4 stroke-[2.5]" />
                        <span>Add to List</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4 stroke-[2.5]" />
                        <span>{item.status ? (item.status === 'planned' ? 'Plan to Watch' : item.status.charAt(0).toUpperCase() + item.status.slice(1)) : 'In Watchlist'}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tab Navigator */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-6">
        <div className="flex border-b border-slate-800">
          <button
            onClick={() => setActiveAnimeTab('overview')}
            className={`py-3 px-6 text-sm font-black border-b-2 transition-all cursor-pointer ${activeAnimeTab === 'overview'
              ? 'border-violet-500 text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
          >
            Overview
          </button>
          <button
            onClick={() => setActiveAnimeTab('episodes')}
            className={`py-3 px-6 text-sm font-black border-b-2 transition-all cursor-pointer ${activeAnimeTab === 'episodes'
              ? 'border-violet-500 text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
          >
            Episodes ({maxEpisodes})
          </button>
          <button
            onClick={() => setActiveAnimeTab('details')}
            className={`py-3 px-6 text-sm font-black border-b-2 transition-all cursor-pointer ${activeAnimeTab === 'details'
              ? 'border-violet-500 text-white'
              : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
          >
            Details
          </button>
        </div>
      </div>

      {/* Content Columns */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {activeAnimeTab === 'episodes' ? (
          /* Episodes List Tab */
          <div className="bg-black border border-neutral-800 rounded-none p-4 sm:p-6 shadow-2xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-neutral-800 pb-4 gap-4">
              <div>
                <h3 className="text-lg font-extrabold text-white">Episodes Tracker</h3>
              </div>
              <div className="flex items-center gap-3.5 self-start sm:self-auto flex-wrap">
                {/* View Switcher Button Group */}
                <div className="flex bg-black border border-neutral-800 p-0.5 rounded-none">
                  <button
                    onClick={() => setEpisodeView('list')}
                    className={`p-1.5 rounded-none transition-all cursor-pointer ${episodeView === 'list'
                      ? 'bg-neutral-800 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200'
                      }`}
                    title="List View"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5">
                      <line x1="8" y1="6" x2="21" y2="6" />
                      <line x1="8" y1="12" x2="21" y2="12" />
                      <line x1="8" y1="18" x2="21" y2="18" />
                      <line x1="3" y1="6" x2="3.01" y2="6" strokeLinecap="round" />
                      <line x1="3" y1="12" x2="3.01" y2="12" strokeLinecap="round" />
                      <line x1="3" y1="18" x2="3.01" y2="18" strokeLinecap="round" />
                    </svg>
                  </button>
                  <button
                    onClick={() => setEpisodeView('grid-small')}
                    className={`p-1.5 rounded-none transition-all cursor-pointer ${episodeView === 'grid-small'
                      ? 'bg-neutral-800 text-white shadow-md'
                      : 'text-slate-400 hover:text-slate-200'
                      }`}
                    title="Grid View"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-3.5 h-3.5">
                      <rect x="3" y="3" width="4" height="4" rx="0.5" />
                      <rect x="10" y="3" width="4" height="4" rx="0.5" />
                      <rect x="17" y="3" width="4" height="4" rx="0.5" />
                      <rect x="3" y="10" width="4" height="4" rx="0.5" />
                      <rect x="10" y="10" width="4" height="4" rx="0.5" />
                      <rect x="17" y="10" width="4" height="4" rx="0.5" />
                      <rect x="3" y="17" width="4" height="4" rx="0.5" />
                      <rect x="10" y="17" width="4" height="4" rx="0.5" />
                      <rect x="17" y="17" width="4" height="4" rx="0.5" />
                    </svg>
                  </button>
                </div>

                {/* Expandable Search Button / Input */}
                {isSearchOpen || searchQuery ? (
                  <div className="relative flex items-center animate-fade-in">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      autoFocus
                      placeholder="Search episodes..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-40 sm:w-56 bg-black border border-neutral-700 focus:border-indigo-500 focus:outline-none rounded-none pl-8 pr-7 py-1.5 text-white text-xs placeholder-slate-500 transition-all shadow-lg"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('')
                        setIsSearchOpen(false)
                      }}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors cursor-pointer p-0.5"
                      title="Close search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setIsSearchOpen(true)}
                    className="p-2 rounded-none bg-black border border-neutral-800 text-slate-400 hover:text-white hover:border-neutral-700 transition-all cursor-pointer flex items-center justify-center shadow-sm"
                    title="Search episodes"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>
                )}

                {!item.isExplore && (
                  <div className="text-xs font-bold text-slate-300 bg-black border border-neutral-800 px-3.5 py-1.5 rounded-none">
                    {currentEpisodesWatched} of {maxEpisodes} watched
                  </div>
                )}
              </div>
            </div>

            {/* Episode Range Selector for Large Episode Catalogs */}
            {(() => {
              const rangeStep = 50
              const totalRanges = Math.ceil(maxEpisodes / rangeStep)
              if (totalRanges <= 1 || searchQuery.trim()) return null

              const ranges = Array.from({ length: totalRanges }).map((_, i) => {
                const start = i * rangeStep + 1
                const end = Math.min((i + 1) * rangeStep, maxEpisodes)
                return { start, end, label: `${start}–${end}` }
              })

              return (
                <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-neutral-800">
                  <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1 flex-shrink-0 mr-1">
                    <Layers className="w-3.5 h-3.5 text-indigo-400" />
                    Range:
                  </span>
                  {ranges.map((r) => {
                    const isSelected = activeRangeStart === r.start
                    return (
                      <button
                        key={r.start}
                        onClick={() => setActiveRangeStart(r.start)}
                        className={`px-3 py-1.5 rounded-none text-xs font-bold transition-all flex-shrink-0 cursor-pointer ${isSelected
                            ? 'bg-neutral-800 text-white border border-neutral-600'
                            : 'bg-black hover:bg-neutral-900 text-slate-400 hover:text-slate-200 border border-neutral-800'
                          }`}
                      >
                        {r.label}
                      </button>
                    )
                  })}
                </div>
              )
            })()}

            {(() => {
              const rangeEnd = Math.min(activeRangeStart + 49, maxEpisodes)
              const episodeNumbers = searchQuery.trim()
                ? Array.from({ length: maxEpisodes }).map((_, idx) => idx + 1)
                : Array.from({ length: rangeEnd - activeRangeStart + 1 }).map((_, idx) => activeRangeStart + idx)

              const filteredEpisodes = episodeNumbers.map((epNum) => {
                const kitsuEp = kitsuEpisodes[epNum]
                const streamingEp = details.streamingEpisodes ? findStreamingEpisode(epNum, details.streamingEpisodes) : null
                const epName = kitsuEp?.title || (streamingEp ? cleanEpisodeName(streamingEp.title, epNum) : `Episode ${epNum}`)
                const epThumbnail = kitsuEp?.thumbnail || streamingEp?.thumbnail || details.backdrop_path || details.poster_path || ''
                const epUrl = streamingEp?.url || ''
                const rawLength = kitsuEp?.length || details?.duration || (details?.episodeDuration ? details.episodeDuration : 24)
                const runtime = rawLength ? `${rawLength}m` : null

                return {
                  epNum,
                  name: epName,
                  thumbnail: epThumbnail,
                  url: epUrl,
                  runtime,
                  isWatched: epNum <= currentEpisodesWatched,
                }
              }).filter(ep => {
                if (!searchQuery.trim()) return true
                const query = searchQuery.toLowerCase().trim()

                const isNum = !isNaN(query) && parseInt(query, 10) === ep.epNum
                if (isNum) return true

                const numInText = query.match(/(?:ep(?:isode)?\s+)(\d+)/i)
                if (numInText && parseInt(numInText[1], 10) === ep.epNum) {
                  return true
                }

                return ep.name.toLowerCase().includes(query)
              })

              if (filteredEpisodes.length === 0) {
                return (
                  <div className="text-center py-10 bg-black border border-dashed border-neutral-800 rounded-none text-slate-400 text-xs font-bold">
                    No episodes found matching "{searchQuery}"
                  </div>
                )
              }

              if (episodeView === 'list') {
                return (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                    {filteredEpisodes.map((ep) => (
                      <div
                        key={ep.epNum}
                        onClick={() => handleOpenPlayer(ep.epNum)}
                        className="relative flex items-center rounded-none overflow-hidden border border-neutral-800 bg-black group cursor-pointer transition-all hover:border-neutral-600 select-none shadow-md min-h-[96px] sm:min-h-[105px]"
                      >
                        {/* Left Side Thumbnail with Fade to Black on Right Edge */}
                        <div className="relative self-stretch w-32 sm:w-40 md:w-48 flex-shrink-0 bg-black overflow-hidden">
                          {ep.thumbnail ? (
                            <img
                              src={ep.thumbnail}
                              alt={ep.name}
                              className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-full h-full bg-black flex items-center justify-center text-neutral-700">
                              <Film className="w-6 h-6 opacity-30" />
                            </div>
                          )}
                          <div className="absolute inset-y-0 right-0 w-14 sm:w-20 bg-gradient-to-r from-transparent to-black pointer-events-none" />
                        </div>

                        {/* Text Beside Picture */}
                        <div className="p-3 sm:p-4 flex-1 min-w-0 flex flex-col justify-center">
                          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                            <span className="px-2 py-0.5 rounded-none bg-[#1e1b4b] border border-indigo-900/60 text-[10px] sm:text-[11px] font-extrabold text-indigo-300 tracking-wider uppercase">
                              EP {ep.epNum}
                            </span>
                            {ep.runtime && (
                              <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                                <Clock className="w-3.5 h-3.5 text-slate-400" />
                                <span>{ep.runtime}</span>
                              </div>
                            )}
                          </div>
                          {ep.name && ep.name.trim().toLowerCase() !== `episode ${ep.epNum}`.toLowerCase() && (
                            <h4 className="text-sm sm:text-base font-extrabold text-white leading-tight truncate">
                              {ep.name}
                            </h4>
                          )}
                        </div>

                        {/* Action Checkbox */}
                        {!item.isExplore && (
                          <div className="pr-4 sm:pr-5 pl-2 flex-shrink-0">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation()
                                const newCount = ep.isWatched ? ep.epNum - 1 : ep.epNum
                                handleUpdateEpisodes(newCount)
                              }}
                              className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-md ${
                                ep.isWatched
                                  ? 'bg-[#524bf2] text-white shadow-indigo-600/35 hover:bg-[#433be5]'
                                  : 'border border-neutral-700/70 bg-black/50 hover:border-neutral-500 hover:bg-black/70 text-transparent'
                              }`}
                              title={ep.isWatched ? 'Mark Unwatched' : 'Mark Watched'}
                            >
                              <Check size={14} strokeWidth={2.5} />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )
              }

              // Default: Grid View (grid-small)
              return (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
                  {filteredEpisodes.map((ep) => (
                    <div
                      key={ep.epNum}
                      onClick={() => handleOpenPlayer(ep.epNum)}
                      className="relative aspect-[16/10] w-full rounded-none overflow-hidden border border-neutral-800 bg-black group cursor-pointer transition-all hover:border-neutral-600 select-none shadow-md"
                    >
                      {/* Thumbnail filling area with fade to black */}
                      {ep.thumbnail ? (
                        <img
                          src={ep.thumbnail}
                          alt={ep.name}
                          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 pointer-events-none"
                          loading="lazy"
                        />
                      ) : (
                        <div className="absolute inset-0 bg-black" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 via-35% to-transparent pointer-events-none" />

                      {/* Top Right Runtime Badge */}
                      {ep.runtime && (
                        <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1 bg-black/80 backdrop-blur-md px-2 py-0.5 rounded-none border border-white/10 text-[10px] sm:text-xs font-semibold text-slate-300">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>{ep.runtime}</span>
                        </div>
                      )}

                      {/* Bottom Info & Checkbox */}
                      <div className="absolute inset-x-0 bottom-0 p-3 sm:p-3.5 z-10 flex items-end justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 mb-1">
                            <span className="px-1.5 py-0.5 rounded-none bg-[#1e1b4b] border border-indigo-900/60 text-[10px] font-extrabold text-indigo-300 tracking-wider uppercase">
                              EP {ep.epNum}
                            </span>
                          </div>
                          {ep.name && ep.name.trim().toLowerCase() !== `episode ${ep.epNum}`.toLowerCase() && (
                            <h4 className="text-xs sm:text-sm font-bold text-white leading-tight truncate">
                              {ep.name}
                            </h4>
                          )}
                        </div>

                        {!item.isExplore && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              const newCount = ep.isWatched ? ep.epNum - 1 : ep.epNum
                              handleUpdateEpisodes(newCount)
                            }}
                            className={`w-6 h-6 rounded-full flex items-center justify-center transition-all flex-shrink-0 cursor-pointer shadow-md ${
                              ep.isWatched
                                ? 'bg-[#524bf2] text-white shadow-indigo-600/35 hover:bg-[#433be5]'
                                : 'border border-neutral-700/70 bg-black/50 hover:border-neutral-500 hover:bg-black/70 text-transparent'
                            }`}
                            title={ep.isWatched ? 'Mark Unwatched' : 'Mark Watched'}
                          >
                            <Check size={12} strokeWidth={2.5} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )
            })()}
          </div>
        ) : activeAnimeTab === 'details' ? (
          /* Details Tab */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fade-in">
            {/* Mobile: Top (order-1) | Large Screen: Right Column (lg:col-span-8 lg:order-2) */}
            <div className="order-1 lg:order-2 lg:col-span-8 flex flex-col gap-6">
              {/* Synopsis Box */}
              <div className="bg-[#0a0a0a] border border-slate-800/80 rounded-2xl p-5 sm:p-6 shadow-2xl">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
                  <span>Synopsis</span>
                </h3>
                <div className="text-slate-300 text-sm sm:text-base leading-relaxed whitespace-pre-line space-y-4">
                  {details.overview || jikanData?.synopsis || 'No synopsis available.'}
                </div>
              </div>
            </div>

            {/* Mobile: Below Synopsis (order-2) | Large Screen: Left Column (lg:col-span-4 lg:order-1) */}
            <div className="order-2 lg:order-1 lg:col-span-4 flex flex-col gap-6">
              {/* Anime details Box */}
              <div className="bg-[#0a0a0a] border border-slate-800/80 rounded-2xl p-5 shadow-2xl">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
                  Anime details
                </h3>
                <div className="flex flex-col text-xs gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-medium">Release Year</span>
                    <span className="text-white font-bold">{details.release_date?.split('-')[0] || 'N/A'}</span>
                  </div>
                  {details.status && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">Status</span>
                      <span className="text-white font-bold capitalize">{details.status.replace(/_/g, ' ').toLowerCase()}</span>
                    </div>
                  )}
                  {details.format && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">Format</span>
                      <span className="text-white font-bold uppercase">{details.format}</span>
                    </div>
                  )}
                  {details.episodes && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">Total Episodes</span>
                      <span className="text-white font-bold">{details.episodes}</span>
                    </div>
                  )}
                  {details.duration && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">Duration</span>
                      <span className="text-white font-bold">{details.duration} mins</span>
                    </div>
                  )}
                  {details.season && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">Season</span>
                      <span className="text-white font-bold capitalize">{details.season.toLowerCase()} {details.seasonYear || ''}</span>
                    </div>
                  )}
                  {details.popularity > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">Popularity Score</span>
                      <span className="text-white font-bold">{details.popularity.toLocaleString()}</span>
                    </div>
                  )}
                  {details.studios?.nodes && details.studios.nodes.length > 0 && (
                    <div className="flex items-start justify-between gap-4">
                      <span className="text-slate-400 font-medium mt-0.5">Studio</span>
                      <div className="flex flex-col items-end gap-1 max-w-[160px]">
                        {details.studios.nodes.map(studio => (
                          <span key={studio.id} className="text-violet-400 font-bold text-right leading-tight">
                            {studio.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* PICTURES Button */}
              <button
                onClick={() => {
                  setImageModalType('posters')
                  setShowImageModal(true)
                }}
                className="w-full bg-[#0a0a0a] border border-slate-800/80 hover:border-violet-500/50 hover:bg-[#101424] py-3.5 px-4 rounded-2xl flex items-center justify-center gap-2.5 text-xs font-bold text-slate-200 hover:text-white transition-all shadow-md cursor-pointer group"
              >
                <Film className="w-4 h-4 text-violet-400 group-hover:scale-110 transition-transform" />
                <span>Pictures</span>
                {((details?.images?.posters?.length || 1) + (details?.images?.backdrops?.length || (details.backdrop_path ? 1 : 0)) > 0) && (
                  <span className="text-[10px] bg-violet-500/20 text-violet-300 border border-violet-500/30 px-2 py-0.5 rounded-full font-extrabold ml-1">
                    {(details?.images?.posters?.length || 1) + (details?.images?.backdrops?.length || (details.backdrop_path ? 1 : 0))}
                  </span>
                )}
              </button>
            </div>
          </div>
        ) : (
          /* Overview Tab */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Sidebar details */}
            <div className="lg:col-span-4 flex flex-col gap-6">

              {/* EXTERNAL LINKS Box */}
              <div className="bg-[#0a0a0a] border border-slate-800 rounded-2xl p-5 shadow-2xl">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
                  EXTERNAL LINKS
                </h3>
                <div className="flex flex-wrap gap-2">
                  {externalLinksData.filter(link => link.show).map((link) => {
                    const isYouTube = link.id === 'youtube'
                    if (isYouTube) {
                      return (
                        <button
                          key={link.id}
                          type="button"
                          onClick={() => {
                            if (trailerKey) {
                              setIsTrailerOpen(true)
                            } else {
                              window.open(link.url, '_blank', 'noopener,noreferrer')
                            }
                          }}
                          className={`flex items-center gap-2 bg-[#101424] hover:bg-[#181e36] border text-slate-200 px-3 py-2 rounded-xl text-xs font-bold transition-all shadow-sm group cursor-pointer ${link.borderClass}`}
                        >
                          {link.badge}
                          <span>{link.label}</span>
                        </button>
                      )
                    }
                    return (
                      <a
                        key={link.id}
                        href={link.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`flex items-center gap-2 bg-[#101424] hover:bg-[#181e36] border text-slate-200 px-3 py-2 rounded-xl text-xs font-bold transition-all shadow-sm group cursor-pointer ${link.borderClass}`}
                      >
                        {link.badge}
                        <span>{link.label}</span>
                      </a>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Main info panel */}
            <div className="lg:col-span-8 flex flex-col gap-6">
              {/* Episodes status panel (tracker box) */}
              {!item.isExplore && (
                <div className="bg-[#0a0a0a] border border-slate-800 rounded-2xl p-5 shadow-2xl space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                    <div className="flex items-center gap-2">
                      <Tv className="w-5 h-5 text-violet-400" />
                      <h3 className="text-sm font-extrabold text-white">Watch Progress</h3>
                    </div>
                    <span className="inline-flex items-center gap-1 bg-emerald-500/15 border border-emerald-500/30 text-emerald-350 font-extrabold px-3 py-1 text-xs rounded-xl">
                      {currentEpisodesWatched} of {maxEpisodes} episodes watched
                    </span>
                  </div>

                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-xs font-bold text-slate-400">
                      <span>Overall Progress</span>
                      <span>{Math.round((currentEpisodesWatched / maxEpisodes) * 100)}%</span>
                    </div>
                    <div className="w-full bg-[#101424] rounded-full h-2 overflow-hidden border border-slate-850">
                      <div
                        className="bg-gradient-to-r from-violet-500 to-indigo-400 h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.round((currentEpisodesWatched / maxEpisodes) * 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Characters cast */}
              <CastCarousel cast={details.credits?.cast} />

              {/* Recommendations */}
              {details.recommendations && details.recommendations.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-lg font-bold text-white">Recommended Anime</h3>
                  <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-none" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                    {details.recommendations.map(rec => {
                      const recTitle = getTitleString(rec.title || rec.name)
                      const existing = items.find(i => 
                        i.type === 'anime' && (
                          i.id === rec.id ||
                          i.tmdb_id === rec.id ||
                          (i.mal_id && rec.mal_id && i.mal_id.toString() === rec.mal_id.toString()) ||
                          areTitlesMatching(i.title || i.name, recTitle)
                        )
                      )

                      return (
                        <div
                          key={rec.id}
                          onClick={() => {
                            if (existing) {
                              navigate(`/media/${existing.id}`)
                            } else {
                              navigate(`/explore/anime/${rec.id}`)
                            }
                          }}
                          className="flex-shrink-0 w-28 bg-[#0f1422] border border-slate-800 hover:border-slate-700/80 rounded-none overflow-hidden shadow-lg group cursor-pointer transition-all hover:-translate-y-0.5 relative"
                        >
                          <div className="aspect-[2/3] w-full bg-slate-950 relative overflow-hidden">
                            {rec.poster_path ? (
                              <img 
                                src={rec.poster_path} 
                                alt={recTitle} 
                                className="w-full h-full object-cover" 
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                onError={(e) => { e.currentTarget.style.display = 'none' }}
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-slate-655 bg-slate-900 text-xs font-bold">
                                No Pic
                              </div>
                            )}
                            {existing && (
                              <div className="absolute inset-x-0 bottom-0 bg-emerald-950/90 border-t border-emerald-500/30 text-emerald-300 text-[9px] font-bold py-0.5 px-1 flex items-center justify-center gap-1 backdrop-blur-md">
                                <Check className="w-2.5 h-2.5 text-emerald-400" />
                                <span>{existing.status === 'completed' ? 'Watched' : existing.status === 'watching' ? 'Watching' : 'In Library'}</span>
                              </div>
                            )}
                          </div>
                          <div className="p-2">
                            <h4 className="text-[10px] font-bold text-slate-200 truncate">{recTitle}</h4>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Relations */}
              {details.similar && details.similar.length > 0 && (
                <div className="space-y-4">
                  <h3 className="text-lg font-bold text-white">Relations & Similar Anime</h3>
                  <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-none" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
                    {details.similar.map(rel => {
                      const relTitle = getTitleString(rel.title || rel.name)
                      const existing = items.find(i => 
                        i.type === 'anime' && (
                          i.id === rel.id ||
                          i.tmdb_id === rel.id ||
                          (i.mal_id && rel.mal_id && i.mal_id.toString() === rel.mal_id.toString()) ||
                          areTitlesMatching(i.title || i.name, relTitle)
                        )
                      )

                      return (
                        <div
                          key={rel.id}
                          onClick={() => {
                            if (existing) {
                              navigate(`/media/${existing.id}`)
                            } else {
                              navigate(`/explore/anime/${rel.id}`)
                            }
                          }}
                          className="flex-shrink-0 w-28 bg-[#0f1422] border border-slate-800 hover:border-slate-700/80 rounded-none overflow-hidden shadow-lg group cursor-pointer transition-all hover:-translate-y-0.5 relative"
                        >
                          <div className="aspect-[2/3] w-full bg-slate-950 relative overflow-hidden">
                            {rel.poster_path ? (
                              <img 
                                src={rel.poster_path} 
                                alt={relTitle} 
                                className="w-full h-full object-cover" 
                                loading="lazy"
                                referrerPolicy="no-referrer"
                                onError={(e) => { e.currentTarget.style.display = 'none' }}
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-slate-655 bg-slate-900 text-xs font-bold">
                                No Pic
                              </div>
                            )}
                            {existing && (
                              <div className="absolute inset-x-0 bottom-0 bg-emerald-950/90 border-t border-emerald-500/30 text-emerald-300 text-[9px] font-bold py-0.5 px-1 flex items-center justify-center gap-1 backdrop-blur-md">
                                <Check className="w-2.5 h-2.5 text-emerald-400" />
                                <span>{existing.status === 'completed' ? 'Watched' : existing.status === 'watching' ? 'Watching' : 'In Library'}</span>
                              </div>
                            )}
                          </div>
                          <div className="p-2">
                            <h4 className="text-[10px] font-bold text-slate-200 truncate">{relTitle}</h4>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Status Log dialog modal */}
      {isStatusModalOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-[#0f1424] border border-slate-800 p-6 rounded-2xl max-w-sm w-full space-y-4 shadow-2xl relative">
            <button
              onClick={() => setIsStatusModalOpen(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
            </button>

            <h3 className="font-extrabold text-white text-base border-b border-slate-800 pb-3 flex items-center gap-2">
              <Bookmark className="w-5 h-5 text-violet-400" />
              Log Watchlist Status
            </h3>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase">Status</label>
                <select
                  value={addStatus}
                  onChange={(e) => setAddStatus(e.target.value)}
                  className="w-full bg-[#101424] border border-slate-800 text-slate-200 text-xs rounded-xl p-2.5 outline-none focus:border-violet-500 font-bold"
                >
                  <option value="watching">Watching</option>
                  <option value="completed">Completed</option>
                  <option value="planned">Plan to Watch</option>
                  <option value="dropped">Dropped</option>
                  <option value="onhold">On Hold</option>
                </select>
              </div>

              {addStatus !== 'planned' && (
                <div>
                  <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase">Rating ({addRating}/10)</label>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={addRating}
                    onChange={(e) => setAddRating(parseInt(e.target.value))}
                    className="w-full h-1 bg-slate-850 rounded-lg appearance-none cursor-pointer accent-violet-500"
                  />
                  <div className="flex justify-between text-[10px] text-slate-500 font-bold mt-1">
                    <span>1 (Terrible)</span>
                    <span>10 (Masterpiece)</span>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-1.5 uppercase">Notes / Review</label>
                <textarea
                  value={addReview}
                  onChange={(e) => setAddReview(e.target.value)}
                  placeholder="Any personal thoughts on this show..."
                  className="w-full h-20 bg-[#101424] border border-slate-800 text-slate-200 text-xs rounded-xl p-2.5 outline-none focus:border-violet-500 resize-none font-medium placeholder-slate-650"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                onClick={() => setIsStatusModalOpen(false)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-350 rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleAddConfirm}
                className="px-4 py-2 bg-violet-650 hover:bg-violet-500 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                Confirm
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Trailer Modal Overlay */}
      {isTrailerOpen && details.videos?.results?.[0] && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-sm animate-fade-in p-4 sm:p-8">
          <div className="relative w-full max-w-6xl aspect-video bg-black rounded-2xl overflow-hidden shadow-2xl border border-slate-800">
            <button
              onClick={() => setIsTrailerOpen(false)}
              className="absolute top-4 left-4 sm:top-6 sm:left-6 z-10 flex items-center gap-2 bg-black/50 hover:bg-white/20 text-white px-4 py-2 rounded-full font-bold transition-colors cursor-pointer backdrop-blur-md border border-slate-800 shadow-lg"
            >
              <ArrowLeft className="w-4 h-4" />
              Back to Details
            </button>
            <iframe
              className="w-full h-full"
              src={`https://www.youtube.com/embed/${details.videos.results[0].key}?autoplay=1`}
              title="Trailer"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        </div>
      )}

      {/* Modal for viewing all posters/banners */}
      {showImageModal && (
        <div className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl p-6 max-w-4xl w-full max-h-[85vh] flex flex-col shadow-2xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-4">
              {/* Tab switcher */}
              <div className="flex items-center gap-1 bg-slate-800/60 rounded-xl p-1">
                <button
                  onClick={() => setImageModalType('posters')}
                  className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all cursor-pointer ${
                    imageModalType === 'posters'
                      ? 'bg-violet-600 text-white shadow-md shadow-violet-600/30'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Cover
                </button>
                {(details.backdrop_path || details.images?.backdrops?.length > 0) && (
                  <button
                    onClick={() => setImageModalType('backdrops')}
                    className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all cursor-pointer ${
                      imageModalType === 'backdrops'
                        ? 'bg-violet-600 text-white shadow-md shadow-violet-600/30'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Banner
                  </button>
                )}
              </div>
              <button
                onClick={() => setShowImageModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Images grid */}
            <div className="overflow-y-auto pr-2 flex-1 scrollbar-thin scrollbar-thumb-slate-800">
              {imageModalType === 'posters' ? (
                <div className="flex justify-center p-4">
                  <div className="relative group max-w-sm rounded-none overflow-hidden border border-slate-800 shadow-xl bg-slate-950">
                    <img
                      src={details.poster_path || details.images?.posters?.[0]?.file_path}
                      alt="Anime Cover Poster"
                      className="w-full h-auto object-cover"
                    />
                    <div className="absolute inset-0 bg-slate-950/70 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center gap-3 backdrop-blur-xs">
                      <a
                        href={details.poster_path || details.images?.posters?.[0]?.file_path}
                        target="_blank"
                        rel="noreferrer"
                        className="bg-violet-600 hover:bg-violet-500 text-white p-3 rounded-full shadow-lg transition-transform hover:scale-110 flex items-center gap-2 text-xs font-bold"
                      >
                        <Download className="w-4 h-4" />
                        <span>View Original</span>
                      </a>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex justify-center p-4">
                  <div className="relative group w-full rounded-2xl overflow-hidden border border-slate-800 shadow-xl bg-slate-950">
                    <img
                      src={details.backdrop_path || details.images?.backdrops?.[0]?.file_path}
                      alt="Anime Banner"
                      className="w-full h-auto object-cover"
                    />
                    <div className="absolute inset-0 bg-slate-950/70 opacity-0 group-hover:opacity-100 transition-all flex items-center justify-center gap-3 backdrop-blur-xs">
                      <a
                        href={details.backdrop_path || details.images?.backdrops?.[0]?.file_path}
                        target="_blank"
                        rel="noreferrer"
                        className="bg-violet-600 hover:bg-violet-500 text-white p-3 rounded-full shadow-lg transition-transform hover:scale-110 flex items-center gap-2 text-xs font-bold"
                      >
                        <Download className="w-4 h-4" />
                        <span>View Original</span>
                      </a>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

// Trash icon helper
function Trash2Icon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" className="w-4 h-4">
      <path strokeLinecap="round" strokeLinejoin="round" d="m14.74 9-.346 9m-4.788 0L9 9m12 6c0 1.104-.896 2-2 2H5c-1.104 0-2-.896-2-2V7H21v8ZM9.75 5.25h4.5m-4.5 0a.75.75 0 0 1 .75-.75h3a.75.75 0 0 1 .75.75m-4.5 0H9m5.25 0h.75" />
    </svg>
  )
}
