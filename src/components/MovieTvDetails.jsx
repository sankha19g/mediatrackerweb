import React, { useEffect, useState, useRef, useMemo } from 'react'
import { useParams, useNavigate, useLocation } from 'react-router-dom'
import { ArrowLeft, Star, Calendar, Clock, Film, Tv, Gamepad, Trash2, ExternalLink, Play, Check, ChevronDown, ChevronUp, Sparkles, ChevronLeft, ChevronRight, Download, Plus, Minus, CheckSquare, Eye, Tag, X, Bookmark, Edit, Award, DollarSign, Lock, Users, Radio, Magnet, Search, Layers, MoreVertical, Edit3 } from 'lucide-react'
import { getPosterUrl, fetchTMDB, isTMDBConfigured, getBestLogoUrl, fetchTMDBLogo } from '../lib/tmdb'
import { fetchOMDBData } from '../lib/omdb'
import { fetchRottenTomatoesData } from '../lib/rottenTomatoes'
import TorrentModal from './TorrentModal'
import { loadFirebaseUnofficialLinks, saveFirebaseUnofficialLinks, getFirebaseAuth, onFirebaseAuthStateChanged } from '../lib/firebase'

const DEFAULT_UNOFFICIAL_LINKS = [
  { id: 'u_vidsrc', name: 'VidSrc', url: 'https://vidsrc.to/embed/[type]/[id]' },
  { id: 'u_multiembed', name: 'MultiEmbed', url: 'https://multiembed.mov/?video_id=[id]&tmdb=1' }
]

const getCollectionStatusLabelAndStyle = (status) => {
  switch (status) {
    case 'completed':
      return {
        label: 'Watched',
        containerStyle: 'bg-emerald-950/90 border-emerald-500/30 text-emerald-300',
        iconColor: 'text-emerald-400'
      }
    case 'watching':
      return {
        label: 'Watching',
        containerStyle: 'bg-violet-950/90 border-violet-500/30 text-violet-300',
        iconColor: 'text-violet-400'
      }
    case 'planned':
      return {
        label: 'Plan to Watch',
        containerStyle: 'bg-sky-950/90 border-sky-500/30 text-sky-300',
        iconColor: 'text-sky-400'
      }
    case 'onhold':
    case 'paused':
      return {
        label: 'On Hold',
        containerStyle: 'bg-amber-950/90 border-amber-500/30 text-amber-300',
        iconColor: 'text-amber-400'
      }
    case 'dropped':
      return {
        label: 'Dropped',
        containerStyle: 'bg-rose-950/90 border-rose-500/30 text-rose-300',
        iconColor: 'text-rose-400'
      }
    case 'backlog':
      return {
        label: 'Backlog',
        containerStyle: 'bg-slate-900/90 border-slate-700/30 text-slate-300',
        iconColor: 'text-slate-400'
      }
    case 'pending':
      return {
        label: 'Pending',
        containerStyle: 'bg-indigo-950/90 border-indigo-500/30 text-indigo-300',
        iconColor: 'text-indigo-400'
      }
    default:
      return {
        label: 'In Library',
        containerStyle: 'bg-emerald-950/90 border-emerald-500/30 text-emerald-300',
        iconColor: 'text-emerald-400'
      }
  }
}

const isSeasonUnreleased = (s) => {
  if (!s) return false
  const epCount = s.episode_count || 0
  if (epCount === 0) return true
  if (s.air_date) {
    const airDate = new Date(s.air_date)
    const today = new Date()
    if (airDate > today) return true
  }
  return false
}

const getEpisodeAirDetails = (airDateStr) => {
  if (!airDateStr) return { formattedDate: null, daysRemaining: null, isUpcoming: false, countdownLabel: null }
  
  try {
    const [year, month, day] = airDateStr.split('-').map(Number)
    if (!year || !month || !day) return { formattedDate: airDateStr, daysRemaining: null, isUpcoming: false, countdownLabel: null }
    
    const airDate = new Date(year, month - 1, day)
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    
    const diffTime = airDate.getTime() - today.getTime()
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24))
    
    const formattedDate = airDate.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    })
    
    if (diffDays > 1) {
      return {
        formattedDate,
        daysRemaining: diffDays,
        isUpcoming: true,
        countdownLabel: `${diffDays} days remaining`
      }
    } else if (diffDays === 1) {
      return {
        formattedDate,
        daysRemaining: 1,
        isUpcoming: true,
        countdownLabel: 'Releases tomorrow'
      }
    } else if (diffDays === 0) {
      return {
        formattedDate,
        daysRemaining: 0,
        isUpcoming: true,
        countdownLabel: 'Releases today'
      }
    } else {
      return {
        formattedDate,
        daysRemaining: null,
        isUpcoming: false,
        countdownLabel: null
      }
    }
  } catch (e) {
    return { formattedDate: airDateStr, daysRemaining: null, isUpcoming: false, countdownLabel: null }
  }
}

