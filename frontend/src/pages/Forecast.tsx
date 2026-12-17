import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { AlertTriangle, CalendarClock, CheckCircle2, ExternalLink, Activity } from 'lucide-react'
import { APIChangeForecast, endpointsAPI, forecastsAPI } from '../lib/api'
import { useStack } from '../hooks/useStack'
import { MonitoredEndpoint } from '../types'

type Filter = 'ALL' | 'FORECASTS' | 'ANNOUNCED' | 'LOW_SIGNAL'

function formatDate(value?: string | null) {
  if (!value) return '—'
  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export default function Forecast() {
  const navigate = useNavigate()
  const [filter, setFilter] = useState<Filter>('ALL')
  const [showAllCatalog, setShowAllCatalog] = useState(false)
  const { stacks } = useStack()

  const watchedSlugs = ((stacks.data || [])[0]?.watched_apis || [])
    .map((w) => w.api?.slug)
    .filter(Boolean)

  const forecastQuery = useQuery<APIChangeForecast[]>({
    queryKey: ['forecasts', 90, showAllCatalog ? 'all' : watchedSlugs.join(',')],
    queryFn: () =>
      forecastsAPI.list({
        horizon_days: 90,
        api_slugs: showAllCatalog ? undefined : watchedSlugs.join(','),
      }),
    enabled: showAllCatalog || watchedSlugs.length > 0,
    staleTime: 60_000,
  })

  const endpointsQuery = useQuery<MonitoredEndpoint[]>({
    queryKey: ['monitored-endpoints-forecast'],
    queryFn: () => endpointsAPI.list(),
    staleTime: 60_000,
  })

  const items = forecastQuery.data || []
  const endpoints = endpointsQuery.data || []

  const predicted = items.filter((i) => i.status === 'forecast')
  const announced = items.filter((i) => i.status === 'scheduled')
  const lowSignal = items.filter((i) => i.status === 'low_risk' || i.status === 'insufficient_history')

  const visible = items.filter((i) => {
    if (filter === 'FORECASTS') return i.status === 'forecast'
    if (filter === 'ANNOUNCED') return i.status === 'scheduled'
    if (filter === 'LOW_SIGNAL') return i.status === 'low_risk' || i.status === 'insufficient_history'
    return true
  })

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div>
        <p className="text-xs font-mono uppercase tracking-wider text-gray-500">90-Day Outlook</p>
        <h1 className="text-3xl font-bold text-[#111111] mt-1">Next 3 Months: What’s Ahead</h1>
        <p className="text-sm text-gray-600 mt-1 max-w-2xl">
          Combines announced provider deprecation dates, live endpoint Sunset &amp; rate-limit checks, and historical breaking-change cadence over the next 90 days.
        </p>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-gray-200 rounded-2xl p-4">
          <div className="text-xs text-gray-500">Elevated Risk Signals</div>
          <div className="text-2xl font-bold text-[#111111] mt-1">{predicted.length}</div>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4">
          <div className="text-xs text-gray-500">Announced Deadlines</div>
          <div className="text-2xl font-bold text-[#111111] mt-1">{announced.length}</div>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4">
          <div className="text-xs text-gray-500">Live Endpoints Watched</div>
          <div className="text-2xl font-bold text-[#111111] mt-1">{endpoints.length}</div>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4">
          <div className="text-xs text-gray-500">Horizon</div>
          <div className="text-2xl font-bold text-[#111111] mt-1">90 Days</div>
        </div>
      </div>

      {/* Live Endpoints 90-Day Health & Usage Runway */}
      {endpoints.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-[#111111] flex items-center gap-2">
              <Activity className="w-4 h-4" /> Your Live Endpoints — Usage &amp; Sunset Outlook
            </h2>
            <button
              onClick={() => navigate('/dashboard/stack')}
              className="text-xs font-medium text-gray-600 hover:text-[#111111]"
            >
              Manage endpoints →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {endpoints.map((ep) => (
              <div key={ep.id} className="bg-white border border-gray-200 rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-[#111111]">{ep.name}</span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                      ep.status === 'healthy'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : ep.status === 'warning'
                        ? 'bg-amber-50 text-amber-800 border border-amber-200'
                        : 'bg-red-50 text-red-700 border border-red-200'
                    }`}
                  >
                    {ep.status}
                  </span>
                </div>
                <p className="text-xs text-gray-600">{ep.last_diff_summary || 'Healthy'}</p>
                {ep.sunset_header && (
                  <div className="text-xs font-medium text-amber-800 bg-amber-50 px-2.5 py-1 rounded-lg">
                    Sunset header: {ep.sunset_header}
                  </div>
                )}
                {ep.rate_limit_limit != null && ep.rate_limit_remaining != null && (
                  <div className="text-xs font-mono text-gray-500">
                    Quota: {ep.rate_limit_remaining} / {ep.rate_limit_limit} remaining
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Empty state when user hasn't watched any APIs yet */}
      {!showAllCatalog && watchedSlugs.length === 0 && endpoints.length === 0 ? (
        <div className="bg-white border border-dashed border-gray-300 rounded-2xl p-10 text-center space-y-4">
          <h2 className="text-base font-semibold text-[#111111]">No APIs in your watchlist yet</h2>
          <p className="text-xs text-gray-500 max-w-md mx-auto">
            Add an API provider or live endpoint to your Watchlist to see its 90-day breaking-change outlook, announced deadlines, and quota runway.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              onClick={() => navigate('/dashboard/stack')}
              className="px-5 py-2.5 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-black transition"
            >
              Add an API to Watchlist →
            </button>
            <button
              onClick={() => setShowAllCatalog(true)}
              className="px-5 py-2.5 rounded-full bg-white border border-gray-200 text-xs font-medium text-gray-700 hover:border-gray-300 transition"
            >
              Preview all 14 global providers
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: 'ALL', label: `All (${items.length})` },
                  { key: 'FORECASTS', label: `Risk Signals (${predicted.length})` },
                  { key: 'ANNOUNCED', label: `Announced Dates (${announced.length})` },
                  { key: 'LOW_SIGNAL', label: `Stable / Baseline (${lowSignal.length})` },
                ] as { key: Filter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.key}
                  onClick={() => setFilter(tab.key)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                    filter === tab.key
                      ? 'bg-[#111111] text-white'
                      : 'bg-white border border-gray-200 text-gray-600 hover:text-[#111111]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            {watchedSlugs.length > 0 && (
              <button
                onClick={() => setShowAllCatalog((v) => !v)}
                className="text-xs font-medium text-gray-500 hover:text-[#111111]"
              >
                {showAllCatalog ? 'Show only my watchlist' : 'Show all 14 global providers'}
              </button>
            )}
          </div>

          {/* Forecast Cards */}
          {forecastQuery.isLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="bg-white border border-gray-200 rounded-2xl p-5 h-40 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visible.map((item) => {
                const isScheduled = item.status === 'scheduled'
                const isRisk = item.status === 'forecast'
                return (
                  <article
                    key={item.id}
                    className="bg-white border border-gray-200 rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          onClick={() => navigate(`/dashboard/apis/${item.api_slug}`)}
                          className="text-sm font-semibold text-[#111111] hover:underline"
                        >
                          {item.api_name}
                        </button>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium ${
                            isScheduled
                              ? 'bg-red-50 text-red-700 border border-red-200'
                              : isRisk
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-gray-100 text-gray-600 border border-gray-200'
                          }`}
                        >
                          {isScheduled ? (
                            <>
                              <CalendarClock className="w-3 h-3" /> Announced
                            </>
                          ) : isRisk ? (
                            <>
                              <AlertTriangle className="w-3 h-3" /> {item.probability_percent}% Risk
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3 h-3" />{' '}
                              {item.probability_percent != null ? `${item.probability_percent}% Low Risk` : 'Baseline'}
                            </>
                          )}
                        </span>
                      </div>

                      <div>
                        <h3 className="text-base font-semibold text-[#111111]">{item.title}</h3>
                        <p className="text-xs text-gray-600 mt-1 leading-relaxed">{item.summary}</p>
                      </div>
                    </div>

                    <div className="space-y-2 pt-3 border-t border-gray-100">
                      <div className="flex flex-wrap items-center justify-between text-[11px] font-mono text-gray-500">
                        <span>
                          {isScheduled ? `Due ${formatDate(item.expected_by)}` : `Through ${formatDate(item.expected_by)}`}
                        </span>
                        <span>
                          {item.source_updates} updates · {item.confidence} confidence
                        </span>
                      </div>

                      {item.evidence.length > 0 && (
                        <div className="space-y-1 pt-1">
                          {item.evidence.slice(0, 2).map((ev, idx) => (
                            <a
                              key={idx}
                              href={ev.url}
                              target="_blank"
                              rel="noreferrer"
                              className="flex items-center justify-between gap-2 text-xs text-gray-700 hover:text-[#111111] bg-gray-50 px-2.5 py-1.5 rounded-lg"
                            >
                              <span className="truncate">{ev.title}</span>
                              <ExternalLink className="w-3 h-3 shrink-0 text-gray-400" />
                            </a>
                          ))}
                        </div>
                      )}
                    </div>
                  </article>
                )
              })}
            </div>
          )}
        </>
      )}
    </div>
  )
}
