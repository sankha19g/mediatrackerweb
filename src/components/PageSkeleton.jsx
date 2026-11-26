import React from 'react'
import { useLocation } from 'react-router-dom'

/**
 * Clean, lightweight skeleton placeholders for all screen sizes.
 * Kept simple and not overly detailed as per design requirements.
 */

// 1. Watchlist (Home / My list) Skeleton
export function WatchlistSkeleton() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6 animate-pulse">
      {/* Filter tabs and controls row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        {/* Status / Category pills */}
        <div className="flex items-center gap-2 overflow-x-auto scrollbar-none pb-1">
          {[...Array(5)].map((_, i) => (
            <div
              key={i}
              className="h-8 rounded-xl bg-slate-900/80 border border-slate-800/40 flex-shrink-0"
              style={{ width: i === 0 ? '5rem' : '4.5rem' }}
            />
          ))}
        </div>
        {/* Search bar or action placeholder */}
        <div className="h-9 w-full sm:w-64 rounded-xl bg-slate-900/80 border border-slate-800/40" />
      </div>

      {/* Media cards grid (responsive: 3 cols on mobile -> 7 cols on lg) */}
      <div className="grid grid-cols-3 sm:grid-cols-3 md:grid-cols-5 lg:grid-cols-7 gap-2 sm:gap-2.5 md:gap-3 lg:gap-3.5">
        {[...Array(12)].map((_, i) => (
          <div
            key={i}
            className="rounded-none overflow-hidden bg-[#101424]/60 border border-slate-800/40 p-2 sm:p-2.5 space-y-2.5"
          >
            {/* Poster rectangle */}
            <div className="aspect-[2/3] w-full rounded-none bg-slate-800/50" />
            {/* Title line */}
            <div className="h-3.5 w-4/5 rounded bg-slate-800/60" />
            {/* Year / meta line */}
            <div className="h-2.5 w-1/2 rounded bg-slate-850/60" />
          </div>
        ))}
      </div>
    </div>
  )
}

