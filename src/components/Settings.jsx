import React, { useState } from 'react'
import { Shield, Play, UploadCloud, User, LogOut, RefreshCw, Check } from 'lucide-react'
import Auth from './Auth'
import Sources from './Sources'
import ImportExport from './ImportExport'

export default function Settings({
  // Auth / Account props
  user,
  isAdmin,
  onAuthSuccess,
  onLogout,

  // Sources props
  sources,
  onAddSource,
  onRemoveSource,
  onUpdateSource,
  downloadSources,
  onAddDownloadSource,
  onRemoveDownloadSource,
  onUpdateDownloadSource,

  // Import/Export props
  items,
  onAddImportedItems
}) {
  const [activeTab, setActiveTab] = useState('account') // 'account', 'account_sync', 'sources', 'import_export'
  const [malUsername, setMalUsername] = useState(() => localStorage.getItem('cinelog_mal_username') || '')
  const [malSaved, setMalSaved] = useState(false)

  const handleSaveMal = (e) => {
    e?.preventDefault()
    let clean = (malUsername || '').trim()
    clean = clean.replace(/^https?:\/\/(www\.)?myanimelist\.net\/(profile|animelist)\//i, '')
    clean = clean.replace(/[/?#].*$/, '').replace(/^@/, '').trim()
    localStorage.setItem('cinelog_mal_username', clean)
    setMalUsername(clean)
    setMalSaved(true)
    setTimeout(() => setMalSaved(false), 2500)
  }

  const tabs = [
    { id: 'account', label: 'Account Protection', icon: Shield },
    { id: 'account_sync', label: 'Account Sync', icon: RefreshCw },
    { id: 'sources', label: 'Choose Sources', icon: Play },
    { id: 'import_export', label: 'Import / Export', icon: UploadCloud }
  ]

  return (
    <div className="max-w-5xl mx-auto py-6 px-4">
      {/* Header */}
      <div className="mb-8 border-b border-slate-800 pb-5">
        <h1 className="text-3xl font-extrabold tracking-tight text-white mb-2 bg-gradient-to-r from-violet-400 to-indigo-400 bg-clip-text text-transparent">
          CineLog Configuration & Settings
        </h1>
        <p className="text-slate-400 text-sm">
          Customize your account protection, media streaming sources, and import/export lists.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Navigation Sidebar/Tabs */}
        <div className="md:col-span-1 flex flex-row md:flex-col gap-1 overflow-x-auto md:overflow-x-visible pb-2 md:pb-0 scrollbar-none border-b md:border-b-0 md:border-r border-slate-800/80 pr-0 md:pr-4">
          {tabs.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer whitespace-nowrap md:w-full ${isActive
                    ? 'bg-violet-600/10 text-violet-300 border border-violet-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/40 border border-transparent'
                  }`}
              >
                <Icon className={`w-4 h-4 ${isActive ? 'text-violet-400' : 'text-slate-500'}`} />
                <span>{tab.label}</span>
              </button>
            )
          })}
        </div>

        {/* Active Tab Panel */}
        <div className="md:col-span-3">
          {activeTab === 'account' && (
            <div className="space-y-6">
              {user ? (
                <div className="max-w-md mx-auto p-8 rounded-2xl border border-slate-800 bg-slate-900/40 backdrop-blur-xl shadow-2xl relative overflow-hidden">
                  <div className="absolute top-0 left-1/2 -translate-x-1/2 w-64 h-64 bg-violet-600/10 rounded-full blur-3xl -z-10" />

                  <div className="text-center mb-8">
                    <User className="w-12 h-12 text-violet-400 mx-auto mb-4" />
                    <h2 className="text-2xl font-extrabold text-white tracking-tight mb-2">
                      Account Information
                    </h2>
                    <p className="text-slate-455 text-xs leading-relaxed">
                      Your watchlist, ratings, reviews, and custom lists are actively synced in the cloud.
                    </p>
                  </div>

                  <div className="space-y-4">
                    <div className="bg-[#101424] border border-slate-800 rounded-xl p-4 text-center">
                      <span className="block text-[10px] font-extrabold text-slate-500 uppercase tracking-wider mb-1">Signed in as</span>
                      <span className="block text-sm font-semibold text-white truncate">{user.email}</span>
                      {user.isQrUser && (
                        <span className="inline-flex items-center gap-1 text-[10px] font-extrabold bg-violet-500/10 text-violet-400 px-2 py-0.5 rounded-full mt-2 border border-violet-500/20 uppercase tracking-wider">
                          Linked via QR Code
                        </span>
                      )}
                    </div>

                    <button
                      onClick={onLogout}
                      className="w-full bg-slate-900 hover:bg-rose-950/20 hover:text-rose-455 border border-slate-800 hover:border-rose-900/30 text-slate-300 font-semibold py-3 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer text-sm"
                    >
                      <LogOut className="w-4 h-4" />
                      Sign Out of Account
                    </button>
                  </div>
                </div>
              ) : (
                <Auth
                  onAuthSuccess={onAuthSuccess}
                />
              )}
            </div>
          )}

          {activeTab === 'account_sync' && (
            <div className="space-y-6">
              <div className="max-w-xl mx-auto p-6 sm:p-8 rounded-2xl border border-slate-800 bg-slate-900/40 backdrop-blur-xl shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-1/4 w-48 h-48 bg-[#2e51a2]/15 rounded-full blur-3xl -z-10" />

                <div className="flex items-center gap-3.5 mb-6">
                  <div className="w-11 h-11 rounded-xl bg-[#2e51a2] flex items-center justify-center font-bold text-white shadow-lg shadow-[#2e51a2]/30 flex-shrink-0">
                    <span className="text-sm font-black tracking-tight">MAL</span>
                  </div>
                  <div>
                    <h2 className="text-xl font-extrabold text-white tracking-tight">
                      MyAnimeList Sync
                    </h2>
                    <p className="text-slate-400 text-xs mt-0.5">
                      Connect your MyAnimeList profile for automatic background synchronization.
                    </p>
                  </div>
                </div>

                <form onSubmit={handleSaveMal} className="space-y-5">
                  <div>
                    <label className="block text-xs font-bold text-slate-300 mb-2 uppercase tracking-wider">
                      MyAnimeList Username
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="e.g. your_mal_username"
                        value={malUsername}
                        onChange={(e) => setMalUsername(e.target.value)}
                        className="w-full bg-[#0a0f1d] border border-slate-800 focus:border-[#2e51a2] focus:ring-1 focus:ring-[#2e51a2] focus:outline-none rounded-xl py-3 px-4 text-sm text-white placeholder-slate-500 transition-colors"
                      />
                    </div>
                    <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                      Make sure your list is set to <strong>Public</strong> in your MyAnimeList profile privacy settings. No password required.
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <button
                      type="submit"
                      className="bg-[#2e51a2] hover:bg-[#254284] text-white font-bold py-2.5 px-6 rounded-xl text-xs transition-all shadow-lg shadow-[#2e51a2]/25 cursor-pointer flex items-center gap-2"
                    >
                      {malSaved ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-300" />
                          <span>Saved Successfully!</span>
                        </>
                      ) : (
                        <span>Save MAL Username</span>
                      )}
                    </button>
                    {malUsername && (
                      <span className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                        Connected
                      </span>
                    )}
                  </div>
                </form>

                <div className="mt-8 pt-5 border-t border-slate-800/80 space-y-2 text-xs text-slate-400">
                  <h4 className="font-bold text-slate-200 text-xs">How background sync works:</h4>
                  <p className="text-[11px] leading-relaxed text-slate-400">
                    Once saved, CineLog will automatically and quietly inspect your <strong>Currently Watching</strong> list and your <strong>last 10 updated anime</strong> in the background whenever you open the site or navigate to the Anime tab. No popups or manual clicking needed.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'sources' && (
            <Sources
              sources={sources}
              onAddSource={onAddSource}
              onRemoveSource={onRemoveSource}
              onUpdateSource={onUpdateSource}
              downloadSources={downloadSources}
              onAddDownloadSource={onAddDownloadSource}
              onRemoveDownloadSource={onRemoveDownloadSource}
              onUpdateDownloadSource={onUpdateDownloadSource}
              user={user}
              isAdmin={isAdmin}
            />
          )}

          {activeTab === 'import_export' && (
            <ImportExport
              items={items}
              onAddImportedItems={onAddImportedItems}
              user={user}
            />
          )}
        </div>
      </div>
    </div>
  )
}

