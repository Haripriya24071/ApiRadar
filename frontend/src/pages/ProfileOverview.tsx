import React from 'react'
import { useNavigate } from 'react-router-dom'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { Activity, CheckCircle2, Plus, Trash2, AlertTriangle, XCircle } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { useStack } from '../hooks/useStack'
import { endpointsAPI, getErrorMessage } from '../lib/api'
import { useToast } from '../store/toastStore'
import { MonitoredEndpoint } from '../types'
import Settings from './Settings'

export default function ProfileOverview() {
  const navigate = useNavigate()
  const toast = useToast()
  const queryClient = useQueryClient()
  const { user, logout } = useAuth()
  const { stacks, unwatchAPI } = useStack()

  const endpointsQuery = useQuery<MonitoredEndpoint[]>({
    queryKey: ['monitored-endpoints', user?.id ?? 'guest'],
    queryFn: () => endpointsAPI.list(),
  })

  const deleteEndpointMutation = useMutation({
    mutationFn: (id: string) => endpointsAPI.remove(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['monitored-endpoints'] })
      toast.info('Endpoint removed from your watch')
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  })

  const currentStack = (stacks.data || [])[0] || null
  const watchedApis = currentStack?.watched_apis || []
  const watchedEndpoints = endpointsQuery.data || []

  const healthyCount = watchedEndpoints.filter((e) => e.status === 'healthy').length
  const issueCount = watchedEndpoints.filter((e) => e.status === 'broken' || e.status === 'warning').length
  const customAvatar = user ? localStorage.getItem(`apiradar_avatar_${user.id}`) : null

  const handleRemoveProvider = async (apiId: string, name: string) => {
    if (!currentStack) return
    try {
      await unwatchAPI.mutateAsync({ stackId: currentStack.id, apiId })
      toast.info(`Removed ${name} from your watchlist`)
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  return (
    <div className="w-full space-y-10 pb-14">
      {/* Profile Overview Header */}
      <section className="bg-white border border-gray-200 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {customAvatar ? (
            <img
              src={customAvatar}
              alt={user?.email || 'Profile'}
              className="w-14 h-14 rounded-full object-cover border border-gray-200 shrink-0"
            />
          ) : (
            <span className="w-14 h-14 rounded-full bg-[#111111] text-white text-base font-semibold flex items-center justify-center shrink-0">
              {user ? user.email.slice(0, 2).toUpperCase() : 'GU'}
            </span>
          )}
          <div>
            <p className="text-xs font-mono uppercase tracking-wider text-gray-500">Profile Overview</p>
            <h1 className="text-xl font-bold text-[#111111] mt-0.5">
              {user ? user.email : 'Guest Session'}
            </h1>
            <p className="text-xs text-gray-500 mt-0.5">
              {user?.created_at
                ? `Member since ${new Date(user.created_at).toLocaleDateString()}`
                : 'Using browser-local watchlist'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => navigate('/dashboard/stack')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-black transition"
          >
            <Plus className="w-3.5 h-3.5" /> Watch New API
          </button>
          {user && (
            <button
              onClick={logout}
              className="px-4 py-2 rounded-full border border-red-200 text-red-700 bg-red-50 hover:bg-red-100 text-xs font-medium transition"
            >
              Sign out
            </button>
          )}
        </div>
      </section>

      {/* Watch Summary Counts */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white border border-gray-200 rounded-2xl p-4">
          <div className="text-xs text-gray-500">Providers Watched</div>
          <div className="text-2xl font-bold text-[#111111] mt-1">{watchedApis.length}</div>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4">
          <div className="text-xs text-gray-500">Live Endpoints</div>
          <div className="text-2xl font-bold text-[#111111] mt-1">{watchedEndpoints.length}</div>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4">
          <div className="text-xs text-gray-500">Healthy Endpoints</div>
          <div className="text-2xl font-bold text-emerald-600 mt-1">{healthyCount}</div>
        </div>
        <div className="bg-white border border-gray-200 rounded-2xl p-4">
          <div className="text-xs text-gray-500">Warnings / Broken</div>
          <div className="text-2xl font-bold text-red-600 mt-1">{issueCount}</div>
        </div>
      </section>

      {/* Manage Watched APIs & Endpoints (with Remove) */}
      <section className="bg-white border border-gray-200 rounded-2xl p-6 space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-[#111111]">Watched APIs &amp; Endpoints</h2>
            <p className="text-xs text-gray-500 mt-0.5">Review or remove any provider or live endpoint you are currently watching.</p>
          </div>
          <button
            onClick={() => navigate('/dashboard/apis')}
            className="text-xs font-medium text-[#111111] hover:underline"
          >
            Browse Directory →
          </button>
        </div>

        {watchedApis.length === 0 && watchedEndpoints.length === 0 ? (
          <div className="rounded-xl bg-gray-50 border border-dashed border-gray-200 p-6 text-center text-xs text-gray-500">
            You aren’t watching any APIs yet. Add a provider or test a live endpoint to start watching.
          </div>
        ) : (
          <div className="space-y-2.5">
            {watchedEndpoints.map((ep) => (
              <div
                key={ep.id}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-gray-200 bg-gray-50/60"
              >
                <div className="min-w-0 flex items-center gap-3">
                  {ep.status === 'healthy' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  ) : ep.status === 'warning' ? (
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#111111] truncate">{ep.name}</div>
                    <div className="text-xs font-mono text-gray-500 truncate">
                      {ep.method} {ep.url}
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => deleteEndpointMutation.mutate(ep.id)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-red-600 hover:bg-red-50 transition shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            ))}

            {watchedApis.map((w) => (
              <div
                key={w.id}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-gray-200"
              >
                <button
                  onClick={() => navigate(`/dashboard/apis/${w.api.slug}`)}
                  className="min-w-0 flex items-center gap-3 text-left flex-1"
                >
                  <Activity className="w-4 h-4 text-gray-500 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-[#111111] truncate">{w.api.name}</div>
                    <div className="text-xs text-gray-500">{w.api.category || 'Provider'}</div>
                  </div>
                </button>
                <button
                  onClick={() => handleRemoveProvider(w.api_id, w.api.name)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium text-red-600 hover:bg-red-50 transition shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Remove
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Settings below Profile Overview */}
      <div className="pt-4 border-t border-gray-200">
        <Settings />
      </div>
    </div>
  )
}
