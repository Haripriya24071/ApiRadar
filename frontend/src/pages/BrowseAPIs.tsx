import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Plus, Search, X } from 'lucide-react'
import { apisAPI, getErrorMessage } from '../lib/api'
import { useStack } from '../hooks/useStack'
import { useToast } from '../store/toastStore'
import { APICatalog } from '../types'

const CATEGORIES = [
  { label: 'All', key: 'ALL' },
  { label: 'Payments', key: 'payments' },
  { label: 'AI & ML', key: 'ai-ml' },
  { label: 'Messaging', key: 'messaging' },
  { label: 'Database', key: 'database' },
  { label: 'DevTools', key: 'devtools' },
  { label: 'Email', key: 'email' },
  { label: 'Data', key: 'data' },
  { label: 'Cloud', key: 'cloud' },
]

export default function BrowseAPIs() {
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { stacks, createStack, watchAPI, unwatchAPI } = useStack()

  const [searchTerm, setSearchTerm] = useState('')
  const [selectedCategory, setSelectedCategory] = useState('ALL')
  const [showAddForm, setShowAddForm] = useState(false)
  const [customName, setCustomName] = useState('')
  const [customCategory, setCustomCategory] = useState('custom')
  const [customSpecUrl, setCustomSpecUrl] = useState('')
  const [customChangelogUrl, setCustomChangelogUrl] = useState('')
  const [customRssUrl, setCustomRssUrl] = useState('')

  const apisQuery = useQuery<APICatalog[]>({
    queryKey: ['apis-catalog'],
    queryFn: () => apisAPI.list(),
  })

  const createApiMutation = useMutation({
    mutationFn: apisAPI.create,
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ['apis-catalog'] })
      toast.success(`Added ${created.name} to the API directory`)
      setShowAddForm(false)
      setCustomName('')
      setCustomSpecUrl('')
      setCustomChangelogUrl('')
      setCustomRssUrl('')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const rawList = apisQuery.data || []
  const currentStack = (stacks.data || [])[0] || null
  const watchedIds = new Set((currentStack?.watched_apis || []).map((w) => w.api_id))

  const filteredList = rawList.filter((api) => {
    const matchesSearch =
      !searchTerm ||
      api.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (api.category && api.category.toLowerCase().includes(searchTerm.toLowerCase()))
    const matchesCategory =
      selectedCategory === 'ALL' ||
      (api.category || '').toLowerCase() === selectedCategory.toLowerCase()
    return matchesSearch && matchesCategory
  })

  const handleToggleWatch = async (e: React.MouseEvent, api: APICatalog) => {
    e.stopPropagation()
    try {
      let stackId = currentStack?.id
      if (!stackId) {
        const created = await createStack.mutateAsync('My Stack')
        stackId = created.id
      }
      if (watchedIds.has(api.id)) {
        await unwatchAPI.mutateAsync({ stackId, apiId: api.id })
        toast.info(`Removed ${api.name} from watchlist`)
      } else {
        await watchAPI.mutateAsync({ stackId, apiId: api.id, api })
        toast.success(`Now watching ${api.name}`)
      }
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const formatTimeAgo = (dateStr?: string | null) => {
    if (!dateStr) return 'Not checked yet'
    const normalized = /(?:Z|[+-]\d{2}:\d{2})$/.test(dateStr) ? dateStr : `${dateStr}Z`
    const date = new Date(normalized)
    if (isNaN(date.getTime())) return 'Recent'
    const diffMins = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000))
    if (diffMins < 1) return 'Just now'
    if (diffMins < 60) return `${diffMins}m ago`
    const diffHours = Math.floor(diffMins / 60)
    if (diffHours < 24) return `${diffHours}h ago`
    return `${Math.floor(diffHours / 24)}d ago`
  }

  const handleCreateCustomApi = (e: React.FormEvent) => {
    e.preventDefault()
    if (!customName.trim()) {
      toast.error('Please enter an API name')
      return
    }
    createApiMutation.mutate({
      name: customName.trim(),
      category: customCategory,
      openapi_spec_url: customSpecUrl.trim() || undefined,
      changelog_url: customChangelogUrl.trim() || undefined,
      rss_feed_url: customRssUrl.trim() || undefined,
    })
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-gray-500">API Directory</p>
          <h1 className="text-3xl font-bold text-[#111111] mt-1">Monitored Providers</h1>
          <p className="text-sm text-gray-600 mt-1">
            Pick any provider to add to your watchlist, or register your own API spec &amp; changelog.
          </p>
        </div>
        <button
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-black transition shrink-0"
        >
          {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          {showAddForm ? 'Close' : 'Add Custom API'}
        </button>
      </div>

      {/* Add Custom API Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateCustomApi}
          className="bg-white border border-gray-200 rounded-2xl p-5 space-y-4"
        >
          <h2 className="text-sm font-semibold text-[#111111]">Add a Custom API Provider</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">API Name *</label>
              <input
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g. Slack Web API"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-gray-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Category</label>
              <input
                type="text"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="e.g. messaging, payments, custom"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-gray-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">OpenAPI Spec URL (optional)</label>
              <input
                type="url"
                value={customSpecUrl}
                onChange={(e) => setCustomSpecUrl(e.target.value)}
                placeholder="https://example.com/openapi.json"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm font-mono focus:outline-none focus:border-gray-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Changelog or RSS URL (optional)</label>
              <input
                type="url"
                value={customChangelogUrl}
                onChange={(e) => setCustomChangelogUrl(e.target.value)}
                placeholder="https://example.com/changelog"
                className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm font-mono focus:outline-none focus:border-gray-400"
              />
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={createApiMutation.isPending}
              className="px-5 py-2 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-black transition"
            >
              {createApiMutation.isPending ? 'Saving...' : 'Save Provider'}
            </button>
          </div>
        </form>
      )}

      {/* Search & Category Pills */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.key
            return (
              <button
                key={cat.key}
                onClick={() => setSelectedCategory(cat.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                  active
                    ? 'bg-[#111111] text-white'
                    : 'bg-white border border-gray-200 text-gray-600 hover:text-[#111111]'
                }`}
              >
                {cat.label}
              </button>
            )
          })}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search APIs..."
            className="w-full pl-9 pr-3 py-2 rounded-full bg-white border border-gray-200 text-xs focus:outline-none focus:border-gray-400"
          />
        </div>
      </div>

      {/* API Grid */}
      {apisQuery.isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="bg-white border border-gray-200 rounded-2xl p-5 h-40 animate-pulse" />
          ))}
        </div>
      ) : filteredList.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center text-sm text-gray-500">
          No APIs match your current filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredList.map((api) => {
            const isWatched = watchedIds.has(api.id)
            return (
              <div
                key={api.id}
                onClick={() => navigate(`/dashboard/apis/${api.slug}`)}
                className="bg-white border border-gray-200 hover:border-gray-300 rounded-2xl p-5 flex flex-col justify-between gap-4 cursor-pointer transition shadow-2xs hover:shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-base font-semibold text-[#111111]">{api.name}</h3>
                    <span className="inline-block mt-1 text-[11px] font-mono uppercase text-gray-500">
                      {api.category || 'API'}
                    </span>
                  </div>
                  <button
                    onClick={(e) => handleToggleWatch(e, api)}
                    className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium transition shrink-0 ${
                      isWatched
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-gray-100 text-gray-800 hover:bg-[#111111] hover:text-white'
                    }`}
                  >
                    {isWatched ? (
                      <>
                        <Check className="w-3 h-3" /> Watching
                      </>
                    ) : (
                      <>
                        <Plus className="w-3 h-3" /> Watch
                      </>
                    )}
                  </button>
                </div>

                <div className="pt-3 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
                  <span>Checked {formatTimeAgo(api.last_scraped_at)}</span>
                  <span className="font-medium text-[#111111]">View details →</span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
