import React, { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { Bell, Menu, Moon, Settings as SettingsIcon, Sun, X } from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import { notificationsAPI, getErrorMessage } from '../../lib/api'
import { useAuth } from '../../hooks/useAuth'
import { useThemeStore } from '../../store/themeStore'
import { useChanges } from '../../hooks/useChanges'
import { useStack } from '../../hooks/useStack'
import BrandMark from '../ui/BrandMark'
import UserMenu from '../ui/UserMenu'

interface PageWrapperProps {
  children: React.ReactNode
}

const navItems = [
  { label: 'Home', to: '/' },
  { label: 'Watchlist', to: '/dashboard/stack' },
  { label: 'Changes', to: '/dashboard/feed' },
  { label: '3-Mo Outlook', to: '/dashboard/forecast' },
  { label: 'APIs', to: '/dashboard/apis' },
]

export default function PageWrapper({ children }: PageWrapperProps) {
  const navigate = useNavigate()
  const { user } = useAuth()
  const { theme, toggleTheme } = useThemeStore()
  const { stacks } = useStack()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [notifOpen, setNotifOpen] = useState(false)
  const watchedSlugs = ((stacks.data || [])[0]?.watched_apis || [])
    .map((w) => w.api?.slug)
    .filter(Boolean)
  const { criticalChanges } = useChanges(
    watchedSlugs.length > 0 ? { api_slugs: watchedSlugs.join(',') } : undefined
  )

  const notifQuery = useQuery({
    queryKey: ['notifications'],
    queryFn: () => notificationsAPI.list(),
    enabled: Boolean(user),
    staleTime: 60_000,
  })

  const criticalCount = watchedSlugs.length > 0 ? (criticalChanges.data?.length || 0) : 0
  const unreadCount = notifQuery.data?.unreadCount || 0

  return (
    <div className="min-h-screen w-full bg-[#F7F7F8] text-[#111111]">
      <header className="sticky top-0 z-40 bg-[#F7F7F8]/90 backdrop-blur-md border-b border-gray-200/70">
        <div className="w-full px-6 md:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <BrandMark size={24} />
            <span className="font-semibold text-[15px] tracking-tight text-[#111111]">
              ApiRadar
            </span>
          </Link>

          <div className="flex items-center gap-6">
            <nav className="hidden md:flex items-center gap-6 text-[13px]">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  className={({ isActive }) =>
                    `transition-colors ${
                      isActive
                        ? 'text-[#111111] font-semibold'
                        : 'text-[#71717A] hover:text-[#111111] font-medium'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>

            <div className="flex items-center gap-2">
            {criticalCount > 0 && (
              <button
                onClick={() => navigate('/dashboard/feed?severity=CRITICAL')}
                className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 text-red-700 border border-red-200 text-xs font-medium hover:bg-red-100 transition"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
                {criticalCount} Breaking
              </button>
            )}

            <button
              onClick={toggleTheme}
              className="p-2 rounded-full text-gray-600 hover:text-gray-900 hover:bg-gray-200/60 transition"
              aria-label="Toggle theme"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <NavLink
              to="/dashboard/settings"
              className={({ isActive }) =>
                `p-2 rounded-full transition ${
                  isActive
                    ? 'text-[#111111] bg-gray-200/70'
                    : 'text-gray-600 hover:text-gray-900 hover:bg-gray-200/60'
                }`
              }
              aria-label="Settings"
              title="Settings"
            >
              <SettingsIcon className="w-4 h-4" />
            </NavLink>

            {user && (
              <div className="relative">
                <button
                  onClick={() => setNotifOpen((v) => !v)}
                  className="p-2 rounded-full text-gray-600 hover:text-gray-900 hover:bg-gray-200/60 transition relative"
                  aria-label="Notifications"
                >
                  <Bell className="w-4 h-4" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-600" />
                  )}
                </button>
                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 bg-white border border-gray-200 rounded-2xl shadow-lg p-3 z-50">
                    <div className="flex items-center justify-between pb-2 mb-2 border-b border-gray-100">
                      <span className="text-xs font-semibold text-gray-900">Notifications</span>
                      {unreadCount > 0 && (
                        <button
                          onClick={() => notificationsAPI.markAllRead().then(() => notifQuery.refetch())}
                          className="text-xs text-gray-500 hover:text-gray-900"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    {notifQuery.isError ? (
                      <p className="text-xs text-red-600 py-2">{getErrorMessage(notifQuery.error)}</p>
                    ) : (notifQuery.data?.data?.length || 0) === 0 ? (
                      <p className="text-xs text-gray-500 py-4 text-center">No notifications yet.</p>
                    ) : (
                      <div className="max-h-64 overflow-y-auto space-y-2">
                        {notifQuery.data!.data.slice(0, 6).map((n) => (
                          <div key={n.id} className="p-2 rounded-xl bg-gray-50 text-xs">
                            <div className="font-medium text-gray-900">{n.title}</div>
                            {n.message && <div className="text-gray-500 mt-0.5 line-clamp-2">{n.message}</div>}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Profile Avatar / Log in toggle in top-right corner */}
            <UserMenu />

            <button
              onClick={() => setMobileOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg text-gray-700 hover:bg-gray-200/60"
              aria-label="Toggle menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
            </div>
          </div>
        </div>

        {mobileOpen && (
          <div className="md:hidden border-t border-gray-200 bg-white px-5 py-3 flex flex-col gap-2">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `py-2 text-sm ${isActive ? 'font-semibold text-[#111111]' : 'text-gray-600'}`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </div>
        )}
      </header>

      <main className="max-w-6xl mx-auto px-5 py-8">{children}</main>
    </div>
  )
}
