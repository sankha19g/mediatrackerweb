import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { X, RefreshCw, CheckCircle, AlertTriangle, ArrowRight, Settings as SettingsIcon } from 'lucide-react'
import { fetchMalUserList } from '../lib/myanimelist'

export default function MalSyncModal({ isOpen, onClose, onAddItems, onSyncSuccess, items = [] }) {
  const navigate = useNavigate()
  const [username, setUsername] = useState('')
  const [status, setStatus] = useState('idle') // 'idle' | 'syncing' | 'success' | 'error'
  const [progressPercent, setProgressPercent] = useState(0)
  const [progressMsg, setProgressMsg] = useState('')
  const [summary, setSummary] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    if (isOpen) {
      const savedUser = localStorage.getItem('cinelog_mal_username') || ''
      setUsername(savedUser.trim())
      setStatus('idle')
      setProgressPercent(0)
      setProgressMsg('')
      setSummary(null)
      setErrorMessage('')
    }
  }, [isOpen])

  if (!isOpen) return null

  const handleStartHardRefresh = async () => {
    const targetUser = username || localStorage.getItem('cinelog_mal_username') || ''
    if (!targetUser.trim()) {
      setErrorMessage('No MyAnimeList username configured. Please set it in Settings > Account Sync.')
      return
    }

    setStatus('syncing')
    setErrorMessage('')
    setProgressMsg('Connecting to MyAnimeList...')
    setProgressPercent(5)

    try {
      const fetchedItems = await fetchMalUserList(targetUser.trim(), ({ message, progress }) => {
        if (message) setProgressMsg(message)
        if (progress !== undefined) setProgressPercent(Math.round(progress))
      })

      if (!fetchedItems || fetchedItems.length === 0) {
        throw new Error('No anime entries found. Please verify that your anime list is set to Public on MyAnimeList.')
      }

      setProgressMsg(`Saving ${fetchedItems.length} anime entries to library...`)
      setProgressPercent(95)

      // Save quietly with silent: true so no continuous toaster notifications are fired
      await onAddItems(fetchedItems, { silent: true })

      setProgressPercent(100)
      const watching = fetchedItems.filter(i => i.status === 'watching').length
      const completed = fetchedItems.filter(i => i.status === 'completed').length
      const onhold = fetchedItems.filter(i => i.status === 'onhold').length
      const dropped = fetchedItems.filter(i => i.status === 'dropped').length
      const planned = fetchedItems.filter(i => i.status === 'planned').length

      setSummary({
        total: fetchedItems.length,
        watching,
        completed,
        onhold,
        dropped,
        planned
      })
      setStatus('success')
      if (onSyncSuccess) onSyncSuccess()
    } catch (err) {
      console.error('Hard refresh failed:', err)
      setErrorMessage(err.message || 'Hard refresh failed.')
      setStatus('error')
    }
  }

  const handleGoToSettings = () => {
    onClose()
    navigate('/settings')
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
      <div 
        className="bg-[#0f1422] border border-slate-800 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl relative animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800/80 bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#2e51a2] flex items-center justify-center font-bold text-white shadow-md shadow-[#2e51a2]/30 flex-shrink-0">
              <span className="text-xs tracking-tighter">MAL</span>
            </div>
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                Hard Refresh Anime Catalog
              </h2>
              <p className="text-[11px] text-slate-400">
                Full MyAnimeList re-fetch with AniList HD artwork
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-slate-800/60 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
            title="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6">
          {!username ? (
            /* ================= NO USERNAME STATE ================= */
            <div className="py-4 space-y-5 text-center">
              <div className="w-12 h-12 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-white">No MyAnimeList Account Connected</h3>
                <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                  To sync your anime list, please configure and save your MyAnimeList username in the Settings page under Account Sync.
                </p>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  onClick={onClose}
                  className="flex-1 bg-slate-850 hover:bg-slate-800 text-slate-300 font-semibold py-2.5 px-4 rounded-xl text-xs transition-colors cursor-pointer border border-slate-750"
                >
                  Cancel
                </button>
                <button
                  onClick={handleGoToSettings}
                  className="flex-1 bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold py-2.5 px-4 rounded-xl text-xs shadow-lg shadow-violet-500/20 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <SettingsIcon className="w-3.5 h-3.5" />
                  <span>Configure in Settings</span>
                </button>
              </div>
            </div>
          ) : status === 'syncing' ? (
            /* ================= SYNCING STATE WITH PROGRESS BAR ================= */
            <div className="py-6 text-center space-y-5">
              <div className="relative w-14 h-14 mx-auto">
                <div className="absolute inset-0 rounded-full border-4 border-violet-500/20 animate-ping" />
                <div className="w-14 h-14 rounded-full border-4 border-[#2e51a2]/30 border-t-[#2e51a2] animate-spin flex items-center justify-center">
                  <RefreshCw className="w-6 h-6 text-[#2e51a2]" />
                </div>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-white">Hard Refreshing Anime Catalog...</h3>
                <p className="text-xs text-slate-300 max-w-sm mx-auto min-h-[32px] flex items-center justify-center font-medium">
                  {progressMsg || 'Fetching catalog from MyAnimeList...'}
                </p>
              </div>

              {/* Real-time Progress Bar */}
              <div className="space-y-2 pt-2 max-w-md mx-auto w-full">
                <div className="h-3 w-full bg-slate-950 rounded-full overflow-hidden border border-slate-800/80 p-0.5 shadow-inner">
                  <div
                    className="h-full bg-gradient-to-r from-[#2e51a2] via-indigo-500 to-violet-500 rounded-full transition-all duration-300 shadow-sm"
                    style={{ width: `${Math.max(4, Math.min(100, progressPercent))}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] text-slate-400 px-1 font-semibold">
                  <span className="text-slate-400">
                    {progressPercent < 45 ? 'Stage 1: Fetching List' : progressPercent < 90 ? 'Stage 2: HD Artwork' : 'Stage 3: Saving'}
                  </span>
                  <span className="text-[#6894ea] font-bold">{progressPercent}%</span>
                </div>
              </div>

              <div className="p-3 bg-slate-900/50 border border-slate-800/60 rounded-xl text-[11px] text-slate-400">
                Toaster notifications are silenced during this operation.
              </div>
            </div>
          ) : status === 'success' && summary ? (
            /* ================= SUCCESS STATE ================= */
            <div className="py-4 space-y-6">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/10">
                  <CheckCircle className="w-6 h-6" />
                </div>
                <h3 className="text-lg font-bold text-white">Hard Refresh Complete!</h3>
                <p className="text-xs text-slate-400">
                  Successfully fetched and refreshed <span className="text-emerald-400 font-semibold">{summary.total}</span> anime entries.
                </p>
              </div>

              {/* Status Breakdown Grid */}
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2 bg-slate-900/60 p-3.5 rounded-xl border border-slate-800">
                <div className="text-center p-2 rounded-lg bg-slate-950/40 border border-slate-800/60">
                  <span className="text-[10px] text-violet-400 font-bold block uppercase tracking-wider">Watching</span>
                  <span className="text-base font-extrabold text-white mt-0.5 block">{summary.watching}</span>
                </div>
                <div className="text-center p-2 rounded-lg bg-slate-950/40 border border-slate-800/60">
                  <span className="text-[10px] text-emerald-400 font-bold block uppercase tracking-wider">Completed</span>
                  <span className="text-base font-extrabold text-white mt-0.5 block">{summary.completed}</span>
                </div>
                <div className="text-center p-2 rounded-lg bg-slate-950/40 border border-slate-800/60">
                  <span className="text-[10px] text-amber-400 font-bold block uppercase tracking-wider">On-Hold</span>
                  <span className="text-base font-extrabold text-white mt-0.5 block">{summary.onhold}</span>
                </div>
                <div className="text-center p-2 rounded-lg bg-slate-950/40 border border-slate-800/60">
                  <span className="text-[10px] text-rose-400 font-bold block uppercase tracking-wider">Dropped</span>
                  <span className="text-base font-extrabold text-white mt-0.5 block">{summary.dropped}</span>
                </div>
                <div className="text-center p-2 rounded-lg bg-slate-950/40 border border-slate-800/60 col-span-3 sm:col-span-1">
                  <span className="text-[10px] text-sky-400 font-bold block uppercase tracking-wider">Planned</span>
                  <span className="text-base font-extrabold text-white mt-0.5 block">{summary.planned}</span>
                </div>
              </div>

              <button
                onClick={onClose}
                className="w-full bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white font-bold py-2.5 px-4 rounded-xl text-xs shadow-lg shadow-violet-500/20 transition-all cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Done</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : status === 'error' ? (
            /* ================= ERROR STATE ================= */
            <div className="py-4 space-y-5 text-center">
              <div className="w-12 h-12 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-base font-bold text-white">Hard Refresh Failed</h3>
                <p className="text-xs text-rose-300/90 max-w-sm mx-auto leading-relaxed">
                  {errorMessage || 'An error occurred while connecting to MyAnimeList.'}
                </p>
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  onClick={onClose}
                  className="flex-1 bg-slate-850 hover:bg-slate-800 text-slate-300 font-semibold py-2.5 px-4 rounded-xl text-xs transition-colors cursor-pointer border border-slate-750"
                >
                  Close
                </button>
                <button
                  onClick={handleStartHardRefresh}
                  className="flex-1 bg-[#2e51a2] hover:bg-[#254284] text-white font-bold py-2.5 px-4 rounded-xl text-xs shadow-lg shadow-[#2e51a2]/20 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Try Again</span>
                </button>
              </div>
            </div>
          ) : (
            /* ================= IDLE STATE ================= */
            <div className="space-y-5">
              {/* Account badge */}
              <div className="bg-slate-900/70 border border-slate-800 rounded-xl p-4 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#2e51a2] flex items-center justify-center font-bold text-white shadow-md shadow-[#2e51a2]/30 flex-shrink-0">
                    <span className="text-xs">MAL</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">
                      Target Account
                    </span>
                    <span className="text-sm font-bold text-white block">
                      @{username}
                    </span>
                  </div>
                </div>
                <button
                  onClick={handleGoToSettings}
                  className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1 hover:underline cursor-pointer"
                  title="Change in Settings"
                >
                  <span>Edit in Settings</span>
                </button>
              </div>

              {/* Explanatory description */}
              <div className="p-4 bg-slate-900/40 border border-slate-800/80 rounded-xl space-y-2 text-xs text-slate-300 leading-relaxed">
                <p>
                  <strong>Hard Refresh</strong> performs a comprehensive fetch of your entire MyAnimeList profile across all statuses (Watching, Completed, On-Hold, Dropped, Plan to Watch).
                </p>
                <p className="text-slate-400 text-[11px]">
                  All items are enriched with high-definition AniList covers and synchronized in the background without toaster notification spam.
                </p>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 bg-slate-850 hover:bg-slate-800 text-slate-300 font-semibold py-2.5 px-4 rounded-xl text-xs transition-colors cursor-pointer border border-slate-750"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleStartHardRefresh}
                  className="flex-1 bg-[#2e51a2] hover:bg-[#254284] text-white font-bold py-2.5 px-4 rounded-xl text-xs shadow-lg shadow-[#2e51a2]/25 transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Start Hard Refresh</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
