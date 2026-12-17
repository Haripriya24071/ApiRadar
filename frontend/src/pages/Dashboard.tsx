import React, { useState } from 'react'
import { Outlet, useNavigate } from 'react-router-dom'
import { AlertTriangle, X, ArrowRight } from 'lucide-react'
import PageWrapper from '../components/layout/PageWrapper'
import { useChanges } from '../hooks/useChanges'
import { useStack } from '../hooks/useStack'

export default function Dashboard() {
  const navigate = useNavigate()
  const { stacks } = useStack()
  const watchedSlugs = ((stacks.data || [])[0]?.watched_apis || [])
    .map((w) => w.api?.slug)
    .filter(Boolean)
  const { criticalChanges } = useChanges(
    watchedSlugs.length > 0 ? { api_slugs: watchedSlugs.join(',') } : undefined
  )
  const [dismissedBanner, setDismissedBanner] = useState(false)

  const criticalItems = watchedSlugs.length > 0 ? (criticalChanges.data || []) : []
  const count = criticalItems.length
  const affectedApis = Array.from(
    new Set(criticalItems.map((item: any) => item.api?.name || 'API').filter(Boolean))
  )

  const showBanner = count > 0 && !dismissedBanner

  return (
    <PageWrapper>
      {showBanner && (
        <div className="mb-6 rounded-2xl bg-red-50 border border-red-200 px-4 py-3 flex items-center justify-between gap-3 text-red-900">
          <button
            onClick={() => navigate('/dashboard/feed?severity=CRITICAL')}
            className="flex items-center gap-2.5 text-left text-xs sm:text-sm font-medium hover:underline flex-1"
          >
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            <span>
              <strong>{count} breaking change{count > 1 ? 's' : ''} detected</strong> ({affectedApis.join(', ')}) — Review now
            </span>
            <ArrowRight className="w-3.5 h-3.5 shrink-0" />
          </button>
          <button
            onClick={() => setDismissedBanner(true)}
            className="p-1 rounded-lg hover:bg-red-100 text-red-700"
            aria-label="Dismiss alert"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <Outlet />
    </PageWrapper>
  )
}
