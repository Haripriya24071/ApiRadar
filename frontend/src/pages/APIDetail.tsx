import React, { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Check, Plus, RefreshCw } from 'lucide-react'
import { useQueryClient, useMutation } from '@tanstack/react-query'
import { apisAPI, changesAPI, getErrorMessage } from '../lib/api'
import { useStack } from '../hooks/useStack'
import { useToast } from '../store/toastStore'
import { APIDetailResponse, ChangeEventResponse } from '../types'

function cleanChangelogText(text?: string | null): string {
  if (!text) return ''
  let cleaned = text
    .replace(/Did this page help you\?\s*Yes\s*No/gi, '')
    .replace(/What[’']s Next[\s\S]*$/i, '')
    .trim()
  // Strip scraped navigation header boilerplate before actual dated/breaking entries
  const marker = cleaned.search(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\b|\b(Deprecated|Removed|Breaking|Added|Changed|Updated\s+\d{4})/i)
  if (marker > 40) {
    cleaned = cleaned.slice(marker).trim()
  }
  return cleaned.length > 360 ? `${cleaned.slice(0, 357).trim()}...` : cleaned
}

export default function APIDetail() {
  const { slug } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { stacks, watchAPI, unwatchAPI, createStack } = useStack()
  const toast = useToast()
  const [activeSeverity, setActiveSeverity] = useState<string | null>(null)

  const refreshMutation = useMutation({
    mutationFn: () => apisAPI.refresh(slug || ''),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['api-detail', slug] })
      queryClient.invalidateQueries({ queryKey: ['api-changes', slug] })
      toast.success('Fetched latest live data for this API')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const apiQuery = useQuery<APIDetailResponse>({
    queryKey: ['api-detail', slug],
    queryFn: () => apisAPI.getBySlug(slug || ''),
    enabled: Boolean(slug),
  })

  const changesQuery = useQuery({
    queryKey: ['api-changes', slug, activeSeverity],
    queryFn: () =>
      changesAPI.list({
        api_slug: slug,
        severity: activeSeverity || undefined,
        page: 1,
        page_size: 20,
      }),
    enabled: Boolean(slug),
  })

  const apiDetail = apiQuery.data
  const currentStack = (stacks.data || [])[0] || null
  const watchedItem = currentStack?.watched_apis?.find(
    (w) => w.api.id === apiDetail?.id || w.api.slug === slug
  )
  const isWatched = Boolean(watchedItem)

  const handleToggleWatch = async () => {
    if (!apiDetail) return
    try {
      if (!currentStack) {
        const newStack = await createStack.mutateAsync('My Stack')
        await watchAPI.mutateAsync({ stackId: newStack.id, apiId: apiDetail.id, api: apiDetail })
        toast.success(`Now watching ${apiDetail.name}`)
        return
      }
      if (isWatched) {
        await unwatchAPI.mutateAsync({ stackId: currentStack.id, apiId: apiDetail.id })
        toast.info(`Removed ${apiDetail.name} from watchlist`)
      } else {
        await watchAPI.mutateAsync({ stackId: currentStack.id, apiId: apiDetail.id, api: apiDetail })
        toast.success(`Now watching ${apiDetail.name}`)
      }
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const allChanges: ChangeEventResponse[] =
    changesQuery.data?.items?.length ? changesQuery.data.items : apiDetail?.recent_changes || []

  if (apiQuery.isLoading) {
    return <div className="bg-white border border-gray-200 rounded-2xl p-8 animate-pulse h-48" />
  }

  if (!apiDetail) {
    return (
      <div className="bg-white border border-gray-200 rounded-2xl p-8 text-center space-y-3">
        <p className="text-sm text-gray-600">API provider not found.</p>
        <button onClick={() => navigate('/dashboard/apis')} className="text-xs font-medium text-[#111111] underline">
          Back to APIs
        </button>
      </div>
    )
  }

  return (
    <div className="space-y-6 pb-12">
      <button
        onClick={() => navigate('/dashboard/apis')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-[#111111]"
      >
        <ArrowLeft className="w-3.5 h-3.5" /> Back to APIs
      </button>

      <div className="bg-white border border-gray-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="text-xs font-mono uppercase text-gray-500">{apiDetail.category || 'API'}</span>
          <h1 className="text-3xl font-bold text-[#111111] mt-1">{apiDetail.name}</h1>
          <div className="flex flex-wrap items-center gap-4 mt-3 text-xs text-gray-600">
            {apiDetail.github_repo && (
              <span className="font-mono">SDK: {apiDetail.github_repo}</span>
            )}
            {apiDetail.last_scraped_at && (
              <span>Last synced {new Date(apiDetail.last_scraped_at).toLocaleString()}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => refreshMutation.mutate()}
            disabled={refreshMutation.isPending}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white border border-gray-200 text-xs font-medium text-gray-800 hover:border-gray-300 transition disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshMutation.isPending ? 'animate-spin' : ''}`} />
            {refreshMutation.isPending ? 'Syncing...' : 'Refresh Live Data'}
          </button>

          <button
            onClick={handleToggleWatch}
          className={`inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full text-xs font-medium transition shrink-0 ${
            isWatched
              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
              : 'bg-[#111111] text-white hover:bg-black'
          }`}
        >
          {isWatched ? (
            <>
              <Check className="w-3.5 h-3.5" /> Watching
            </>
          ) : (
            <>
              <Plus className="w-3.5 h-3.5" /> Watch API
            </>
          )}
          </button>
        </div>
      </div>

      {/* Filter */}
      <div className="flex flex-wrap gap-1.5">
        {[
          { label: 'All', value: null },
          { label: 'Breaking', value: 'CRITICAL' },
          { label: 'Warnings', value: 'WARNING' },
          { label: 'Info', value: 'INFO' },
        ].map((tab) => (
          <button
            key={tab.label}
            onClick={() => setActiveSeverity(tab.value)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
              activeSeverity === tab.value
                ? 'bg-[#111111] text-white'
                : 'bg-white border border-gray-200 text-gray-600 hover:text-[#111111]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Changes list */}
      {allChanges.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-10 text-center text-sm text-gray-500">
          No changes recorded for {apiDetail.name} in this view yet.
        </div>
      ) : (
        <div className="space-y-3">
          {allChanges.map((c) => (
            <div key={c.id} className="bg-white border border-gray-200 rounded-2xl p-5 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`px-2 py-0.5 rounded-full font-medium ${
                    c.severity === 'CRITICAL'
                      ? 'bg-red-50 text-red-700 border border-red-200'
                      : c.severity === 'WARNING'
                      ? 'bg-amber-50 text-amber-800 border border-amber-200'
                      : 'bg-gray-100 text-gray-700 border border-gray-200'
                  }`}
                >
                  {c.severity}
                </span>
                <span className="font-mono text-gray-500 uppercase">{c.source}</span>
                <span className="text-gray-300">·</span>
                <span className="text-gray-500">{new Date(c.published_at || c.created_at).toLocaleDateString()}</span>
              </div>
              <h3 className="text-base font-semibold text-[#111111]">{c.title}</h3>
              {c.what_changed && <p className="text-sm text-gray-600">{cleanChangelogText(c.what_changed)}</p>}
              {c.migration_summary && !c.migration_summary.toLowerCase().includes("official changelog") && (
                <p className="text-xs text-gray-700 bg-gray-50 rounded-xl p-3 mt-2">
                  <strong>Action:</strong> {c.migration_summary}
                </p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
