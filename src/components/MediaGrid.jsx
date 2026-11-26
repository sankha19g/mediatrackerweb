import { useState, useEffect, useMemo, useRef } from 'react'
import { Calendar, Trash2, Filter, ArrowUpDown, Film, Tv, Gamepad, Check, X, ListChecks, Sparkles, RefreshCw, Zap, Globe, MapPin, Bookmark, List, LayoutGrid, Plus, Minus, Edit3 } from 'lucide-react'
import { getPosterUrl, fetchTMDB, isTMDBConfigured } from '../lib/tmdb'
import { fetchAnilistAnimeDetails, normalizeAnimeSearchQuery } from '../lib/anilist'
import { fastMalSync } from '../lib/myanimelist'
import CustomLists from './CustomLists'
import MalSyncModal from './MalSyncModal'
import { isFirebaseConfigured, loadFirebaseLists, updateFirebaseListItems } from '../lib/firebase'

export const isAnimeItem = (item) => {
  if (!item) return false
  if (item.type === 'anime') return true
  const idStr = (item.tmdb_id || item.id || '').toString()
  return idStr.startsWith('anilist_') || idStr.startsWith('mal_')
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

export const itemMatchesSearchQuery = (item, searchQuery) => {
  if (!searchQuery || !searchQuery.trim()) return true
  if (!item) return false

  const rawQ = searchQuery.toLowerCase().trim()
  const qClean = rawQ.replace(/[^a-z0-9]/g, '')
  const qNorm = normalizeAnimeSearchQuery(rawQ)
  const qNormClean = qNorm ? qNorm.replace(/[^a-z0-9]/g, '') : ''

  const candidates = []

  const addCandidate = (val) => {
    if (!val) return
    if (typeof val === 'string' && val.trim()) {
      candidates.push(val.trim())
    } else if (typeof val === 'object') {
      if (val.english) candidates.push(val.english.trim())
      if (val.romaji) candidates.push(val.romaji.trim())
      if (val.native) candidates.push(val.native.trim())
      if (val.userPreferred) candidates.push(val.userPreferred.trim())
    }
  }

  addCandidate(item.title)
  addCandidate(item.name)
  addCandidate(item.title_english)
  addCandidate(item.title_romaji)
  addCandidate(item.title_japanese)
  addCandidate(item.title_native)
  addCandidate(item.anime_title)
  addCandidate(item.anime_title_eng)
  if (Array.isArray(item.synonyms)) {
    item.synonyms.forEach(addCandidate)
  }

  // If grouped show, also check each season's titles
  if (Array.isArray(item._allSeasons)) {
    item._allSeasons.forEach(s => {
      addCandidate(s.title)
      addCandidate(s.name)
      addCandidate(s.title_english)
      addCandidate(s.title_romaji)
      addCandidate(s.title_japanese)
      addCandidate(s.title_native)
      addCandidate(s.anime_title)
      addCandidate(s.anime_title_eng)
    })
  }

  for (const c of candidates) {
    const cStr = c.toLowerCase()
    // Substring match
    if (cStr.includes(rawQ)) return true
    if (qNorm && cStr.includes(qNorm)) return true

    // Alphanumeric clean match (e.g. "bokunohero" matches "boku no hero")
    const cClean = cStr.replace(/[^a-z0-9]/g, '')
    if (qClean && cClean.includes(qClean)) return true
    if (qNormClean && cClean.includes(qNormClean)) return true
  }

  return false
}

export const getAnimeMalEditUrl = (item) => {
  if (!item) return 'https://myanimelist.net'
  let malId = item.mal_id
  if (!malId && item.tmdb_id?.toString().startsWith('mal_')) {
    malId = item.tmdb_id.toString().replace('mal_', '')
  }
  if (!malId && item.id?.toString().startsWith('mal_')) {
    malId = item.id.toString().replace('mal_', '')
  }
  if (malId) {
    return `https://myanimelist.net/ownlist/anime/${malId}/edit`
  }
  const title = getItemTitle(item)
  return `https://myanimelist.net/anime.php?q=${encodeURIComponent(title)}`
}

const LANGUAGE_NAMES = {
  'en': 'English',
  'hi': 'Hindi',
  'ta': 'Tamil',
  'te': 'Telugu',
  'ml': 'Malayalam',
  'kn': 'Kannada',
  'mr': 'Marathi',
  'bn': 'Bengali',
  'pa': 'Punjabi',
  'gu': 'Gujarati',
  'ur': 'Urdu',
  'or': 'Odia',
  'as': 'Assamese',
  'bho': 'Bhojpuri',
  'ja': 'Japanese',
  'ko': 'Korean',
  'es': 'Spanish',
  'fr': 'French',
  'it': 'Italian',
  'de': 'German',
  'zh': 'Chinese',
  'cn': 'Chinese',
  'ru': 'Russian',
  'pt': 'Portuguese',
  'nl': 'Dutch',
  'sv': 'Swedish',
  'no': 'Norwegian',
  'da': 'Danish',
  'fi': 'Finnish',
  'pl': 'Polish',
  'tr': 'Turkish',
  'th': 'Thai',
  'vi': 'Vietnamese',
  'ar': 'Arabic',
  'fa': 'Persian',
  'el': 'Greek',
  'he': 'Hebrew',
  'id': 'Indonesian',
  'ms': 'Malay',
  'tl': 'Tagalog',
  'uk': 'Ukrainian',
  'hu': 'Hungarian',
  'cs': 'Czech',
  'ro': 'Romanian'
}

const COUNTRY_MAP = {
  'US': 'United States',
  'GB': 'United Kingdom',
  'JP': 'Japan',
  'KR': 'South Korea',
  'FR': 'France',
  'IT': 'Italy',
  'ES': 'Spain',
  'DE': 'Germany',
  'IN': 'India',
  'CN': 'China',
  'HK': 'Hong Kong',
  'TW': 'Taiwan',
  'CA': 'Canada',
  'AU': 'Australia',
  'NZ': 'New Zealand',
  'BR': 'Brazil',
  'MX': 'Mexico',
  'DK': 'Denmark',
  'SE': 'Sweden',
  'NO': 'Norway',
  'FI': 'Finland',
  'NL': 'Netherlands',
  'PL': 'Poland',
  'RU': 'Russia',
  'TH': 'Thailand',
  'TR': 'Turkey',
}

const LANG_TO_COUNTRY = {
  'en': 'United States',
  'ja': 'Japan',
  'ko': 'South Korea',
  'fr': 'France',
  'it': 'Italy',
  'es': 'Spain',
  'de': 'Germany',
  'hi': 'India',
  'zh': 'China',
  'cn': 'China',
  'ru': 'Russia',
  'pt': 'Brazil',
  'th': 'Thailand',
}

export default function MediaGrid({ 
  items, 
  typeFilter, 
  onUpdateItem, 
  onRemoveItem, 
  onItemClick, 
  onAddItem, 
  onAddItems, 
  user,
  searchQuery: propSearchQuery,
  setSearchQuery: propSetSearchQuery,
  isSelectMode: propIsSelectMode,
  setIsSelectMode: propSetIsSelectMode,
  showFilterDropdown: propShowFilterDropdown,
  setShowFilterDropdown: propSetShowFilterDropdown
}) {
  const [statusFilter, setStatusFilter] = useState(() => {
    return localStorage.getItem('cinelog_status_filter') || 'all'
  })
  const [watchingViewMode, setWatchingViewMode] = useState(() => {
    return localStorage.getItem('cinelog_watching_view_mode') || 'list'
  })
  const [episodeDetailsCache, setEpisodeDetailsCache] = useState({})
  const fetchedEpisodeKeysRef = useRef(new Set())
  const [localSearchQuery, setLocalSearchQuery] = useState('')
  const searchQuery = propSearchQuery !== undefined ? propSearchQuery : localSearchQuery
  const setSearchQuery = propSetSearchQuery !== undefined ? propSetSearchQuery : setLocalSearchQuery

  const [sortBy, setSortBy] = useState('newest_added') // 'newest_added', 'release_date'
  const [listsSubTab, setListsSubTab] = useState('movie_tv') // 'movie_tv', 'actors'
  
  const [localShowFilterDropdown, setLocalShowFilterDropdown] = useState(false)
  const showFilterDropdown = propShowFilterDropdown !== undefined ? propShowFilterDropdown : localShowFilterDropdown
  const setShowFilterDropdown = propSetShowFilterDropdown !== undefined ? propSetShowFilterDropdown : setLocalShowFilterDropdown
  const [yearFilter, setYearFilter] = useState('all')
  const [languageFilter, setLanguageFilter] = useState('all')
  const [countryFilter, setCountryFilter] = useState('all')
  const [hideIndian, setHideIndian] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)

  const [activeListId, setActiveListId] = useState(null)
  const [isMalSyncOpen, setIsMalSyncOpen] = useState(false)
  const [isRefreshMenuOpen, setIsRefreshMenuOpen] = useState(false)
  const [isFastSyncing, setIsFastSyncing] = useState(false)
  const refreshMenuRef = useRef(null)

  // Handle click outside refresh dropdown menu
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (refreshMenuRef.current && !refreshMenuRef.current.contains(e.target)) {
        setIsRefreshMenuOpen(false)
      }
    }
    if (isRefreshMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [isRefreshMenuOpen])

  // Fast Refresh handler (smart delta diffing in background, silent)
  const handleTriggerFastRefresh = async () => {
    setIsRefreshMenuOpen(false)
    const malUser = localStorage.getItem('cinelog_mal_username')
    if (!malUser) {
      alert('Please configure your MyAnimeList username in Settings > Account Sync before syncing.')
      return
    }

    if (isFastSyncing) return
    setIsFastSyncing(true)

    try {
      const changed = await fastMalSync(malUser, items)
      if (changed && changed.length > 0) {
        await onAddItems(changed, { silent: true })
      }
    } catch (err) {
      console.warn('Fast refresh error:', err)
    } finally {
      setIsFastSyncing(false)
    }
  }

  // Silent background auto-sync when entering or switching to the Anime tab
  useEffect(() => {
    if (typeFilter !== 'anime') return
    const malUser = localStorage.getItem('cinelog_mal_username')
    if (!malUser) return
    if (!items || items.length === 0) return

    const lastAnimeSync = sessionStorage.getItem('cinelog_last_anime_tab_sync')
    const now = Date.now()
    if (lastAnimeSync && now - Number(lastAnimeSync) < 3 * 60 * 1000) {
      return
    }

    let isMounted = true
    const runAnimeTabSync = async () => {
      try {
        sessionStorage.setItem('cinelog_last_anime_tab_sync', now.toString())
        const changed = await fastMalSync(malUser, items, () => {}, { updateOnly: true })
        if (isMounted && changed && changed.length > 0) {
          await onAddItems(changed, { silent: true })
        }
      } catch (err) {
        console.warn('Anime tab background sync error:', err)
      }
    }

    const timer = setTimeout(runAnimeTabSync, 1000)
    return () => {
      isMounted = false
      clearTimeout(timer)
    }
  }, [typeFilter, items?.length])

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    setYearFilter('all')
    setLanguageFilter('all')
    setCountryFilter('all')
    setHideIndian(false)
    setCurrentPage(1)
    setActiveListId(null)
    setListsSubTab('movie_tv')
    if (typeFilter === 'anime') {
      const validAnimeStatuses = ['all', 'watching', 'completed', 'onhold', 'dropped', 'planned']
      if (!validAnimeStatuses.includes(statusFilter)) {
        setStatusFilter('all')
      }
    }
  }, [typeFilter])

  useEffect(() => {
    setCurrentPage(1)
  }, [statusFilter, searchQuery, sortBy, yearFilter, languageFilter, countryFilter, hideIndian])

  useEffect(() => {
    localStorage.setItem('cinelog_status_filter', statusFilter)
    if (statusFilter !== 'lists') {
      setActiveListId(null)
    }
  }, [statusFilter])
  /* eslint-enable react-hooks/set-state-in-effect */

  // Auto-fill missing original_language and country for existing items with tmdb_id
  useEffect(() => {
    const itemsToHeal = items.filter(item =>
      item.tmdb_id &&
      /^\d+$/.test(item.tmdb_id.toString()) &&
      !isAnimeItem(item) &&
      item.type !== 'anime' &&
      (
        !item.original_language || item.original_language === '' ||
        !item.country || item.country === ''
      )
    )
    if (itemsToHeal.length === 0 || !isTMDBConfigured()) return

    let isMounted = true
    const healMetadata = async () => {
      const batch = itemsToHeal.slice(0, 15)
      for (const item of batch) {
        if (!isMounted) break
        try {
          const endpoint = item.type === 'movie' ? `/movie/${item.tmdb_id}` : `/tv/${item.tmdb_id}`
          const details = await fetchTMDB(endpoint)
          if (details && isMounted) {
            const updates = {}

            // Resolve language if missing
            if (!item.original_language || item.original_language === '') {
              if (details.original_language) {
                updates.original_language = details.original_language
              }
            }

            // Resolve country if missing
            if (!item.country || item.country === '') {
              let resolvedCountry = 'Unknown'
              if (details.origin_country && Array.isArray(details.origin_country) && details.origin_country.length > 0) {
                const code = details.origin_country[0].toUpperCase()
                resolvedCountry = COUNTRY_MAP[code] || code
              } else if (details.production_countries && Array.isArray(details.production_countries) && details.production_countries.length > 0) {
                const code = details.production_countries[0].iso_3166_1.toUpperCase()
                resolvedCountry = COUNTRY_MAP[code] || code
              } else if (details.original_language || item.original_language) {
                const lang = (details.original_language || item.original_language).toLowerCase()
                resolvedCountry = LANG_TO_COUNTRY[lang] || 'Unknown'
              }
              updates.country = resolvedCountry
            }

            if (Object.keys(updates).length > 0) {
              onUpdateItem(item.id, updates)
            }
          }
        } catch {
          // Ignore individual fetch errors
        }
      }
    }
    healMetadata()
    return () => { isMounted = false }
  }, [items, onUpdateItem])

  const [localIsSelectMode, setLocalIsSelectMode] = useState(false)
  const isSelectMode = propIsSelectMode !== undefined ? propIsSelectMode : localIsSelectMode
  const setIsSelectMode = propSetIsSelectMode !== undefined ? propSetIsSelectMode : setLocalIsSelectMode
  const [selectedIds, setSelectedIds] = useState([])
  const [lists, setLists] = useState([])
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncProgress, setSyncProgress] = useState(0)

  const isCloud = isFirebaseConfigured() && user

  // Load custom lists for multi-select custom list operations
  useEffect(() => {
    const fetchLists = async () => {
      try {
        if (isCloud) {
          const cloudLists = await loadFirebaseLists(user.uid, typeFilter)
          setLists(cloudLists)
        } else {
          const localListsRaw = localStorage.getItem('local_custom_lists')
          if (localListsRaw) {
            const parsed = JSON.parse(localListsRaw)
            const filtered = parsed.filter(list => list.type === typeFilter)
            setLists(filtered)
          } else {
            setLists([])
          }
        }
      } catch (err) {
        console.error('Failed to load lists in MediaGrid:', err)
      }
    }
    fetchLists()
  }, [typeFilter, user, isCloud])


  const isItemOfCurrentType = (item) => {
    if (!item) return false
    if (typeFilter === 'anime') return isAnimeItem(item)
    if (typeFilter === 'tv') return item.type === 'tv' && !isAnimeItem(item)
    if (typeFilter === 'movie') return item.type === 'movie' && !isAnimeItem(item)
    if (typeFilter === 'game') return item.type === 'game'
    return item.type === typeFilter
  }

  // Get all unique release years from items of the active type
  const availableYears = Array.from(new Set(
    items
      .filter(isItemOfCurrentType)
      .map(item => item.release_year)
      .filter(Boolean)
  )).sort((a, b) => parseInt(b) - parseInt(a))

  // Get all unique original languages from items of active type + popular defaults
  const availableLanguagesMap = new Map()
  const COMMON_LANG_CODES = ['en', 'hi', 'ta', 'te', 'ml', 'kn', 'mr', 'bn', 'ja', 'ko', 'es', 'fr', 'de']

  items
    .filter(isItemOfCurrentType)
    .forEach(item => {
      const code = (item.original_language || '').toLowerCase().trim()
      if (code && !availableLanguagesMap.has(code)) {
        availableLanguagesMap.set(code, {
          code,
          name: LANGUAGE_NAMES[code] || code.toUpperCase()
        })
      }
    })

  COMMON_LANG_CODES.forEach(code => {
    if (!availableLanguagesMap.has(code)) {
      availableLanguagesMap.set(code, {
        code,
        name: LANGUAGE_NAMES[code] || code.toUpperCase()
      })
    }
  })

  const availableLanguages = Array.from(availableLanguagesMap.values())
    .sort((a, b) => a.name.localeCompare(b.name))

  const normalizeCountryName = (c) => {
    if (!c) return ''
    const clean = c.trim().toLowerCase()
    if (clean === 'us' || clean === 'usa' || clean === 'united states') return 'United States'
    if (clean === 'gb' || clean === 'uk' || clean === 'united kingdom') return 'United Kingdom'
    if (clean === 'kr' || clean === 'south korea') return 'South Korea'
    if (clean === 'jp' || clean === 'japan') return 'Japan'
    if (clean === 'fr' || clean === 'france') return 'France'
    if (clean === 'in' || clean === 'india') return 'India'
    if (clean === 'cn' || clean === 'china') return 'China'
    return c.trim().split(' ').map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ')
  }

  const matchCountry = (itemCountry, targetFilter) => {
    if (targetFilter === 'all') return true
    if (!itemCountry) return false
    return normalizeCountryName(itemCountry) === normalizeCountryName(targetFilter)
  }

  const availableCountries = Array.from(new Set(
    items
      .filter(isItemOfCurrentType)
      .map(item => normalizeCountryName(item.country))
      .filter(Boolean)
  )).sort((a, b) => a.localeCompare(b))

  // ── TV Show grouping helper ──────────────────────────────────────────────
  // Collapses all per-season items for a show into one representative card.
  const groupTVShows = (tvItems) => {
    const map = new Map()
    for (const s of tvItems) {
      const key = s.tmdb_id || s.id || `show_${Math.random()}`
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(s)
    }
    return Array.from(map.values()).map(seasons => {
      const sorted = [...seasons].sort((a, b) => (a.season_number || 1) - (b.season_number || 1))

      const getItemTimestamp = (s) => {
        if (!s) return 0
        const dateVal = s.updated_at || s._sortDate || s.watched_at || s.created_at || 0
        const t = new Date(dateVal).getTime()
        return isNaN(t) ? 0 : t
      }

      const rep = sorted.reduce((a, b) =>
        getItemTimestamp(b) > getItemTimestamp(a) ? b : a
        , sorted[0]) || {}

      const resolvedTitle = getItemTitle(rep)

      const latestUpdateMs = sorted.reduce((max, s) => {
        const t = getItemTimestamp(s)
        return t > max ? t : max
      }, 0)
      const latestUpdateDate = latestUpdateMs > 0 ? new Date(latestUpdateMs).toISOString() : (rep.updated_at || rep.watched_at || rep.created_at)

      const completedSeasons = sorted.filter(s => s.status === 'completed')
      const watchingSeasons = sorted.filter(s => s.status === 'watching' || s.status === 'pending')
      const totalSeasons = sorted.length
      const activeSeason = (watchingSeasons.length > 0
        ? watchingSeasons.reduce((a, b) => getItemTimestamp(b) > getItemTimestamp(a) ? b : a, watchingSeasons[0])
        : null) || sorted.find(s => s.status !== 'completed') || sorted[sorted.length - 1]

      const getEpProgress = (s) => {
        if (!s || !s.season_progress) return 0
        if (typeof s.season_progress === 'number') return s.season_progress
        const num = s.season_number || 1
        return s.season_progress[num] !== undefined ? Number(s.season_progress[num]) : (Object.values(s.season_progress)[0] || 0)
      }

      const rawEpProgress = getEpProgress(activeSeason)
      const activeEpisodeProgress = (activeSeason?.status === 'watching' && rawEpProgress === 0) ? 1 : rawEpProgress
      const pct = totalSeasons > 0 ? Math.round((completedSeasons.length / totalSeasons) * 100) : 0

      let showStatus = rep.status || 'planned'
      if (rep.status === 'dropped') {
        showStatus = 'dropped'
      } else if (rep.status === 'onhold' || rep.status === 'paused') {
        showStatus = 'onhold'
      } else if (completedSeasons.length === totalSeasons && totalSeasons > 0 && rep.status === 'completed') {
        showStatus = 'completed'
      } else if (activeSeason && activeSeason.status === 'watching') {
        showStatus = 'watching'
      } else if (activeSeason && activeSeason.status === 'completed') {
        showStatus = 'completed'
      } else if (rep.status === 'watching') {
        showStatus = 'watching'
      } else if (rep.status === 'completed') {
        showStatus = 'completed'
      } else if (typeFilter === 'tv' && activeSeason && activeEpisodeProgress === 0 && activeSeason.status !== 'completed') {
        showStatus = 'pending'
      } else if (watchingSeasons.length > 0) {
        showStatus = 'watching'
      } else if (completedSeasons.length > 0 && typeFilter === 'tv') {
        showStatus = 'watching'
      }
      return {
        ...rep,
        title: resolvedTitle,
        _isGrouped: true,
        _allSeasons: sorted,
        _completedSeasons: completedSeasons.length,
        _remainingSeasons: totalSeasons - completedSeasons.length,
        _totalSeasons: totalSeasons,
        _activeSeason: activeSeason,
        _activeEpisodeProgress: activeEpisodeProgress,
        _pct: pct,
        virtualStatus: showStatus,
        _sortDate: latestUpdateDate,
        updated_at: latestUpdateDate,
        watched_at: latestUpdateDate
      }
    })
  }

  // Filter virtual items based on status, year, language, and local query search
  // For TV & Series: group by show first, then filter on the aggregated status
  const isSeriesType = typeFilter === 'tv' || typeFilter === 'anime'
  const rawTVItems = isSeriesType
    ? items.filter(item => item.status !== 'list_only' && isItemOfCurrentType(item))
    : []
  const groupedTVShows = isSeriesType ? groupTVShows(rawTVItems) : []

  const matchLanguage = (itemLang, targetFilter) => {
    if (targetFilter === 'all') return true
    if (!itemLang) return false
    return itemLang.toLowerCase().trim() === targetFilter.toLowerCase().trim()
  }

  const matchStatus = (itemStatus, targetFilter) => {
    if (targetFilter === 'all') return true
    const normalized = (itemStatus || 'planned').toLowerCase()
    if (typeFilter === 'anime') {
      if (targetFilter === 'watching') return normalized === 'watching'
      if (targetFilter === 'completed') return normalized === 'completed'
      if (targetFilter === 'onhold') return normalized === 'onhold' || normalized === 'on-hold' || normalized === 'paused'
      if (targetFilter === 'dropped') return normalized === 'dropped'
      if (targetFilter === 'planned') return normalized === 'planned' || normalized === 'plantowatch' || normalized === 'plan_to_watch' || normalized === 'plan to watch'
    }
    return normalized === targetFilter
  }

  const filteredItems = isSeriesType
    ? groupedTVShows
      .filter(show => matchStatus(show.virtualStatus, statusFilter))
      .filter(show => yearFilter === 'all' || show.release_year === yearFilter)
      .filter(show => matchLanguage(show.original_language, languageFilter))
      .filter(show => matchCountry(show.country, countryFilter))
      .filter(show => !hideIndian || normalizeCountryName(show.country) !== 'India')
      .filter(show => itemMatchesSearchQuery(show, searchQuery))
    : items
      .filter(item => isItemOfCurrentType(item) && item.status !== 'list_only')
      .map(item => ({
        ...item,
        title: getItemTitle(item),
        virtualStatus: item.status || 'planned',
        _sortDate: item.updated_at || item.watched_at || item.created_at
      }))
      .filter(item => matchStatus(item.virtualStatus, statusFilter))
      .filter(item => yearFilter === 'all' || item.release_year === yearFilter)
      .filter(item => matchLanguage(item.original_language, languageFilter))
      .filter(item => matchCountry(item.country, countryFilter))
      .filter(item => !hideIndian || normalizeCountryName(item.country) !== 'India')
      .filter(item => itemMatchesSearchQuery(item, searchQuery))

  const getItemDateMs = (item) => {
    if (!item) return 0
    const val = item.updated_at || item._sortDate || item.watched_at || item.created_at || 0
    const t = new Date(val).getTime()
    return isNaN(t) ? 0 : t
  }

  // Sort items
  const sortedItems = [...filteredItems].sort((a, b) => {
    // When viewing watching list, sort by most recently updated/watched
    if (statusFilter === 'watching') {
      const diff = getItemDateMs(b) - getItemDateMs(a)
      if (diff !== 0) return diff
      const dateA = a.release_date || a.release_year || '0000'
      const dateB = b.release_date || b.release_year || '0000'
      return dateB.localeCompare(dateA)
    }
    if (sortBy === 'newest_added') {
      return getItemDateMs(b) - getItemDateMs(a)
    }
    if (sortBy === 'release_date') {
      const dateA = a.release_date || a.release_year || '0000'
      const dateB = b.release_date || b.release_year || '0000'
      return dateB.localeCompare(dateA)
    }
    return 0
  })

  const ITEMS_PER_PAGE = 50
  const totalPages = Math.ceil(sortedItems.length / ITEMS_PER_PAGE) || 1
  const paginatedItems = useMemo(() => {
    const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
    return sortedItems.slice(startIndex, startIndex + ITEMS_PER_PAGE)
  }, [sortedItems, currentPage])

  // Fetch season & episode details for watching list items
  useEffect(() => {
    if (statusFilter !== 'watching' || watchingViewMode !== 'list') return
    if (!paginatedItems || paginatedItems.length === 0) return

    let isMounted = true

    const fetchBatchDetails = async () => {
      for (const item of paginatedItems) {
        if (!isMounted) break

        const isAnime = isAnimeItem(item)
        const isTV = item.type === 'tv' || item.type === 'anime' || (isAnime && item.type !== 'movie')

        if (isAnime) {
          const animeId = (item.tmdb_id || item.id || '').toString()
          const cacheKey = `anime_${animeId}`
          if (fetchedEpisodeKeysRef.current.has(cacheKey)) continue
          fetchedEpisodeKeysRef.current.add(cacheKey)

          try {
            const data = await fetchAnilistAnimeDetails(animeId)
            if (data && isMounted) {
              setEpisodeDetailsCache(prev => ({
                ...prev,
                [cacheKey]: {
                  episodesCount: data.episodes || data.rawEpisodes || (data.streamingEpisodes?.length || 12),
                  streamingEpisodes: data.streamingEpisodes || []
                }
              }))
            }
          } catch {
            // Ignore fetch error, fallback to defaults
          }
        } else if (isTV && !isAnime && item.tmdb_id && /^\d+$/.test(item.tmdb_id.toString()) && isTMDBConfigured()) {
          const activeSeason = item._activeSeason || item._allSeasons?.[0] || item
          const seasonNum = activeSeason?.season_number || 1
          const cacheKey = `tv_${item.tmdb_id}_s${seasonNum}`
          if (fetchedEpisodeKeysRef.current.has(cacheKey)) continue
          fetchedEpisodeKeysRef.current.add(cacheKey)

          try {
            const data = await fetchTMDB(`/tv/${item.tmdb_id}/season/${seasonNum}`)
            if (data && isMounted) {
              setEpisodeDetailsCache(prev => ({
                ...prev,
                [cacheKey]: {
                  episodesCount: data.episodes?.length || 0,
                  episodes: data.episodes || []
                }
              }))
            }
          } catch {
            // Ignore fetch error, fallback to defaults
          }
        }
      }
    }

    fetchBatchDetails()

    return () => {
      isMounted = false
    }
  }, [statusFilter, watchingViewMode, paginatedItems])

  const resolveItemEpisodeInfo = (item) => {
    const isAnime = isAnimeItem(item)
    const isTV = item.type === 'tv' || item.type === 'anime' || (isAnime && item.type !== 'movie')
    const isMovie = item.type === 'movie' && !isTV

    if (isMovie) {
      return {
        isMovie: true,
        isAnime,
        seasonNum: null,
        totalSeasons: 1,
        currentEpNum: 1,
        rawEpProgress: 1,
        totalSeasonEps: 1,
        progressPct: 100,
        epName: 'Feature Film',
        displayTitle: getItemTitle(item),
        nextEpNum: null
      }
    }

    const activeSeason = item._activeSeason || item._allSeasons?.[0] || item
    const seasonNum = activeSeason?.season_number || item.season_number || 1
    const totalSeasons = item._totalSeasons || 1

    const currentEpProgress = isAnime
      ? (typeof item.season_progress === 'number'
          ? item.season_progress
          : (item.season_progress?.[1] !== undefined ? Number(item.season_progress[1]) : (item._activeEpisodeProgress || 0)))
      : (item._activeEpisodeProgress !== undefined ? item._activeEpisodeProgress : (
          typeof activeSeason?.season_progress === 'number'
            ? activeSeason.season_progress
            : (activeSeason?.season_progress?.[seasonNum] !== undefined ? Number(activeSeason.season_progress[seasonNum]) : 0)
        ))

    let totalSeasonEps
    let epName = ''

    if (isAnime) {
      const animeId = (item.tmdb_id || item.id || '').toString()
      const cacheKey = `anime_${animeId}`
      const cached = episodeDetailsCache[cacheKey]
      if (cached) {
        totalSeasonEps = cached.episodesCount || item.episodes || 12
        const targetEpNum = Math.max(1, currentEpProgress || 1)
        const streamingList = cached.streamingEpisodes || []
        const match = streamingList.find(se => {
          const m = se.title?.match(/Episode\s+(\d+)/i)
          return m ? parseInt(m[1], 10) === targetEpNum : false
        }) || streamingList[targetEpNum - 1]

        if (match?.title) {
          const prefixRegex = new RegExp(`^Episode\\s+${targetEpNum}\\s*(?:-|:|–|—)?\\s*`, 'i')
          const cleaned = match.title.replace(prefixRegex, '').trim()
          epName = cleaned || match.title
        }
      } else {
        totalSeasonEps = item.episodes || 12
      }
    } else {
      const cacheKey = `tv_${item.tmdb_id || item.id}_s${seasonNum}`
      const cached = episodeDetailsCache[cacheKey]
      if (cached) {
        totalSeasonEps = cached.episodesCount || activeSeason?.episodes || activeSeason?.episode_count || 12
        const targetEpNum = Math.max(1, currentEpProgress || 1)
        const epObj = (cached.episodes || []).find(e => e.episode_number === targetEpNum)
        if (epObj?.name) {
          epName = epObj.name
        }
      } else {
        totalSeasonEps = activeSeason?.episodes || activeSeason?.episode_count || item.episodes || item.number_of_episodes || 12
      }
    }

    const targetEpNum = Math.max(1, currentEpProgress || 1)
    if (!epName) {
      epName = `Episode ${targetEpNum}`
    }

    const progressPct = totalSeasonEps > 0
      ? Math.min(100, Math.round((currentEpProgress / totalSeasonEps) * 100))
      : 0

    const nextEpNum = currentEpProgress + 1

    return {
      isMovie: false,
      isAnime,
      seasonNum,
      totalSeasons,
      currentEpNum: targetEpNum,
      rawEpProgress: currentEpProgress,
      totalSeasonEps,
      progressPct,
      epName,
      displayTitle: getItemTitle(item),
      japaneseTitle: item.title_romaji || item.title_japanese || item.anime_title || '',
      englishTitle: item.title_english || item.anime_title_eng || '',
      nextEpNum
    }
  }

  const handleQuickEpisodeChange = async (e, item, delta) => {
    e.stopPropagation()
    const isAnime = isAnimeItem(item)
    const isTV = item.type === 'tv' || item.type === 'anime' || (isAnime && item.type !== 'movie')

    if (isAnime) {
      const animeId = (item.tmdb_id || item.id || '').toString()
      const cacheKey = `anime_${animeId}`
      const cached = episodeDetailsCache[cacheKey]
      const maxEps = cached?.episodesCount || item.episodes || 12

      const currentProgress = typeof item.season_progress === 'number'
        ? item.season_progress
        : (item.season_progress?.[1] !== undefined ? Number(item.season_progress[1]) : (item._activeEpisodeProgress || 0))

      const newProgress = Math.max(0, currentProgress + delta)
      const cappedProgress = Math.min(newProgress, maxEps)
      const isCompleted = cappedProgress >= maxEps

      const now = new Date().toISOString()
      await onUpdateItem(item.id, {
        season_progress: { 1: cappedProgress },
        status: isCompleted ? 'completed' : 'watching',
        updated_at: now,
        watched_at: now
      })
    } else if (isTV) {
      const activeSeason = item._activeSeason || item._allSeasons?.[0] || item
      const seasonNum = activeSeason?.season_number || 1
      const cacheKey = `tv_${item.tmdb_id || item.id}_s${seasonNum}`
      const cached = episodeDetailsCache[cacheKey]
      const maxEps = cached?.episodesCount || activeSeason?.episodes || activeSeason?.episode_count || 24

      const currentProgress = item._activeEpisodeProgress !== undefined ? item._activeEpisodeProgress : (
        typeof activeSeason?.season_progress === 'number'
          ? activeSeason.season_progress
          : (activeSeason?.season_progress?.[seasonNum] !== undefined ? Number(activeSeason.season_progress[seasonNum]) : 0)
      )

      const newProgress = Math.max(0, currentProgress + delta)
      const cappedProgress = Math.min(newProgress, maxEps)
      const isCompleted = cappedProgress >= maxEps

      const existingProgress = typeof activeSeason?.season_progress === 'object' && activeSeason?.season_progress !== null
        ? { ...activeSeason.season_progress }
        : {}

      const now = new Date().toISOString()
      await onUpdateItem(activeSeason.id, {
        season_progress: {
          ...existingProgress,
          [seasonNum]: cappedProgress
        },
        status: isCompleted ? 'completed' : 'watching',
        updated_at: now,
        watched_at: now
      })
    }
  }

  const handleToggleSelectAll = () => {
    if (selectedIds.length === sortedItems.length) {
      setSelectedIds([])
    } else {
      setSelectedIds(sortedItems.map(item => item.id))
    }
  }

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) return
    if (window.confirm(`Are you sure you want to delete the ${selectedIds.length} selected items?`)) {
      for (const id of selectedIds) {
        await onRemoveItem(id)
      }
      setSelectedIds([])
      setIsSelectMode(false)
    }
  }

  const handleBulkStatusChange = async (newStatus) => {
    if (selectedIds.length === 0) return
    if (!window.confirm(`Are you sure you want to move the ${selectedIds.length} selected items to ${newStatus}?`)) {
      return
    }
    for (const id of selectedIds) {
      await onUpdateItem(id, { status: newStatus })
    }
    setSelectedIds([])
    setIsSelectMode(false)
  }

  const handleBulkAddToList = async (listId) => {
    if (selectedIds.length === 0 || !listId) return
    const targetList = lists.find(l => l.id === listId)
    if (!targetList) return

    if (!window.confirm(`Are you sure you want to add the ${selectedIds.length} selected items to the list "${targetList.name}"?`)) {
      return
    }

    const currentItemIds = targetList.item_ids || []
    const updatedIds = Array.from(new Set([...currentItemIds, ...selectedIds]))

    try {
      if (isCloud && !listId.startsWith('local_list_')) {
        await updateFirebaseListItems(listId, updatedIds)
      } else {
        const localListsRaw = localStorage.getItem('local_custom_lists')
        if (localListsRaw) {
          const parsed = JSON.parse(localListsRaw)
          const updated = parsed.map(list =>
            list.id === listId ? { ...list, item_ids: updatedIds } : list
          )
          localStorage.setItem('local_custom_lists', JSON.stringify(updated))
        }
      }

      setLists(prev => prev.map(list =>
        list.id === listId ? { ...list, item_ids: updatedIds } : list
      ))

      alert(`Successfully added ${selectedIds.length} items to "${targetList.name}"!`)
      setSelectedIds([])
      setIsSelectMode(false)
    } catch (err) {
      console.error('Failed to add items to list in bulk:', err)
      alert('Failed to add items to custom list.')
    }
  }

  const handleBulkSyncTMDB = async () => {
    if (selectedIds.length === 0) return
    if (!isTMDBConfigured()) {
      alert('TMDB API Key is not configured. Please add it in Settings.')
      return
    }

    setIsSyncing(true)
    setSyncProgress(0)

    let syncedCount = 0
    let skippedCount = 0

    for (let idx = 0; idx < selectedIds.length; idx++) {
      const id = selectedIds[idx]
      const item = items.find(i => i.id === id)

      if (!item || item.type === 'game' || item.type === 'anime' || isAnimeItem(item)) {
        skippedCount++
        setSyncProgress(Math.round(((idx + 1) / selectedIds.length) * 100))
        continue
      }

      try {
        const queryParams = { query: getItemTitle(item) }
        if (item.release_year) {
          if (item.type === 'movie') {
            queryParams.primary_release_year = item.release_year
          } else {
            queryParams.first_air_date_year = item.release_year
          }
        }

        const endpoint = item.type === 'movie' ? '/search/movie' : '/search/tv'
        const searchResults = await fetchTMDB(endpoint, queryParams)

        if (searchResults.results && searchResults.results.length > 0) {
          const match = searchResults.results[0]
          const releaseDate = item.type === 'movie' ? match.release_date : match.first_air_date
          const releaseYear = releaseDate ? releaseDate.split('-')[0] : item.release_year

          await onUpdateItem(id, {
            tmdb_id: match.id.toString(),
            title: item.type === 'movie' ? match.title : match.name,
            poster_path: match.poster_path || '',
            release_year: releaseYear,
            original_language: match.original_language || 'en'
          })
          syncedCount++
        } else {
          skippedCount++
        }
      } catch (err) {
        console.error(`TMDB sync failed for ${item.title}:`, err)
        skippedCount++
      }

      setSyncProgress(Math.round(((idx + 1) / selectedIds.length) * 100))
      // Throttle API calls
      await new Promise(r => setTimeout(r, 200))
    }

    setIsSyncing(false)
    alert(`TMDB Sync complete! Successfully synced: ${syncedCount} items. Skipped/Unmatched: ${skippedCount} items.`)
    setSelectedIds([])
    setIsSelectMode(false)
  }

  const getTypeLabel = () => {
    if (typeFilter === 'movie') return 'Movies'
    if (typeFilter === 'tv') return 'TV Shows'
    if (typeFilter === 'anime') return 'Anime'
    if (typeFilter === 'lists') return 'Custom Lists'
    return 'Games'
  }

  const getStatusLabel = (status) => {
    if (status === 'completed') return typeFilter === 'game' ? 'Beaten' : 'Completed'
    if (status === 'watching') return typeFilter === 'game' ? 'Playing' : 'Watching'
    if (status === 'pending') return typeFilter === 'tv' ? 'Up Next' : (typeFilter === 'anime' ? 'Plan to watch' : 'Pending')
    if (status === 'onhold' || status === 'paused') return 'On-Hold'
    if (status === 'dropped') return 'Dropped'
    if (status === 'planned' || status === 'plantowatch') return typeFilter === 'anime' ? 'Plan to watch' : 'Planned'
    if (status === 'backlog') return 'Backlog'
    return 'Planned'
  }

  const getStatusOverlayStyle = (status) => {
    switch (status) {
      case 'completed':
        return {
          containerStyle: 'bg-emerald-950/90 border-emerald-500/30 text-emerald-300',
          iconColor: 'text-emerald-400'
        }
      case 'watching':
        return {
          containerStyle: 'bg-violet-950/90 border-violet-500/30 text-violet-300',
          iconColor: 'text-violet-400'
        }
      case 'pending':
        return {
          containerStyle: 'bg-rose-950/90 border-rose-500/30 text-rose-300',
          iconColor: 'text-rose-455'
        }
      case 'onhold':
      case 'paused':
        return {
          containerStyle: 'bg-amber-950/90 border-amber-500/30 text-amber-300',
          iconColor: 'text-amber-400'
        }
      case 'dropped':
        return {
          containerStyle: 'bg-rose-950/90 border-rose-500/30 text-rose-300',
          iconColor: 'text-rose-400'
        }
      case 'planned':
        return {
          containerStyle: 'bg-sky-950/90 border-sky-500/30 text-sky-300',
          iconColor: 'text-sky-400'
        }
      case 'backlog':
        return {
          containerStyle: 'bg-slate-900/90 border-slate-750 text-slate-350',
          iconColor: 'text-slate-450'
        }
      default:
        return {
          containerStyle: 'bg-slate-900/90 border-slate-750 text-slate-350',
          iconColor: 'text-slate-450'
        }
    }
  }

  if (typeFilter === 'lists') {
    return (
      <div className={activeListId ? "pb-16" : "py-6 px-4"}>
        {!activeListId && (
          <>
            {/* Grid Header & Statistics */}
            <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-white flex items-center gap-2">
                  <Bookmark className="w-6 h-6 text-violet-400" />
                  My Saved Lists
                </h2>
              </div>
            </div>

            {/* Saved List Sub-Tabs */}
            <div className="flex gap-2 mb-6 border-b border-slate-800 pb-3 overflow-x-auto">
              {[
                { id: 'movie_tv', label: 'Movie/TV' },
                { id: 'actors', label: 'Actors' }
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setListsSubTab(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${listsSubTab === tab.id
                      ? 'bg-violet-600/10 border-violet-500/30 text-violet-400'
                      : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </>
        )}

        <CustomLists
          typeFilter={listsSubTab === 'actors' ? 'actor' : 'lists'}
          user={user}
          watchlistItems={items}
          onItemClick={onItemClick}
          onAddItem={onAddItem}
          onAddItems={onAddItems}
          onUpdateItem={onUpdateItem}
          activeListId={activeListId}
          setActiveListId={setActiveListId}
        />
      </div>
    )
  }

  if (statusFilter === 'lists') {
    return (
      <div className={activeListId ? "pb-16" : "py-6 px-4"}>
        {!activeListId && (
          <>
            {/* Grid Header & Statistics */}
            <div className="mb-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-extrabold tracking-tight text-white flex items-center gap-2">
                  {typeFilter === 'movie' && <Film className="w-6 h-6 text-violet-400" />}
                  {typeFilter === 'tv' && <Tv className="w-6 h-6 text-violet-400" />}
                  {typeFilter === 'anime' && <Sparkles className="w-6 h-6 text-violet-400" />}
                  {typeFilter === 'game' && <Gamepad className="w-6 h-6 text-violet-400" />}
                  {typeFilter === 'game' ? 'My Saved Games Lists' : `My Custom ${getTypeLabel()} Lists`}
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  {typeFilter === 'game'
                    ? 'Create and manage your saved game lists.'
                    : `Create and manage your custom categories and collections of ${getTypeLabel().toLowerCase()}.`}
                </p>
              </div>
            </div>

            {/* Watch Status Tabs */}
            <div className="flex gap-2 mb-6 border-b border-slate-800 pb-3 overflow-x-auto">
              {(typeFilter === 'anime'
                ? [
                    { id: 'all', label: 'All' },
                    { id: 'watching', label: 'Watching' },
                    { id: 'completed', label: 'Completed' },
                    { id: 'onhold', label: 'On-Hold' },
                    { id: 'dropped', label: 'Dropped' },
                    { id: 'planned', label: 'Plan to watch' }
                  ]
                : [
                    { id: 'all', label: 'All Items' },
                    { id: 'completed', label: typeFilter === 'game' ? 'Beaten' : 'Completed' },
                    { id: 'watching', label: typeFilter === 'game' ? 'Playing' : 'Watching' },
                    { id: 'pending', label: typeFilter === 'tv' ? 'Up Next' : 'Pending' },
                    { id: 'planned', label: 'Planned' },
                    typeFilter !== 'tv' && { id: 'backlog', label: 'Backlog' },
                    typeFilter === 'game' && { id: 'lists', label: 'Saved Games List' }
                  ].filter(Boolean)
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap ${statusFilter === tab.id
                      ? 'bg-violet-600/10 border-violet-500/30 text-violet-400'
                      : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200'
                    }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </>
        )}

        <CustomLists
          typeFilter={typeFilter}
          user={user}
          watchlistItems={items}
          onItemClick={onItemClick}
          onAddItem={onAddItem}
          onAddItems={onAddItems}
          onUpdateItem={onUpdateItem}
          activeListId={activeListId}
          setActiveListId={setActiveListId}
        />
      </div>
    )
  }

  return (
    <div className="py-6 px-4">
      {/* Grid Header & Controls */}
      <div className={`mb-0 md:mb-6 flex items-center justify-end gap-2 ${showFilterDropdown ? 'mb-6 md:mb-6' : ''}`}>
        {/* Local Search & Filter & Sort Controls */}
        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          <input
            type="text"
            placeholder={`Search ${getTypeLabel().toLowerCase()}...`}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="hidden md:block bg-slate-900 border border-slate-800 focus:border-violet-500 focus:outline-none rounded-none px-3 py-1.5 text-xs text-white placeholder-slate-500 flex-1 min-w-0 md:w-48"
          />

          {/* Filter & Sort Dropdown */}
          <div className="relative flex-shrink-0">
            <button
              onClick={() => setShowFilterDropdown(!showFilterDropdown)}
              className={`hidden md:flex items-center justify-center w-8 h-8 rounded-none border text-xs font-semibold cursor-pointer transition-all ${showFilterDropdown
                  ? 'bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-500/20'
                  : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white hover:border-slate-700'
                }`}
              title="Filter & Sort"
            >
              <Filter className="w-3.5 h-3.5" />
            </button>

            {showFilterDropdown && (
              <div className="absolute right-0 mt-2 w-56 bg-slate-900 border border-slate-800 rounded-none p-3 shadow-xl z-30 space-y-3">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Sort By
                  </label>
                  <div className="flex items-center gap-1.5 bg-slate-955 border border-slate-800 rounded-none px-2 py-1">
                    <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                    <select
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value)}
                      className="bg-transparent border-none text-xs text-slate-300 focus:outline-none cursor-pointer w-full pr-1"
                    >
                      <option value="newest_added" className="bg-slate-955 text-slate-300">
                        {statusFilter === 'watching' ? 'Last Updated' : 'Newest Added'}
                      </option>
                      <option value="release_date" className="bg-slate-955 text-slate-300">Release Date</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Release Year
                  </label>
                  <div className="flex items-center gap-1.5 bg-slate-955 border border-slate-800 rounded-none px-2 py-1">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <select
                      value={yearFilter}
                      onChange={(e) => setYearFilter(e.target.value)}
                      className="bg-transparent border-none text-xs text-slate-350 focus:outline-none cursor-pointer w-full pr-1"
                    >
                      <option value="all" className="bg-slate-955 text-slate-300">All Years</option>
                      {availableYears.map(year => (
                        <option key={year} value={year} className="bg-slate-955 text-slate-300">{year}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Original Language
                  </label>
                  <div className="flex items-center gap-1.5 bg-slate-955 border border-slate-800 rounded-none px-2 py-1">
                    <Globe className="w-3.5 h-3.5 text-slate-400" />
                    <select
                      value={languageFilter}
                      onChange={(e) => setLanguageFilter(e.target.value)}
                      className="bg-transparent border-none text-xs text-slate-355 focus:outline-none cursor-pointer w-full pr-1"
                    >
                      <option value="all" className="bg-slate-955 text-slate-300">All Languages</option>
                      {availableLanguages.map(lang => (
                        <option key={lang.code} value={lang.code} className="bg-slate-955 text-slate-300">{lang.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">
                    Country
                  </label>
                  <div className="flex items-center gap-1.5 bg-slate-955 border border-slate-800 rounded-none px-2 py-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <select
                      value={countryFilter}
                      onChange={(e) => setCountryFilter(e.target.value)}
                      className="bg-transparent border-none text-xs text-slate-350 focus:outline-none cursor-pointer w-full pr-1"
                    >
                      <option value="all" className="bg-slate-955 text-slate-300">All Countries</option>
                      {availableCountries.map(country => (
                        <option key={country} value={country} className="bg-slate-955 text-slate-300">{country}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="pt-2.5 border-t border-slate-800/80 flex items-center justify-between">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Hide Indian</span>
                  <label className="relative inline-flex items-center cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={hideIndian}
                      onChange={(e) => setHideIndian(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-8 h-4.5 bg-slate-955 rounded-full peer peer-focus:ring-0 peer-checked:after:translate-x-3.5 after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-slate-500 after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-violet-600 peer-checked:after:bg-white"></div>
                  </label>
                </div>
              </div>
            )}
          </div>

          <button
            onClick={() => {
              setIsSelectMode(!isSelectMode)
              setSelectedIds([])
            }}
            className={`hidden md:flex items-center justify-center w-8 h-8  border text-xs font-semibold cursor-pointer transition-all flex-shrink-0 ${isSelectMode
                ? 'bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-500/20'
                : 'bg-slate-900 border-slate-800 text-slate-455 hover:text-slate-200 hover:border-slate-700'
              }`}
            title={isSelectMode ? 'Cancel Selection' : 'Select Items'}
          >
            <ListChecks className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Watch Status Tabs & View Switcher */}
      <div className="flex items-center justify-between gap-2 mb-6 border-b border-slate-800/80 pb-2">
        <div className="flex gap-4 sm:gap-6 overflow-x-auto py-1 scrollbar-none items-center">
          {(typeFilter === 'anime'
            ? [
                { id: 'all', label: 'All' },
                { id: 'watching', label: 'Watching' },
                { id: 'completed', label: 'Completed' },
                { id: 'onhold', label: 'On-Hold' },
                { id: 'dropped', label: 'Dropped' },
                { id: 'planned', label: 'Plan to watch' }
              ]
            : [
                { id: 'all', label: 'All Items' },
                { id: 'completed', label: typeFilter === 'game' ? 'Beaten' : 'Completed' },
                { id: 'watching', label: typeFilter === 'game' ? 'Playing' : 'Watching' },
                { id: 'pending', label: typeFilter === 'tv' ? 'Up Next' : 'Pending' },
                { id: 'planned', label: 'Planned' },
                typeFilter !== 'tv' && { id: 'backlog', label: 'Backlog' },
                typeFilter === 'game' && { id: 'lists', label: 'Saved Games List' }
              ].filter(Boolean)
          ).map((tab) => {
            const isActive = statusFilter === tab.id
            const count = typeFilter === 'anime'
              ? (tab.id === 'all'
                  ? groupedTVShows.length
                  : groupedTVShows.filter(s => matchStatus(s.virtualStatus, tab.id)).length)
              : null
            return (
              <button
                key={tab.id}
                onClick={() => setStatusFilter(tab.id)}
                className={`relative pb-2 text-sm font-semibold transition-all cursor-pointer whitespace-nowrap flex items-center gap-1.5 ${
                  isActive
                    ? 'text-violet-400'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>{tab.label}</span>
                {count !== null && (
                  <span className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold transition-colors ${
                    isActive 
                      ? 'bg-violet-600/30 text-violet-300 border border-violet-500/40' 
                      : 'bg-slate-800/80 text-slate-400'
                  }`}>
                    {count}
                  </span>
                )}
                {isActive && (
                  <span className="absolute bottom-[-9px] left-0 right-0 h-[2.5px] bg-violet-500 rounded-full shadow-[0_0_8px_rgba(139,92,246,0.6)]" />
                )}
              </button>
            )
          })}
        </div>

        {/* Action Controls: MAL Sync button for Anime + View Switcher */}
        <div className="flex items-center gap-2 flex-shrink-0">
          {typeFilter === 'anime' && (
            <div className="relative" ref={refreshMenuRef}>
              <button
                onClick={() => setIsRefreshMenuOpen(prev => !prev)}
                className={`p-2 rounded-xl border transition-all cursor-pointer flex items-center justify-center ${
                  isFastSyncing
                    ? 'bg-violet-600/25 border-violet-500/50 text-violet-300 shadow-md shadow-violet-500/20'
                    : isRefreshMenuOpen
                    ? 'bg-slate-800 border-slate-700 text-white'
                    : 'bg-[#2e51a2]/20 hover:bg-[#2e51a2]/35 text-[#6894ea] hover:text-white border border-[#2e51a2]/40 hover:border-[#2e51a2]'
                }`}
                title="Refresh Anime Library"
              >
                <RefreshCw className={`w-4 h-4 ${isFastSyncing ? 'animate-spin text-violet-400' : ''}`} />
              </button>

              {isRefreshMenuOpen && (
                <div className="absolute right-0 mt-2 w-64 bg-[#0d131f] border border-slate-800 rounded-xl p-1.5 shadow-2xl z-40 space-y-1 animate-scale-up">
                  <button
                    onClick={handleTriggerFastRefresh}
                    disabled={isFastSyncing}
                    className="w-full text-left p-2.5 rounded-lg hover:bg-slate-800/80 transition-colors cursor-pointer group flex items-start gap-2.5 disabled:opacity-50"
                  >
                    <div className="p-1.5 rounded-md bg-violet-600/20 text-violet-400 group-hover:bg-violet-600 group-hover:text-white transition-colors mt-0.5 flex-shrink-0">
                      <Zap className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white group-hover:text-violet-300 transition-colors">
                        Fast Refresh
                      </div>
                      <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                        Sync watching list & recent updates in background
                      </div>
                    </div>
                  </button>

                  <button
                    onClick={() => {
                      setIsRefreshMenuOpen(false)
                      setIsMalSyncOpen(true)
                    }}
                    className="w-full text-left p-2.5 rounded-lg hover:bg-slate-800/80 transition-colors cursor-pointer group flex items-start gap-2.5"
                  >
                    <div className="p-1.5 rounded-md bg-[#2e51a2]/20 text-[#6894ea] group-hover:bg-[#2e51a2] group-hover:text-white transition-colors mt-0.5 flex-shrink-0">
                      <RefreshCw className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white group-hover:text-[#6894ea] transition-colors">
                        Hard Refresh
                      </div>
                      <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                        Full fetch of all anime with loading progress bar
                      </div>
                    </div>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* View Switcher: List vs Grid (Watching ONLY) */}
          {statusFilter === 'watching' && (
            <div className="flex items-center bg-[#0d131f] border border-slate-800/80 p-1 rounded-xl flex-shrink-0 gap-1 shadow-inner">
              <button
                onClick={() => {
                  setWatchingViewMode('list')
                  localStorage.setItem('cinelog_watching_view_mode', 'list')
                }}
                className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                  watchingViewMode === 'list'
                    ? 'bg-violet-600 text-white shadow-md shadow-violet-600/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
                title="List View"
              >
                <List className="w-4 h-4" />
              </button>
              <button
                onClick={() => {
                  setWatchingViewMode('grid')
                  localStorage.setItem('cinelog_watching_view_mode', 'grid')
                }}
                className={`p-1.5 rounded-lg transition-all cursor-pointer ${
                  watchingViewMode === 'grid'
                    ? 'bg-violet-600 text-white shadow-md shadow-violet-600/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                }`}
                title="Grid View"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Media Items */}
      {sortedItems.length > 0 ? (
        <>
          {statusFilter === 'watching' && watchingViewMode === 'list' ? (
            /* Watching Series / Media List View */
            <div className="space-y-3">
              {paginatedItems.map((item) => {
                const cardId = item.id
                const isTV = item.type === 'tv' || item.type === 'anime'
                const navItem = isTV ? (item._activeSeason || item._allSeasons?.[0] || item) : item
                const info = resolveItemEpisodeInfo(item)

                return (
                  <div
                    key={cardId}
                    className={`relative bg-[#0e1320]/95 hover:bg-[#121829] border rounded-2xl p-3 sm:p-4 transition-all duration-200 shadow-sm hover:shadow-lg hover:shadow-violet-900/10 group flex gap-3 sm:gap-4 items-center ${
                      isSelectMode && selectedIds.includes(cardId)
                        ? 'border-violet-500 ring-2 ring-violet-500/20 shadow-violet-500/5'
                        : 'border-slate-800/80 hover:border-slate-700/80'
                    }`}
                  >
                    {/* Select Mode Checkbox */}
                    {isSelectMode && (
                      <div
                        className="cursor-pointer flex-shrink-0"
                        onClick={() => {
                          setSelectedIds(prev =>
                            prev.includes(cardId)
                              ? prev.filter(id => id !== cardId)
                              : [...prev, cardId]
                          )
                        }}
                      >
                        {selectedIds.includes(cardId) ? (
                          <div className="bg-violet-600 border border-violet-500 text-white p-1 rounded-md shadow">
                            <Check className="w-3.5 h-3.5 font-bold" />
                          </div>
                        ) : (
                          <div className="bg-slate-950 border border-slate-700 p-1 rounded-md">
                            <div className="w-3.5 h-3.5" />
                          </div>
                        )}
                      </div>
                    )}

                    {/* Poster Thumbnail */}
                    <div
                      className="w-[76px] sm:w-[88px] aspect-[2/3] flex-shrink-0 rounded-none overflow-hidden relative bg-slate-950 border border-slate-800/80 shadow-md cursor-pointer group/poster"
                      onClick={() => {
                        if (isSelectMode) {
                          setSelectedIds(prev =>
                            prev.includes(cardId)
                              ? prev.filter(id => id !== cardId)
                              : [...prev, cardId]
                          )
                        } else {
                          onItemClick && onItemClick(navItem)
                        }
                      }}
                    >
                      <img
                        src={getPosterUrl(item.poster_path)}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover/poster:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                    </div>

                    {/* Right Details Column */}
                    <div className="flex-1 min-w-0 flex flex-col justify-between self-stretch py-0.5">
                      {/* Top Row: Title */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h4
                            className="text-base sm:text-lg font-bold text-white group-hover:text-violet-400 transition-colors cursor-pointer truncate"
                            onClick={() => {
                              if (isSelectMode) {
                                setSelectedIds(prev =>
                                  prev.includes(cardId)
                                    ? prev.filter(id => id !== cardId)
                                    : [...prev, cardId]
                                )
                              } else {
                                onItemClick && onItemClick(navItem)
                              }
                            }}
                            title={info.displayTitle}
                          >
                            {info.displayTitle}
                          </h4>
                          {info.isAnime && info.japaneseTitle && info.japaneseTitle.toLowerCase().trim() !== info.displayTitle.toLowerCase().trim() && (
                            <p className="text-xs font-semibold text-violet-300/80 truncate mt-0.5">
                              {info.japaneseTitle}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Row 2: Subtitle (e.g. S1 · E3 Episode 3) */}
                      <div className="text-xs sm:text-sm text-slate-300 font-medium flex items-center gap-1.5 truncate mt-0.5">
                        {!info.isMovie ? (
                          <>
                            <span className="text-slate-300 font-semibold">
                              S{info.seasonNum} · E{info.currentEpNum}
                            </span>
                            <span className="text-slate-400 font-normal truncate">
                              {info.epName}
                            </span>
                          </>
                        ) : (
                          <span className="text-slate-400 font-normal">
                            {item.release_year ? `${item.release_year} · ` : ''}Feature Film
                          </span>
                        )}
                      </div>

                      {/* Row 3 & 4: Progress Bar on left + [-] [+] Counter on right */}
                      <div className="flex items-end justify-between gap-3 sm:gap-4 mt-2.5">
                        {/* Progress Section */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between text-xs text-slate-400 font-medium mb-1.5">
                            <span>
                              {!info.isMovie ? (
                                <>{info.rawEpProgress} / {info.totalSeasonEps} episodes</>
                              ) : (
                                <>Currently Watching</>
                              )}
                            </span>
                            <span>
                              {!info.isMovie ? `${info.progressPct}%` : '50%'}
                            </span>
                          </div>
                          <div className="w-full h-2 bg-slate-800/80 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-violet-600 via-purple-500 to-indigo-400 rounded-full transition-all duration-300 shadow-[0_0_10px_rgba(139,92,246,0.4)]"
                              style={{ width: `${info.isMovie ? 50 : Math.min(100, Math.max(0, info.progressPct))}%` }}
                            />
                          </div>
                        </div>

                        {/* Right Action Controls: MAL Edit button for Anime, [-][+] for TV shows, Check for Movies */}
                        {(info.isAnime || typeFilter === 'anime') ? (
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                window.open(getAnimeMalEditUrl(item), '_blank')
                              }}
                              title="Edit on MyAnimeList"
                              className="w-8 h-8 rounded-lg bg-[#2e51a2]/20 hover:bg-[#2e51a2]/40 text-[#6894ea] hover:text-white border border-[#2e51a2]/40 hover:border-[#2e51a2] flex items-center justify-center transition-all shadow-sm active:scale-95 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : !info.isMovie ? (
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            <button
                              onClick={(e) => handleQuickEpisodeChange(e, item, -1)}
                              disabled={info.rawEpProgress <= 0}
                              title="Previous Episode (-1)"
                              className="w-8 h-8 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-300 hover:text-white border border-slate-700/60 flex items-center justify-center transition-all active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5 stroke-[2.5]" />
                            </button>
                            <button
                              onClick={(e) => handleQuickEpisodeChange(e, item, 1)}
                              disabled={info.rawEpProgress >= info.totalSeasonEps && info.totalSeasonEps > 0}
                              title="Next Episode (+1)"
                              className="w-8 h-8 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-bold flex items-center justify-center transition-all shadow-md shadow-violet-600/30 hover:shadow-violet-600/50 active:scale-95 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            <button
                              onClick={async (e) => {
                                e.stopPropagation()
                                await onUpdateItem(item.id, { status: 'completed', updated_at: new Date().toISOString() })
                              }}
                              title="Mark Finished"
                              className="w-8 h-8 rounded-lg bg-violet-600 hover:bg-violet-500 text-white font-bold flex items-center justify-center transition-all shadow-md shadow-violet-600/30 active:scale-95 cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          ) : (
            /* Media Grid Cards */
            <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-7 gap-2 sm:gap-2.5 md:gap-3 lg:gap-3.5">
              {paginatedItems.map((item) => {
                // For grouped TV shows, the id is the rep item's id;
                // for multi-select we match on the representative id
                const cardId = item.id
                const isTV = item.type === 'tv' || item.type === 'anime'
                const totalSeas = item._totalSeasons ?? 0

                // For TV and Anime groups, navigate via the ACTIVE (in-progress) season item
                const navItem = isTV ? (item._activeSeason || item._allSeasons?.[0] || item) : item

                return (
                  <div
                    key={cardId}
                    className={`group relative bg-slate-900/30 border rounded-none overflow-hidden shadow-lg transition-all duration-300 ${isSelectMode && selectedIds.includes(cardId)
                        ? 'border-violet-500 ring-2 ring-violet-500/20 shadow-violet-500/5'
                        : 'border-slate-800 hover:border-slate-700/50'
                      }`}
                  >
                    {/* Card Image */}
                    <div
                      className="aspect-[2/3] w-full relative overflow-hidden bg-slate-950 cursor-pointer"
                      onClick={() => {
                        if (isSelectMode) {
                          setSelectedIds(prev =>
                            prev.includes(cardId)
                              ? prev.filter(id => id !== cardId)
                              : [...prev, cardId]
                          )
                        } else {
                          onItemClick && onItemClick(navItem)
                        }
                      }}
                    >
                      <img
                        src={getPosterUrl(item.poster_path)}
                        alt={item.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        loading="lazy"
                      />

                      {/* Multi-select check icon */}
                      {isSelectMode && (
                        <div className="absolute top-2 right-2 z-20">
                          {selectedIds.includes(cardId) ? (
                            <div className="bg-violet-650 border border-violet-500 text-white p-1 rounded-lg shadow-lg">
                              <Check className="w-3.5 h-3.5 font-bold" />
                            </div>
                          ) : (
                            <div className="bg-slate-950/80 border border-slate-750 text-slate-450 p-1.5 rounded-lg shadow-lg">
                              <div className="w-3 h-3 rounded-sm border border-slate-500" />
                            </div>
                          )}
                        </div>
                      )}

                      {/* Status Overlay at the bottom */}
                      {!isSelectMode && (
                        <div className={`absolute inset-x-0 bottom-0 backdrop-blur-md border-t text-[11px] font-bold py-1.5 px-2 flex items-center justify-center gap-1 ${getStatusOverlayStyle(item.virtualStatus).containerStyle}`}>
                          <Check className={`w-3.5 h-3.5 ${getStatusOverlayStyle(item.virtualStatus).iconColor}`} />
                          <span>{getStatusLabel(item.virtualStatus)}</span>
                        </div>
                      )}

                      {/* TV: total seasons badge top-right (non-select mode) */}
                      {isTV && !isSelectMode && totalSeas > 1 && (
                        <div className="absolute top-2 right-2 bg-slate-950/90 backdrop-blur border border-slate-700/60 text-slate-300 text-[10px] font-black px-2 py-0.5 rounded-md tracking-wider">
                          {totalSeas}S
                        </div>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-center gap-4 pt-8">
              <button
                disabled={currentPage === 1}
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                className={`px-4 py-2 border text-xs font-semibold transition-all cursor-pointer ${currentPage === 1
                    ? 'bg-slate-900/40 border-slate-950 text-slate-600 cursor-not-allowed opacity-50'
                    : 'bg-slate-900 border-slate-800 text-slate-450 hover:text-slate-200 hover:border-slate-700 active:scale-95'
                  }`}
              >
                Previous
              </button>
              <span className="text-xs font-bold text-slate-450">
                Page <span className="text-white">{currentPage}</span> of <span className="text-white">{totalPages}</span>
              </span>
              <button
                disabled={currentPage === totalPages}
                onClick={() => setCurrentPage(prev => Math.min(totalPages, prev + 1))}
                className={`px-4 py-2 border text-xs font-semibold transition-all cursor-pointer ${currentPage === totalPages
                    ? 'bg-slate-900/40 border-slate-950 text-slate-600 cursor-not-allowed opacity-50'
                    : 'bg-slate-900 border-slate-800 text-slate-450 hover:text-slate-200 hover:border-slate-700 active:scale-95'
                  }`}
              >
                Next
              </button>
            </div>
          )}
        </>
      ) : (
        /* Empty Grid State */
        typeFilter === 'anime' && !searchQuery ? (
          <div className="text-center py-16 px-6 border border-slate-800/80 bg-slate-900/30 rounded-2xl max-w-md mx-auto mt-6 shadow-xl">
            <div className="w-14 h-14 rounded-2xl bg-[#2e51a2]/20 border border-[#2e51a2]/30 text-[#6894ea] flex items-center justify-center mx-auto mb-4 shadow-lg shadow-[#2e51a2]/10">
              <Sparkles className="w-7 h-7" />
            </div>
            <h3 className="text-lg font-bold text-white mb-2">Your Anime List is Empty</h3>
            <p className="text-xs text-slate-400 leading-relaxed mb-6">
              Connect your MyAnimeList profile or upload your MAL XML export to automatically track your Watching, Completed, On-Hold, Dropped, and Plan to Watch anime.
            </p>
            <button
              onClick={() => setIsMalSyncOpen(true)}
              className="inline-flex items-center gap-2 bg-[#2e51a2] hover:bg-[#254284] text-white font-bold py-2.5 px-5 rounded-xl text-xs transition-all shadow-lg shadow-[#2e51a2]/25 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sync MyAnimeList Profile</span>
            </button>
          </div>
        ) : (
          <div className="text-center py-20 border border-dashed border-slate-800 rounded-2xl max-w-md mx-auto mt-6">
            <Filter className="w-12 h-12 text-slate-700 mx-auto mb-3" />
            <h3 className="font-bold text-slate-400 mb-1">No items found</h3>
            <p className="text-sm text-slate-500">
              {searchQuery
                ? 'Try clearing your search keyword.'
                : `Your log for ${getTypeLabel().toLowerCase()} is empty.`}
            </p>
          </div>
        )
      )}

      {/* Floating Bulk Actions Bar */}
      {isSelectMode && (
        <div className="fixed bottom-6 inset-x-4 z-40 flex justify-center pointer-events-none animate-slide-in-up">
          <div className="bg-slate-900/90 border border-slate-800 backdrop-blur-lg p-3.5 px-6 rounded-2xl flex flex-wrap items-center justify-between gap-4 max-w-4xl w-full shadow-2xl pointer-events-auto">

            <div className="flex items-center gap-3">
              <button
                onClick={handleToggleSelectAll}
                className="text-xs font-semibold text-slate-350 hover:text-white bg-slate-800 border border-slate-750 px-3 py-1.5 rounded-xl cursor-pointer transition-colors"
              >
                {selectedIds.length === sortedItems.length ? 'Deselect All' : 'Select All'}
              </button>
              <span className="text-xs font-bold text-slate-400">
                <span className="text-violet-400 font-extrabold text-sm">{selectedIds.length}</span> of {sortedItems.length} selected
              </span>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              {/* Change Status Dropdown */}
              <div className="flex items-center gap-1 bg-slate-800 border border-slate-750 rounded-xl px-2 py-1">
                <select
                  disabled={selectedIds.length === 0}
                  onChange={(e) => {
                    if (e.target.value) {
                      handleBulkStatusChange(e.target.value)
                      e.target.value = ''
                    }
                  }}
                  className="bg-transparent border-none text-xs text-slate-200 font-semibold focus:outline-none cursor-pointer pr-1 disabled:opacity-50"
                >
                  <option value="">Move Status...</option>
                  <option value="completed">{typeFilter === 'game' ? 'Beaten' : 'Completed'}</option>
                  <option value="watching">{typeFilter === 'game' ? 'Playing' : 'Watching'}</option>
                  <option value="pending">{typeFilter === 'tv' ? 'Up Next' : 'Pending'}</option>
                  {typeFilter === 'anime' && <option value="onhold">On-Hold</option>}
                  {typeFilter === 'anime' && <option value="dropped">Dropped</option>}
                  <option value="planned">{typeFilter === 'anime' ? 'Plan to watch' : 'Planned (Watchlist)'}</option>
                  {typeFilter !== 'tv' && typeFilter !== 'anime' && <option value="backlog">Backlog</option>}
                </select>
              </div>

              {/* Add to Custom List Dropdown */}
              {lists.length > 0 && (
                <div className="flex items-center gap-1 bg-slate-800 border border-slate-750 rounded-xl px-2 py-1">
                  <select
                    disabled={selectedIds.length === 0}
                    onChange={(e) => {
                      if (e.target.value) {
                        handleBulkAddToList(e.target.value)
                        e.target.value = ''
                      }
                    }}
                    className="bg-transparent border-none text-xs text-slate-200 font-semibold focus:outline-none cursor-pointer pr-1 disabled:opacity-50"
                  >
                    <option value="">Add to Custom List...</option>
                    {lists.map(list => (
                      <option key={list.id} value={list.id}>
                        {list.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Sync with TMDB */}
              {typeFilter !== 'game' && typeFilter !== 'anime' && (
                <button
                  onClick={handleBulkSyncTMDB}
                  disabled={selectedIds.length === 0 || isSyncing}
                  className="bg-violet-955/65 hover:bg-violet-900/30 border border-violet-500/20 text-violet-400 hover:text-violet-300 disabled:opacity-50 px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5 text-violet-400" />
                  Sync TMDB
                </button>
              )}

              {/* Delete Selected */}
              <button
                onClick={handleBulkDelete}
                disabled={selectedIds.length === 0}
                className="bg-rose-950/60 hover:bg-rose-900/30 border border-rose-500/20 text-rose-455 hover:text-rose-300 disabled:opacity-50 px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete
              </button>

              <button
                onClick={() => {
                  setIsSelectMode(false)
                  setSelectedIds([])
                }}
                className="text-slate-455 hover:text-white p-1 rounded-lg cursor-pointer animate-pulse"
                title="Cancel Select Mode"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Syncing Progress Overlay */}
      {isSyncing && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-8 max-w-sm w-full shadow-2xl text-center space-y-6">
            <RefreshCw className="w-10 h-10 text-violet-500 animate-spin mx-auto" />
            <div>
              <h3 className="font-extrabold text-lg text-white">Syncing with TMDB...</h3>
              <p className="text-xs text-slate-400 mt-1">Retrieving high-fidelity metadata, posters, and IDs from TMDB.</p>
            </div>

            <div className="space-y-2">
              <div className="h-2.5 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-800">
                <div
                  className="h-full bg-gradient-to-r from-violet-600 to-indigo-500 rounded-full transition-all duration-350"
                  style={{ width: `${syncProgress}%` }}
                />
              </div>
              <span className="text-xs font-bold text-violet-400">{syncProgress}%</span>
            </div>
          </div>
        </div>
      )}

      {/* MyAnimeList Sync Modal */}
      <MalSyncModal
        isOpen={isMalSyncOpen}
        onClose={() => setIsMalSyncOpen(false)}
        onAddItems={onAddItems}
        items={items}
        onSyncSuccess={() => {
          setStatusFilter('all')
        }}
      />
    </div>
  )
}
