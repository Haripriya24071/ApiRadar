import React, { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Check, ChevronDown, ChevronUp, Clock } from 'lucide-react'
import { useChanges, ChangeEventResponse } from '../hooks/useChanges'
import { useToast } from '../store/toastStore'
import { changesAPI } from '../lib/api'
import { useAuthStore } from '../store/authStore'
import { useQueryClient } from '@tanstack/react-query'

const GUEST_RESOLVED_KEY = 'apiradar_guest_resolved_changes'

function SeverityBadge({ severity }: { severity: string }) {
  const s = (severity || 'INFO').toUpperCase()
  if (s === 'CRITICAL') {
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200">
        Breaking
      </span>
    )
  }
  if (s === 'WARNING') {
    return (
      <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200">
        Warning
      </span>
    )
  }
  return (
    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-gray-100 text-gray-700 border border-gray-200">
      Info
    </span>
  )
}

function cleanChangelogText(text?: string | null): string {
  if (!text) return ''
  let cleaned = text
    .replace(/Did this page help you\?\s*Yes\s*No/gi, '')
    .replace(/What[’']s Next[\s\S]*$/i, '')
    .trim()
  const marker = cleaned.search(/\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\b|\b(Deprecated|Removed|Breaking|Added|Changed|Updated\s+\d{4})/i)
  if (marker > 40) {
    cleaned = cleaned.slice(marker).trim()
  }
  return cleaned.length > 360 ? `${cleaned.slice(0, 357).trim()}...` : cleaned
}

export default function Feed() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const toast = useToast()
  const queryClient = useQueryClient()
  const user = useAuthStore((state) => state.user)

  const initialSeverity = searchParams.get('severity')
  const [activeSeverity, setActiveSeverity] = useState<string | null>(initialSeverity)
  const [sortBy, setSortBy] = useState<'newest' | 'deadline'>('newest')
  const [page, setPage] = useState<number>(1)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [resolvedIds, setResolvedIds] = useState<Set<string>>(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(GUEST_RESOLVED_KEY) || '[]'))
    } catch {
      return new Set()
    }
  })

  useEffect(() => {
    const param = searchParams.get('severity')
    setActiveSeverity(param)
    setPage(1)
  }, [searchParams])

  const pageSize = 12
  const { changes } = useChanges({
    severity: activeSeverity || undefined,
    page,
    page_size: pageSize,
  })

  const handleSeverityChange = (severity: string | null) => {
    setActiveSeverity(severity)
    setPage(1)
    if (severity) {
      setSearchParams({ severity })
    } else {
      setSearchParams({})
    }
  }

  const handleMarkResolved = async (id: string) => {
    const previous = resolvedIds
    setResolvedIds((prev) => {
      const next = new Set(prev).add(id)
      if (!user) localStorage.setItem(GUEST_RESOLVED_KEY, JSON.stringify([...next]))
      return next
    })
    toast.success(user ? 'Marked as resolved' : 'Hidden from this browser')
    if (!user) return
    try {
      await changesAPI.resolve(id)
      await queryClient.invalidateQueries({ queryKey: ['changes'] })
    } catch {
      setResolvedIds(previous)
      toast.error('Could not save resolved state. Please retry.')
    }
  }

  const totalItems = changes.data?.total || 0
  const rawItems = changes.data?.items || []
  const visibleItems = rawItems.filter((item: ChangeEventResponse) => !resolvedIds.has(item.id))

  const sortedItems = [...visibleItems].sort((a, b) => {
    if (sortBy === 'deadline') {
      if (!a.deadline_date) return 1
      if (!b.deadline_date) return -1
      return new Date(a.deadline_date).getTime() - new Date(b.deadline_date).getTime()
    }
    return new Date(b.published_at || b.created_at || 0).getTime() - new Date(a.published_at || a.created_at || 0).getTime()
  })

  const severityTabs = [
    { label: 'All', value: null },
    { label: 'Breaking', value: 'CRITICAL' },
    { label: 'Warnings', value: 'WARNING' },
    { label: 'Info', value: 'INFO' },
  ]

  return (
    <div className="space-y-6 pb-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-gray-500">Change Intelligence</p>
          <h1 className="text-3xl font-bold text-[#111111] mt-1">Detected API Changes</h1>
          <p className="text-sm text-gray-600 mt-1">
            Breaking changes, deprecations, and release updates collected from official specs and feeds.
          </p>
        </div>
        <div className="text-xs font-mono text-gray-500">
          {totalItems} total events
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1.5">
          {severityTabs.map((tab) => {
            const active = activeSeverity === tab.value
            return (
              <button
                key={tab.label}
                onClick={() => handleSeverityChange(tab.value)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                  active
                    ? 'bg-[#111111] text-white'
                    : 'bg-white border border-gray-200 text-gray-600 hover:text-[#111111]'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </div>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as 'newest' | 'deadline')}
          className="px-3 py-1.5 rounded-full bg-white border border-gray-200 text-xs text-gray-700 focus:outline-none"
        >
          <option value="newest">Sort: Newest first</option>
          <option value="deadline">Sort: Nearest deadline</option>
        </select>
      </div>

      {/* List */}
      {changes.isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="bg-white border border-gray-200 rounded-2xl p-5 h-28 animate-pulse" />
          ))}
        </div>
      ) : sortedItems.length === 0 ? (
        <div className="bg-white border border-gray-200 rounded-2xl p-12 text-center text-sm text-gray-500">
          No change events match this filter.
        </div>
      ) : (
        <div className="space-y-3">
          {sortedItems.map((item) => {
            const isExpanded = expandedId === item.id
            return (
              <article
                key={item.id}
                className="bg-white border border-gray-200 rounded-2xl p-5 transition hover:border-gray-300"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1.5 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <SeverityBadge severity={item.severity} />
                      <button
                        onClick={() => item.api?.slug && navigate(`/dashboard/apis/${item.api.slug}`)}
                        className="font-semibold text-[#111111] hover:underline"
                      >
                        {item.api?.name || 'API'}
                      </button>
                      <span className="text-gray-300">·</span>
                      <span className="font-mono text-gray-500 uppercase text-[11px]">{item.source}</span>
                      <span className="text-gray-300">·</span>
                      <span className="text-gray-500">
                        {new Date(item.published_at || item.created_at).toLocaleDateString()}
                      </span>
                      {item.deadline_date && (
                        <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                          <Clock className="w-3 h-3" /> Due {item.deadline_date}
                        </span>
                      )}
                    </div>

                    <h2 className="text-base font-semibold text-[#111111] leading-snug">{item.title}</h2>
                    {item.what_changed && (
                      <p className={`text-sm text-gray-600 leading-relaxed ${isExpanded ? '' : 'line-clamp-2'}`}>
                        {cleanChangelogText(item.what_changed)}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-xs font-medium text-gray-700 transition"
                    >
                      {isExpanded ? (
                        <>
                          Less <ChevronUp className="w-3.5 h-3.5" />
                        </>
                      ) : (
                        <>
                          Details <ChevronDown className="w-3.5 h-3.5" />
                        </>
                      )}
                    </button>
                    <button
                      onClick={() => handleMarkResolved(item.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full border border-gray-200 hover:bg-gray-50 text-xs font-medium text-gray-700 transition"
                      title="Mark resolved"
                    >
                      <Check className="w-3.5 h-3.5" /> Resolve
                    </button>
                  </div>
                </div>

                {isExpanded && (
                  <div className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div>
                      <div className="font-semibold text-gray-700 mb-1">Migration Guidance</div>
                      <p className="text-gray-600 leading-relaxed">
                        {item.migration_summary || 'Review the provider changelog or OpenAPI spec diff for migration steps.'}
                      </p>
                      {item.effort_estimate && (
                        <div className="mt-2 text-gray-500">
                          Estimated effort: <strong className="text-gray-800">{item.effort_estimate}</strong>
                        </div>
                      )}
                    </div>
                    <div>
                      <div className="font-semibold text-gray-700 mb-1">Affected Endpoints / Scope</div>
                      {item.affected_endpoints && item.affected_endpoints.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {item.affected_endpoints.slice(0, 6).map((ep, idx) => (
                            <span
                              key={idx}
                              className="px-2 py-0.5 rounded-md bg-gray-100 font-mono text-[11px] text-gray-700 break-all"
                            >
                              {ep}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <p className="text-gray-500">General provider or SDK update.</p>
                      )}
                    </div>
                  </div>
                )}
              </article>
            )
          })}
        </div>
      )}

      {/* Pagination */}
      {totalItems > pageSize && (
        <div className="flex items-center justify-between pt-2">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="px-4 py-2 rounded-full bg-white border border-gray-200 text-xs font-medium disabled:opacity-40"
          >
            ← Previous
          </button>
          <span className="text-xs font-mono text-gray-500">
            Page {page} of {Math.ceil(totalItems / pageSize)}
          </span>
          <button
            disabled={page * pageSize >= totalItems}
            onClick={() => setPage((p) => p + 1)}
            className="px-4 py-2 rounded-full bg-white border border-gray-200 text-xs font-medium disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  )
}
