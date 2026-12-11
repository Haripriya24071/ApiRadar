import React, { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import { authAPI, getErrorMessage } from '../lib/api'
import BrandMark from '../components/ui/BrandMark'

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [oauthProviders, setOauthProviders] = useState({ google: false, github: false })

  const { login } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  useEffect(() => {
    const authError = searchParams.get('auth_error')
    if (authError) setError('Sign-in could not be completed. Please try again.')
    authAPI.providers().then(setOauthProviders).catch(() => {})
  }, [searchParams])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsLoading(true)
    try {
      await login(email, password)
      navigate('/dashboard/stack')
    } catch (err: any) {
      setError(getErrorMessage(err))
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F7F8] text-[#111111] flex flex-col items-center justify-center px-4">
      <div className="w-full max-w-sm bg-white border border-gray-200 rounded-2xl p-7 shadow-xs space-y-6">
        <div className="flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <BrandMark size={22} />
            <span className="font-semibold text-sm">ApiRadar</span>
          </Link>
          <Link to="/dashboard/stack" className="text-xs text-gray-500 hover:text-[#111111]">
            Continue as guest →
          </Link>
        </div>

        <div>
          <h1 className="text-xl font-bold">Sign in</h1>
          <p className="text-xs text-gray-500 mt-1">Sync your watchlist and email digest preferences.</p>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">{error}</div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@company.com"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-gray-400"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-600 mb-1">Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm focus:outline-none focus:border-gray-400"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-2.5 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-black transition disabled:opacity-50"
          >
            {isLoading ? 'Signing in...' : 'Sign in'}
          </button>
        </form>

        {(oauthProviders.google || oauthProviders.github) && (
          <div className="space-y-2 pt-2 border-t border-gray-100">
            {oauthProviders.google && (
              <a
                href={`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'}/api/auth/google`}
                className="block w-full py-2 rounded-full border border-gray-200 text-center text-xs font-medium hover:bg-gray-50"
              >
                Continue with Google
              </a>
            )}
            {oauthProviders.github && (
              <a
                href={`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'}/api/auth/github`}
                className="block w-full py-2 rounded-full border border-gray-200 text-center text-xs font-medium hover:bg-gray-50"
              >
                Continue with GitHub
              </a>
            )}
          </div>
        )}

        <p className="text-center text-xs text-gray-500">
          Need an account?{' '}
          <Link to="/register" className="text-[#111111] font-medium hover:underline">
            Create one
          </Link>
        </p>
      </div>
    </div>
  )
}
