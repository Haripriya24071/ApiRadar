import React, { useState, useRef, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { LogIn, LogOut, Settings, User as UserIcon, ChevronDown } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useStack } from '../../hooks/useStack'

export default function UserMenu() {
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const { stacks } = useStack()
  const [open, setOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onClickOutside)
    return () => document.removeEventListener('mousedown', onClickOutside)
  }, [])

  if (!user) {
    return (
      <button
        onClick={() => navigate('/login')}
        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-gray-200 text-xs font-medium text-gray-800 hover:border-gray-400 transition"
      >
        <LogIn className="w-3.5 h-3.5" />
        <span>Log in</span>
      </button>
    )
  }

  const initials = (user.email || 'U').slice(0, 2).toUpperCase()
  const customAvatar = localStorage.getItem(`apiradar_avatar_${user.id}`)
  const watchedCount = (stacks.data || [])[0]?.watched_apis?.length || 0

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-full bg-white border border-gray-200 hover:border-gray-300 transition"
        aria-label="Account menu"
      >
        {customAvatar ? (
          <img
            src={customAvatar}
            alt={user.email}
            className="w-7 h-7 rounded-full object-cover border border-gray-200"
          />
        ) : (
          <span className="w-7 h-7 rounded-full bg-[#111111] text-white text-[11px] font-semibold flex items-center justify-center">
            {initials}
          </span>
        )}
        <ChevronDown className="w-3.5 h-3.5 text-gray-500" />
      </button>

      {open && (
        <div className="absolute right-0 mt-2 w-64 bg-white border border-gray-200 rounded-2xl shadow-lg p-3 z-50 space-y-2">
          {/* Profile Overview Header */}
          <div className="p-2.5 rounded-xl bg-gray-50 flex items-center gap-3">
            {customAvatar ? (
              <img
                src={customAvatar}
                alt={user.email}
                className="w-9 h-9 rounded-full object-cover border border-gray-200 shrink-0"
              />
            ) : (
              <span className="w-9 h-9 rounded-full bg-[#111111] text-white text-xs font-semibold flex items-center justify-center shrink-0">
                {initials}
              </span>
            )}
            <div className="min-w-0">
              <div className="text-xs font-semibold text-[#111111] truncate">{user.email}</div>
              <div className="text-[11px] text-gray-500">
                {watchedCount} API{watchedCount === 1 ? '' : 's'} watched
              </div>
            </div>
          </div>

          <div className="space-y-0.5 pt-1">
            <button
              onClick={() => {
                setOpen(false)
                navigate('/dashboard/profile')
              }}
              className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-gray-700 hover:bg-gray-100 hover:text-[#111111] flex items-center gap-2.5 transition"
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>Profile Overview</span>
            </button>

            <button
              onClick={() => {
                setOpen(false)
                navigate('/dashboard/settings')
              }}
              className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-gray-700 hover:bg-gray-100 hover:text-[#111111] flex items-center gap-2.5 transition"
            >
              <Settings className="w-3.5 h-3.5" />
              <span>Settings</span>
            </button>

            <div className="my-1 border-t border-gray-100" />

            <button
              onClick={() => {
                setOpen(false)
                logout()
              }}
              className="w-full px-3 py-2 rounded-xl text-left text-xs font-medium text-red-600 hover:bg-red-50 flex items-center gap-2.5 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
