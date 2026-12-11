import React, { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useAuthStore } from './store/authStore'
import { useThemeStore } from './store/themeStore'

import Landing from './pages/Landing'
import Login from './pages/Login'
import Register from './pages/Register'
import OAuthCallback from './pages/OAuthCallback'
import Forecast from './pages/Forecast'
import Dashboard from './pages/Dashboard'
import Feed from './pages/Feed'
import MyStack from './pages/MyStack'
import BrowseAPIs from './pages/BrowseAPIs'
import APIDetail from './pages/APIDetail'
import Settings from './pages/Settings'
import ProfileOverview from './pages/ProfileOverview'
import Toast from './components/ui/Toast'
import ApiBrandCursor from './components/ui/ApiBrandCursor'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
})

function RouteTitleSync() {
  const { pathname } = useLocation()

  useEffect(() => {
    let title = 'ApiRadar'
    if (pathname === '/') title = 'ApiRadar - Home'
    else if (pathname.startsWith('/dashboard/stack')) title = 'ApiRadar - Watchlist'
    else if (pathname.startsWith('/dashboard/feed')) title = 'ApiRadar - Changes'
    else if (pathname.startsWith('/dashboard/forecast')) title = 'ApiRadar - 3-Mo Outlook'
    else if (pathname.startsWith('/dashboard/apis/')) {
      const slug = pathname.split('/dashboard/apis/')[1] || ''
      const label = slug ? slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()) : 'API'
      title = `ApiRadar - ${label}`
    } else if (pathname.startsWith('/dashboard/apis')) title = 'ApiRadar - APIs'
    else if (pathname.startsWith('/dashboard/profile')) title = 'ApiRadar - Profile Overview'
    else if (pathname.startsWith('/dashboard/settings')) title = 'ApiRadar - Settings'
    else if (pathname.startsWith('/login')) title = 'ApiRadar - Sign In'
    else if (pathname.startsWith('/register')) title = 'ApiRadar - Create Account'
    document.title = title
  }, [pathname])

  return null
}

export default function App() {
  const initAuth = useAuthStore((state) => state.initAuth)
  const initTheme = useThemeStore((state) => state.initTheme)

  useEffect(() => {
    initAuth()
    initTheme()
  }, [initAuth, initTheme])

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <ApiBrandCursor />
        <RouteTitleSync />
        <Toast />
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/auth/callback" element={<OAuthCallback />} />

          {/* Dashboard Routes (Open to all, optional sign-in) */}
          <Route path="/dashboard" element={<Dashboard />}>
            <Route index element={<Navigate to="/dashboard/feed" replace />} />
            <Route path="feed" element={<Feed />} />
            <Route path="forecast" element={<Forecast />} />
            <Route path="stack" element={<MyStack />} />
            <Route path="apis" element={<BrowseAPIs />} />
            <Route path="apis/:slug" element={<APIDetail />} />
            <Route path="profile" element={<ProfileOverview />} />
            <Route path="settings" element={<Settings />} />
          </Route>

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