const CastCarousel = ({ cast, navigate, type, tmdbId, seasons = [], currentSeasonNum = 1, currentEpisodesWatched = 0 }) => {
  const scrollRef = useRef(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(true)
  const [showAll, setShowAll] = useState(false)
  
  const [selectedCreditScope, setSelectedCreditScope] = useState('top_cast')
  const [activeCast, setActiveCast] = useState(cast || [])
  const [loadingCast, setLoadingCast] = useState(false)

  const isTv = type === 'tv' || (seasons && seasons.length > 0)

  useEffect(() => {
    if (!isTv || !tmdbId) {
      setActiveCast(cast || [])
      return
    }

    const fetchScopeCredits = async () => {
      setLoadingCast(true)
      try {
        if (selectedCreditScope === 'top_cast') {
          const data = await fetchTMDB(`/tv/${tmdbId}/aggregate_credits`)
          const rawCast = data?.cast || cast || []
          const formatted = rawCast.map(actor => ({
            id: actor.id,
            name: actor.name,
            profile_path: actor.profile_path,
            character: actor.roles?.[0]?.character || actor.character || 'Cast Member'
          }))
          setActiveCast(formatted.filter(a => a.profile_path || a.name))
        } else if (selectedCreditScope === 'current_ep') {
          const seasonNum = currentSeasonNum || 1
          const epNum = currentEpisodesWatched > 0 ? currentEpisodesWatched : 1
          const data = await fetchTMDB(`/tv/${tmdbId}/season/${seasonNum}/episode/${epNum}/credits`)
          const combined = [
            ...(data?.cast || []),
            ...(data?.guest_stars || [])
          ]
          const formatted = combined.map(actor => ({
            id: actor.id,
            name: actor.name,
            profile_path: actor.profile_path,
            character: actor.character || 'Episode Cast'
          }))
          setActiveCast(formatted.filter(a => a.profile_path || a.name))
        } else if (selectedCreditScope.startsWith('season_')) {
          const sNum = selectedCreditScope.replace('season_', '')
          const data = await fetchTMDB(`/tv/${tmdbId}/season/${sNum}/aggregate_credits`)
          const rawCast = data?.cast || []
          const formatted = rawCast.map(actor => ({
            id: actor.id,
            name: actor.name,
            profile_path: actor.profile_path,
            character: actor.roles?.[0]?.character || actor.character || `Season ${sNum} Cast`
          }))
          setActiveCast(formatted.filter(a => a.profile_path || a.name))
        }
      } catch (err) {
        console.error("Failed to fetch scope cast from TMDB:", err)
        setActiveCast(cast || [])
      } finally {
        setLoadingCast(false)
      }
    }

    fetchScopeCredits()
  }, [selectedCreditScope, tmdbId, isTv, currentSeasonNum, currentEpisodesWatched, cast])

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
  }, [activeCast])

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

  if ((!activeCast || activeCast.length === 0) && !loadingCast && !isTv) return null

  const epNumLabel = currentEpisodesWatched > 0 ? currentEpisodesWatched : 1

  return (
    <div className="relative group/cast">
      <div className="flex items-center justify-between gap-3 mb-3">
        {/* Dropdown / Header */}
        <div className="flex items-center gap-3">
          <h3 className="text-lg font-bold text-white">Cast</h3>
          {isTv && (
            <div className="relative flex items-center">
              <select
                value={selectedCreditScope}
                onChange={(e) => setSelectedCreditScope(e.target.value)}
                className="bg-[#101424] border border-slate-800 hover:border-slate-700 text-slate-200 font-normal text-xs sm:text-sm py-1 pl-2.5 pr-7 rounded-lg appearance-none cursor-pointer focus:outline-none focus:border-violet-500 transition-all shadow-sm"
              >
                <option value="top_cast">Top Cast</option>
                <option value="current_ep">
                  Current (S{currentSeasonNum} E{epNumLabel})
                </option>
                {seasons?.map(s => (
                  <option key={s.season_number} value={`season_${s.season_number}`}>
                    {s.name || `Season ${s.season_number}`}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400 absolute right-2 pointer-events-none" />
            </div>
          )}

          {loadingCast && (
            <span className="text-xs text-violet-400 font-semibold animate-pulse ml-2">Loading cast...</span>
          )}
        </div>

        {/* Action Controls (View All / Scroll Arrows) */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setShowAll(!showAll)}
            className="text-xs font-semibold text-violet-400 hover:text-violet-300 transition-colors cursor-pointer"
          >
            {showAll ? 'Show Carousel' : `View All (${activeCast.length})`}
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
      {loadingCast ? (
        <div className="h-44 flex items-center justify-center text-slate-500 text-xs animate-pulse">
          Fetching cast members...
        </div>
      ) : activeCast.length === 0 ? (
        <div className="h-28 flex items-center justify-center text-slate-500 text-xs italic">
          No cast members found for this selection.
        </div>
      ) : showAll ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5 max-h-[500px] overflow-y-auto pr-1">
          {activeCast.map(actor => (
            <div
              key={`${actor.id}-${actor.character}`}
              onClick={() => navigate(`/explore?type=person&id=${actor.id}&name=${encodeURIComponent(actor.name)}`, {
                state: { activeDetail: { type: 'person', id: actor.id, name: actor.name } }
              })}
              className="bg-[#101424] border border-slate-800 hover:border-violet-500/50 rounded-none overflow-hidden flex flex-col shadow-md group/actor cursor-pointer transition-all duration-300"
            >
              <div className="aspect-[3/4] w-full bg-slate-950 relative overflow-hidden">
                {actor.profile_path ? (
                  <img
                    src={`https://image.tmdb.org/t/p/w185${actor.profile_path}`}
                    alt={actor.name}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover/actor:scale-105"
                    loading="lazy"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-slate-600 bg-slate-900 font-bold text-2xl">
                    {actor.name.charAt(0)}
                  </div>
                )}
                <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-[#0d101d] via-[#0d101d]/90 to-transparent flex flex-col justify-end">
                  <span className="text-xs font-bold text-white truncate" title={actor.name}>
                    {actor.name}
                  </span>
                  <span className="text-[11px] text-violet-400 font-medium truncate mt-0.5" title={actor.character}>
                    {actor.character || 'Cast Member'}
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
            {activeCast.map(actor => (
              <div
                key={`${actor.id}-${actor.character}`}
                onClick={() => navigate(`/explore?type=person&id=${actor.id}&name=${encodeURIComponent(actor.name)}`, {
                  state: { activeDetail: { type: 'person', id: actor.id, name: actor.name } }
                })}
                className="w-[calc((100%-20px)/3)] sm:w-[calc((100%-50px)/6)] flex-shrink-0 bg-[#101424] hover:border-violet-500/50 rounded-none overflow-hidden flex flex-col shadow-md transition-all duration-300 hover:-translate-y-0.5 group/actor cursor-pointer border border-slate-800/60"
              >
                <div className="aspect-[3/4] w-full bg-slate-950 relative overflow-hidden">
                  {actor.profile_path ? (
                    <img
                      src={`https://image.tmdb.org/t/p/w185${actor.profile_path}`}
                      alt={actor.name}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover/actor:scale-105"
                      loading="lazy"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-slate-600 bg-slate-900 font-bold text-2xl">
                      {actor.name.charAt(0)}
                    </div>
                  )}
                  <div className="absolute inset-x-0 bottom-0 p-1.5 sm:p-2 bg-gradient-to-t from-[#0d101d] via-[#0d101d]/90 to-transparent flex flex-col justify-end">
                    <span className="text-[11px] sm:text-xs font-bold text-white truncate" title={actor.name}>
                      {actor.name}
                    </span>
                    <span className="text-[9px] sm:text-[10px] text-violet-400 font-medium truncate mt-0.5" title={actor.character}>
                      {actor.character || 'Cast Member'}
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

const getProviderUrl = (providerName = '', mainWatchLink = '', title = '') => {
  const name = providerName.toLowerCase()
  const encodedTitle = encodeURIComponent(title)

  if (name.includes('netflix')) {
    return `https://www.netflix.com/search?q=${encodedTitle}`
  }
  if (name.includes('prime') || name.includes('amazon')) {
    return `https://www.primevideo.com/search/ref=atv_sr_sug?phrase=${encodedTitle}`
  }
  if (name.includes('hotstar') || name.includes('disney')) {
    return `https://www.hotstar.com/in/explore?search=${encodedTitle}`
  }
  if (name.includes('jiocinema') || name.includes('jio')) {
    return `https://www.jiocinema.com/search/${encodedTitle}`
  }
  if (name.includes('zee')) {
    return `https://www.zee5.com/search?q=${encodedTitle}`
  }
  if (name.includes('sonyliv') || name.includes('sony')) {
    return `https://www.sonyliv.com/search?q=${encodedTitle}`
  }
  if (name.includes('apple')) {
    return `https://tv.apple.com/search?term=${encodedTitle}`
  }
  if (mainWatchLink) {
    return mainWatchLink
  }
  return `https://www.google.com/search?q=${encodeURIComponent(`Watch ${title} online`)}`
}

const getLetterboxdUrl = (title, year) => {
  if (!title) return ''
  const cleanTitle = title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '') // Remove special characters
    .trim()
    .replace(/\s+/g, '-') // Replace spaces with dashes
    .replace(/-+/g, '-') // Collapse multiple dashes
  const suffix = year ? `-${year}` : ''
  return `https://letterboxd.com/film/${cleanTitle}${suffix}/`
}

const formatRuntime = (mins) => {
  if (!mins) return ''
  const hrs = Math.floor(mins / 60)
  const remainingMins = mins % 60
  if (hrs > 0) {
    return `${hrs} hr${hrs > 1 ? 's' : ''}${remainingMins > 0 ? ` ${remainingMins} min${remainingMins !== 1 ? 's' : ''}` : ''}`
  }
  return `${mins} min${mins !== 1 ? 's' : ''}`
}

const LANGUAGE_NAMES = {
  'en': 'English',
  'ja': 'Japanese',
  'ko': 'Korean',
  'es': 'Spanish',
  'fr': 'French',
  'it': 'Italian',
  'de': 'German',
  'zh': 'Chinese',
  'cn': 'Chinese',
  'ru': 'Russian',
  'hi': 'Hindi',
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

const SeasonCard = ({ season, item, seasonsWatched, toggleSeasonWatched }) => {
  const [expanded, setExpanded] = useState(false)
  const [episodes, setEpisodes] = useState([])
  const [loading, setLoading] = useState(false)

  const handleExpand = async () => {
    if (!expanded) {
      if (episodes.length === 0) {
        setLoading(true)
        try {
          if (item.tmdb_id?.toString().startsWith('anilist_')) {
            const mockEpisodes = []
            for (let i = 1; i <= (season.episode_count || 12); i++) {
              mockEpisodes.push({
                id: `${item.tmdb_id}_ep_${i}`,
                episode_number: i,
                name: `Episode ${i}`,
                overview: `Watch Episode ${i} of ${item.title || 'Anime'}.`,
                still_path: null
              })
            }
            setEpisodes(mockEpisodes)
          } else {
            const data = await fetchTMDB(`/tv/${item.tmdb_id}/season/${season.season_number}`)
            setEpisodes(data.episodes || [])
          }
        } catch (err) {
          console.error(err)
        } finally {
          setLoading(false)
        }
      }
    }
    setExpanded(!expanded)
  }

  const isWatched = seasonsWatched.includes(season.season_number)

  return (
    <div className="flex flex-col bg-slate-900 border border-slate-800 rounded-xl overflow-hidden transition-colors hover:border-slate-700">
      <div
        className="flex items-center gap-4 p-3 cursor-pointer group"
        onClick={handleExpand}
      >
        <div className="w-12 h-16 bg-slate-800 rounded-none overflow-hidden flex-shrink-0">
          {season.poster_path ? (
            <img src={`https://image.tmdb.org/t/p/w92${season.poster_path}`} alt={season.name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-slate-700 text-xs text-center p-1">No Img</div>
          )}
        </div>
        <div className="flex-1">
          <h4 className="font-bold text-slate-200 text-sm group-hover:text-violet-400 transition-colors flex items-center gap-2">
            {season.name}
            {expanded ? <ChevronUp className="w-4 h-4 text-slate-500" /> : <ChevronDown className="w-4 h-4 text-slate-500" />}
          </h4>
          <p className="text-xs text-slate-500">{season.episode_count} Episodes • {season.air_date ? season.air_date.split('-')[0] : 'TBA'}</p>
        </div>
        {!item.isExplore && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              toggleSeasonWatched(season.season_number)
            }}
            className={`w-8 h-8 rounded-full flex items-center justify-center border transition-all cursor-pointer z-10 ${isWatched
              ? 'bg-emerald-500 border-emerald-400 text-white shadow-[0_0_10px_rgba(16,185,129,0.3)]'
              : 'bg-slate-800 border-slate-700 text-slate-500 hover:text-slate-300 hover:border-slate-500'
              }`}
            title={isWatched ? "Mark Unwatched" : "Mark Watched"}
          >
            <Check className={`w-4 h-4 ${isWatched ? 'opacity-100' : 'opacity-50'}`} />
          </button>
        )}
      </div>

      {/* Expanded Episodes List */}
      {expanded && (
        <div className="border-t border-slate-800 bg-slate-950/50 p-4 max-h-96 overflow-y-auto">
          {loading ? (
            <div className="text-center text-slate-500 text-xs py-4 flex items-center justify-center gap-2">
              <span className="w-4 h-4 border-2 border-violet-500/30 border-t-violet-500 rounded-full animate-spin" />
              Loading episodes...
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              {episodes.length === 0 && <p className="text-xs text-slate-500">No episodes found.</p>}
              {episodes.map(ep => (
                <div key={ep.id} className="flex gap-4 items-start border-b border-slate-800/50 pb-4 last:border-0 last:pb-0">
                  <div className="w-28 sm:w-32 aspect-video bg-slate-800 rounded-lg flex-shrink-0 overflow-hidden border border-slate-700/50">
                    {ep.still_path ? (
                      <img src={`https://image.tmdb.org/t/p/w185${ep.still_path}`} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-slate-600 text-xs">No Img</div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h5 className="text-sm font-bold text-slate-200 truncate flex items-center gap-2">
                      <span className="text-violet-400">E{ep.episode_number}</span>
                      {ep.name}
                    </h5>
                    <p className="text-xs text-slate-400 line-clamp-3 mt-1.5 leading-relaxed">
                      {ep.overview || "No description available."}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}

export default function MediaDetails({ items, onUpdateItem, onRemoveItem, onAddItem, sources = [], downloadSources = [], user = null }) {
  const { id, type, tmdb_id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()

  const [addStatus, setAddStatus] = useState('planned')
  const [addReview, setAddReview] = useState('')
  const [isStatusModalOpen, setIsStatusModalOpen] = useState(false)
  const [showImageModal, setShowImageModal] = useState(false)
  const [imageModalType, setImageModalType] = useState('posters')

  let item = items.find(i => i.id === id)
  if (item && item.status === 'list_only') {
    item = { ...item, isExplore: true }
  }
  if (!item && location.state?.addedItem && location.state.addedItem.id === id) {
    const stateItem = location.state.addedItem
    item = stateItem.status === 'list_only' ? { ...stateItem, isExplore: true } : stateItem
  }

  // If it's an explore route, we check if it's already in our items
  if (!item && tmdb_id && type) {
    const existingAnime = items.find(i => 
      i.type === 'anime' && (
        i.tmdb_id?.toString() === tmdb_id.toString() ||
        i.id === tmdb_id ||
        (i.mal_id && tmdb_id.toString() === i.mal_id.toString())
      ) && i.status !== 'list_only'
    )
    if (existingAnime) {
      navigate(`/media/${existingAnime.id}`, { replace: true })
      return null
    }

    const existing = items.find(i => i.tmdb_id && i.tmdb_id.toString() === tmdb_id.toString() && (i.type === type || (i.type === 'anime' && type === 'tv')) && i.status !== 'list_only')
    const listOnlyItem = items.find(i => i.tmdb_id && i.tmdb_id.toString() === tmdb_id.toString() && i.type === type && i.status === 'list_only')
    if (existing) {
      item = existing
    } else if (listOnlyItem) {
      item = { ...listOnlyItem, isExplore: true }
    } else {
      item = { tmdb_id, type, isExplore: true }
    }
  }

  const [details, setDetails] = useState(null)
  const [loading, setLoading] = useState(false)
  const [omdbData, setOmdbData] = useState(null)
  const [loadingOmdb, setLoadingOmdb] = useState(false)
  const [currentSeasonDetails, setCurrentSeasonDetails] = useState(null)
  const [isTrailerOpen, setIsTrailerOpen] = useState(false)
  const [isPlayerOpen, setIsPlayerOpen] = useState(false)
  const [isDownloadOpen, setIsDownloadOpen] = useState(false)
  const [isTorrentModalOpen, setIsTorrentModalOpen] = useState(false)
  const [torrentModalProvider, setTorrentModalProvider] = useState('yts')
  const [activeSource, setActiveSource] = useState('')
  const [collectionDetails, setCollectionDetails] = useState(null)
  const [loadingCollection, setLoadingCollection] = useState(false)
  const [recommendations, setRecommendations] = useState([])
  const [similar, setSimilar] = useState([])
  const recsScrollRef = useRef(null)
  const similarScrollRef = useRef(null)
  const [selectedSeason, setSelectedSeason] = useState(1)
  const [selectedEpisode, setSelectedEpisode] = useState(1)
  const [rtData, setRtData] = useState(null)
  const [loadingRt, setLoadingRt] = useState(false)
  const [showAllProviders, setShowAllProviders] = useState(false)
  const [seasonModalSeason, setSeasonModalSeason] = useState(null)
  const [activeDetailsTab, setActiveDetailsTab] = useState('overview')
  const [episodeView, setEpisodeView] = useState('grid-small')
  const [episodeSearchQuery, setEpisodeSearchQuery] = useState('')
  const [isEpisodeSearchOpen, setIsEpisodeSearchOpen] = useState(false)
  const [episodesTabSeason, setEpisodesTabSeason] = useState(1)
  const [seasonEpisodesCache, setSeasonEpisodesCache] = useState({})
  const [loadingEpisodes, setLoadingEpisodes] = useState(false)

  // Unofficial Stream links state
  const [unofficialLinks, setUnofficialLinks] = useState(() => {
    try {
      const saved = localStorage.getItem('cinelog_unofficial_stream_links')
      if (saved) {
        const parsed = JSON.parse(saved)
        if (Array.isArray(parsed) && parsed.length > 0) return parsed
      }
    } catch (e) {
      console.error('Failed to parse unofficial stream links:', e)
    }
    return DEFAULT_UNOFFICIAL_LINKS
  })

  // Sync unofficial stream links with Firebase
  useEffect(() => {
    let isMounted = true

    const syncLinksWithFirebase = async (uid) => {
      if (!uid) return
      try {
        const cloudLinks = await loadFirebaseUnofficialLinks(uid)
        if (!isMounted) return
        if (Array.isArray(cloudLinks) && cloudLinks.length > 0) {
          setUnofficialLinks(cloudLinks)
          try {
            localStorage.setItem('cinelog_unofficial_stream_links', JSON.stringify(cloudLinks))
          } catch (e) {
            console.error('Failed to save cloud links to localStorage:', e)
          }
        } else {
          // If no links in cloud, upload current local links to Firebase
          const currentToSave = unofficialLinks.length > 0 ? unofficialLinks : DEFAULT_UNOFFICIAL_LINKS
          await saveFirebaseUnofficialLinks(uid, currentToSave)
        }
      } catch (err) {
        console.error('Failed to sync unofficial links with Firebase:', err)
      }
    }

    const currentUid = user?.uid || getFirebaseAuth()?.currentUser?.uid
    if (currentUid) {
      syncLinksWithFirebase(currentUid)
    }

    const unsubscribe = onFirebaseAuthStateChanged((u) => {
      if (u?.uid && isMounted) {
        syncLinksWithFirebase(u.uid)
      }
    })

    return () => {
      isMounted = false
      if (typeof unsubscribe === 'function') unsubscribe()
    }
  }, [user?.uid])
  const [isUnofficialMenuOpen, setIsUnofficialMenuOpen] = useState(false)
  const [isUnofficialModalOpen, setIsUnofficialModalOpen] = useState(false)
  const [isAddingUnofficial, setIsAddingUnofficial] = useState(false)
  const [editingUnofficialId, setEditingUnofficialId] = useState(null)
  const [modalName, setModalName] = useState('')
  const [modalUrl, setModalUrl] = useState('')
  const [modalIcon, setModalIcon] = useState('')
  const [unofficialError, setUnofficialError] = useState('')
  const modalUrlInputRef = useRef(null)

  const tmdbId = item?.tmdb_id || details?.id

  // Calculate TV season list from details
  const allSeasons = details?.seasons?.filter(s => s.season_number > 0) || []
  const seasonsList = allSeasons.length > 0 ? allSeasons : [{ season_number: 1, episode_count: 24, name: 'Season 1' }]

  // Find current season's max episodes
  const currentSeasonObj = seasonsList.find(s => s.season_number === selectedSeason)
  const currentSeasonMaxEpisodes = currentSeasonObj ? currentSeasonObj.episode_count : 24

  // Max seasons and last season episode count
  const maxSeasonsNum = seasonsList.length > 0 ? Math.max(...seasonsList.map(s => s.season_number)) : 1
  const lastSeasonObj = seasonsList.find(s => s.season_number === maxSeasonsNum)
  const maxEpisodesInLastSeason = lastSeasonObj ? lastSeasonObj.episode_count : 24

  const handlePrevEpisode = () => {
    if (selectedEpisode > 1) {
      setSelectedEpisode(prev => prev - 1)
    } else if (selectedSeason > 1) {
      const prevSeasonNum = selectedSeason - 1
      const prevSeasonObj = seasonsList.find(s => s.season_number === prevSeasonNum)
      const prevSeasonMaxEpisodes = prevSeasonObj ? prevSeasonObj.episode_count : 24
      setSelectedSeason(prevSeasonNum)
      setSelectedEpisode(prevSeasonMaxEpisodes)
    }
  }

  const handleNextEpisode = () => {
    if (selectedEpisode < currentSeasonMaxEpisodes) {
      setSelectedEpisode(prev => prev + 1)
    } else {
      const nextSeasonNum = selectedSeason + 1
      const hasNextSeason = seasonsList.some(s => s.season_number === nextSeasonNum)
      if (hasNextSeason) {
        setSelectedSeason(nextSeasonNum)
        setSelectedEpisode(1)
      }
    }
  }

  // Helper to format source URLs dynamically for movies and TV shows
  const resolveSourceUrl = (sourceOrUrl, tmdbId, type, season, episode) => {
    if (!sourceOrUrl) return ''
    const isTv = type === 'tv'
    const s = season || 1
    const e = episode || 1

    let urlTemplate = ''
    if (typeof sourceOrUrl === 'string') {
      urlTemplate = sourceOrUrl
    } else {
      urlTemplate = (isTv && sourceOrUrl.tv_url) ? sourceOrUrl.tv_url : (sourceOrUrl.url || '')
    }

    if (!urlTemplate) return ''
    let formattedUrl = urlTemplate

    const seasonRegex = /\{season\}|:season|\[season\]|%season%|\$season/gi
    const episodeRegex = /\{episode\}|:episode|\[episode\]|%episode%|\$episode/gi
    const idRegex = /\{id\}|:id|\[id\]|%id%|\$id|\{tmdb\}|:tmdb/gi

    // If template has explicit {season} or {episode} placeholders
    if (seasonRegex.test(formattedUrl) || episodeRegex.test(formattedUrl)) {
      formattedUrl = formattedUrl
        .replace(seasonRegex, s)
        .replace(episodeRegex, e)
        .replace(idRegex, tmdbId || '')
      return formattedUrl
    }

    const idReplacement = isTv ? `${tmdbId}/${s}/${e}` : (tmdbId || '')

    if (isTv) {
      formattedUrl = formattedUrl.replace('/movie/', '/tv/')
    }

    if (idRegex.test(formattedUrl)) {
      formattedUrl = formattedUrl.replace(idRegex, idReplacement)
    } else {
      formattedUrl = formattedUrl.endsWith('/')
        ? `${formattedUrl}${idReplacement}`
        : `${formattedUrl}/${idReplacement}`
    }
    return formattedUrl
  }

  // Format sources dynamically
  const movieSources = sources.map(source => ({
    id: source.id,
    name: source.name,
    url: resolveSourceUrl(source, tmdbId, item?.type, selectedSeason, selectedEpisode)
  }))
  const currentSourceUrl = movieSources.find(s => s.id === activeSource)?.url || ''

  // Format download sources dynamically
  const resolvedDownloadSources = downloadSources.map(source => ({
    id: source.id,
    name: source.name,
    url: resolveSourceUrl(source, tmdbId, item?.type, selectedSeason, selectedEpisode)
  }))


  useEffect(() => {
    if (sources && sources.length > 0) {
      setActiveSource(sources[0].id)
    }
  }, [sources, tmdbId])

  useEffect(() => {
    // Only reset details if navigating to a DIFFERENT item
    const isSameTmdbItem = details && tmdbId && details.id?.toString() === tmdbId?.toString()
    if (!isSameTmdbItem) {
      setDetails(null)
      setCollectionDetails(null)
      setCurrentSeasonDetails(null)
      setSeasonEpisodesCache({})
      setActiveDetailsTab('overview')
      setEpisodeSearchQuery('')
      setIsEpisodeSearchOpen(false)
      setRecommendations([])
      setSimilar([])
    }
    setIsTrailerOpen(false)
    setIsPlayerOpen(false)
    setIsDownloadOpen(false)
    setSelectedSeason(item?.season_number || 1)
    setSelectedEpisode(1)
    if (sources && sources.length > 0) {
      setActiveSource(sources[0].id)
    } else {
      setActiveSource('')
    }
    if (!isSameTmdbItem) {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }, [id, type, tmdb_id, sources])

  useEffect(() => {
    const loadCollection = async () => {
      if (details?.belongs_to_collection?.id) {
        setLoadingCollection(true)
        try {
          const colData = await fetchTMDB(`/collection/${details.belongs_to_collection.id}`)
          setCollectionDetails(colData)
        } catch (error) {
          console.error("Failed to fetch collection details from TMDB:", error)
        } finally {
          setLoadingCollection(false)
        }
      } else {
        setCollectionDetails(null)
      }
    }
    loadCollection()
  }, [details?.belongs_to_collection?.id])

  useEffect(() => {
    const loadRecsAndSimilar = async () => {
      if (item && item.tmdb_id && item.type !== 'game') {
        try {
          const [recsData, similarData] = await Promise.all([
            fetchTMDB(`/${item.type}/${item.tmdb_id}/recommendations`),
            fetchTMDB(`/${item.type}/${item.tmdb_id}/similar`)
          ])
          setRecommendations(recsData?.results || [])
          setSimilar(similarData?.results || [])
        } catch (error) {
          console.error("Failed to fetch recommendations/similar items:", error)
        }
      } else {
        setRecommendations([])
        setSimilar([])
      }
    }
    loadRecsAndSimilar()
  }, [item?.tmdb_id, item?.type])

  useEffect(() => {
    const loadDetails = async () => {
      if (item && item.tmdb_id && item.type !== 'game' && (!details || details.id?.toString() !== item.tmdb_id.toString())) {
        setLoading(true)
        try {
          // Append credits, release_dates (movies), content_ratings (tv), watch/providers, videos, external_ids, images
          const data = await fetchTMDB(`/${item.type}/${item.tmdb_id}`, {
            append_to_response: 'credits,release_dates,content_ratings,watch/providers,videos,external_ids,images'
          })

          // If this is Japanese animation (Anime) and opened via explore, seamlessly redirect to dedicated AnimeDetails page
          const isAnimeAnimation = (data.original_language === 'ja' || data.origin_country?.includes('JP')) &&
            data.genres?.some(g => g.id === 16 || g.name === 'Animation')
          
          if (isAnimeAnimation && !id) {
            navigate(`/explore/anime/${item.tmdb_id}`, { replace: true })
            return
          }

          setDetails(data)
        } catch (error) {
          console.error("Failed to fetch extended details:", error)
        } finally {
          setLoading(false)
        }
      }
    }
    loadDetails()
  }, [item?.tmdb_id, item?.type, details])

  useEffect(() => {
    const loadOmdb = async () => {
      const targetImdbId = details?.external_ids?.imdb_id || details?.imdb_id
      const targetTitle = item?.title || details?.title || details?.name
      const targetYear = item?.release_year || (details?.release_date || details?.first_air_date || '').split('-')[0]
      const targetType = item?.type || type

      if (targetImdbId || targetTitle) {
        setLoadingOmdb(true)
        const omdbRes = await fetchOMDBData({
          imdbId: targetImdbId,
          title: targetTitle,
          year: targetYear,
          type: targetType
        })
        setOmdbData(omdbRes)
        setLoadingOmdb(false)
      }
    }

    if (details || item) {
      loadOmdb()
    }
  }, [details?.external_ids?.imdb_id, details?.imdb_id, details?.title, details?.name, item?.title, item?.release_year, item?.type, type])

  useEffect(() => {
    let isMounted = true
    const loadRottenTomatoes = async () => {
      const targetTitle = item?.title || details?.title || details?.name
      const targetYear = item?.release_year || (details?.release_date || details?.first_air_date || '').split('-')[0]
      const targetType = item?.type || type

      if (!targetTitle) {
        setRtData(null)
        setLoadingRt(false)
        return
      }

      setLoadingRt(true)
      try {
        const rtRes = await fetchRottenTomatoesData({
          title: targetTitle,
          type: targetType,
          year: targetYear
        })
        if (isMounted) {
          setRtData(rtRes)
        }
      } catch (err) {
        console.warn('Rotten Tomatoes fetch error:', err)
      } finally {
        if (isMounted) {
          setLoadingRt(false)
        }
      }
    }

    if (details || item) {
      loadRottenTomatoes()
    }

    return () => {
      isMounted = false
    }
  }, [details?.title, details?.name, details?.release_date, details?.first_air_date, item?.title, item?.release_year, item?.type, type])

  useEffect(() => {
    const allSeasons = details?.seasons?.filter(s => s.season_number > 0) || []
    const seasonsWatched = item?.seasons_watched || []
    const targetSeasonNum = item?.season_number ||
      allSeasons.find(s => !seasonsWatched.includes(s.season_number))?.season_number ||
      1

    const targetTmdbId = item?.tmdb_id || details?.id || tmdbId

    if (targetTmdbId && (item?.type === 'tv' || type === 'tv' || details?.first_air_date)) {
      if (currentSeasonDetails?.season_number === targetSeasonNum && currentSeasonDetails?._tmdb_id?.toString() === targetTmdbId?.toString()) {
        return
      }
      const fetchSeason = async () => {
        try {
          const data = await fetchTMDB(`/tv/${targetTmdbId}/season/${targetSeasonNum}`)
          if (data) {
            setCurrentSeasonDetails({ ...data, season_number: targetSeasonNum, _tmdb_id: targetTmdbId })
            if (data.episodes) {
              setSeasonEpisodesCache(prev => ({
                ...prev,
                [targetSeasonNum]: data.episodes
              }))
            }
          }
        } catch (error) {
          console.error("Failed to fetch season details:", error)
        }
      }
      fetchSeason()
    }
  }, [details?.id, item?.tmdb_id, item?.type, item?.season_number, type, tmdbId, details])

  if (!item) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-slate-400">
        <h2 className="text-xl font-bold mb-4">Item not found</h2>
        <button onClick={() => navigate('/')} className="text-violet-400 hover:underline">Return to Watchlist</button>
      </div>
    )
  }

  const title = item.title || details?.title || details?.name || 'Loading...'
  const posterPath = item.poster_path || details?.poster_path
  const releaseYear = item.release_year || (details?.release_date || details?.first_air_date || '').split('-')[0]

  const handleAddItemFromDetails = async () => {
    if (!onAddItem) return
    const releaseYearStr = releaseYear || ''
    const itemType = item?.type || type
    const targetTmdbId = tmdbId ? tmdbId.toString() : (item.tmdb_id ? item.tmdb_id.toString() : '')

    // Check if an item already exists in items
    const existingMatch = items.find(i => 
      (item.id && i.id === item.id) ||
      (i.tmdb_id && targetTmdbId && i.tmdb_id.toString() === targetTmdbId && i.type === itemType && (itemType !== 'tv' || (i.season_number || 1) === selectedSeason))
    )

    if (existingMatch && onUpdateItem) {
      const updates = {
        status: addStatus,
        review: addReview.trim(),
        rating: item.rating || 0,
        ...(itemType === 'tv' && {
          season_number: selectedSeason,
          season_progress: addStatus === 'watching' ? { [selectedSeason]: 1 } : { [selectedSeason]: 0 },
          ...(addStatus === 'completed' && seasons.length > 0 && {
            seasons_watched: seasons.map(s => s.season_number)
          })
        })
      }
      await onUpdateItem(existingMatch.id, updates)
      navigate(`/media/${existingMatch.id}`, { replace: true })
      return
    }

    // Country detection logic
    const getCountryCode = () => {
      if (details?.origin_country && Array.isArray(details.origin_country) && details.origin_country.length > 0) {
        return details.origin_country[0];
      }
      if (details?.production_countries && Array.isArray(details.production_countries) && details.production_countries.length > 0) {
        return details.production_countries[0].iso_3166_1 || 'US';
      }
      return 'US';
    }

    const newItem = {
      title: title,
      type: itemType,
      tmdb_id: targetTmdbId,
      poster_path: posterPath,
      release_year: releaseYearStr,
      status: addStatus,
      review: addReview.trim(),
      country: getCountryCode(),
      original_language: details?.original_language || 'en',
      vote_average: details?.vote_average || 0,
      popularity: details?.popularity || 0,
      ...(itemType === 'tv' && {
        season_number: selectedSeason,
        season_progress: addStatus === 'watching' ? { [selectedSeason]: 1 } : { [selectedSeason]: 0 },
        ...(addStatus === 'completed' && seasons.length > 0 && {
          seasons_watched: seasons.map(s => s.season_number)
        })
      })
    }

    const added = await onAddItem(newItem)
    if (added && added.id) {
      navigate(`/media/${added.id}`, { replace: true, state: { addedItem: added } })
    }
  }

  const getTypeLabel = () => {
    if (item.type === 'movie') return 'Movie'
    if (item.type === 'tv') return 'TV Show'
    return 'Game'
  }

  const getStatusLabel = (status) => {
    if (status === 'completed') return item.type === 'game' ? 'Beaten' : 'Completed'
    if (status === 'watching') return item.type === 'game' ? 'Playing' : 'Watching'
    if (status === 'pending') return item.type === 'tv' ? 'Up Next' : 'Pending'
    if (status === 'planned') return 'Planned'
    if (status === 'backlog') return 'Backlog'
    return 'Planned'
  }

  const getStatusBadgeColor = (status) => {
    if (!status) return 'bg-slate-800 text-slate-300 border-slate-700'
    switch (status) {
      case 'completed': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
      case 'watching': return 'bg-sky-500/10 text-sky-400 border-sky-500/20'
      case 'pending': return 'bg-rose-500/10 text-rose-450 border-rose-500/20'
      case 'planned': return 'bg-amber-500/10 text-amber-400 border-amber-500/20'
      case 'backlog': return 'bg-purple-500/10 text-purple-400 border-purple-500/20'
      default: return 'bg-slate-500/10 text-slate-400 border-slate-500/20'
    }
  }

  const getStatusDetails = (statusKey, isGame, isTv) => {
    switch (statusKey) {
      case 'completed':
        return {
          label: isGame ? 'Beaten (Completed)' : 'Completed',
          description: 'Finished watching/playing',
          icon: CheckSquare,
          iconBg: 'bg-emerald-500/15',
          iconColor: 'text-emerald-400',
          badgeStyle: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
        }
      case 'watching':
        return {
          label: isGame ? 'Playing Now' : 'Watching Now',
          description: 'Currently in progress',
          icon: Eye,
          iconBg: 'bg-violet-500/15',
          iconColor: 'text-violet-400',
          badgeStyle: 'bg-violet-500/10 text-violet-400 border-violet-500/20'
        }
      case 'pending':
        return {
          label: isTv ? 'Up Next' : 'Pending',
          description: 'Up next in queue',
          icon: Clock,
          iconBg: 'bg-amber-500/15',
          iconColor: 'text-amber-400',
          badgeStyle: 'bg-amber-500/10 text-amber-400 border-amber-500/20'
        }
      case 'planned':
        return {
          label: isGame ? 'Plan to Play' : 'Plan to Watch',
          description: 'Saved to watch later',
          icon: Bookmark,
          iconBg: 'bg-sky-500/15',
          iconColor: 'text-sky-400',
          badgeStyle: 'bg-sky-500/10 text-sky-400 border-sky-500/20'
        }
      case 'backlog':
      default:
        return {
          label: 'Backlog',
          description: 'On low priority backlog',
          icon: Tag,
          iconBg: 'bg-slate-800',
          iconColor: 'text-slate-400',
          badgeStyle: 'bg-slate-800/80 text-slate-400 border-slate-700/80'
        }
    }
  }

  // Derived TMDB Data
  const backdropUrl = details?.backdrop_path
    ? `https://image.tmdb.org/t/p/original${details.backdrop_path}`
    : null;

  // Alternate portrait poster for mobile screens (distinct from main movie poster)
  const mobileBannerUrl = (() => {
    const posters = details?.images?.posters || []
    const cleanMainPoster = (posterPath || details?.poster_path || '')
      .split('?')[0]
      .replace(/^.*\/t\/p\/[^\/]+/, '')
      .replace(/^\//, '')

    // Filter out posters that match the main movie poster
    const alternatePosters = posters.filter(p => {
      if (!p.file_path) return false
      const cleanPath = p.file_path.replace(/^\//, '')
      return cleanPath !== cleanMainPoster
    })

    // Sort alternate posters: prioritize English or neutral language, then highest vote count
    const sorted = [...alternatePosters].sort((a, b) => {
      const aEn = a.iso_639_1 === 'en' || !a.iso_639_1 ? 1 : 0
      const bEn = b.iso_639_1 === 'en' || !b.iso_639_1 ? 1 : 0
      if (aEn !== bEn) return bEn - aEn
      return (b.vote_count || 0) - (a.vote_count || 0)
    })

    const selectedPoster = sorted[0]
    if (selectedPoster?.file_path) {
      return `https://image.tmdb.org/t/p/original${selectedPoster.file_path}`
    }
    return backdropUrl
  })()

  // Official TMDB Logo for hero banner (with fallback to normal title)
  const [logoError, setLogoError] = useState(false)
  const [fetchedLogoUrl, setFetchedLogoUrl] = useState(null)

  useEffect(() => {
    setLogoError(false)
    setFetchedLogoUrl(null)
  }, [item?.tmdb_id, item?.id, details?.id])

  const officialLogoUrl = useMemo(() => {
    if (logoError) return null
    const logos = details?.images?.logos
    if (Array.isArray(logos) && logos.length > 0) {
      return getBestLogoUrl(logos)
    }
    return null
  }, [details?.images?.logos, logoError])

  useEffect(() => {
    if (officialLogoUrl || logoError) return
    const targetId = item?.tmdb_id || details?.id
    const targetType = item?.type || type
    if (targetId && targetType && targetType !== 'game' && targetType !== 'anime') {
      fetchTMDBLogo(targetType, targetId).then(url => {
        if (url) setFetchedLogoUrl(url)
      })
    }
  }, [officialLogoUrl, logoError, item?.tmdb_id, details?.id, item?.type, type])

  const finalLogoUrl = !logoError ? (officialLogoUrl || fetchedLogoUrl) : null

  const synopsis = details?.overview || 'No synopsis available.'
  const runtime = details?.runtime || (details?.episode_run_time ? details.episode_run_time[0] : null)

  // Find Director, Writer, Country & Formatted Date
  const crew = details?.credits?.crew || []
  const directorObj = crew.find(member => member.job === 'Director') || details?.created_by?.[0]
  const directorName = directorObj ? directorObj.name : 'Unknown'
  const writerName = crew.find(member => member.job === 'Writer' || member.job === 'Screenplay' || member.department === 'Writing')?.name || 'Unknown'
  const productionCountry = details?.production_countries?.[0]?.name || details?.origin_country?.[0] || 'US'

  const releaseDateRaw = details?.release_date || details?.first_air_date || item?.created_at
  const releaseDateFormatted = releaseDateRaw ? new Date(releaseDateRaw).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : 'Unknown'

  // External IDs & Links
  const imdbId = details?.external_ids?.imdb_id || details?.imdb_id
  const homepage = details?.homepage
  const wikidataId = details?.external_ids?.wikidata_id
  const wikipediaUrl = wikidataId ? `https://www.wikidata.org/wiki/${wikidataId}` : null

  // Cast (All cast members)
  const cast = (details?.credits?.cast || []).filter(actor => actor.profile_path || actor.name)

  const userWatchedPart = (partId) => {
    return items.find(i => i.type === 'movie' && i.tmdb_id === partId.toString() && i.status !== 'list_only')
  }

  const sortedParts = collectionDetails?.parts
    ? [...collectionDetails.parts].sort((a, b) => {
      const dateA = a.release_date || '9999-12-31'
      const dateB = b.release_date || '9999-12-31'
      return dateA.localeCompare(dateB)
    })
    : []

  const collectionScrollRef = useRef(null)
  const [canScrollLeftCollection, setCanScrollLeftCollection] = useState(false)
  const [canScrollRightCollection, setCanScrollRightCollection] = useState(true)

  const checkCollectionScroll = () => {
    if (collectionScrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = collectionScrollRef.current
      setCanScrollLeftCollection(scrollLeft > 10)
      setCanScrollRightCollection(scrollLeft + clientWidth < scrollWidth - 10)
    }
  }

  useEffect(() => {
    checkCollectionScroll()
    const el = collectionScrollRef.current
    if (el) {
      el.addEventListener('scroll', checkCollectionScroll)
      window.addEventListener('resize', checkCollectionScroll)
    }
    return () => {
      if (el) el.removeEventListener('scroll', checkCollectionScroll)
      window.removeEventListener('resize', checkCollectionScroll)
    }
  }, [collectionDetails, sortedParts])

  const scrollCollection = (direction) => {
    if (collectionScrollRef.current) {
      const { scrollLeft, clientWidth } = collectionScrollRef.current
      const amount = clientWidth * 0.75
      collectionScrollRef.current.scrollTo({
        left: direction === 'left' ? scrollLeft - amount : scrollLeft + amount,
        behavior: 'smooth'
      })
    }
  }

  const scrollRow = (ref, direction) => {
    if (ref.current) {
      const { scrollLeft, clientWidth } = ref.current
      const amount = clientWidth * 0.75
      ref.current.scrollTo({
        left: direction === 'left' ? scrollLeft - amount : scrollLeft + amount,
        behavior: 'smooth'
      })
    }
  }

  // Trailer
  const videos = details?.videos?.results || []
  const trailer = videos.find(v => v.type === 'Trailer' && v.site === 'YouTube') || videos.find(v => v.site === 'YouTube')

  // Content Rating (PG-13, TV-MA, etc)
  let contentRating = 'NR'
  if (item.type === 'movie' && details?.release_dates?.results) {
    const usRelease = details.release_dates.results.find(r => r.iso_3166_1 === 'US')
    if (usRelease && usRelease.release_dates.length > 0) {
      contentRating = usRelease.release_dates[0].certification || 'NR'
    }
  } else if (item.type === 'tv' && details?.content_ratings?.results) {
    const usRating = details.content_ratings.results.find(r => r.iso_3166_1 === 'US')
    if (usRating) {
      contentRating = usRating.rating || 'NR'
    }
  }

  // Where to watch (India)
  const providerData = details?.['watch/providers']?.results?.IN
  const watchProviders = [
    ...(providerData?.flatrate || []),
    ...(providerData?.rent || []),
    ...(providerData?.buy || [])
  ].reduce((acc, current) => {
    const x = acc.find(item => item.provider_id === current.provider_id)
    if (!x) {
      return acc.concat([current])
    } else {
      return acc
    }
  }, []).filter(provider => {
    const name = (provider.provider_name || '').toLowerCase()
    return !name.includes('youtube') && 
           !name.includes('google play') && 
           !name.includes('play store') && 
           !name.includes('playstore')
  })

  const formatUSD = (num) => {
    if (!num || num <= 0) return null
    if (num >= 1000000000) {
      return `$${parseFloat((num / 1000000000).toFixed(2))} Billion`
    }
    if (num >= 1000000) {
      return `$${parseFloat((num / 1000000).toFixed(2))} Million`
    }
    return `$${num.toLocaleString()}`
  }

  const budgetRaw = formatUSD(details?.budget)
  const revenueRaw = formatUSD(details?.revenue)

  const budgetINR = (() => {
    if (!details?.budget) return null
    const crores = (details.budget * 95) / 10000000
    return `${crores.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })} Crores`
  })()

  const revenueINR = (() => {
    if (!details?.revenue) return null
    const crores = (details.revenue * 95) / 10000000
    return `${crores.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })} Crores`
  })()

  // TV Seasons from TMDB details
  const seasons = details?.seasons?.filter(s => s.season_number > 0) || []

  // Derived Ratings for IMDB, Tomatometer, Popcornmeter
  const displayImdb = omdbData?.imdbRating
    ? omdbData.imdbRating
    : (details?.vote_average > 0 ? details.vote_average.toFixed(1) : 'N/A')

  const displayTomatometer = rtData?.tomatometer
    ? rtData.tomatometer
    : (omdbData?.rottenTomatoes ? omdbData.rottenTomatoes : 'N/A')

  const displayPopcornmeter = rtData?.popcornmeter
    ? rtData.popcornmeter
    : (details?.vote_average > 0 ? `${Math.round(details.vote_average * 10)}%` : 'N/A')

  // Data Array Config for RATINGS & SCORES
  const ratingCards = [
    {
      id: 'imdb',
      label: 'IMDb Rating',
      sublabel: omdbData?.imdbVotes ? `${omdbData.imdbVotes} votes` : 'IMDb Rating',
      score: displayImdb,
      maxScore: '/10',
      url: (imdbId || omdbData?.imdbID)
        ? `https://www.imdb.com/title/${imdbId || omdbData?.imdbID}`
        : `https://www.imdb.com/find/?q=${encodeURIComponent(title)}`,
      borderClass: 'border-[#f5c518]/25 hover:border-[#f5c518]/60',
      badge: (
        <img
          src="https://upload.wikimedia.org/wikipedia/commons/6/69/IMDB_Logo_2016.svg"
          alt="IMDb"
          className="w-9 h-9 object-contain flex-shrink-0"
        />
      )
    },
    {
      id: 'tomatometer',
      label: 'Tomatometer',
      sublabel: 'Tomatometer',
      score: displayTomatometer,
      maxScore: null,
      url: rtData?.url || `https://www.rottentomatoes.com/search?search=${encodeURIComponent(title)}`,
      borderClass: 'border-rose-500/20 hover:border-rose-500/50',
      badge: (
        <img
          src="https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Rotten_Tomatoes.svg/250px-Rotten_Tomatoes.svg.png"
          alt="Tomatometer"
          className="w-9 h-9 object-contain flex-shrink-0"
        />
      )
    },
    {
      id: 'audience',
      label: 'Popcornmeter',
      sublabel: 'Popcornmeter',
      score: displayPopcornmeter,
      maxScore: null,
      url: rtData?.url || (tmdbId ? `https://www.themoviedb.org/${item.type || 'movie'}/${tmdbId}` : '#'),
      borderClass: 'border-amber-500/20 hover:border-amber-500/50',
      badge: (
        <img
          src="https://upload.wikimedia.org/wikipedia/commons/thumb/d/da/Rotten_Tomatoes_positive_audience.svg/960px-Rotten_Tomatoes_positive_audience.svg.png"
          alt="Popcornmeter"
          className="w-9 h-9 object-contain flex-shrink-0"
        />
      )
    },
    {
      id: 'metacritic',
      label: 'Metascore',
      sublabel: 'Metascore',
      score: omdbData?.metascore || 'N/A',
      maxScore: omdbData?.metascore ? '/100' : null,
      url: `https://www.metacritic.com/search/${encodeURIComponent(title)}`,
      borderClass: 'border-emerald-500/20 hover:border-emerald-500/50',
      badge: (
        <img
          src="https://upload.wikimedia.org/wikipedia/commons/f/fe/Metascore.png"
          alt="Metacritic"
          className="w-9 h-9 object-contain flex-shrink-0"
        />
      )
    }
  ]

  const getMoctaleUrl = () => {
    if (!title || title === 'Loading...') return '#'
    let slug = title
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
    
    // Remove special characters: : , ; . ? ! ( ) [ ] { } ' " / \ _ @ # $ % ^ & * + = < > ` ~ |
    slug = slug.replace(/[:,\;\.\?!()\[\]\{\}'"\/\\_@#\$%\^&\*\+=<>`~|]/g, '')
    
    // Fill spaces with "-"
    slug = slug.trim().replace(/\s+/g, '-')
    
    // Replace multiple consecutive dashes with a single dash
    slug = slug.replace(/-+/g, '-')
    
    if (releaseYear) {
      slug = `${slug}-${releaseYear}`
    }
    return `https://www.moctale.in/content/${slug}`
  }

  // Data Array Config for EXTERNAL LINKS
  const externalLinksData = [
    {
      id: 'youtube',
      label: 'Trailer',
      show: true,
      url: trailer?.key
        ? `https://www.youtube.com/watch?v=${trailer.key}`
        : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${title} official trailer`)}`,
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
      id: 'tmdb',
      label: 'TMDB',
      show: !!tmdbId,
      url: `https://www.themoviedb.org/${item.type || 'movie'}/${tmdbId}`,
      borderClass: 'border-sky-500/30 hover:border-sky-400',
      badge: (
        <img
          src="https://upload.wikimedia.org/wikipedia/commons/thumb/8/89/Tmdb.new.logo.svg/960px-Tmdb.new.logo.svg.png"
          alt="TMDB"
          className="w-6 h-5 object-contain flex-shrink-0"
        />
      )
    },
    {
      id: 'letterboxd',
      label: 'Letterboxd',
      show: true,
      url: (imdbId || omdbData?.imdbID)
        ? `https://letterboxd.com/imdb/${imdbId || omdbData?.imdbID}`
        : `https://letterboxd.com/search/${encodeURIComponent(title)}/`,
      borderClass: 'border-orange-500/30 hover:border-orange-400',
      badge: (
        <img
          src="https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQRpFZIm6Gp13p9WQ9TfharzuN7HS4J4Bo_dEs5Hp5uGg&s=10"
          alt="Letterboxd"
          className="w-6 h-5 object-contain flex-shrink-0"
        />
      )
    },
    {
      id: 'moctale',
      label: 'Moctale',
      show: true,
      url: getMoctaleUrl(),
      borderClass: 'border-amber-500/30 hover:border-amber-400',
      badge: (
        <img
          src="https://www.moctale.in/apple-touch-icon-180x180.png"
          alt="Moctale"
          className="w-5 h-5 object-contain rounded flex-shrink-0"
        />
      )
    },
    {
      id: '1337x',
      label: '1337x',
      show: true,
      url: (() => {
        const cleanQuery = (title || '')
          .replace(/[:\-_/\\#?]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .split(' ')
          .join('+')
        return `https://1337x.to/search/${cleanQuery}/1/`
      })(),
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
      url: (() => {
        const nyaaQuery = (title || '')
          .replace(/[:\-_/\\#?]/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .split(' ')
          .join('+')
        return `https://nyaa.si/?f=0&c=0_0&q=${nyaaQuery}`
      })(),
      borderClass: 'border-[#00b3b3]/30 hover:border-[#00cccc]',
      badge: (
        <span className="w-5 h-5 rounded bg-[#00b3b3]/15 text-[#00cccc] font-black text-[9px] flex items-center justify-center border border-[#00b3b3]/30">
          Nyaa
        </span>
      )
    }
  ]
  const totalEpisodes = seasons.reduce((sum, s) => sum + (s.episode_count || 0), 0)

  // All per-season items for this same show (across the watchlist)
  const allShowItems = items.filter(i => i.tmdb_id?.toString() === item.tmdb_id?.toString() && i.type === 'tv')
  const watchingSeasonItemsList = allShowItems.filter(i => i.status === 'watching' || i.status === 'pending')

  // ── Active season item: the season currently being tracked ────────────────
  const activeSeasonItem = (() => {
    if (watchingSeasonItemsList.length > 0) {
      return [...watchingSeasonItemsList].sort((a, b) => (a.season_number || 1) - (b.season_number || 1))[0]
    }
    const nonCompleted = allShowItems.find(i => i.status !== 'completed')
    if (nonCompleted) return nonCompleted
    return [...allShowItems].sort((a, b) => (a.season_number || 1) - (b.season_number || 1))[0] || item
  })()

  // Filter released seasons (excluding unreleased/upcoming seasons)
  const releasedSeasons = seasons.filter(s => !isSeasonUnreleased(s))
  const maxReleasedSeasonNum = releasedSeasons.length > 0 ? Math.max(...releasedSeasons.map(s => s.season_number)) : 1

  // Check if all released seasons have been completed
  const allReleasedSeasonsWatched = releasedSeasons.length > 0 && releasedSeasons.every(s => (item.seasons_watched || []).includes(s.season_number))

  // A show is completed ONLY if all released seasons are completed
  const isShowCompleted = allReleasedSeasonsWatched || (item.status === 'completed' && !releasedSeasons.some(s => !(item.seasons_watched || []).includes(s.season_number)))

  // First uncompleted released season object (e.g. Season 3 when 1 & 2 are watched)
  const firstUncompletedReleasedSeason = releasedSeasons.find(s => !(item.seasons_watched || []).includes(s.season_number))

  // currentSeason: when completed, it's the latest released season; when active, it's the first uncompleted released season
  const currentSeason = (() => {
    if (isShowCompleted && releasedSeasons.length > 0) {
      return releasedSeasons.find(s => s.season_number === maxReleasedSeasonNum) || releasedSeasons[releasedSeasons.length - 1]
    }
    if (firstUncompletedReleasedSeason) {
      return firstUncompletedReleasedSeason
    }
    const seasonNum = activeSeasonItem?.season_number
    if (seasonNum) {
      const match = seasons.find(s => s.season_number === seasonNum)
      if (match && !isSeasonUnreleased(match)) return match
    }
    return releasedSeasons[0] || seasons[0] || null
  })()

  const currentSeasonNum = currentSeason?.season_number || (isShowCompleted ? maxReleasedSeasonNum : 1)

  // Read actual saved season_progress count if present
  const getRawProgressCount = () => {
    const prog = activeSeasonItem?.season_progress || item.season_progress
    if (!prog) return null
    if (typeof prog === 'number') return prog
    if (prog[currentSeasonNum] !== undefined) return Number(prog[currentSeasonNum])
    return null
  }

  const rawProgressCount = getRawProgressCount()

  // Aggregate set of completed season numbers across all records for this show
  const seasonsWatchedNumbers = new Set([
    ...(item.seasons_watched || []),
    ...allShowItems.flatMap(i => i.seasons_watched || []),
    ...allShowItems.filter(i => i.status === 'completed').map(i => i.season_number).filter(Boolean),
    ...(isShowCompleted && releasedSeasons.length > 0 ? releasedSeasons.map(s => s.season_number) : [])
  ])
  const seasonsWatched = Array.from(seasonsWatchedNumbers)
  const myTotalSeasonsWatched = seasonsWatched.length

  // Episodes from fully-completed seasons
  const myEpisodesFromCompleted = seasonsWatched.reduce((sum, sNum) => {
    const tmdbSeason = seasons.find(s => s.season_number === sNum)
    return sum + (tmdbSeason?.episode_count || 0)
  }, 0)

  // Episodes watched in currently active season
  const activeSeasonIsCompleted = currentSeasonNum ? seasonsWatchedNumbers.has(currentSeasonNum) : false

  const isWatchingStatus = (activeSeasonItem?.status === 'watching') || (item.status === 'watching') || allShowItems.some(i => i.status === 'watching')

  const currentEpisodesWatched = (() => {
    if (isShowCompleted && currentSeason) return currentSeason.episode_count || 1
    if (rawProgressCount !== null) return rawProgressCount
    return 0
  })()

  const myEpisodesFromWatching = (isShowCompleted || activeSeasonIsCompleted) ? 0 : currentEpisodesWatched
  const myTotalEpisodesWatched = isShowCompleted
    ? (totalEpisodes || myEpisodesFromCompleted)
    : (myEpisodesFromCompleted + myEpisodesFromWatching)

  // ── Effective show status aggregated across all season items ─────────────
  const effectiveStatus = (() => {
    if (allShowItems.length === 0) return (isShowCompleted ? 'completed' : item.status || 'planned')
    if (isShowCompleted) return 'completed'
    if (seasons.length > 0 && seasonsWatched.length >= seasons.length) return 'completed'
    if (isWatchingStatus) return 'watching'
    if (currentEpisodesWatched === 0) return 'pending'
    if (watchingSeasonItemsList.length > 0) return 'watching'
    const anyNonPlanned = allShowItems.find(i => i.status !== 'planned' && i.status !== 'backlog')
    if (anyNonPlanned) return anyNonPlanned.status
    return allShowItems[0]?.status || item.status || 'planned'
  })()

  const toggleSeasonWatched = (seasonNumber) => {
    if (item.isExplore) return
    const newSeasons = seasonsWatched.includes(seasonNumber)
      ? seasonsWatched.filter(s => s !== seasonNumber)
      : [...seasonsWatched, seasonNumber]
    let updates = { seasons_watched: newSeasons }
    if (seasons.length > 0 && newSeasons.length >= seasons.length) {
      updates.status = 'completed'
    } else if (item.status === 'completed' && newSeasons.length < seasons.length) {
      updates.status = 'watching'
    }
    onUpdateItem(item.id, updates)
  }

  const handleSetSeasonWatching = (seasonNum) => {
    if (item.isExplore) return
    const targetItem = activeSeasonItem || item

    // Automatically mark all previous seasons (1 to seasonNum - 1) as completed!
    const prevSeasons = Array.from({ length: Math.max(0, seasonNum - 1) }, (_, i) => i + 1)
    const newSeasonsWatched = Array.from(new Set([
      ...seasonsWatched.filter(s => s < seasonNum),
      ...prevSeasons
    ]))

    onUpdateItem(targetItem.id, {
      season_number: seasonNum,
      season_progress: { ...(targetItem.season_progress || {}), [seasonNum]: 0 },
      seasons_watched: newSeasonsWatched,
      status: 'watching'
    })

    if (item.id !== targetItem.id) {
      onUpdateItem(item.id, {
        season_number: seasonNum,
        season_progress: { ...(item.season_progress || {}), [seasonNum]: 0 },
        seasons_watched: newSeasonsWatched,
        status: 'watching'
      })
    }
    setSeasonModalSeason(null)
  }

  const handleSetSeasonCompleted = (seasonNum) => {
    if (item.isExplore) return
    const targetItem = activeSeasonItem || item

    // All released seasons from 1 up to seasonNum are marked completed automatically!
    const completedUpToN = seasons
      .filter(s => s.season_number <= seasonNum && !isSeasonUnreleased(s))
      .map(s => s.season_number)

    const newSeasonsWatched = Array.from(new Set([...seasonsWatched, ...completedUpToN]))

    const isLastReleasedSeason = seasonNum >= maxReleasedSeasonNum
    const nextSeasonNum = seasonNum + 1
    const nextSeasonExists = seasons.some(s => s.season_number === nextSeasonNum && !isSeasonUnreleased(s))

    let updates = {}
    if (isLastReleasedSeason || !nextSeasonExists) {
      updates = {
        season_number: seasonNum,
        seasons_watched: newSeasonsWatched,
        season_progress: { ...(targetItem.season_progress || {}), [seasonNum]: seasons.find(s => s.season_number === seasonNum)?.episode_count || 1 },
        status: 'completed'
      }
    } else {
      updates = {
        season_number: nextSeasonNum,
        seasons_watched: newSeasonsWatched,
        season_progress: { ...(targetItem.season_progress || {}), [seasonNum]: seasons.find(s => s.season_number === seasonNum)?.episode_count || 1, [nextSeasonNum]: 0 },
        status: 'watching'
      }
    }

    onUpdateItem(targetItem.id, updates)
    if (item.id !== targetItem.id) {
      onUpdateItem(item.id, updates)
    }
    setSeasonModalSeason(null)
  }

  const upNextEpisode = currentSeasonDetails?.episodes?.[currentEpisodesWatched]

  const handleUpdateEpisodes = (seasonNumber, newCount, maxEpisodes) => {
    if (item.isExplore) return
    const targetItem = activeSeasonItem || item

    if (newCount >= maxEpisodes) {
      // Current season completed
      const prevSeasonsWatched = targetItem.seasons_watched || seasonsWatched || []
      const newSeasonsWatched = Array.from(new Set([...prevSeasonsWatched, seasonNumber]))

      const nextSeasonNumber = seasonNumber + 1
      const nextSeasonExists = seasons.some(s => s.season_number === nextSeasonNumber)

      if (nextSeasonExists) {
        // Advance to next season
        const nextSeasonItem = allShowItems.find(i => i.season_number === nextSeasonNumber)

        if (nextSeasonItem) {
          onUpdateItem(targetItem.id, {
            seasons_watched: newSeasonsWatched,
            season_progress: { ...(targetItem.season_progress || {}), [seasonNumber]: maxEpisodes },
            status: 'completed'
          })
          onUpdateItem(nextSeasonItem.id, {
            season_progress: { ...(nextSeasonItem.season_progress || {}), [nextSeasonNumber]: 0 },
            status: 'pending'
          })
        } else {
          // Single-item or advance targetItem
          onUpdateItem(targetItem.id, {
            season_number: nextSeasonNumber,
            seasons_watched: newSeasonsWatched,
            season_progress: { [nextSeasonNumber]: 0 },
            status: 'pending'
          })
        }
      } else {
        // Last season of the show completed
        onUpdateItem(targetItem.id, {
          seasons_watched: newSeasonsWatched,
          season_progress: { ...(targetItem.season_progress || {}), [seasonNumber]: maxEpisodes },
          status: 'completed'
        })
        if (item.id !== targetItem.id) {
          onUpdateItem(item.id, { status: 'completed' })
        }
      }
    } else if (newCount < 0) {
      // Decrementing below episode 0 -> move to previous season
      const prevSeasonNumber = seasonNumber - 1
      const prevSeasonObj = seasons.find(s => s.season_number === prevSeasonNumber)
      if (prevSeasonObj && prevSeasonNumber >= 1) {
        const newSeasonsWatched = (targetItem.seasons_watched || seasonsWatched || []).filter(s => s !== prevSeasonNumber)
        const prevMax = prevSeasonObj.episode_count || 1
        const prevSeasonItem = allShowItems.find(i => i.season_number === prevSeasonNumber)
        const targetCount = Math.max(0, prevMax - 1)
        const targetStatus = targetCount === 0 ? 'pending' : 'watching'

        if (prevSeasonItem) {
          onUpdateItem(prevSeasonItem.id, {
            season_progress: { ...(prevSeasonItem.season_progress || {}), [prevSeasonNumber]: targetCount },
            status: targetStatus
          })
        } else {
          onUpdateItem(targetItem.id, {
            season_number: prevSeasonNumber,
            seasons_watched: newSeasonsWatched,
            season_progress: { [prevSeasonNumber]: targetCount },
            status: targetStatus
          })
        }
        if (item.id !== targetItem.id) {
          onUpdateItem(item.id, { status: targetStatus })
        }
      } else {
        // Season 1 Episode 0 -> clamp to 0
        onUpdateItem(targetItem.id, {
          season_progress: { ...(targetItem.season_progress || {}), [seasonNumber]: 0 },
          status: 'pending'
        })
        if (item.id !== targetItem.id) {
          onUpdateItem(item.id, { status: 'pending' })
        }
      }
    } else {
      // Normal episode update within current season
      const prevSeasonsWatched = targetItem.seasons_watched || seasonsWatched || []
      const newSeasonsWatched = prevSeasonsWatched.filter(s => s !== seasonNumber)
      const targetStatus = newCount === 0 ? 'pending' : 'watching'

      onUpdateItem(targetItem.id, {
        season_progress: { ...(targetItem.season_progress || {}), [seasonNumber]: newCount },
        seasons_watched: newSeasonsWatched,
        status: targetStatus
      })
      if (item.id !== targetItem.id) {
        onUpdateItem(item.id, {
          season_progress: { ...(item.season_progress || {}), [seasonNumber]: newCount },
          seasons_watched: newSeasonsWatched,
          status: targetStatus
        })
      }
    }
  }

  const isTv = item?.type === 'tv' || type === 'tv' || (details?.seasons && details.seasons.filter(s => s.season_number > 0).length > 0) || (item?.tmdb_id && (item.season_number || (details?.first_air_date && !details?.release_date)))

  const resolveUnofficialUrl = (template) => {
    if (!template) return ''
    let url = template
    const mediaType = isTv ? 'tv' : 'movie'
    const mediaId = tmdbId || item?.tmdb_id || item?.id || ''
    const formattedTitle = (title && title !== 'Loading...')
      ? encodeURIComponent(title).replace(/%20/g, '+')
      : ''
    const mediaYear = releaseYear || ''
    const s = selectedSeason || 1
    const e = selectedEpisode || 1

    // Replace [id], [tmdbid], {id}, {tmdbid}
    url = url.replace(/\[id\]|\[tmdbid\]|\{id\}|\{tmdbid\}/gi, mediaId)
    // Replace [type], {type}, [movie or tv]
    url = url.replace(/\[type\]|\{type\}|\[movie or tv\]/gi, mediaType)
    // Replace [name], {name}, [title], {title}
    url = url.replace(/\[name\]|\{name\}|\[title\]|\{title\}/gi, formattedTitle)
    // Replace [year], {year}
    url = url.replace(/\[year\]|\{year\}/gi, mediaYear)
    // Replace [season], {season}
    url = url.replace(/\[season\]|\{season\}/gi, s)
    // Replace [episode], {episode}
    url = url.replace(/\[episode\]|\{episode\}/gi, e)

    return url
  }

  const saveUnofficialLinks = (links) => {
    setUnofficialLinks(links)
    try {
      localStorage.setItem('cinelog_unofficial_stream_links', JSON.stringify(links))
    } catch (e) {
      console.error('Failed to save unofficial stream links to localStorage:', e)
    }

    const currentUid = user?.uid || getFirebaseAuth()?.currentUser?.uid
    if (currentUid) {
      saveFirebaseUnofficialLinks(currentUid, links).catch(err => {
        console.error('Failed to save unofficial stream links to Firebase:', err)
      })
    }
  }

  const handleStartAddUnofficial = () => {
    setIsAddingUnofficial(true)
    setEditingUnofficialId(null)
    setModalName('')
    setModalUrl('')
    setModalIcon('')
    setUnofficialError('')
  }

  const handleStartEditUnofficial = (link) => {
    setIsAddingUnofficial(false)
    setEditingUnofficialId(link.id)
    setModalName(link.name)
    setModalUrl(link.url)
    setModalIcon(link.icon || '')
    setUnofficialError('')
  }

  const handleCancelEditUnofficial = () => {
    setIsAddingUnofficial(false)
    setEditingUnofficialId(null)
    setModalName('')
    setModalUrl('')
    setModalIcon('')
    setUnofficialError('')
  }

  const handleSaveUnofficialLink = (e) => {
    if (e) e.preventDefault()
    if (!modalName.trim()) {
      setUnofficialError('Please provide a name for the stream link.')
      return
    }
    if (!modalUrl.trim()) {
      setUnofficialError('Please provide a URL template.')
      return
    }

    if (editingUnofficialId) {
      const updated = unofficialLinks.map(l =>
        l.id === editingUnofficialId ? { ...l, name: modalName.trim(), url: modalUrl.trim(), icon: modalIcon.trim() } : l
      )
      saveUnofficialLinks(updated)
      setEditingUnofficialId(null)
    } else {
      const newLink = {
        id: `u_${Date.now()}`,
        name: modalName.trim(),
        url: modalUrl.trim(),
        icon: modalIcon.trim()
      }
      saveUnofficialLinks([...unofficialLinks, newLink])
    }
    setIsAddingUnofficial(false)
    setEditingUnofficialId(null)
    setModalName('')
    setModalUrl('')
    setModalIcon('')
    setUnofficialError('')
  }

  const handleDeleteUnofficialLink = (id) => {
    const updated = unofficialLinks.filter(l => l.id !== id)
    saveUnofficialLinks(updated)
    if (editingUnofficialId === id) {
      handleCancelEditUnofficial()
    }
  }

  const handleResetDefaultUnofficialLinks = () => {
    saveUnofficialLinks(DEFAULT_UNOFFICIAL_LINKS)
    handleCancelEditUnofficial()
  }

  const handleInsertUnofficialTag = (tag) => {
    const input = modalUrlInputRef.current
    if (input && input.selectionStart !== undefined) {
      const start = input.selectionStart
      const end = input.selectionEnd
      const current = modalUrl || ''
      const newVal = current.substring(0, start) + tag + current.substring(end)
      setModalUrl(newVal)
      setTimeout(() => {
        input.focus()
        input.setSelectionRange(start + tag.length, start + tag.length)
      }, 0)
    } else {
      setModalUrl(prev => (prev || '') + tag)
    }
  }

  useEffect(() => {
    if (!isUnofficialMenuOpen) return
    const handleCloseMenu = () => setIsUnofficialMenuOpen(false)
    window.addEventListener('click', handleCloseMenu)
    return () => window.removeEventListener('click', handleCloseMenu)
  }, [isUnofficialMenuOpen])

  const isEpisodeWatched = (seasonNum, epNum) => {
    if (item.isExplore) return false
    if (isShowCompleted) return true
    if (seasonsWatched.includes(seasonNum)) return true

    const prog = activeSeasonItem?.season_progress || item.season_progress
    let count = 0
    if (prog && typeof prog === 'object' && prog[seasonNum] !== undefined) {
      count = Number(prog[seasonNum])
    } else if (seasonNum === currentSeasonNum) {
      count = currentEpisodesWatched
    }
    return epNum <= count
  }

  const handleToggleEpisode = (seasonNum, epNum, totalEpsInSeason) => {
    if (item.isExplore) return
    const isWatched = isEpisodeWatched(seasonNum, epNum)
    const newCount = isWatched ? epNum - 1 : epNum
    handleUpdateEpisodes(seasonNum, newCount, totalEpsInSeason)
  }

  useEffect(() => {
    if (currentSeasonNum) {
      setEpisodesTabSeason(currentSeasonNum)
    }
  }, [currentSeasonNum])

  useEffect(() => {
    const targetTmdbId = item?.tmdb_id || details?.id || tmdbId
    if (!targetTmdbId || !isTv) return

    if (!seasonEpisodesCache[episodesTabSeason]) {
      let isCancelled = false
      setLoadingEpisodes(true)
      fetchTMDB(`/tv/${targetTmdbId}/season/${episodesTabSeason}`)
        .then(data => {
          if (!isCancelled && data?.episodes) {
            setSeasonEpisodesCache(prev => ({
              ...prev,
              [episodesTabSeason]: data.episodes
            }))
          }
        })
        .catch(err => {
          console.error("Failed to fetch season episodes:", err)
        })
        .finally(() => {
          if (!isCancelled) setLoadingEpisodes(false)
        })
      return () => { isCancelled = true }
    }
  }, [episodesTabSeason, item?.tmdb_id, details?.id, tmdbId, isTv, seasonEpisodesCache])

  const currentSeasonEpisodes = (seasonEpisodesCache[episodesTabSeason] && seasonEpisodesCache[episodesTabSeason].length > 0)
    ? seasonEpisodesCache[episodesTabSeason]
    : (currentSeasonDetails?.season_number === episodesTabSeason && currentSeasonDetails?.episodes?.length > 0)
    ? currentSeasonDetails.episodes
    : []

  const effectiveSeasonEpisodes = currentSeasonEpisodes.length > 0
    ? currentSeasonEpisodes
    : (!loadingEpisodes && seasons.some(s => s.season_number === episodesTabSeason))
    ? Array.from({ length: seasons.find(s => s.season_number === episodesTabSeason)?.episode_count || 0 }, (_, i) => ({
        id: `ep_${episodesTabSeason}_${i + 1}`,
        episode_number: i + 1,
        name: `Episode ${i + 1}`,
        overview: '',
        still_path: null
      }))
    : []

  const seasonEpisodesWatchedCount = effectiveSeasonEpisodes.filter(ep =>
    isEpisodeWatched(episodesTabSeason, ep.episode_number)
  ).length

  const filteredEpisodes = effectiveSeasonEpisodes.filter(ep => {
    if (!episodeSearchQuery.trim()) return true
    const q = episodeSearchQuery.toLowerCase().trim()
    const isNum = !isNaN(q) && parseInt(q, 10) === ep.episode_number
    if (isNum) return true
    const numInText = q.match(/(?:ep(?:isode)?\s+)(\d+)/i)
    if (numInText && parseInt(numInText[1], 10) === ep.episode_number) return true
    return (ep.name || '').toLowerCase().includes(q) || (ep.overview || '').toLowerCase().includes(q)
  })

  const renderTvTracker = (deviceType) => {
    if ((type !== 'tv' && item.type !== 'tv') || seasons.length === 0) return null

    const seasonEpisodes = currentSeasonDetails?.episodes || []
    const maxSeasonEps = currentSeason?.episode_count || seasonEpisodes.length || 1

    const isNotStarted = currentEpisodesWatched === 0
    const currentEp = !isNotStarted && seasonEpisodes.length > 0
      ? seasonEpisodes[Math.min(currentEpisodesWatched - 1, seasonEpisodes.length - 1)]
      : null

    const nextEpIndex = currentEpisodesWatched
    const nextEp = seasonEpisodes[nextEpIndex]

    const currentEpAirInfo = currentEp ? getEpisodeAirDetails(currentEp.air_date) : null
    const nextEpAirInfo = nextEp ? getEpisodeAirDetails(nextEp.air_date) : null

    const wrapperClass = deviceType === 'mobile' ? 'block lg:hidden mb-6' : 'hidden lg:block'

    return (
      <div className={wrapperClass}>
        <div className="bg-[#0b0f1a] border border-slate-800/80 rounded-2xl overflow-hidden shadow-2xl">

          {/* ─── SHOW TRACKER Header ─── */}
          <div className="flex items-center gap-2 px-4 pt-4 pb-3 border-b border-slate-800/60">
            <Tv className="w-4 h-4 text-violet-400" />
            <span className="text-xs font-black uppercase tracking-widest text-slate-300">Show Tracker</span>
          </div>

          <div className="px-4 pt-3 pb-4 space-y-3">

            {/* ─── Season Pills Row ─── */}
            <div className="flex flex-wrap items-center gap-2">
              {seasons.map(s => {
                const sNum = s.season_number
                const totalEpsInS = s.episode_count || 1
                const unreleased = isSeasonUnreleased(s)

                if (unreleased) {
                  return (
                    <button
                      key={sNum}
                      disabled
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-900 text-slate-500 border border-dashed border-slate-700/60 cursor-not-allowed opacity-60"
                      title={`Season ${sNum} - To Be Released`}
                    >
                      <Clock className="w-3 h-3 text-slate-600 flex-shrink-0" />
                      <span>S{sNum} TBR</span>
                    </button>
                  )
                }

                const isCompletedSeason = isShowCompleted || seasonsWatched.includes(sNum)
                const isCurrentWatchingSeason = sNum === currentSeasonNum && !isCompletedSeason
                const sProgressCount = isCurrentWatchingSeason ? currentEpisodesWatched : (isCompletedSeason ? totalEpsInS : 0)
                const pctWatched = Math.min(100, Math.round((sProgressCount / totalEpsInS) * 100))

                const handlePillClick = () => {
                  if (item.isExplore) {
                    setAddStatus('watching')
                    setAddReview('')
                    setIsStatusModalOpen(true)
                  } else {
                    setSeasonModalSeason(sNum)
                  }
                }

                if (isCompletedSeason) {
                  return (
                    <button
                      key={sNum}
                      onClick={handlePillClick}
                      className="relative inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-950/80 text-emerald-300 border border-emerald-500/40 hover:border-emerald-400 transition-all cursor-pointer"
                      title={`Season ${sNum} - Completed`}
                    >
                      <Check className="w-3 h-3 text-emerald-400" />
                      <span>S{sNum}</span>
                    </button>
                  )
                }

                if (isCurrentWatchingSeason) {
                  return (
                    <button
                      key={sNum}
                      onClick={handlePillClick}
                      className="relative overflow-hidden inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-violet-600 text-white border border-violet-500 shadow-[0_0_12px_rgba(139,92,246,0.4)] hover:bg-violet-500 transition-all cursor-pointer"
                      title={`Season ${sNum} - Watching ${sProgressCount}/${totalEpsInS} (${pctWatched}%)`}
                    >
                      <span>Season {sNum}</span>
                    </button>
                  )
                }

                return (
                  <button
                    key={sNum}
                    onClick={handlePillClick}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-800/60 text-slate-400 border border-slate-700/50 hover:text-slate-200 hover:border-slate-600 transition-all cursor-pointer"
                    title={`Season ${sNum} - Unwatched`}
                  >
                    <span>S{sNum}</span>
                  </button>
                )
              })}
            </div>

            {/* ─── Episode Counter Row: [–]  N/Total  [+] ─── */}
            {!item.isExplore && currentSeason && (
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-white flex items-center gap-2">
                  {currentEpisodesWatched} / {maxSeasonEps} episodes watched
                  <span className="text-xs font-bold text-violet-400">{maxSeasonEps > 0 ? Math.round((currentEpisodesWatched / maxSeasonEps) * 100) : 0}%</span>
                </span>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleUpdateEpisodes(currentSeasonNum, Math.max(0, currentEpisodesWatched - 1), maxSeasonEps)}
                    disabled={currentEpisodesWatched <= 0}
                    className="w-8 h-8 rounded-lg bg-slate-800/80 hover:bg-slate-700 disabled:opacity-30 border border-slate-700/60 text-slate-300 hover:text-white flex items-center justify-center transition-all cursor-pointer active:scale-95"
                    title="Decrease Episode"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="text-sm font-black text-white tabular-nums min-w-[2.5rem] text-center">
                    {currentEpisodesWatched}/{maxSeasonEps}
                  </span>
                  <button
                    onClick={() => handleUpdateEpisodes(currentSeasonNum, Math.min(maxSeasonEps, currentEpisodesWatched + 1), maxSeasonEps)}
                    disabled={currentEpisodesWatched >= maxSeasonEps}
                    className="w-8 h-8 rounded-lg bg-violet-600 hover:bg-violet-500 disabled:opacity-30 text-white flex items-center justify-center transition-all cursor-pointer active:scale-95 shadow-md shadow-violet-600/30"
                    title="Increase Episode"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* ─── Season Progress Bar ─── */}
            <div className="w-full h-2.5 bg-slate-800/60 rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-violet-600 via-purple-500 to-indigo-400 rounded-full transition-all duration-500 shadow-[0_0_10px_rgba(139,92,246,0.5)]"
                style={{ width: `${maxSeasonEps > 0 ? Math.min(100, Math.round((currentEpisodesWatched / maxSeasonEps) * 100)) : 0}%` }}
              />
            </div>

            {/* ─── Overall Show Progress Row ─── */}
            <button
              onClick={() => setSeasonModalSeason && setSeasonModalSeason(currentSeasonNum)}
              className="w-full flex items-center justify-between gap-2 bg-slate-900/50 hover:bg-slate-800/50 border border-slate-800/60 hover:border-slate-700/60 rounded-xl px-3 py-2.5 transition-all cursor-pointer group"
            >
              <div className="flex items-center gap-2 text-slate-400 group-hover:text-slate-300 transition-colors">
                <svg className="w-4 h-4 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <rect x="2" y="3" width="20" height="14" rx="2" /><line x1="8" y1="21" x2="16" y2="21" /><line x1="12" y1="17" x2="12" y2="21" />
                </svg>
                <span className="text-xs font-semibold text-slate-400">Overall show progress</span>
              </div>
              <div className="flex items-center gap-1.5 text-slate-400 group-hover:text-slate-300 transition-colors">
                <span className="text-xs font-semibold">{myTotalEpisodesWatched} / {totalEpisodes} episodes</span>
                <span className="text-xs font-bold text-slate-500">·</span>
                <span className="text-xs font-bold text-violet-400">{totalEpisodes > 0 ? Math.round((myTotalEpisodesWatched / totalEpisodes) * 100) : 0}%</span>
                <ChevronRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-slate-400 transition-colors" />
              </div>
            </button>
          </div>

          {/* ─── LAST WATCHED + UP NEXT cards ─── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 border-t border-slate-800/60">

            {/* LAST WATCHED */}
            <div className={`border-b border-slate-800/60 sm:border-b-0 ${!isNotStarted && currentEp ? 'sm:border-r border-slate-800/60 shadow-[inset_0_0_30px_rgba(139,92,246,0.06)]' : ''}`}>
              <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-violet-500/20">
                <Eye className="w-3.5 h-3.5 text-violet-400" />
                <span className="text-[10px] font-black uppercase tracking-widest text-violet-300/80">Last Watched</span>
              </div>

              {!isNotStarted && currentEp ? (
                <div className="flex items-center gap-3 px-4 py-3 group">
                  {/* Thumbnail */}
                  <div className="w-24 h-[62px] rounded-lg overflow-hidden bg-slate-800 border border-violet-500/20 flex-shrink-0 shadow-[0_0_12px_rgba(139,92,246,0.25)]">
                    {currentEp.still_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w300${currentEp.still_path}`}
                        alt={currentEp.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : backdropUrl ? (
                      <img src={backdropUrl} alt="Backdrop" className="w-full h-full object-cover opacity-50" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Tv className="w-5 h-5 text-slate-600" />
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold text-violet-400 mb-0.5">
                      S{currentSeasonNum} E{currentEp.episode_number}
                    </p>
                    <h4 className="text-sm font-bold text-white leading-snug line-clamp-1 mb-1">
                      {currentEp.name || `Episode ${currentEpisodesWatched}`}
                    </h4>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      {(currentEpAirInfo?.formattedDate || currentEp.air_date) && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-slate-500" />
                          <span>{currentEpAirInfo?.formattedDate || currentEp.air_date}</span>
                        </span>
                      )}
                      {currentEp.runtime && (
                        <>
                          <span className="text-slate-600">·</span>
                          <span>{currentEp.runtime}m</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="px-4 py-4 text-center text-slate-500 text-xs font-semibold">
                  Season {currentSeasonNum} not started yet
                </div>
              )}
            </div>

            {/* UP NEXT */}
            <div>
              <div className="flex items-center gap-1.5 px-4 py-2.5 border-b border-slate-800/40">
                <Play className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Up Next</span>
                {nextEpAirInfo?.isUpcoming && (
                  <span className="ml-auto text-[9px] font-extrabold text-amber-300 bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded-md flex items-center gap-1">
                    <Clock className="w-2.5 h-2.5 text-amber-400 animate-pulse" />
                    {nextEpAirInfo.countdownLabel}
                  </span>
                )}
              </div>

              {nextEp ? (
                <div className="flex items-center gap-3 px-4 py-3 group">
                  {/* Thumbnail */}
                  <div className="w-24 h-[62px] rounded-lg overflow-hidden bg-slate-800 border border-slate-700/50 flex-shrink-0 shadow-md">
                    {nextEp.still_path ? (
                      <img
                        src={`https://image.tmdb.org/t/p/w300${nextEp.still_path}`}
                        alt={nextEp.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                      />
                    ) : backdropUrl ? (
                      <img src={backdropUrl} alt="Backdrop" className="w-full h-full object-cover opacity-50" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Tv className="w-5 h-5 text-slate-600" />
                      </div>
                    )}
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <p className="text-[11px] font-bold text-emerald-400 mb-0.5">
                      S{currentSeasonNum} E{nextEp.episode_number}
                    </p>
                    <h4 className="text-sm font-bold text-white leading-snug line-clamp-1 mb-1">
                      {nextEp.name}
                    </h4>
                    <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
                      {(nextEpAirInfo?.formattedDate || nextEp.air_date) && (
                        <span className="flex items-center gap-1">
                          <Calendar className="w-3 h-3 text-slate-500" />
                          <span>{nextEpAirInfo?.formattedDate || nextEp.air_date}</span>
                        </span>
                      )}
                      {nextEp.runtime && (
                        <>
                          <span className="text-slate-600">·</span>
                          <span>{nextEp.runtime}m</span>
                        </>
                      )}
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-600 flex-shrink-0 group-hover:text-emerald-400 transition-colors" />
                </div>
              ) : (
                <div className="px-4 py-4 text-center text-emerald-400 text-xs font-bold flex items-center justify-center gap-2">
                  <Check className="w-4 h-4" />
                  Season {currentSeasonNum} Completed!
                </div>
              )}
            </div>
          </div>

        </div>
      </div>
    )
  }

  return (
    <div className="animate-fade-in pb-16">
      {/* Hero Header Banner */}
      <div className="w-screen relative left-1/2 -translate-x-1/2 overflow-hidden border-0 bg-black shadow-2xl mb-6">
        {/* DESKTOP Landscape Backdrop (hidden on mobile, visible on md+) */}
        {backdropUrl && (
          <div className="hidden md:block absolute right-0 top-0 bottom-0 w-full md:w-3/4 lg:w-2/3 h-full z-0 overflow-hidden pointer-events-none">
            <img
              src={backdropUrl}
              alt="Backdrop"
              className="w-full h-full object-cover object-center opacity-100"
            />
            {/* Left to Right Gradient Overlay */}
            <div className="absolute inset-0 bg-gradient-to-r from-black via-black/60 to-transparent z-10" />
            {/* Bottom Fade Overlay */}
            <div className="absolute inset-x-0 bottom-0 h-36 bg-gradient-to-t from-black via-black/40 to-transparent z-10" />
          </div>
        )}

        {/* MOBILE Portrait Alternate Poster Banner (visible on mobile, hidden on md+) */}
        {mobileBannerUrl && (
          <div className="block md:hidden absolute inset-0 w-full h-full z-0 overflow-hidden pointer-events-none">
            <img
              src={mobileBannerUrl}
              alt="Mobile Portrait Banner"
              className="w-full h-full object-cover object-top opacity-75"
            />
            {/* Light atmospheric gradient so banner is vivid while text stays legible */}
            <div className="absolute inset-0 bg-gradient-to-b from-black/30 via-black/20 to-black/90 z-10" />
            <div className="absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black via-black/40 to-transparent z-10" />
          </div>
        )}

        {/* Centered content wrapper */}
        <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 pt-6 relative z-10">
          {/* Back Navigation Header */}
          <div className="flex items-center justify-between mb-6 w-full">
            <button
              onClick={() => navigate(-1)}
              className="inline-flex items-center justify-center gap-2 p-2 sm:px-4 sm:py-2 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white text-xs font-bold transition-all cursor-pointer shadow-md"
              title="Back"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back</span>
            </button>

            {/* Mobile Status Badge (Only for phone screen) */}
            <div className="sm:hidden flex items-center">
              {item.isExplore ? (
                <span className="text-xs font-bold text-slate-400 bg-slate-900 border border-slate-800 px-3 py-1 rounded-lg">
                  Not in List
                </span>
              ) : (
                <span className={`text-xs font-bold px-3 py-1 rounded-lg border flex items-center gap-1.5 ${getStatusDetails(item.status || 'planned', type === 'game', type === 'tv' || item.type === 'tv').badgeStyle}`}>
                  <Check className="w-3.5 h-3.5" />
                  {getStatusDetails(item.status || 'planned', type === 'game', type === 'tv' || item.type === 'tv').label}
                </span>
              )}
            </div>
          </div>

          {/* Main Hero Card Content */}
          <div className="flex flex-col md:flex-row gap-6 sm:gap-8 items-center md:items-start pb-12 sm:pb-16 md:pb-20">
          {/* Poster */}
          <div className="w-36 sm:w-44 md:w-52 aspect-[2/3] rounded-none overflow-hidden border border-slate-800 shadow-2xl flex-shrink-0 bg-slate-950 mx-auto md:mx-0">
            <img
              src={getPosterUrl(posterPath)}
              alt={title}
              className="w-full h-full object-cover"
            />
          </div>

          {/* Hero Info Column */}
          <div className="flex-1 min-w-0 flex flex-col justify-between min-h-[300px] w-full gap-4 items-center md:items-start text-center md:text-left">
            <div className="flex flex-col gap-2.5 items-center md:items-start w-full">
              {/* Status Badge (Desktop only, mobile is in top bar) */}
              <div className="hidden sm:flex items-center gap-2">
                {item.isExplore ? (
                  <span className="text-xs font-bold text-slate-400 bg-slate-900 border border-slate-800 px-3 py-1 rounded-lg">
                    Not in List
                  </span>
                ) : (
                  <span className={`text-xs font-bold px-3 py-1 rounded-lg border flex items-center gap-1.5 ${getStatusDetails(item.status || 'planned', type === 'game', type === 'tv' || item.type === 'tv').badgeStyle}`}>
                    <Check className="w-3.5 h-3.5" />
                    {getStatusDetails(item.status || 'planned', type === 'game', type === 'tv' || item.type === 'tv').label}
                  </span>
                )}
              </div>

              {/* Main Title / Official TMDB Logo */}
              {finalLogoUrl ? (
                <div className="py-1 w-full flex justify-center md:justify-start">
                  <img
                    src={finalLogoUrl}
                    alt={title}
                    className="max-h-20 sm:max-h-28 md:max-h-36 max-w-[280px] sm:max-w-[420px] md:max-w-[500px] object-contain object-center md:object-left drop-shadow-[0_8px_20px_rgba(0,0,0,0.85)] filter"
                    onError={() => setLogoError(true)}
                  />
                </div>
              ) : (
                <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-white tracking-tight leading-tight text-center md:text-left">
                  {title}
                </h1>
              )}

              {/* Metadata Row: Year, Runtime, Certification, Language */}
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 text-xs sm:text-sm font-semibold text-slate-300 w-full">
                {releaseYear && (
                  <span>{releaseYear}</span>
                )}
                {runtime && (
                  <>
                    {releaseYear && <span className="text-slate-600">·</span>}
                    <span>{formatRuntime(runtime)}</span>
                  </>
                )}
                {contentRating && contentRating !== 'NR' && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className="border border-slate-700/60 bg-slate-900/60 px-1.5 py-0.5 rounded text-[11px] font-bold text-slate-300 uppercase">
                      {contentRating}
                    </span>
                  </>
                )}
                {details?.original_language && (
                  <>
                    <span className="text-slate-600">·</span>
                    <span className="capitalize">
                      {LANGUAGE_NAMES[details.original_language.toLowerCase()] || details.original_language.toUpperCase()}
                    </span>
                  </>
                )}
              </div>

              {/* Genre Pills */}
              <div className="flex flex-wrap justify-center md:justify-start gap-2 mt-1 w-full">
                {details?.genres?.slice(0, 2).map(g => (
                  <span key={g.id} className="text-xs font-semibold px-3 py-1 rounded-xl bg-[#14122b] text-[#a78bfa] border border-[#2e265c]">
                    {g.name}
                  </span>
                ))}
              </div>
            </div>

            {/* Horizontal Divider Line */}
            <div className="w-full h-px bg-slate-850/80 my-4" />

            {/* Bottom Row: 3 Stats on Left, Action Buttons on Right */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 w-full items-center md:items-start">
              {/* 3 Stats: IMDB, TOMATOMETER, POPCORNMETER */}
              <div className="grid grid-cols-3 sm:flex sm:items-center justify-center md:justify-start gap-5 sm:gap-8 md:gap-10 w-full sm:w-auto">
                {/* 1. IMDB */}
                <a
                  href={(imdbId || omdbData?.imdbID) ? `https://www.imdb.com/title/${imdbId || omdbData?.imdbID}` : `https://www.imdb.com/find/?q=${encodeURIComponent(title)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center md:items-start min-w-[70px] group/stat hover:opacity-90 transition-opacity text-center md:text-left"
                  title="View on IMDb"
                >
                  <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 tracking-widest uppercase mb-1">
                    IMDB
                  </span>
                  <div className="flex items-center justify-center md:justify-start gap-2">
                    <img
                      src="https://upload.wikimedia.org/wikipedia/commons/6/69/IMDB_Logo_2016.svg"
                      alt="IMDb"
                      className="w-5 h-4 object-contain flex-shrink-0 rounded-[2px]"
                    />
                    {loadingOmdb && !omdbData && !details?.vote_average ? (
                      <div className="h-6 w-10 bg-slate-800 animate-pulse rounded" />
                    ) : (
                      <span className="text-lg sm:text-2xl font-black text-white">
                        {displayImdb}
                      </span>
                    )}
                  </div>
                </a>

                {/* 2. TOMATO METER */}
                <a
                  href={rtData?.url || `https://www.rottentomatoes.com/search?search=${encodeURIComponent(title)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center md:items-start min-w-[70px] group/stat hover:opacity-90 transition-opacity text-center md:text-left"
                  title="View on Rotten Tomatoes"
                >
                  <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 tracking-widest uppercase mb-1">
                    TOMATO METER
                  </span>
                  <div className="flex items-center justify-center md:justify-start gap-2">
                    <img
                      src="https://upload.wikimedia.org/wikipedia/commons/thumb/5/5b/Rotten_Tomatoes.svg/250px-Rotten_Tomatoes.svg.png"
                      alt="Tomatometer"
                      className="w-4 h-4 object-contain flex-shrink-0"
                    />
                    {loadingRt && !rtData && !omdbData?.rottenTomatoes ? (
                      <div className="h-6 w-12 bg-slate-800 animate-pulse rounded" />
                    ) : (
                      <span className="text-lg sm:text-2xl font-black text-white">
                        {displayTomatometer}
                      </span>
                    )}
                  </div>
                </a>

                {/* 3. POPCORN METER */}
                <a
                  href={rtData?.url || `https://www.rottentomatoes.com/search?search=${encodeURIComponent(title)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex flex-col items-center md:items-start min-w-[70px] group/stat hover:opacity-90 transition-opacity text-center md:text-left"
                  title="View on Rotten Tomatoes"
                >
                  <span className="text-[10px] sm:text-[11px] font-bold text-slate-400 tracking-widest uppercase mb-1">
                    POPCORN METER
                  </span>
                  <div className="flex items-center justify-center md:justify-start gap-2">
                    <img
                      src="https://upload.wikimedia.org/wikipedia/commons/thumb/d/da/Rotten_Tomatoes_positive_audience.svg/960px-Rotten_Tomatoes_positive_audience.svg.png"
                      alt="Popcornmeter"
                      className="w-4 h-4 object-contain flex-shrink-0"
                    />
                    {loadingRt && !rtData && !details?.vote_average ? (
                      <div className="h-6 w-12 bg-slate-800 animate-pulse rounded" />
                    ) : (
                      <span className="text-lg sm:text-2xl font-black text-white">
                        {displayPopcornmeter}
                      </span>
                    )}
                  </div>
                </a>
              </div>

              {/* Action Buttons Row */}
              <div className="flex flex-wrap items-center justify-center md:justify-start lg:justify-end gap-3 flex-shrink-0 w-full sm:w-auto">
                {(item.type === 'movie' || item.type === 'tv') && movieSources.length > 0 && (
                  <button
                    onClick={() => setIsPlayerOpen(true)}
                    className="bg-[#6332f6] hover:bg-[#5223e0] text-white font-extrabold text-sm px-6 py-3 rounded-xl flex items-center gap-2.5 shadow-lg shadow-purple-600/30 transition-all cursor-pointer active:scale-95"
                  >
                    <Play className="w-4 h-4 fill-white stroke-white" />
                    {item.type === 'movie' ? 'Play Movie' : 'Play Show'}
                  </button>
                )}

                <button
                  onClick={() => {
                    setAddStatus(item.status || 'planned')
                    setAddReview(item.review || '')
                    setIsStatusModalOpen(true)
                  }}
                  className={`font-bold text-sm ${item.isExplore ? 'p-3' : 'px-5 py-3'} rounded-xl flex items-center justify-center gap-2 transition-all cursor-pointer border ${item.isExplore
                    ? 'bg-[#101424] hover:bg-[#181e36] text-slate-200 border-slate-800'
                    : 'bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border-emerald-500/40'
                    }`}
                  title={item.isExplore ? 'Add to List' : 'Saved'}
                >
                  {item.isExplore ? (
                    <Plus className="w-4 h-4 text-violet-400" />
                  ) : (
                    <>
                      <Check className="w-4 h-4 text-emerald-400" />
                      <span>Saved</span>
                    </>
                  )}
                </button>

                {(item.type === 'movie' || item.type === 'tv') && resolvedDownloadSources.length > 0 && (
                  <button
                    onClick={() => setIsDownloadOpen(true)}
                    className="bg-[#101424] hover:bg-[#181e36] text-slate-200 border border-slate-800 p-3 rounded-xl flex items-center justify-center transition-all cursor-pointer"
                    title="Download Sources"
                  >
                    <Download className="w-4 h-4 text-violet-400" />
                  </button>
                )}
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
            onClick={() => setActiveDetailsTab('overview')}
            className={`py-3 px-6 text-sm font-black border-b-2 transition-all cursor-pointer ${
              activeDetailsTab === 'overview'
                ? 'border-violet-500 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Overview
          </button>
          {isTv && (
            <button
              onClick={() => setActiveDetailsTab('episodes')}
              className={`py-3 px-6 text-sm font-black border-b-2 transition-all cursor-pointer ${
                activeDetailsTab === 'episodes'
                  ? 'border-violet-500 text-white'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              Episodes {totalEpisodes > 0 ? `(${totalEpisodes})` : ''}
            </button>
          )}
          <button
            onClick={() => setActiveDetailsTab('details')}
            className={`py-3 px-6 text-sm font-black border-b-2 transition-all cursor-pointer ${
              activeDetailsTab === 'details'
                ? 'border-violet-500 text-white'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            Details
          </button>
        </div>
      </div>

      {/* Main Content Columns */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {activeDetailsTab === 'episodes' ? (
          /* Episodes List Tab */
          <div className="bg-black border border-neutral-800 rounded-none p-4 sm:p-6 shadow-2xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-neutral-800 pb-4 gap-4">
              <div>
                <h3 className="text-lg font-extrabold text-white">Episodes Tracker</h3>
                {seasons.length > 0 && (
                  <p className="text-xs text-slate-400 mt-0.5">
                    {seasons.find(s => s.season_number === episodesTabSeason)?.name || `Season ${episodesTabSeason}`} · {seasons.find(s => s.season_number === episodesTabSeason)?.episode_count || effectiveSeasonEpisodes.length} Episodes
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3.5 self-start sm:self-auto flex-wrap">
                {/* View Switcher Button Group */}
                <div className="flex bg-black border border-neutral-800 p-0.5 rounded-none">
                  <button
                    onClick={() => setEpisodeView('list')}
                    className={`p-1.5 rounded-none transition-all cursor-pointer ${
                      episodeView === 'list'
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
                    className={`p-1.5 rounded-none transition-all cursor-pointer ${
                      episodeView === 'grid-small'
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
                {isEpisodeSearchOpen || episodeSearchQuery ? (
                  <div className="relative flex items-center animate-fade-in">
                    <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400 pointer-events-none" />
                    <input
                      type="text"
                      autoFocus
                      placeholder="Search episodes..."
                      value={episodeSearchQuery}
                      onChange={(e) => setEpisodeSearchQuery(e.target.value)}
                      className="w-40 sm:w-56 bg-black border border-neutral-700 focus:border-indigo-500 focus:outline-none rounded-none pl-8 pr-7 py-1.5 text-white text-xs placeholder-slate-500 transition-all shadow-lg"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setEpisodeSearchQuery('')
                        setIsEpisodeSearchOpen(false)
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
                    onClick={() => setIsEpisodeSearchOpen(true)}
                    className="p-2 rounded-none bg-black border border-neutral-800 text-slate-400 hover:text-white hover:border-neutral-700 transition-all cursor-pointer flex items-center justify-center shadow-sm"
                    title="Search episodes"
                  >
                    <Search className="w-3.5 h-3.5" />
                  </button>
                )}

                {!item.isExplore && (
                  <div className="text-xs font-bold text-slate-300 bg-black border border-neutral-800 px-3.5 py-1.5 rounded-none flex items-center gap-1.5">
                    <span className="text-indigo-400 font-extrabold">{seasonEpisodesWatchedCount}</span> of {effectiveSeasonEpisodes.length || 0} watched
                  </div>
                )}
              </div>
            </div>

            {/* Season Selector Pills (when more than 1 season) */}
            {seasons.length > 1 && !episodeSearchQuery.trim() && (
              <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-neutral-800">
                <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wider flex items-center gap-1 flex-shrink-0 mr-1">
                  <Layers className="w-3.5 h-3.5 text-indigo-400" />
                  Season:
                </span>
                {seasons.map(s => {
                  const sNum = s.season_number
                  const isSelected = episodesTabSeason === sNum
                  const isSeasonComplete = seasonsWatched.includes(sNum)
                  return (
                    <button
                      key={sNum}
                      onClick={() => setEpisodesTabSeason(sNum)}
                      className={`px-3 py-1.5 rounded-none text-xs font-bold transition-all flex-shrink-0 cursor-pointer flex items-center gap-1.5 ${
                        isSelected
                          ? 'bg-neutral-800 text-white border border-neutral-600'
                          : isSeasonComplete
                          ? 'bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 border border-emerald-500/40'
                          : 'bg-black hover:bg-neutral-900 text-slate-400 hover:text-slate-200 border border-neutral-800'
                      }`}
                    >
                      {s.name || `Season ${sNum}`}
                      {isSeasonComplete && <Check className="w-3 h-3 text-emerald-400" />}
                    </button>
                  )
                })}
              </div>
            )}

            {/* Episodes List / Grid Display */}
            {loadingEpisodes && effectiveSeasonEpisodes.length === 0 ? (
              <div className="text-center py-16 flex flex-col items-center justify-center gap-3">
                <span className="w-6 h-6 border-2 border-indigo-500/30 border-t-indigo-500 rounded-full animate-spin" />
                <span className="text-slate-400 text-xs font-semibold">Loading Season {episodesTabSeason} episodes...</span>
              </div>
            ) : filteredEpisodes.length === 0 ? (
              <div className="text-center py-12 bg-black border border-dashed border-neutral-800 rounded-none text-slate-400 text-xs font-bold">
                {episodeSearchQuery ? `No episodes found matching "${episodeSearchQuery}"` : 'No episodes found for this season.'}
              </div>
            ) : episodeView === 'list' ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
                {filteredEpisodes.map((ep) => {
                  const isWatched = isEpisodeWatched(episodesTabSeason, ep.episode_number)
                  const stillUrl = ep.still_path
                    ? `https://image.tmdb.org/t/p/w300${ep.still_path}`
                    : (details?.backdrop_path ? `https://image.tmdb.org/t/p/w300${details.backdrop_path}` : (posterPath ? getPosterUrl(posterPath) : ''))
                  const rawRuntime = ep.runtime || (details?.episode_run_time?.[0] ? details.episode_run_time[0] : null)
                  const epRuntime = rawRuntime ? `${rawRuntime}m` : null

                  return (
                    <div
                      key={ep.id || `${episodesTabSeason}-${ep.episode_number}`}
                      onClick={() => {
                        setSelectedSeason(episodesTabSeason)
                        setSelectedEpisode(ep.episode_number)
                        setIsPlayerOpen(true)
                      }}
                      className="relative flex items-center rounded-none overflow-hidden border border-neutral-800 bg-black group cursor-pointer transition-all hover:border-neutral-600 select-none shadow-md min-h-[96px] sm:min-h-[105px]"
                    >
                      {/* Left Side Thumbnail with Fade to Black on Right Edge */}
                      <div className="relative self-stretch w-32 sm:w-40 md:w-48 flex-shrink-0 bg-black overflow-hidden">
                        {stillUrl ? (
                          <img
                            src={stillUrl}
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
                            EP {ep.episode_number}
                          </span>
                          {epRuntime && (
                            <div className="flex items-center gap-1 text-[11px] font-medium text-slate-400">
                              <Clock className="w-3.5 h-3.5 text-slate-400" />
                              <span>{epRuntime}</span>
                            </div>
                          )}
                        </div>
                        {ep.name && ep.name.trim().toLowerCase() !== `episode ${ep.episode_number}`.toLowerCase() && (
                          <h4 className="text-sm sm:text-base font-extrabold text-white leading-tight truncate">
                            {ep.name}
                          </h4>
                        )}
                      </div>

                      {/* Watched Action Button */}
                      {!item.isExplore && (
                        <div className="pr-4 sm:pr-5 pl-2 flex-shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleToggleEpisode(episodesTabSeason, ep.episode_number, effectiveSeasonEpisodes.length)
                            }}
                            className={`w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center transition-all cursor-pointer shadow-md ${
                              isWatched
                                ? 'bg-[#524bf2] text-white shadow-indigo-600/35 hover:bg-[#433be5]'
                                : 'border border-neutral-700/70 bg-black/50 hover:border-neutral-500 hover:bg-black/70 text-transparent'
                            }`}
                            title={isWatched ? "Mark Unwatched" : "Mark Watched"}
                          >
                            <Check size={14} strokeWidth={2.5} />
                          </button>
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            ) : (
              /* Grid View (grid-small) */
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-5 gap-3.5">
                {filteredEpisodes.map((ep) => {
                  const isWatched = isEpisodeWatched(episodesTabSeason, ep.episode_number)
                  const stillUrl = ep.still_path
                    ? `https://image.tmdb.org/t/p/w300${ep.still_path}`
                    : (details?.backdrop_path ? `https://image.tmdb.org/t/p/w300${details.backdrop_path}` : (posterPath ? getPosterUrl(posterPath) : ''))
                  const rawRuntime = ep.runtime || (details?.episode_run_time?.[0] ? details.episode_run_time[0] : null)
                  const epRuntime = rawRuntime ? `${rawRuntime}m` : null

                  return (
                    <div
                      key={ep.id || `${episodesTabSeason}-${ep.episode_number}`}
                      onClick={() => {
                        setSelectedSeason(episodesTabSeason)
                        setSelectedEpisode(ep.episode_number)
                        setIsPlayerOpen(true)
                      }}
                      className="relative aspect-[16/10] w-full rounded-none overflow-hidden border border-neutral-800 bg-black group cursor-pointer transition-all hover:border-neutral-600 select-none shadow-md"
                    >
                      {/* Thumbnail filling area with fade to black */}
                      {stillUrl ? (
                        <img
                          src={stillUrl}
                          alt={ep.name}
                          className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 pointer-events-none"
                          loading="lazy"
                        />
                      ) : (
                        <div className="absolute inset-0 bg-black" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 via-35% to-transparent pointer-events-none" />

                      {/* Top Right Runtime Badge */}
                      {epRuntime && (
                        <div className="absolute top-2.5 right-2.5 z-10 flex items-center gap-1 bg-black/80 backdrop-blur-md px-2 py-0.5 rounded-none border border-white/10 text-[10px] sm:text-xs font-semibold text-slate-300">
                          <Clock className="w-3 h-3 text-slate-400" />
                          <span>{epRuntime}</span>
                        </div>
                      )}

                      {/* Bottom Info & Checkbox */}
                      <div className="absolute inset-x-0 bottom-0 p-3 sm:p-3.5 z-10 flex items-end justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 mb-1">
                            <span className="px-1.5 py-0.5 rounded-none bg-[#1e1b4b] border border-indigo-900/60 text-[10px] font-extrabold text-indigo-300 tracking-wider uppercase">
                              EP {ep.episode_number}
                            </span>
                          </div>
                          {ep.name && ep.name.trim().toLowerCase() !== `episode ${ep.episode_number}`.toLowerCase() && (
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
                              handleToggleEpisode(episodesTabSeason, ep.episode_number, effectiveSeasonEpisodes.length)
                            }}
                            className={`w-6 h-6 rounded-full flex items-center justify-center transition-all flex-shrink-0 cursor-pointer shadow-md ${
                              isWatched
                                ? 'bg-[#524bf2] text-white shadow-indigo-600/35 hover:bg-[#433be5]'
                                : 'border border-neutral-700/70 bg-black/50 hover:border-neutral-500 hover:bg-black/70 text-transparent'
                            }`}
                            title={isWatched ? "Mark Unwatched" : "Mark Watched"}
                          >
                            <Check size={12} strokeWidth={2.5} />
                          </button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        ) : activeDetailsTab === 'details' ? (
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
                  {synopsis || 'No synopsis available.'}
                </div>
              </div>
            </div>

            {/* Mobile: Below Synopsis (order-2) | Large Screen: Left Column (lg:col-span-4 lg:order-1) */}
            <div className="order-2 lg:order-1 lg:col-span-4 flex flex-col gap-6">
              {/* DETAILS Box */}
              <div className="bg-[#0a0a0a] border border-slate-800/80 rounded-2xl p-5 shadow-2xl">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
                  DETAILS
                </h3>
                <div className="flex flex-col text-xs gap-3">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-medium">Release Date</span>
                    <span className="text-white font-bold">{releaseDateFormatted}</span>
                  </div>

                  {details?.status && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">Status</span>
                      <span className="text-white font-bold capitalize">{details.status}</span>
                    </div>
                  )}

                  <div className="flex items-center justify-between">
                    <span className="text-slate-400 font-medium">Director</span>
                    {directorObj ? (
                      <span
                        onClick={() => navigate(`/explore?type=person&id=${directorObj.id}&name=${encodeURIComponent(directorObj.name)}`, {
                          state: { activeDetail: { type: 'person', id: directorObj.id, name: directorObj.name } }
                        })}
                        className="text-violet-400 font-bold hover:underline cursor-pointer transition-colors max-w-[160px] truncate text-right"
                      >
                        {directorName}
                      </span>
                    ) : (
                      <span className="text-white font-bold truncate max-w-[160px] text-right">{directorName}</span>
                    )}
                  </div>

                  {details?.production_companies && details.production_companies.length > 0 && (
                    <div className="flex items-start justify-between gap-4">
                      <span className="text-slate-400 font-medium mt-0.5">Studio</span>
                      <div className="flex flex-col items-end gap-1.5 max-w-[160px]">
                        {details.production_companies.slice(0, 3).map(studio => (
                          <span
                            key={studio.id}
                            onClick={() => navigate(`/explore?type=company&id=${studio.id}&name=${encodeURIComponent(studio.name)}`, {
                              state: { activeDetail: { type: 'company', id: studio.id, name: studio.name } }
                            })}
                            className="text-violet-400 font-bold hover:underline cursor-pointer transition-colors text-right leading-tight"
                          >
                            {studio.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {details?.networks && details.networks.length > 0 && (
                    <div className="flex items-start justify-between gap-4">
                      <span className="text-slate-400 font-medium mt-0.5">Network</span>
                      <div className="flex flex-col items-end gap-1.5 max-w-[160px]">
                        {details.networks.slice(0, 2).map(network => (
                          <span key={network.id} className="text-white font-bold text-right leading-tight">
                            {network.name}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {details?.original_language && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">Original Language</span>
                      <span className="text-white font-bold uppercase">{details.original_language}</span>
                    </div>
                  )}

                  {details?.runtime > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">Runtime</span>
                      <span className="text-white font-bold">
                        {Math.floor(details.runtime / 60)}h {details.runtime % 60}m
                      </span>
                    </div>
                  )}

                  {details?.budget > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">Budget</span>
                      <span className="text-white font-bold">${details.budget.toLocaleString()}</span>
                    </div>
                  )}

                  {details?.revenue > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">Revenue</span>
                      <span className="text-white font-bold">${details.revenue.toLocaleString()}</span>
                    </div>
                  )}

                  {details?.origin_country && details.origin_country.length > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400 font-medium">Country</span>
                      <span className="text-white font-bold">{details.origin_country.join(', ')}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* PICTURES Button (merged Posters + Banners) */}
              {(item?.type === 'movie' || item?.type === 'tv' || type === 'movie' || type === 'tv') && (
                <button
                  onClick={() => {
                    setImageModalType('posters')
                    setShowImageModal(true)
                  }}
                  className="w-full bg-[#0a0a0a] border border-slate-800/80 hover:border-violet-500/50 hover:bg-[#101424] py-3.5 px-4 rounded-2xl flex items-center justify-center gap-2.5 text-xs font-bold text-slate-200 hover:text-white transition-all shadow-md cursor-pointer group"
                >
                  <Film className="w-4 h-4 text-violet-400 group-hover:scale-110 transition-transform" />
                  <span>Pictures</span>
                  {((details?.images?.posters?.length || 0) + (details?.images?.backdrops?.length || 0) > 0) && (
                    <span className="text-[10px] bg-violet-500/20 text-violet-300 border border-violet-500/30 px-2 py-0.5 rounded-full font-extrabold ml-1">
                      {(details?.images?.posters?.length || 0) + (details?.images?.backdrops?.length || 0)}
                    </span>
                  )}
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Overview Tab */
          <>
            {renderTvTracker('mobile')}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* ========================================================================= */}
        {/* LEFT SIDEBAR COLUMN (lg:col-span-4) */}
        {/* ========================================================================= */}
        <div className="lg:col-span-4 flex flex-col gap-6">
          {/* TORRENT Button */}
          {(item?.type === 'movie' || item?.type === 'tv' || type === 'movie' || type === 'tv') && (
            <button
              onClick={() => {
                setTorrentModalProvider((item?.type === 'tv' || type === 'tv') ? 'torrentio' : 'yts')
                setIsTorrentModalOpen(true)
              }}
              className="w-full bg-[#0a0a0a] border border-violet-500/30 hover:border-violet-400/60 bg-gradient-to-br from-violet-950/30 via-slate-900/60 to-transparent py-3 px-4 rounded-2xl flex items-center justify-center gap-2.5 text-xs font-black text-violet-300 hover:text-white transition-all shadow-md cursor-pointer group"
              title="Search Torrents & Streams"
            >
              <Magnet className="w-4 h-4 text-violet-400 group-hover:scale-110 group-hover:rotate-12 transition-transform" />
              <span>Torrent</span>
            </button>
          )}



          {/* WHERE TO WATCH Box */}
          {watchProviders.length > 0 && (
            <div className="bg-[#0a0a0a] border border-slate-800 rounded-2xl p-5 shadow-2xl">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
                Streaming Platforms
              </h3>
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2.5">
                  {(showAllProviders ? watchProviders : watchProviders.slice(0, 12)).map(provider => (
                    <a
                      key={provider.provider_id}
                      href={getProviderUrl(provider.provider_name, providerData?.link, title)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={provider.provider_name}
                      className="group/prov transition-all hover:scale-110 hover:opacity-90 duration-200"
                    >
                      <img
                        src={`https://image.tmdb.org/t/p/original${provider.logo_path}`}
                        alt={provider.provider_name}
                        className="w-8 h-8 rounded-lg shadow-md"
                      />
                    </a>
                  ))}
                </div>
                {watchProviders.length > 12 && (
                  <button
                    onClick={() => setShowAllProviders(!showAllProviders)}
                    className="w-full py-2.5 bg-[#101424] hover:bg-[#181e36] border border-slate-800 rounded-xl text-xs font-bold text-slate-300 mt-1 transition-colors cursor-pointer"
                  >
                    {showAllProviders ? 'Show Less' : `See All (${watchProviders.length})`}
                  </button>
                )}
              </div>
            </div>
          )}

          {/* UNOFFICIAL STREAM Box */}
          <div className="bg-[#0a0a0a] border border-slate-800 rounded-2xl p-5 shadow-2xl relative">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 flex items-center gap-2">
                <Play className="w-3.5 h-3.5 text-violet-400" />
                Unofficial Stream
              </h3>
              
              {/* 3-dots Menu Button */}
              <div className="relative">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    setIsUnofficialMenuOpen(prev => !prev)
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer border border-transparent hover:border-slate-700"
                  title="Unofficial stream options"
                >
                  <MoreVertical className="w-4 h-4" />
                </button>

                {/* Dropdown Menu */}
                {isUnofficialMenuOpen && (
                  <div 
                    className="absolute right-0 mt-1.5 w-32 bg-[#121626] border border-slate-800 rounded-xl shadow-2xl z-30 py-1 overflow-hidden animate-fade-in"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setIsUnofficialMenuOpen(false)
                        setIsUnofficialModalOpen(true)
                      }}
                      className="w-full text-left px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-violet-600/20 hover:text-violet-300 flex items-center gap-2 cursor-pointer transition-colors"
                    >
                      <Edit3 className="w-3.5 h-3.5 text-violet-400" />
                      Edit
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Links List */}
            <div className="flex flex-wrap gap-2">
              {unofficialLinks.map((link) => {
                const resolvedUrl = resolveUnofficialUrl(link.url)
                return (
                  <a
                    key={link.id}
                    href={resolvedUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 bg-[#101424] hover:bg-[#181e36] border border-slate-800 hover:border-violet-500/50 text-slate-200 hover:text-white px-3 py-2 rounded-xl text-xs font-bold transition-all shadow-sm group cursor-pointer"
                    title={link.name}
                  >
                    {link.icon ? (
                      <img
                        src={link.icon}
                        alt=""
                        className="w-4 h-4 rounded object-contain flex-shrink-0"
                        onError={(e) => {
                          e.target.style.display = 'none'
                          if (e.target.nextSibling) e.target.nextSibling.style.display = 'inline-block'
                        }}
                      />
                    ) : null}
                    <Play className={`w-3 h-3 text-violet-400 group-hover:scale-110 transition-transform ${link.icon ? 'hidden' : ''}`} />
                    <span>{link.name}</span>
                  </a>
                )
              })}

              {unofficialLinks.length === 0 && (
                <button
                  type="button"
                  onClick={() => setIsUnofficialModalOpen(true)}
                  className="w-full py-3 px-4 border border-dashed border-slate-800 hover:border-violet-500/50 rounded-xl text-xs font-bold text-slate-500 hover:text-violet-400 transition-colors flex items-center justify-center gap-2 cursor-pointer bg-[#0e1220]/40"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Configure stream links
                </button>
              )}
            </div>
          </div>

          {/* EXTERNAL LINKS Box */}
          <div className="bg-[#0a0a0a] border border-slate-800 rounded-2xl p-5 shadow-2xl">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4 flex items-center gap-2">
              EXTERNAL LINKS
            </h3>
            <div className="flex flex-wrap gap-2">
              {externalLinksData.filter(link => link.show).map((link) => {
                const isYouTube = link.id === 'youtube';
                if (isYouTube) {
                  return (
                    <button
                      key={link.id}
                      onClick={() => {
                        if (trailer?.key) {
                          setIsTrailerOpen(true);
                        } else {
                          window.open(link.url, '_blank', 'noopener,noreferrer');
                        }
                      }}
                      className={`flex items-center gap-2 bg-[#101424] hover:bg-[#181e36] border text-slate-200 px-3 py-2 rounded-xl text-xs font-bold transition-all shadow-sm group cursor-pointer ${link.borderClass}`}
                    >
                      {link.badge}
                      <span>{link.label}</span>
                    </button>
                  );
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
                );
              })}
            </div>
          </div>
        </div>

        {/* ========================================================================= */}
        {/* RIGHT MAIN COLUMN (lg:col-span-8) */}
        {/* ========================================================================= */}
        <div className="lg:col-span-8 flex flex-col gap-4">
          {/* TV Show Progress & Episode Tracker Section */}
          {renderTvTracker('desktop')}

          {/* Cast */}
          <CastCarousel 
            cast={cast} 
            navigate={navigate} 
            type={item.type || type}
            tmdbId={item.tmdb_id || tmdbId}
            seasons={seasons}
            currentSeasonNum={currentSeasonNum}
            currentEpisodesWatched={currentEpisodesWatched}
          />


          {/* Franchise Collection Section */}
          {collectionDetails && sortedParts.length > 0 && (
            <div className="border-t border-slate-900/60 pt-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Part of the {collectionDetails.name}
                  </h3>

                </div>

                <div className="hidden sm:flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => scrollCollection('left')}
                    disabled={!canScrollLeftCollection}
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                      canScrollLeftCollection
                        ? 'bg-[#101424] border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                        : 'bg-[#090c15] border-slate-900 text-slate-700 cursor-not-allowed opacity-30'
                    }`}
                    title="Scroll Left"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollCollection('right')}
                    disabled={!canScrollRightCollection}
                    className={`w-7 h-7 rounded-lg border flex items-center justify-center transition-all cursor-pointer ${
                      canScrollRightCollection
                        ? 'bg-[#101424] border-slate-800 text-slate-300 hover:text-white hover:border-slate-700'
                        : 'bg-[#090c15] border-slate-900 text-slate-700 cursor-not-allowed opacity-30'
                    }`}
                    title="Scroll Right"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="relative">
                {/* Left Side Fade Overlay */}
                {canScrollLeftCollection && (
                  <div className="pointer-events-none absolute left-0 top-0 bottom-0 w-8 bg-gradient-to-r from-slate-950 to-transparent z-10" />
                )}

                {/* Right Side Fade Overlay */}
                {canScrollRightCollection && (
                  <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-8 bg-gradient-to-l from-slate-950 to-transparent z-10" />
                )}

                {/* Horizontal Scroll Row */}
                <div
                  ref={collectionScrollRef}
                  className="overflow-x-auto pb-4 scrollbar-none scroll-smooth"
                  style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                >
                  <div className="relative flex gap-3 sm:gap-5 w-max min-w-full pb-4 pt-2 px-6">
                    {sortedParts.map((part, index) => {
                      const releaseDate = part.release_date || ''
                      const partYear = releaseDate ? releaseDate.split('-')[0] : 'TBA'
                      const isCurrent = part.id.toString() === item.tmdb_id
                      const watchlistInstance = userWatchedPart(part.id)

                      return (
                        <div key={part.id} className="flex flex-col items-center gap-4 z-10 flex-shrink-0 w-24 sm:w-32">
                          <div
                            onClick={() => {
                              if (isCurrent) return
                              if (watchlistInstance) {
                                navigate(`/media/${watchlistInstance.id}`)
                              } else {
                                navigate(`/explore/movie/${part.id}`)
                              }
                            }}
                            className={`w-full bg-[#0f1422] border rounded-none overflow-hidden shadow-lg group transition-all duration-300 ${isCurrent
                              ? 'border-violet-500 ring-1 ring-violet-500/20 scale-[1.02] shadow-[0_0_15px_rgba(139,92,246,0.15)]'
                              : 'border-slate-800 hover:border-slate-700/80 hover:scale-[1.02] cursor-pointer'
                              }`}
                          >
                            <div className="aspect-[2/3] w-full bg-slate-950 relative overflow-hidden">
                              {part.poster_path ? (
                                <img
                                  src={`https://image.tmdb.org/t/p/w185${part.poster_path}`}
                                  alt={part.title}
                                  className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                                  loading="lazy"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-slate-600 font-bold text-4xl rounded-none">
                                  {part.title.charAt(0)}
                                </div>
                              )}

                              {watchlistInstance && (
                                <div className={`absolute inset-x-0 bottom-0 backdrop-blur-md border-t text-[10px] font-bold py-1 px-1.5 flex items-center justify-center gap-1 ${getCollectionStatusLabelAndStyle(watchlistInstance.status).containerStyle}`}>
                                  <Check className={`w-3.5 h-3.5 ${getCollectionStatusLabelAndStyle(watchlistInstance.status).iconColor}`} />
                                  <span>{getCollectionStatusLabelAndStyle(watchlistInstance.status).label}</span>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Timeline node */}
                          <div className="h-5 flex items-center justify-center relative w-full">
                            {/* Dotted line segment connecting to the next node */}
                            {index < sortedParts.length - 1 && (
                              <div 
                                className="absolute left-1/2 right-auto top-1/2 -translate-y-1/2 h-[3px] z-0 pointer-events-none w-[calc(100%+12px)] sm:w-[calc(100%+20px)]"
                                style={{
                                  backgroundImage: 'radial-gradient(circle, rgba(148, 163, 184, 0.3) 2px, transparent 2.5px)',
                                  backgroundSize: '12px 100%'
                                }}
                              />
                            )}

                            {isCurrent ? (
                              <div className="w-4 h-4 rounded-full bg-[#c084fc] shadow-[0_0_16px_6px_rgba(168,85,247,0.85),0_0_6px_2px_rgba(168,85,247,0.95)] border border-[#d8b4fe]/40 relative z-20" />
                            ) : (
                              <div className="w-3 h-3 rounded-full bg-[#475569]/80 border border-slate-600/60 hover:bg-slate-400 hover:scale-110 transition-all duration-300 relative z-20 cursor-pointer" />
                            )}
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Recommended Row */}
          {recommendations.length > 0 && (
            <div className="border-t border-slate-900/40 pt-4">
              <div className="flex items-center justify-between mb-3">
                <div>
                  <h3 className="text-lg font-bold text-white">
                    Recommended For You
                  </h3>
                </div>

                <div className="hidden sm:flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => scrollRow(recsScrollRef, 'left')}
                    className="w-7 h-7 rounded-lg border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 bg-[#101424] flex items-center justify-center transition-all cursor-pointer"
                    title="Scroll Left"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollRow(recsScrollRef, 'right')}
                    className="w-7 h-7 rounded-lg border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 bg-[#101424] flex items-center justify-center transition-all cursor-pointer"
                    title="Scroll Right"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="relative">
                <div
                  ref={recsScrollRef}
                  className="flex gap-2 sm:gap-4 overflow-x-auto pb-4 scrollbar-none scroll-smooth"
                  style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}
                >
                  {recommendations.slice(0, 20).map(rec => {
                    const releaseDate = rec.release_date || rec.first_air_date || ''
                    const year = releaseDate ? releaseDate.split('-')[0] : 'TBA'
                    const isRecAnime = (rec.original_language === 'ja' || rec.origin_country?.includes('JP')) &&
                      (rec.genre_ids?.includes(16) || rec.genres?.some(g => g.id === 16 || g.name === 'Animation'))
                    const watchlistInstance = items.find(i => 
                      i.tmdb_id && i.tmdb_id.toString() === rec.id.toString() && 
                      (i.type === (item.type || type) || (isRecAnime && i.type === 'anime')) && 
                      i.status !== 'list_only'
                    )

                    return (
                      <div
                        key={rec.id}
                        onClick={() => {
                          if (watchlistInstance) {
                            navigate(`/media/${watchlistInstance.id}`)
                          } else if (isRecAnime) {
                            navigate(`/explore/anime/${rec.id}`)
                          } else {
                            navigate(`/explore/${item.type || type}/${rec.id}`)
                          }
                        }}
                        className="flex-shrink-0 w-24 sm:w-32 bg-[#0f1422] border border-slate-800 hover:border-slate-700/80 rounded-none overflow-hidden shadow-lg group cursor-pointer"
                      >
                        <div className="aspect-[2/3] w-full bg-slate-950 relative overflow-hidden">
                          {rec.poster_path ? (
                            <img
                              src={`https://image.tmdb.org/t/p/w185${rec.poster_path}`}
                              alt={rec.title || rec.name}
                              className="w-full h-full object-cover"
                              loading="lazy"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-slate-500 bg-slate-900 font-bold text-4xl rounded-none">
                              {(rec.title || rec.name || 'U').charAt(0)}
                            </div>
                          )}

                          {watchlistInstance && (
                            <div className={`absolute inset-x-0 bottom-0 backdrop-blur-md border-t text-[10px] font-bold py-1 px-1.5 flex items-center justify-center gap-1 ${getCollectionStatusLabelAndStyle(watchlistInstance.status).containerStyle}`}>
                              <Check className={`w-3.5 h-3.5 ${getCollectionStatusLabelAndStyle(watchlistInstance.status).iconColor}`} />
                              <span>{getCollectionStatusLabelAndStyle(watchlistInstance.status).label}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            </div>
          )}


        </div>
      </div>
    </>
    )}
  </div>

      {/* Trailer Modal Overlay */}
      {isTrailerOpen && trailer && (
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
              src={`https://www.youtube.com/embed/${trailer.key}?autoplay=1`}
              title="Trailer"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            ></iframe>
          </div>
        </div>
      )}

      {/* Player Modal Overlay */}
      {isPlayerOpen && tmdbId && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/95 backdrop-blur-sm animate-fade-in p-4 sm:p-8">
          <div className="w-full max-w-6xl flex items-center justify-between mb-4 flex-shrink-0 gap-4">
            {/* Sources Pills at the top */}
            <div className="flex items-center gap-2 overflow-x-auto py-1 pr-4">
              {movieSources.map(source => (
                <button
                  key={source.id}
                  onClick={() => setActiveSource(source.id)}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all border cursor-pointer whitespace-nowrap ${activeSource === source.id
                    ? 'bg-violet-600 border-violet-500 text-white shadow-md shadow-violet-500/20'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                >
                  {source.name}
                </button>
              ))}
            </div>

            <button
              onClick={() => setIsPlayerOpen(false)}
              className="flex items-center gap-2 bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-full font-bold transition-colors cursor-pointer border border-slate-800 shadow-lg text-xs flex-shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              Close Player
            </button>
          </div>

          <div className="relative w-full max-w-6xl aspect-video bg-black rounded-2xl overflow-hidden shadow-2xl border border-slate-800 flex-grow max-h-[75vh]">
            {currentSourceUrl ? (
              <iframe
                className="w-full h-full"
                src={currentSourceUrl}
                title={item?.type === 'movie' ? 'Movie Player' : 'TV Show Player'}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              ></iframe>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-550 text-sm">
                No active source selected.
              </div>
            )}
          </div>

          {/* TV Show controls below the player */}
          {item?.type === 'tv' && (
            <div className="w-full max-w-6xl mt-4 flex-shrink-0 flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-900 border border-slate-800 p-4 rounded-2xl">
              {/* Dropdowns for Season and Episode */}
              <div className="flex items-center gap-4 flex-wrap">
                <div className="flex items-center gap-2">
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Season</label>
                  <select
                    value={selectedSeason}
                    onChange={(e) => {
                      const sNum = parseInt(e.target.value, 10);
                      setSelectedSeason(sNum);
                      setSelectedEpisode(1);
                    }}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-200 focus:outline-none focus:border-violet-500 transition-colors"
                  >
                    {seasonsList.map(s => (
                      <option key={s.season_number} value={s.season_number}>
                        {s.name || `Season ${s.season_number}`}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <label className="text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">Episode</label>
                  <select
                    value={selectedEpisode}
                    onChange={(e) => setSelectedEpisode(parseInt(e.target.value, 10))}
                    className="bg-slate-950 border border-slate-800 rounded-xl px-3 py-1.5 text-xs font-semibold text-slate-200 focus:outline-none focus:border-violet-500 transition-colors"
                  >
                    {Array.from({ length: currentSeasonMaxEpisodes }, (_, i) => i + 1).map(ep => (
                      <option key={ep} value={ep}>
                        Episode {ep}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Prev / Next Buttons */}
              <div className="flex items-center gap-3">
                <button
                  onClick={handlePrevEpisode}
                  disabled={selectedSeason === 1 && selectedEpisode === 1}
                  className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 hover:border-slate-700 disabled:opacity-40 disabled:cursor-not-allowed text-slate-350 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Prev Episode
                </button>
                <button
                  onClick={handleNextEpisode}
                  disabled={
                    selectedSeason === maxSeasonsNum &&
                    selectedEpisode === maxEpisodesInLastSeason
                  }
                  className="flex items-center gap-1.5 bg-gradient-to-r from-violet-650 to-indigo-650 hover:from-violet-500 hover:to-indigo-500 disabled:from-slate-800 disabled:to-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-white px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer"
                >
                  Next Episode
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Download Modal Overlay */}
      {isDownloadOpen && tmdbId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 backdrop-blur-sm animate-fade-in p-4">
          <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-3xl p-6 sm:p-8 shadow-2xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-6">
              <div>
                <h3 className="text-xl font-extrabold text-white flex items-center gap-2">
                  <Download className="w-5 h-5 text-violet-400" />
                  Download Sources
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  {item?.type === 'tv'
                    ? `Season ${selectedSeason}, Episode ${selectedEpisode}`
                    : 'Choose a provider link to view download options'}
                </p>
              </div>
              <button
                onClick={() => setIsDownloadOpen(false)}
                className="flex items-center gap-2 bg-slate-950 hover:bg-slate-800 text-slate-400 hover:text-white px-3 py-1.5 rounded-full font-bold transition-colors cursor-pointer border border-slate-800 shadow-md text-xs"
              >
                Close
              </button>
            </div>

            {/* If TV show, allow season/episode controls right inside the download modal */}
            {item?.type === 'tv' && (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-slate-950 border border-slate-800 p-4 rounded-2xl mb-6">
                {/* Dropdowns */}
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5">
                    <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Season</label>
                    <select
                      value={selectedSeason}
                      onChange={(e) => {
                        const sNum = parseInt(e.target.value, 10);
                        setSelectedSeason(sNum);
                        setSelectedEpisode(1);
                      }}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1 text-xs font-semibold text-slate-200 focus:outline-none focus:border-violet-500 transition-colors"
                    >
                      {seasonsList.map(s => (
                        <option key={s.season_number} value={s.season_number}>
                          {s.name || `Season ${s.season_number}`}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <label className="text-[10px] font-extrabold text-slate-500 uppercase tracking-wider">Episode</label>
                    <select
                      value={selectedEpisode}
                      onChange={(e) => setSelectedEpisode(parseInt(e.target.value, 10))}
                      className="bg-slate-900 border border-slate-800 rounded-xl px-2.5 py-1 text-xs font-semibold text-slate-200 focus:outline-none focus:border-violet-500 transition-colors"
                    >
                      {Array.from({ length: currentSeasonMaxEpisodes }, (_, i) => i + 1).map(ep => (
                        <option key={ep} value={ep}>
                          Ep {ep}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Navigation Buttons */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={handlePrevEpisode}
                    disabled={selectedSeason === 1 && selectedEpisode === 1}
                    className="flex items-center gap-1 bg-slate-900 border border-slate-800 hover:border-slate-750 disabled:opacity-40 disabled:cursor-not-allowed text-slate-400 px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer"
                  >
                    <ChevronLeft className="w-3 h-3" />
                    Prev
                  </button>
                  <button
                    onClick={handleNextEpisode}
                    disabled={
                      selectedSeason === maxSeasonsNum &&
                      selectedEpisode === maxEpisodesInLastSeason
                    }
                    className="flex items-center gap-1 bg-gradient-to-r from-violet-650 to-indigo-650 hover:from-violet-500 hover:to-indigo-500 disabled:from-slate-800 disabled:to-slate-800 disabled:opacity-40 disabled:cursor-not-allowed text-white px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all cursor-pointer"
                  >
                    Next
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-3 overflow-y-auto pr-1 flex-1">
              {resolvedDownloadSources.map((source) => (
                <a
                  key={source.id}
                  href={source.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-950/60 border border-slate-800 hover:border-violet-500/40 hover:bg-violet-950/10 transition-all group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Download className="w-4 h-4 text-violet-400" />
                    <span className="font-bold text-white text-xs truncate">{source.name}</span>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-violet-400" />
                </a>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Status Modal Overlay */}
      {isStatusModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm animate-fade-in p-4">
          <div className="bg-[#0f1422] border border-slate-800 rounded-3xl p-6 max-w-md w-full shadow-2xl relative">
            <div className="flex items-center justify-between pb-4 border-b border-slate-800 mb-5">
              <h3 className="text-lg font-extrabold text-white flex items-center gap-2">
                {item.isExplore ? (
                  <>
                    <Plus className="w-5 h-5 text-violet-400" />
                    Add to Watchlist
                  </>
                ) : (
                  <>
                    <Edit className="w-5 h-5 text-violet-400" />
                    Update Watchlist Status
                  </>
                )}
              </h3>
              <button
                onClick={() => setIsStatusModalOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                  Watch Status
                </label>
                <select
                  value={addStatus}
                  onChange={(e) => setAddStatus(e.target.value)}
                  className="w-full bg-[#0a0a0a] border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-violet-500 cursor-pointer"
                >
                  <option value="completed">{(item.type || type) === 'game' ? 'Beaten' : 'Completed'}</option>
                  <option value="watching">{(item.type || type) === 'game' ? 'Playing' : 'Watching'}</option>
                  <option value="pending">{(item.type || type) === 'tv' ? 'Up Next' : 'Pending'}</option>
                  <option value="planned">Planned</option>
                  <option value="backlog">Backlog</option>
                </select>
              </div>

              {!item.isExplore && (
                <div>
                  <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5">
                    Notes / Review
                  </label>
                  <textarea
                    rows="3"
                    value={addReview}
                    onChange={(e) => setAddReview(e.target.value)}
                    placeholder="Add personal notes or review..."
                    className="w-full bg-[#0a0a0a] border border-slate-800 rounded-xl p-3 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:border-violet-500 resize-none"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center gap-3 mt-6">
              {!item.isExplore && onRemoveItem && (
                <button
                  onClick={async () => {
                    if (window.confirm('Are you sure you want to remove this item from your watchlist?')) {
                      const removedType = item.type
                      const removedTmdbId = item.tmdb_id
                      await onRemoveItem(item.id)
                      setIsStatusModalOpen(false)
                      // Stay on the same show/movie page, just switch to explore mode
                      if (removedTmdbId && removedType) {
                        navigate(`/explore/${removedType}/${removedTmdbId}`, { replace: true })
                      } else {
                        navigate('/')
                      }
                    }
                  }}
                  className="p-2.5 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-xl font-bold transition-all cursor-pointer"
                  title="Remove from List"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                onClick={() => setIsStatusModalOpen(false)}
                className="flex-1 bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold py-2.5 rounded-xl text-sm transition-all cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  if (item.isExplore && !item.id) {
                    await handleAddItemFromDetails()
                  } else if (onUpdateItem && item.id) {
                    const updates = { status: addStatus, review: addReview.trim() }
                    if ((item.type || type) === 'tv' && addStatus === 'completed' && seasons.length > 0) {
                      updates.seasons_watched = seasons.map(s => s.season_number)
                    }
                    await onUpdateItem(item.id, updates)
                  } else {
                    await handleAddItemFromDetails()
                  }
                  setIsStatusModalOpen(false)
                }}
                className="flex-1 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold py-2.5 rounded-xl text-sm transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg shadow-purple-600/20"
              >
                <Check className="w-4 h-4" />
                {item.isExplore ? 'Save to List' : 'Update Status'}
              </button>
            </div>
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
                  Posters
                  {details?.images?.posters?.length > 0 && (
                    <span className={`ml-1.5 text-[10px] font-black px-1.5 py-0.5 rounded-md ${
                      imageModalType === 'posters' ? 'bg-violet-500/40 text-violet-100' : 'bg-slate-700 text-slate-400'
                    }`}>{details.images.posters.length}</span>
                  )}
                </button>
                <button
                  onClick={() => setImageModalType('backdrops')}
                  className={`px-4 py-1.5 rounded-lg text-sm font-bold transition-all cursor-pointer ${
                    imageModalType === 'backdrops'
                      ? 'bg-violet-600 text-white shadow-md shadow-violet-600/30'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Banners
                  {details?.images?.backdrops?.length > 0 && (
                    <span className={`ml-1.5 text-[10px] font-black px-1.5 py-0.5 rounded-md ${
                      imageModalType === 'backdrops' ? 'bg-violet-500/40 text-violet-100' : 'bg-slate-700 text-slate-400'
                    }`}>{details.images.backdrops.length}</span>
                  )}
                </button>
              </div>
              <button
                onClick={() => setShowImageModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg cursor-pointer transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="overflow-y-auto pr-1 flex-1">
              {details?.images?.[imageModalType] && details.images[imageModalType].length > 0 ? (
                <div className={`grid gap-4 ${imageModalType === 'posters' ? 'grid-cols-2 sm:grid-cols-3 md:grid-cols-4' : 'grid-cols-1 sm:grid-cols-2'}`}>
                  {details.images[imageModalType].slice(0, 48).map((img, index) => (
                    <a
                      key={index}
                      href={`https://image.tmdb.org/t/p/original${img.file_path}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group relative rounded-none overflow-hidden bg-slate-950 border border-slate-800 hover:border-violet-500/40 transition-all shadow-md flex"
                    >
                      <img
                        src={`https://image.tmdb.org/t/p/${imageModalType === 'posters' ? 'w342' : 'w780'}${img.file_path}`}
                        alt=""
                        className="w-full h-auto object-cover transition-transform duration-500 group-hover:scale-105"
                        loading="lazy"
                      />
                      <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center">
                        <span className="text-[10px] font-bold text-white bg-slate-900/80 px-2.5 py-1.5 rounded-lg border border-slate-800 backdrop-blur-sm">
                          Open Original
                        </span>
                      </div>
                    </a>
                  ))}
                </div>
              ) : (
                <div className="text-center py-16 text-slate-500 italic text-xs">
                  No images found in this category.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Season Action Popup Modal */}
      {seasonModalSeason !== null && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 animate-fade-in">
          <div className="bg-[#0f1424] border border-slate-800 p-6 rounded-2xl max-w-sm w-full space-y-4 shadow-2xl relative">
            <button
              onClick={() => setSeasonModalSeason(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white p-1 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-2.5 border-b border-slate-800 pb-3">
              <Tag className="w-5 h-5 text-violet-400" />
              <h3 className="font-extrabold text-white text-base">
                Season {seasonModalSeason} Options
              </h3>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Choose how you want to update Season {seasonModalSeason} status for <strong>{title}</strong>:
            </p>

            <div className="space-y-2.5 pt-1">
              <button
                onClick={() => handleSetSeasonWatching(seasonModalSeason)}
                className="w-full bg-violet-600/20 hover:bg-violet-600/30 text-violet-200 border border-violet-500/40 hover:border-violet-400 p-3 rounded-xl text-xs font-bold transition-all flex items-center gap-3 cursor-pointer text-left group"
              >
                <div className="w-8 h-8 rounded-lg bg-violet-500/20 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                  <Eye className="w-4 h-4 text-violet-300" />
                </div>
                <div>
                  <span className="block font-black text-white">Set as Watching</span>
                  <span className="block text-[11px] text-violet-300/80 font-normal">
                    Turns Season {seasonModalSeason} pill purple & resets watched episodes to 0
                  </span>
                </div>
              </button>

              <button
                onClick={() => handleSetSeasonCompleted(seasonModalSeason)}
                className="w-full bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-200 border border-emerald-500/40 hover:border-emerald-400 p-3 rounded-xl text-xs font-bold transition-all flex items-center gap-3 cursor-pointer text-left group"
              >
                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform">
                  <Check className="w-4 h-4 text-emerald-300" />
                </div>
                <div>
                  <span className="block font-black text-white">Set as Completed</span>
                  <span className="block text-[11px] text-emerald-300/80 font-normal">
                    Turns Season {seasonModalSeason} green & auto-completes Seasons 1 to {seasonModalSeason}
                  </span>
                </div>
              </button>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setSeasonModalSeason(null)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Torrents & Streams Modal (YTS & Torrentio) */}
      <TorrentModal
        isOpen={isTorrentModalOpen}
        onClose={() => setIsTorrentModalOpen(false)}
        initialProvider={torrentModalProvider}
        title={title}
        year={releaseYear}
        type={item?.type || type || 'movie'}
        imdbId={imdbId || omdbData?.imdbID || ''}
        seasons={seasons}
        currentSeasonNum={currentSeasonNum}
        currentEpisodeNum={currentEpisodesWatched || 1}
      />

      {/* Unofficial Stream Links Modal */}
      {isUnofficialModalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in"
          onClick={() => {
            setIsUnofficialModalOpen(false)
            handleCancelEditUnofficial()
          }}
        >
          <div 
            className="relative w-full max-w-lg bg-[#0e1220] border border-slate-800 rounded-2xl p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-lg font-extrabold text-white flex items-center gap-2">
                  <Play className="w-5 h-5 text-violet-400" />
                  Unofficial Stream Links
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Configure custom URL templates for external streaming sites.
                </p>
              </div>
              <div className="flex items-center gap-2">
                {!isAddingUnofficial && !editingUnofficialId && (
                  <button
                    type="button"
                    onClick={handleStartAddUnofficial}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-bold transition-all shadow-md cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setIsUnofficialModalOpen(false)
                    handleCancelEditUnofficial()
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Add / Edit Form (only shown when Add or Edit is clicked) */}
            {(isAddingUnofficial || editingUnofficialId) && (
              <form onSubmit={handleSaveUnofficialLink} className="space-y-4 bg-slate-950/60 p-4 rounded-xl border border-slate-850 animate-fade-in">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-violet-400">
                    {editingUnofficialId ? 'Edit Streaming Link' : 'Add New Streaming Link'}
                  </h4>
                  <button
                    type="button"
                    onClick={handleCancelEditUnofficial}
                    className="p-1 text-slate-400 hover:text-white transition-colors cursor-pointer"
                    title="Close form"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {unofficialError && (
                  <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs">
                    {unofficialError}
                  </div>
                )}

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Link Name
                  </label>
                  <input
                    type="text"
                    value={modalName}
                    onChange={(e) => setModalName(e.target.value)}
                    placeholder="e.g. VidSrc, SuperStream, MoviePlayer"
                    className="w-full bg-[#0a0d17] border border-slate-800 rounded-lg px-3.5 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-violet-500 text-xs"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                      Icon / Logo URL
                    </label>
                    <span className="text-[10px] text-slate-500 font-medium">(Optional - Paste image link)</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="url"
                      value={modalIcon}
                      onChange={(e) => setModalIcon(e.target.value)}
                      placeholder="e.g. https://example.com/icon.png or logo URL"
                      className="w-full bg-[#0a0d17] border border-slate-800 rounded-lg px-3.5 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-violet-500 text-xs"
                    />
                    {modalIcon && (
                      <div className="w-8 h-8 rounded-lg bg-[#0a0d17] border border-slate-750 flex items-center justify-center flex-shrink-0 overflow-hidden p-1 shadow-inner">
                        <img
                          src={modalIcon}
                          alt="Icon preview"
                          className="w-full h-full object-contain rounded"
                          onError={(e) => { e.target.style.display = 'none'; }}
                        />
                      </div>
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    URL Template
                  </label>
                  <input
                    ref={modalUrlInputRef}
                    type="text"
                    value={modalUrl}
                    onChange={(e) => setModalUrl(e.target.value)}
                    placeholder="https://xyz/play?id=[id]&type=[type]"
                    className="w-full bg-[#0a0d17] border border-slate-800 rounded-lg px-3.5 py-2 text-white placeholder-slate-600 focus:outline-none focus:border-violet-500 text-xs font-mono"
                  />

                  {/* Quick Add Buttons */}
                  <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                    <span className="text-[11px] text-slate-400 font-medium mr-1">Click to insert:</span>
                    <button
                      type="button"
                      onClick={() => handleInsertUnofficialTag('[id]')}
                      className="text-[11px] font-mono bg-violet-500/10 hover:bg-violet-500/20 text-violet-300 border border-violet-500/30 px-2 py-0.5 rounded cursor-pointer transition-colors"
                      title="TMDB ID"
                    >
                      + [id]
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInsertUnofficialTag('[type]')}
                      className="text-[11px] font-mono bg-indigo-500/10 hover:bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 px-2 py-0.5 rounded cursor-pointer transition-colors"
                      title="Auto-converts to 'movie' or 'tv'"
                    >
                      + [type]
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInsertUnofficialTag('[name]')}
                      className="text-[11px] font-mono bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 px-2 py-0.5 rounded cursor-pointer transition-colors"
                      title="Media title formatted with '+'"
                    >
                      + [name]
                    </button>
                    <button
                      type="button"
                      onClick={() => handleInsertUnofficialTag('[year]')}
                      className="text-[11px] font-mono bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-0.5 rounded cursor-pointer transition-colors"
                      title="Release year"
                    >
                      + [year]
                    </button>
                    {isTv && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleInsertUnofficialTag('[season]')}
                          className="text-[11px] font-mono bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded cursor-pointer transition-colors"
                          title="Season number"
                        >
                          + [season]
                        </button>
                        <button
                          type="button"
                          onClick={() => handleInsertUnofficialTag('[episode]')}
                          className="text-[11px] font-mono bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded cursor-pointer transition-colors"
                          title="Episode number"
                        >
                          + [episode]
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Live Preview */}
                {modalUrl && (
                  <div className="p-2.5 bg-[#080b14] border border-slate-800 rounded-lg space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-slate-400">
                      <span>Live Preview ({isTv ? 'TV Show' : 'Movie'})</span>
                      <span className="text-emerald-400 font-semibold lowercase">live template preview</span>
                    </div>
                    <div className="text-[11px] font-mono text-violet-300 break-all select-all">
                      {resolveUnofficialUrl(modalUrl)}
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleCancelEditUnofficial}
                    className="px-3 py-1.5 rounded-lg border border-slate-800 text-slate-400 hover:text-white text-xs font-semibold cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white text-xs font-bold shadow-lg transition-all cursor-pointer flex items-center gap-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    {editingUnofficialId ? 'Save Changes' : 'Add Link'}
                  </button>
                </div>
              </form>
            )}

            {/* List of Configured Links */}
            <div className="space-y-2 pt-1">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Configured Links ({unofficialLinks.length})
                </h4>
                <button
                  type="button"
                  onClick={handleResetDefaultUnofficialLinks}
                  className="text-[11px] text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
                >
                  Reset defaults
                </button>
              </div>

              <div className={`space-y-2 overflow-y-auto pr-1 ${isAddingUnofficial || editingUnofficialId ? 'max-h-48' : 'max-h-72'}`}>
                {unofficialLinks.map((link) => (
                  <div
                    key={link.id}
                    className={`p-3 rounded-xl bg-slate-950/60 border transition-colors flex items-center justify-between gap-3 ${
                      editingUnofficialId === link.id ? 'border-violet-500/60 bg-violet-950/20' : 'border-slate-800/80'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      {link.icon ? (
                        <div className="w-6 h-6 rounded-md bg-[#0a0d17] border border-slate-800 flex items-center justify-center flex-shrink-0 overflow-hidden p-0.5">
                          <img
                            src={link.icon}
                            alt=""
                            className="w-full h-full object-contain rounded"
                            onError={(e) => { e.target.style.display = 'none'; }}
                          />
                        </div>
                      ) : (
                        <Play className="w-3.5 h-3.5 text-violet-400 flex-shrink-0" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-white truncate">{link.name}</p>
                        <p className="text-[11px] font-mono text-slate-400 truncate" title={link.url}>
                          {link.url}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartEditUnofficial(link)}
                        className="p-1.5 text-slate-400 hover:text-violet-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                        title="Edit link"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteUnofficialLink(link.id)}
                        className="p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition-colors cursor-pointer"
                        title="Delete link"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                {unofficialLinks.length === 0 && (
                  <div className="text-center py-6 bg-slate-950/30 rounded-xl border border-dashed border-slate-800 space-y-2">
                    <p className="text-xs text-slate-500">
                      No unofficial streaming links configured yet.
                    </p>
                    <button
                      type="button"
                      onClick={handleStartAddUnofficial}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-violet-600/20 hover:bg-violet-600/30 text-violet-300 text-xs font-semibold border border-violet-500/30 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Add streaming link
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer */}
            <div className="flex justify-end pt-3 border-t border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setIsUnofficialModalOpen(false)
                  handleCancelEditUnofficial()
                }}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  )
}
