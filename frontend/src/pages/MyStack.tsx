import React, { useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  KeyRound,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
  XCircle,
} from 'lucide-react'
import { useStack } from '../hooks/useStack'
import { useToast } from '../store/toastStore'
import { useAuthStore } from '../store/authStore'
import { endpointsAPI, getErrorMessage } from '../lib/api'
import RepoScanner from '../components/stack/RepoScanner'
import { parseDependencyFile } from '../lib/packageParser'
import { EndpointProbeResult, MonitoredEndpoint } from '../types'

interface DetectedApiItem {
  id: string
  name: string
  slug: string
  category: string
  version: string
  selected: boolean
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'healthy') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
        <CheckCircle2 className="w-3.5 h-3.5" /> Healthy
      </span>
    )
  }
  if (status === 'warning') {
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-800 border border-amber-200">
        <AlertTriangle className="w-3.5 h-3.5" /> Warning
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-50 text-red-700 border border-red-200">
      <XCircle className="w-3.5 h-3.5" /> Broken
    </span>
  )
}

export default function MyStack() {
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const user = useAuthStore((state) => state.user)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { stacks, createStack, watchAPI, unwatchAPI, parsePackage } = useStack()

  // Live Endpoint & API Key Probe state
  const [epName, setEpName] = useState('')
  const [epUrl, setEpUrl] = useState('')
  const [epMethod, setEpMethod] = useState('GET')
  const [epKey, setEpKey] = useState('')
  const [epHeader, setEpHeader] = useState('Authorization')
  const [epPrefix, setEpPrefix] = useState('Bearer')
  const [previewResult, setPreviewResult] = useState<EndpointProbeResult | null>(null)
  const [isProbing, setIsProbing] = useState(false)

  // Dependency file import (optional collapsible)
  const [showImport, setShowImport] = useState(false)
  const [detectedApis, setDetectedApis] = useState<DetectedApiItem[]>([])
  const [isUploading, setIsUploading] = useState(false)

  const endpointsQuery = useQuery<MonitoredEndpoint[]>({
    queryKey: ['monitored-endpoints', user?.id ?? 'guest'],
    queryFn: () => endpointsAPI.list(),
  })

  const createEndpointMutation = useMutation({
    mutationFn: endpointsAPI.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['monitored-endpoints'] })
      toast.success('Endpoint saved and added to your watchlist')
      setEpName('')
      setEpUrl('')
      setEpKey('')
      setPreviewResult(null)
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const reprobeMutation = useMutation({
    mutationFn: (id: string) => endpointsAPI.probe(id),
    onSuccess: (updated: MonitoredEndpoint) => {
      queryClient.invalidateQueries({ queryKey: ['monitored-endpoints'] })
      if (updated.status === 'broken') {
        toast.error(`${updated.name}: ${updated.last_diff_summary || 'Issue detected'}`)
      } else if (updated.status === 'warning') {
        toast.info(`${updated.name}: ${updated.last_diff_summary || 'Warning detected'}`)
      } else {
        toast.success(`${updated.name} is healthy (${updated.last_status_code})`)
      }
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const deleteEndpointMutation = useMutation({
    mutationFn: (id: string) => endpointsAPI.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['monitored-endpoints'] })
      toast.info('Endpoint removed from watchlist')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const handleTestEndpoint = async () => {
    if (!epUrl.trim()) {
      toast.error('Please enter an API endpoint URL')
      return
    }
    setIsProbing(true)
    try {
      const res = await endpointsAPI.probePreview({
        url: epUrl.trim(),
        method: epMethod,
        auth_header_name: epHeader,
        auth_prefix: epPrefix,
        api_key: epKey || undefined,
      })
      setPreviewResult(res)
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setIsProbing(false)
    }
  }

  const handleSaveEndpoint = async () => {
    if (!epUrl.trim()) {
      toast.error('Please enter an API endpoint URL')
      return
    }
    const derivedName = epName.trim() || (() => {
      try {
        return new URL(epUrl.trim()).hostname
      } catch {
        return 'Custom Endpoint'
      }
    })()

    await createEndpointMutation.mutateAsync({
      name: derivedName,
      url: epUrl.trim(),
      method: epMethod,
      auth_header_name: epHeader,
      auth_prefix: epPrefix,
      api_key: epKey || undefined,
    })
  }

  const stackList = stacks.data || []
  const currentStack = stackList.length > 0 ? stackList[0] : null
  const watchedApis = currentStack?.watched_apis || []
  const watchedEndpoints = endpointsQuery.data || []

  const handleEnsureStack = async () => {
    if (!currentStack) {
      const created = await createStack.mutateAsync('My Stack')
      return created.id
    }
    return currentStack.id
  }

  const parseDependencyList = async (fileName: string, text: string) => {
    try {
      const parsed = parseDependencyFile(fileName, text)
      const deps = { ...parsed.dependencies, ...parsed.devDependencies }
      const stackId = user ? await handleEnsureStack() : currentStack?.id || 'guest-local-stack'
      const matches = await parsePackage.mutateAsync({ stackId, packageJson: parsed })
      const detected: DetectedApiItem[] = matches.map(({ api, sdk_version, already_watching }) => ({
        id: api.id,
        name: api.name,
        slug: api.slug,
        category: api.category || 'API',
        version: sdk_version || 'not pinned',
        selected: !already_watching,
      }))
      if (detected.length === 0) {
        toast.info(`Scanned ${Object.keys(deps).length} dependencies in ${fileName}; none matched a tracked SDK.`)
      } else {
        setDetectedApis(detected)
        toast.success(`Found ${detected.length} matching APIs in ${fileName}`)
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not parse file.')
    }
  }

  const handleAddSelected = async () => {
    const selected = detectedApis.filter((a) => a.selected)
    if (selected.length === 0) return
    setIsUploading(true)
    try {
      const stackId = await handleEnsureStack()
      for (const item of selected) {
        await watchAPI.mutateAsync({ stackId, apiId: item.id, sdkVersion: item.version, api: item })
      }
      toast.success(`Added ${selected.length} APIs to your watchlist`)
      setDetectedApis([])
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setIsUploading(false)
    }
  }

  const handleRemoveWatched = async (apiId: string) => {
    if (!currentStack) return
    try {
      await unwatchAPI.mutateAsync({ stackId: currentStack.id, apiId })
      toast.info('Removed from watchlist')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-gray-500">Watchlist &amp; Live Check</p>
          <h1 className="text-3xl font-bold text-[#111111] mt-1">Keep your APIs on watch</h1>
          <p className="text-sm text-gray-600 mt-1">
            Test any endpoint with your API key to check live health, rate-limit usage, sunset headers, and breaking schema changes.
          </p>
        </div>
        <button
          onClick={() => navigate('/dashboard/apis')}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-gray-200 text-xs font-medium text-gray-800 hover:border-gray-300 transition shrink-0"
        >
          <Plus className="w-3.5 h-3.5" /> Browse Providers
        </button>
      </div>

      {/* Scan a public repo, no API keys needed */}
      <RepoScanner />


      {/* Step 1: Live Endpoint & API Key Probe */}
      <section className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-[#111111]" />
            <h2 className="text-base font-semibold text-[#111111]">Test &amp; Watch a Live Endpoint</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="text-gray-400">Try sample:</span>
            <button
              type="button"
              onClick={() => {
                setEpName('GitHub API')
                setEpUrl('https://api.github.com/rate_limit')
                setEpMethod('GET')
              }}
              className="px-2.5 py-1 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 transition"
            >
              GitHub Rate Limit
            </button>
            <button
              type="button"
              onClick={() => {
                setEpName('World Bank Data')
                setEpUrl('https://api.worldbank.org/v2/country/us?format=json')
                setEpMethod('GET')
              }}
              className="px-2.5 py-1 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-700 transition"
            >
              World Bank JSON
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-gray-600 mb-1">Label</label>
            <input
              type="text"
              value={epName}
              onChange={(e) => setEpName(e.target.value)}
              placeholder="e.g. Payments API"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-gray-400"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-gray-600 mb-1">Method</label>
            <select
              value={epMethod}
              onChange={(e) => setEpMethod(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white focus:outline-none focus:border-gray-400"
            >
              <option value="GET">GET</option>
              <option value="HEAD">HEAD</option>
              <option value="POST">POST</option>
            </select>
          </div>
          <div className="md:col-span-7">
            <label className="block text-xs font-medium text-gray-600 mb-1">Endpoint URL *</label>
            <input
              type="url"
              value={epUrl}
              onChange={(e) => setEpUrl(e.target.value)}
              placeholder="https://api.example.com/v1/health"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm font-mono focus:outline-none focus:border-gray-400"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-3">
            <label className="block text-xs font-medium text-gray-600 mb-1">Auth Header</label>
            <input
              type="text"
              value={epHeader}
              onChange={(e) => setEpHeader(e.target.value)}
              placeholder="Authorization"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm font-mono focus:outline-none focus:border-gray-400"
            />
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-gray-600 mb-1">Prefix</label>
            <input
              type="text"
              value={epPrefix}
              onChange={(e) => setEpPrefix(e.target.value)}
              placeholder="Bearer"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm font-mono focus:outline-none focus:border-gray-400"
            />
          </div>
          <div className="md:col-span-7">
            <label className="block text-xs font-medium text-gray-600 mb-1">
              API Key / Token <span className="text-gray-400 font-normal">(optional — masked &amp; encrypted)</span>
            </label>
            <input
              type="password"
              value={epKey}
              onChange={(e) => setEpKey(e.target.value)}
              placeholder="sk-... or bearer token"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm font-mono focus:outline-none focus:border-gray-400"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleTestEndpoint}
            disabled={isProbing}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-black transition disabled:opacity-50"
          >
            <Activity className="w-3.5 h-3.5" />
            {isProbing ? 'Running Live Check...' : 'Run Live Check'}
          </button>
          <button
            type="button"
            onClick={handleSaveEndpoint}
            disabled={createEndpointMutation.isPending}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white border border-gray-300 text-gray-900 text-xs font-medium hover:bg-gray-50 transition disabled:opacity-50"
          >
            <Plus className="w-3.5 h-3.5" />
            {createEndpointMutation.isPending ? 'Saving...' : 'Save to Watchlist'}
          </button>
        </div>

        {/* Live Probe Result Preview */}
        {previewResult && (
          <div className="mt-4 rounded-xl bg-[#F7F7F8] border border-gray-200 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <StatusBadge status={previewResult.status} />
                <span className="text-xs font-mono text-gray-700">
                  HTTP {previewResult.status_code ?? 'ERR'} · {previewResult.latency_ms ?? 0}ms
                </span>
              </div>
              {previewResult.sunset_header && (
                <span className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                  Sunset: {previewResult.sunset_header}
                  {previewResult.sunset_days != null ? ` (${previewResult.sunset_days}d)` : ''}
                </span>
              )}
            </div>

            <p className="text-sm text-gray-800">{previewResult.diff_summary}</p>

            {previewResult.rate_limit_limit != null && previewResult.rate_limit_remaining != null && (
              <div className="space-y-1">
                <div className="flex justify-between text-xs text-gray-600">
                  <span>Rate-limit / Quota remaining</span>
                  <span className="font-mono">
                    {previewResult.rate_limit_remaining} / {previewResult.rate_limit_limit}
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-gray-200 overflow-hidden">
                  <div
                    className="h-full bg-[#111111]"
                    style={{
                      width: `${Math.min(
                        100,
                        Math.round((previewResult.rate_limit_remaining / Math.max(1, previewResult.rate_limit_limit)) * 100)
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {previewResult.schema_fingerprint && Object.keys(previewResult.schema_fingerprint).length > 0 && (
              <div>
                <div className="text-xs font-medium text-gray-600 mb-1.5">
                  Captured Response Schema ({Object.keys(previewResult.schema_fingerprint).length} fields tracked for breaking diffs):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(previewResult.schema_fingerprint)
                    .slice(0, 12)
                    .map(([field, type]) => (
                      <span
                        key={field}
                        className="px-2 py-0.5 rounded-md bg-white border border-gray-200 text-[11px] font-mono text-gray-700"
                      >
                        {field}: {type}
                      </span>
                    ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Step 2: Saved Live Endpoints */}
      <section className="space-y-3">
        <h2 className="text-base font-semibold text-[#111111]">
          Watched Live Endpoints ({watchedEndpoints.length})
        </h2>
        {watchedEndpoints.length === 0 ? (
          <div className="bg-white border border-dashed border-gray-300 rounded-2xl p-8 text-center text-sm text-gray-500">
            No live endpoints saved yet. Test an endpoint above and click <strong>Save to Watchlist</strong>.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {watchedEndpoints.map((ep) => {
              const hasRateLimit = ep.rate_limit_limit != null && ep.rate_limit_remaining != null && ep.rate_limit_limit > 0
              const pctRemaining = hasRateLimit
                ? Math.round((ep.rate_limit_remaining! / ep.rate_limit_limit!) * 100)
                : null

              return (
                <div key={ep.id} className="bg-white border border-gray-200 rounded-2xl p-5 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-[#111111] truncate">{ep.name}</h3>
                        <StatusBadge status={ep.status} />
                      </div>
                      <p className="text-xs font-mono text-gray-500 truncate mt-1">
                        {ep.method} {ep.url}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => reprobeMutation.mutate(ep.id)}
                        disabled={reprobeMutation.isPending}
                        className="p-2 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition"
                        title="Re-check endpoint now"
                      >
                        <RefreshCw className={`w-4 h-4 ${reprobeMutation.isPending ? 'animate-spin' : ''}`} />
                      </button>
                      <button
                        onClick={() => deleteEndpointMutation.mutate(ep.id)}
                        className="p-2 rounded-lg text-gray-400 hover:bg-red-50 hover:text-red-600 transition"
                        title="Remove endpoint"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-gray-700">{ep.last_diff_summary || 'Awaiting first check'}</p>

                  <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-gray-500">
                    <span>HTTP {ep.last_status_code ?? '—'}</span>
                    <span>·</span>
                    <span>{ep.last_latency_ms != null ? `${ep.last_latency_ms}ms` : '—'}</span>
                    {ep.api_key_masked && (
                      <>
                        <span>·</span>
                        <span>Key {ep.api_key_masked}</span>
                      </>
                    )}
                    {ep.last_checked_at && (
                      <>
                        <span>·</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {new Date(ep.last_checked_at).toLocaleTimeString()}
                        </span>
                      </>
                    )}
                  </div>

                  {pctRemaining !== null && (
                    <div className="pt-1">
                      <div className="flex justify-between text-[11px] text-gray-500 mb-1">
                        <span>Quota remaining</span>
                        <span className="font-mono">
                          {ep.rate_limit_remaining}/{ep.rate_limit_limit} ({pctRemaining}%)
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-gray-100 overflow-hidden">
                        <div className="h-full bg-[#111111]" style={{ width: `${pctRemaining}%` }} />
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Step 3: Watched API Providers */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#111111]">
            Watched API Providers ({watchedApis.length})
          </h2>
          <button
            onClick={() => navigate('/dashboard/apis')}
            className="text-xs font-medium text-gray-600 hover:text-[#111111]"
          >
            + Add provider
          </button>
        </div>

        {watchedApis.length === 0 ? (
          <div className="bg-white border border-gray-200 rounded-2xl p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
            <div className="text-sm text-gray-600">
              No providers in your watchlist yet. Pick from Stripe, OpenAI, GitHub, Twilio, or add your own custom API.
            </div>
            <button
              onClick={() => navigate('/dashboard/apis')}
              className="px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-medium shrink-0"
            >
              Browse APIs
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {watchedApis.map((w) => (
              <div
                key={w.id}
                className="bg-white border border-gray-200 rounded-2xl p-4 flex items-center justify-between gap-3"
              >
                <button
                  onClick={() => navigate(`/dashboard/apis/${w.api.slug}`)}
                  className="text-left min-w-0 flex-1"
                >
                  <div className="text-sm font-semibold text-[#111111] truncate">{w.api.name}</div>
                  <div className="text-xs text-gray-500 mt-0.5">
                    {w.api.category || 'API'} {w.sdk_version ? `· ${w.sdk_version}` : ''}
                  </div>
                </button>
                <button
                  onClick={() => handleRemoveWatched(w.api_id)}
                  className="p-1.5 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50 transition"
                  title="Remove"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Optional collapsible dependency import */}
      <section className="bg-white border border-gray-200 rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowImport((v) => !v)}
          className="w-full px-5 py-4 flex items-center justify-between text-left hover:bg-gray-50 transition"
        >
          <div className="flex items-center gap-2.5">
            <Upload className="w-4 h-4 text-gray-500" />
            <span className="text-sm font-medium text-gray-800">
              Optional: Import SDKs from package.json or requirements.txt
            </span>
          </div>
          {showImport ? <ChevronUp className="w-4 h-4 text-gray-400" /> : <ChevronDown className="w-4 h-4 text-gray-400" />}
        </button>

        {showImport && (
          <div className="px-5 pb-5 pt-2 border-t border-gray-100 space-y-4">
            <input
              type="file"
              ref={fileInputRef}
              onChange={(e) => {
                const file = e.target.files?.[0]
                if (file) file.text().then((t) => parseDependencyList(file.name, t))
              }}
              accept=".json,.txt"
              className="hidden"
            />
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border border-dashed border-gray-300 rounded-xl p-6 text-center cursor-pointer hover:bg-gray-50 transition"
            >
              <p className="text-sm text-gray-700 font-medium">Click to choose package.json or requirements.txt</p>
              <p className="text-xs text-gray-400 mt-1">Only matched SDK names are added to your watchlist.</p>
            </div>

            {detectedApis.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-gray-600">Detected {detectedApis.length} matching APIs</span>
                  <button
                    onClick={handleAddSelected}
                    disabled={isUploading}
                    className="px-4 py-1.5 rounded-full bg-[#111111] text-white text-xs font-medium"
                  >
                    {isUploading ? 'Adding...' : 'Add Selected'}
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {detectedApis.map((d) => (
                    <label
                      key={d.slug}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl border border-gray-200 text-xs cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={d.selected}
                        onChange={() =>
                          setDetectedApis((prev) =>
                            prev.map((item) => (item.slug === d.slug ? { ...item, selected: !item.selected } : item))
                          )
                        }
                      />
                      <span className="font-medium text-gray-900">{d.name}</span>
                      <span className="text-gray-400 font-mono ml-auto">{d.version}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  )
}