// 2. Explore Feed Skeleton (TMDB / AniList)
export function ExploreFeedSkeleton() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-8 animate-pulse">
      {/* Hero Banner Skeleton */}
      <div className="w-full h-48 sm:h-64 md:h-80 rounded-2xl sm:rounded-3xl bg-slate-900/80 border border-slate-800/50 p-6 sm:p-8 flex flex-col justify-end gap-3 shadow-xl">
        <div className="h-5 w-24 rounded-full bg-slate-800/80" />
        <div className="h-7 sm:h-9 w-2/3 max-w-md rounded-xl bg-slate-800/90" />
        <div className="h-3.5 w-1/2 max-w-sm rounded bg-slate-800/50 hidden sm:block" />
        <div className="flex gap-2.5 pt-2">
          <div className="h-9 w-28 rounded-xl bg-slate-800/80" />
          <div className="h-9 w-28 rounded-xl bg-slate-850/80 hidden sm:block" />
        </div>
      </div>

      {/* Category Rows (2 rows) */}
      {[...Array(2)].map((_, rowIdx) => (
        <div key={rowIdx} className="space-y-3 sm:space-y-4">
          <div className="space-y-1">
            <div className="h-5 w-40 sm:w-52 rounded-lg bg-slate-800/80" />
            <div className="h-3 w-56 sm:w-72 rounded bg-slate-800/40" />
          </div>
          {/* Horizontal cards row */}
          <div className="flex gap-3 sm:gap-4 overflow-hidden py-1">
            {[...Array(7)].map((_, cardIdx) => (
              <div
                key={cardIdx}
                className="w-28 sm:w-36 md:w-44 flex-shrink-0 aspect-[2/3] rounded-none bg-[#101424]/60 border border-slate-800/40 p-2 flex flex-col justify-between"
              >
                <div className="w-full h-full rounded-none bg-slate-800/50" />
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

// 3. Media / Anime Details Skeleton
export function MediaDetailsSkeleton() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6 animate-pulse">
      {/* Back button placeholder */}
      <div className="h-9 w-24 rounded-xl bg-slate-900/80 border border-slate-800/40" />

      {/* Main details grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
        {/* Left Column: Poster & Metadata */}
        <div className="lg:col-span-4 flex flex-col items-center lg:items-start space-y-4">
          {/* Poster */}
          <div className="w-48 sm:w-64 lg:w-full aspect-[2/3] rounded-none bg-slate-900/80 border border-slate-800/50 shadow-2xl" />
          {/* Action buttons */}
          <div className="w-full grid grid-cols-2 gap-2.5">
            <div className="h-10 rounded-xl bg-slate-900/80 border border-slate-800/40" />
            <div className="h-10 rounded-xl bg-slate-900/80 border border-slate-800/40" />
          </div>
          {/* Metadata box */}
          <div className="w-full p-4 rounded-2xl bg-[#101424]/60 border border-slate-800/40 space-y-3">
            {[...Array(4)].map((_, i) => (
              <div key={i} className="flex justify-between items-center">
                <div className="h-3 w-16 rounded bg-slate-800/60" />
                <div className="h-3 w-24 rounded bg-slate-800/80" />
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Title, Synopsis, Cast */}
        <div className="lg:col-span-8 space-y-6">
          {/* Title & Tagline */}
          <div className="space-y-3">
            <div className="h-8 sm:h-10 w-3/4 max-w-lg rounded-xl bg-slate-800/80" />
            {/* Badges / Genres */}
            <div className="flex flex-wrap gap-2">
              {[...Array(4)].map((_, i) => (
                <div key={i} className="h-6 w-16 sm:w-20 rounded-full bg-slate-800/50" />
              ))}
            </div>
          </div>

          {/* Synopsis */}
          <div className="space-y-2.5 p-4 sm:p-5 rounded-2xl bg-[#101424]/40 border border-slate-800/30">
            <div className="h-4 w-24 rounded bg-slate-800/70 mb-3" />
            <div className="h-3.5 w-full rounded bg-slate-800/50" />
            <div className="h-3.5 w-11/12 rounded bg-slate-800/50" />
            <div className="h-3.5 w-4/5 rounded bg-slate-800/50" />
            <div className="h-3.5 w-2/3 rounded bg-slate-800/40" />
          </div>

          {/* Cast Placeholder */}
          <div className="space-y-3">
            <div className="h-5 w-24 rounded bg-slate-800/70" />
            <div className="flex gap-3 overflow-hidden py-1">
              {[...Array(6)].map((_, i) => (
                <div
                  key={i}
                  className="w-24 sm:w-28 flex-shrink-0 aspect-[3/4] rounded-xl bg-slate-900/60 border border-slate-800/40 p-2 flex flex-col justify-end gap-1.5"
                >
                  <div className="h-3 w-3/4 rounded bg-slate-800/70" />
                  <div className="h-2 w-1/2 rounded bg-slate-800/40" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

// 4. Video Player Skeleton
export function PlayerSkeleton() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6 animate-pulse">
      {/* Top Header */}
      <div className="flex items-center justify-between">
        <div className="h-9 w-32 rounded-xl bg-slate-900/80 border border-slate-800/40" />
        <div className="h-6 w-48 rounded-lg bg-slate-800/60 hidden sm:block" />
      </div>

      {/* Video Container (16:9 aspect) */}
      <div className="aspect-video w-full rounded-2xl bg-slate-900/90 border border-slate-800/50 flex items-center justify-center shadow-2xl">
        <div className="w-14 h-14 rounded-full bg-slate-800/60 border border-slate-700/50" />
      </div>

      {/* Episodes selector grid */}
      <div className="space-y-3">
        <div className="h-5 w-28 rounded bg-slate-800/70" />
        <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-8 lg:grid-cols-12 gap-2">
          {[...Array(12)].map((_, i) => (
            <div key={i} className="h-9 rounded-xl bg-slate-900/70 border border-slate-800/40" />
          ))}
        </div>
      </div>
    </div>
  )
}

// 5. Statistics Skeleton
export function StatisticsSkeleton() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6 animate-pulse">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="h-8 w-44 rounded-xl bg-slate-800/80" />
        <div className="h-8 w-32 rounded-xl bg-slate-900/80 border border-slate-800/40" />
      </div>

      {/* Top Metric Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {[...Array(4)].map((_, i) => (
          <div
            key={i}
            className="h-24 rounded-2xl bg-[#101424]/60 border border-slate-800/40 p-4 flex flex-col justify-between"
          >
            <div className="h-3 w-16 rounded bg-slate-800/60" />
            <div className="h-7 w-20 rounded-lg bg-slate-800/80" />
          </div>
        ))}
      </div>

      {/* Charts / breakdown cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="h-64 rounded-2xl bg-[#101424]/60 border border-slate-800/40 p-5 space-y-4">
          <div className="h-4 w-32 rounded bg-slate-800/70" />
          <div className="h-44 rounded-xl bg-slate-900/50" />
        </div>
        <div className="h-64 rounded-2xl bg-[#101424]/60 border border-slate-800/40 p-5 space-y-4">
          <div className="h-4 w-32 rounded bg-slate-800/70" />
          <div className="h-44 rounded-xl bg-slate-900/50" />
        </div>
      </div>
    </div>
  )
}

// 6. Settings / Form / Auth Skeleton
export function SettingsSkeleton() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-6 max-w-3xl mx-auto space-y-6 animate-pulse">
      <div className="space-y-2">
        <div className="h-8 w-40 rounded-xl bg-slate-800/80" />
        <div className="h-3.5 w-64 rounded bg-slate-800/50" />
      </div>

      <div className="rounded-3xl bg-[#101424]/60 border border-slate-800/50 p-6 sm:p-8 space-y-5 shadow-xl">
        {[...Array(4)].map((_, i) => (
          <div key={i} className="space-y-2">
            <div className="h-3 w-28 rounded bg-slate-800/60" />
            <div className="h-11 w-full rounded-xl bg-slate-950/60 border border-slate-800/40" />
          </div>
        ))}
        <div className="pt-2">
          <div className="h-10 w-32 rounded-xl bg-slate-800/80" />
        </div>
      </div>
    </div>
  )
}

// 7. Saved Sites / Sources Skeleton
export function CardListSkeleton() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6 animate-pulse">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="h-8 w-44 rounded-xl bg-slate-800/80" />
        <div className="h-9 w-28 rounded-xl bg-slate-900/80 border border-slate-800/40" />
      </div>

      {/* Grid of cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {[...Array(6)].map((_, i) => (
          <div
            key={i}
            className="h-32 rounded-2xl bg-[#101424]/60 border border-slate-800/40 p-4 flex flex-col justify-between"
          >
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-slate-800/70" />
              <div className="space-y-1.5 flex-1">
                <div className="h-3.5 w-3/4 rounded bg-slate-800/70" />
                <div className="h-2.5 w-1/2 rounded bg-slate-800/40" />
              </div>
            </div>
            <div className="h-3 w-1/3 rounded bg-slate-850/60 self-end" />
          </div>
        ))}
      </div>
    </div>
  )
}

// 8. Games Explore Skeleton
export function GameExploreSkeleton() {
  return (
    <div className="px-4 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6 animate-pulse">
      {/* Search Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="h-8 w-48 rounded-xl bg-slate-800/80" />
        <div className="h-9 w-full sm:w-64 rounded-xl bg-slate-900/80 border border-slate-800/40" />
      </div>

      {/* Game Cards Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
        {[...Array(10)].map((_, i) => (
          <div
            key={i}
            className="aspect-[3/4] rounded-2xl bg-[#101424]/60 border border-slate-800/40 p-2.5 flex flex-col justify-between"
          >
            <div className="w-full h-4/5 rounded-xl bg-slate-800/50" />
            <div className="h-3 w-4/5 rounded bg-slate-800/60" />
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Root PageSkeleton:
 * Automatically renders the appropriate skeleton page based on current route.
 */
export default function PageSkeleton() {
  const location = useLocation()
  const path = location.pathname || '/'

  // Media / Explore details (e.g. /media/123 or /explore/movie/456)
  if (path.startsWith('/media/') || path.match(/^\/explore\/(movie|tv|anime)\/[^/]+/)) {
    return <MediaDetailsSkeleton />
  }

  // Anime video player
  if (path.startsWith('/anime-player/')) {
    return <PlayerSkeleton />
  }

  // Statistics
  if (path.startsWith('/statistics')) {
    return <StatisticsSkeleton />
  }

  // Saved Sites
  if (path.startsWith('/saved_sites')) {
    return <CardListSkeleton />
  }

  // Sources
  if (path.startsWith('/sources')) {
    return <CardListSkeleton />
  }

  // Settings / Auth / Import-Export
  if (path.startsWith('/settings') || path.startsWith('/auth') || path.startsWith('/import_export')) {
    return <SettingsSkeleton />
  }

  // Games Explore
  if (path.startsWith('/explore_games')) {
    return <GameExploreSkeleton />
  }

  // Explore feeds (/explore, /explore_tmdb, /explore_anilist)
  if (path.startsWith('/explore')) {
    return <ExploreFeedSkeleton />
  }

  // Default: Watchlist Home
  return <WatchlistSkeleton />
}
