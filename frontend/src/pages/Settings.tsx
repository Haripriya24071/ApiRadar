import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Download, Moon, Sun, Trash2 } from 'lucide-react'
import { useAuth } from '../hooks/useAuth'
import { authAPI, endpointsAPI, getErrorMessage } from '../lib/api'
import { useToast } from '../store/toastStore'
import { useAuthStore } from '../store/authStore'
import { AlertSeverityFilter, useThemeStore } from '../store/themeStore'

export default function Settings() {
  const { user, logout } = useAuth()
  const setAuth = useAuthStore((s) => s.setAuth)
  const navigate = useNavigate()
  const toast = useToast()

  const {
    theme,
    setTheme,
    density,
    setDensity,
    minAlertSeverity,
    setMinAlertSeverity,
    showCriticalBanner,
    setShowCriticalBanner,
    probeIntervalMinutes,
    setProbeIntervalMinutes,
  } = useThemeStore()

  const [emailDigest, setEmailDigest] = useState(user?.email_digest_enabled ?? true)
  const [weeklySummary, setWeeklySummary] = useState(user?.weekly_summary_enabled ?? true)
  const [avatarUrl, setAvatarUrl] = useState(() =>
    user ? localStorage.getItem(`apiradar_avatar_${user.id}`) || '' : ''
  )
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (user) {
      setEmailDigest(user.email_digest_enabled ?? true)
      setWeeklySummary(user.weekly_summary_enabled ?? true)
      setAvatarUrl(localStorage.getItem(`apiradar_avatar_${user.id}`) || '')
    }
  }, [user])

  const handleSaveAvatar = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !user) return
    const reader = new FileReader()
    reader.onload = () => {
      const dataUrl = String(reader.result || '')
      localStorage.setItem(`apiradar_avatar_${user.id}`, dataUrl)
      setAvatarUrl(dataUrl)
      toast.success('Profile photo updated')
    }
    reader.readAsDataURL(file)
  }

  const handleToggle = async (field: 'email_digest_enabled' | 'weekly_summary_enabled', nextVal: boolean) => {
    if (field === 'email_digest_enabled') setEmailDigest(nextVal)
    else setWeeklySummary(nextVal)

    setSaving(true)
    try {
      const updated = await authAPI.updatePreferences({ [field]: nextVal })
      setAuth(updated)
      toast.success('Notification preference saved')
    } catch (err) {
      toast.error(getErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const handleExportWatchlist = async () => {
    try {
      const endpoints = await endpointsAPI.list()
      const guestStack = localStorage.getItem('apiradar_guest_stack')
      const payload = {
        exported_at: new Date().toISOString(),
        endpoints,
        guest_stack: guestStack ? JSON.parse(guestStack) : null,
      }
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = 'apiradar-watchlist.json'
      a.click()
      URL.revokeObjectURL(url)
      toast.success('Watchlist exported')
    } catch (err) {
      toast.error(getErrorMessage(err))
    }
  }

  const handleClearGuestData = () => {
    localStorage.removeItem('apiradar_guest_stack')
    localStorage.removeItem('apiradar_guest_resolved_changes')
    toast.info('Local browser watchlist & resolved cache cleared')
  }

  return (
    <div className="w-full space-y-6 pb-12">
      <div>
        <p className="text-xs font-mono uppercase tracking-wider text-gray-500">Settings</p>
        <h1 className="text-3xl font-bold text-[#111111] mt-1">Preferences &amp; Account</h1>
        <p className="text-sm text-gray-600 mt-1">
          Customize appearance, monitoring intervals, alert thresholds, and account notifications.
        </p>
      </div>

      {/* Appearance: Light / Dark & Density */}
      <section className="bg-white border border-gray-200 rounded-2xl p-6 space-y-5">
        <div>
          <h2 className="text-sm font-semibold text-[#111111]">Appearance</h2>
          <p className="text-xs text-gray-500 mt-0.5">Choose how the dashboard looks across all workspace pages.</p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => {
              setTheme('light')
              toast.success('Switched to Light mode')
            }}
            className={`p-4 rounded-xl border text-left flex items-center gap-3 transition ${
              theme === 'light'
                ? 'border-[#111111] bg-gray-50'
                : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            <Sun className="w-4 h-4 text-amber-500 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-[#111111]">Light</div>
              <div className="text-[11px] text-gray-500">Clean airy editorial canvas</div>
            </div>
          </button>

          <button
            type="button"
            onClick={() => {
              setTheme('dark')
              toast.success('Switched to Dark mode')
            }}
            className={`p-4 rounded-xl border text-left flex items-center gap-3 transition ${
              theme === 'dark'
                ? 'border-[#111111] bg-gray-50'
                : 'border-gray-200 hover:border-gray-300'
            }`}
          >
            <Moon className="w-4 h-4 text-indigo-500 shrink-0" />
            <div>
              <div className="text-xs font-semibold text-[#111111]">Dark</div>
              <div className="text-[11px] text-gray-500">Low-glare dark workspace</div>
            </div>
          </button>
        </div>

        <div className="flex items-center justify-between pt-2 border-t border-gray-100">
          <div>
            <div className="text-xs font-medium text-[#111111]">Layout Density</div>
            <div className="text-[11px] text-gray-500">Control spacing inside change cards and API grids</div>
          </div>
          <select
            value={density}
            onChange={(e) => {
              setDensity(e.target.value as 'comfortable' | 'compact')
              toast.success('Layout density updated')
            }}
            className="px-3 py-1.5 rounded-xl border border-gray-200 text-xs bg-white"
          >
            <option value="comfortable">Comfortable</option>
            <option value="compact">Compact</option>
          </select>
        </div>
      </section>

      {/* Monitoring & Alert Thresholds */}
      <section className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
        <div>
          <h2 className="text-sm font-semibold text-[#111111]">Monitoring &amp; Alerts</h2>
          <p className="text-xs text-gray-500 mt-0.5">Control how sensitive ApiRadar is when surfacing changes.</p>
        </div>

        <div className="flex items-center justify-between gap-4">
          <div>
            <div className="text-xs font-medium text-[#111111]">Minimum Alert Severity</div>
            <div className="text-[11px] text-gray-500">Filter out low-priority updates from alerts</div>
          </div>
          <select
            value={minAlertSeverity}
            onChange={(e) => {
              setMinAlertSeverity(e.target.value as AlertSeverityFilter)
              toast.success('Alert threshold saved')
            }}
            className="px-3 py-1.5 rounded-xl border border-gray-200 text-xs bg-white"
          >
            <option value="ALL">All (Info, Warning, Breaking)</option>
            <option value="WARNING_PLUS">Warnings &amp; Breaking only</option>
            <option value="CRITICAL_ONLY">Breaking changes only</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-4 pt-3 border-t border-gray-100">
          <div>
            <div className="text-xs font-medium text-[#111111]">Endpoint Check Cadence</div>
            <div className="text-[11px] text-gray-500">Preferred interval for re-probing saved endpoints</div>
          </div>
          <select
            value={probeIntervalMinutes}
            onChange={(e) => {
              setProbeIntervalMinutes(Number(e.target.value))
              toast.success('Check cadence updated')
            }}
            className="px-3 py-1.5 rounded-xl border border-gray-200 text-xs bg-white"
          >
            <option value={15}>Every 15 minutes</option>
            <option value={60}>Every hour</option>
            <option value={360}>Every 6 hours</option>
            <option value={1440}>Daily</option>
          </select>
        </div>

        <label className="flex items-start gap-3 pt-3 border-t border-gray-100 text-xs cursor-pointer">
          <input
            type="checkbox"
            checked={showCriticalBanner}
            onChange={(e) => setShowCriticalBanner(e.target.checked)}
            className="mt-0.5 w-4 h-4 accent-[#111111]"
          />
          <div>
            <div className="font-medium text-[#111111]">Show top breaking-change alert banner</div>
            <div className="text-gray-500">Display a red alert bar when critical breaking changes are detected</div>
          </div>
        </label>
      </section>

      {/* Account & Email Digest */}
      {!user ? (
        <section className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
          <h2 className="text-sm font-semibold text-[#111111]">Account &amp; Email Digests</h2>
          <p className="text-xs text-gray-600 leading-relaxed">
            You are currently in guest mode. Sign in to sync your watchlist across devices and enable daily email digests.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => navigate('/login')}
              className="px-5 py-2 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-black transition"
            >
              Sign in →
            </button>
            <button
              onClick={() => navigate('/register')}
              className="px-5 py-2 rounded-full bg-white border border-gray-200 text-xs font-medium hover:bg-gray-50 transition"
            >
              Create Account
            </button>
          </div>
        </section>
      ) : (
        <section className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111111]">Account &amp; Email Notifications</h2>
            {saving && <span className="text-xs text-gray-400">Saving...</span>}
          </div>

          <div className="flex items-center gap-4">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={user.email}
                className="w-12 h-12 rounded-full object-cover border border-gray-200"
              />
            ) : (
              <span className="w-12 h-12 rounded-full bg-[#111111] text-white text-sm font-semibold flex items-center justify-center">
                {user.email.slice(0, 2).toUpperCase()}
              </span>
            )}
            <div className="flex-1 min-w-0">
              <div className="text-xs font-mono text-gray-900 truncate">{user.email}</div>
              <label className="inline-block mt-1.5 text-xs font-medium text-[#111111] underline cursor-pointer">
                Upload profile photo
                <input type="file" accept="image/*" onChange={handleSaveAvatar} className="hidden" />
              </label>
            </div>
          </div>

          <label className="flex items-start gap-3 text-xs text-gray-800 cursor-pointer">
            <input
              type="checkbox"
              checked={emailDigest}
              onChange={(e) => handleToggle('email_digest_enabled', e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#111111]"
            />
            <div>
              <div className="font-medium text-[#111111]">Daily Breaking-Change Digest</div>
              <div className="text-gray-500">Receive an email summary when critical or deprecation events affect your watchlist.</div>
            </div>
          </label>

          <label className="flex items-start gap-3 text-xs text-gray-800 cursor-pointer">
            <input
              type="checkbox"
              checked={weeklySummary}
              onChange={(e) => handleToggle('weekly_summary_enabled', e.target.checked)}
              className="mt-0.5 w-4 h-4 accent-[#111111]"
            />
            <div>
              <div className="font-medium text-[#111111]">Weekly 90-Day Outlook Report</div>
              <div className="text-gray-500">Get a weekly rollup of upcoming sunset dates and risk changes.</div>
            </div>
          </label>

          <div className="pt-2">
            <button
              onClick={logout}
              className="px-5 py-2 rounded-full border border-red-200 text-red-700 bg-red-50 hover:bg-red-100 text-xs font-medium transition"
            >
              Sign Out
            </button>
          </div>
        </section>
      )}

      {/* Data & Export */}
      <section className="bg-white border border-gray-200 rounded-2xl p-6 space-y-3">
        <h2 className="text-sm font-semibold text-[#111111]">Data &amp; Export</h2>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleExportWatchlist}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-gray-200 text-xs font-medium hover:bg-gray-50 transition"
          >
            <Download className="w-3.5 h-3.5" /> Export Watchlist JSON
          </button>
          <button
            type="button"
            onClick={handleClearGuestData}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-gray-200 text-xs font-medium text-red-600 hover:bg-red-50 transition"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear Local Browser Cache
          </button>
        </div>
      </section>
    </div>
  )
}
