export interface User {
  id: string
  email: string
  email_digest_enabled?: boolean
  weekly_summary_enabled?: boolean
  created_at?: string
}

export interface MonitoredEndpoint {
  id: string
  name: string
  url: string
  method: string
  auth_header_name: string
  auth_prefix: string
  api_key_masked?: string | null
  status: 'healthy' | 'warning' | 'broken' | 'pending' | string
  last_status_code?: number | null
  last_latency_ms?: number | null
  last_error?: string | null
  deprecation_header?: string | null
  sunset_header?: string | null
  rate_limit_limit?: number | null
  rate_limit_remaining?: number | null
  rate_limit_reset?: string | null
  schema_fingerprint?: Record<string, string> | null
  last_diff_summary?: string | null
  last_checked_at?: string | null
  created_at: string
}

export interface EndpointProbeResult {
  status: 'healthy' | 'warning' | 'broken' | string
  status_code?: number | null
  latency_ms?: number | null
  error?: string | null
  deprecation_header?: string | null
  sunset_header?: string | null
  sunset_days?: number | null
  rate_limit_limit?: number | null
  rate_limit_remaining?: number | null
  rate_limit_reset?: string | null
  schema_fingerprint?: Record<string, string> | null
  diff_summary?: string | null
  breaking_changes: string[]
  non_breaking_changes: string[]
  api_key_masked?: string | null
  checked_at: string
}

export interface APIBase {
  id: string
  name: string
  slug: string
  category?: string
  logo_url?: string
}

export interface APICatalog {
  id: string
  name: string
  slug: string
  category?: string
  changelog_url?: string
  rss_feed_url?: string
  github_repo?: string
  openapi_spec_url?: string
  logo_url?: string
  last_scraped_at?: string
  created_at?: string
}

export interface WatchedAPI {
  id: string
  profile_id?: string
  api_id: string
  sdk_version?: string
  api: APIBase
}

export interface StackProfile {
  id: string
  user_id?: string
  name: string
  created_at: string
  watched_apis: WatchedAPI[]
}

export interface ChangeEvent {
  id: string
  api_id: string
  source: string
  severity: 'CRITICAL' | 'WARNING' | 'INFO' | string
  title: string
  what_changed?: string | null
  affected_endpoints?: string[] | null
  deadline_date?: string | null
  migration_summary?: string | null
  effort_estimate?: string | null
  published_at?: string | null
  created_at: string
  api: APIBase
}

export type ChangeEventResponse = ChangeEvent

export interface PaginatedChangesResponse {
  items: ChangeEvent[]
  total: number
  page: number
  page_size: number
}

export interface APIDetailResponse extends APICatalog {
  recent_changes: ChangeEvent[]
}

export interface Notification {
  id: string
  user_id?: string
  event_id?: string
  kind: 'change' | 'forecast'
  title: string
  message?: string | null
  severity?: string | null
  api_slug?: string | null
  api_name?: string | null
  probability_percent?: number | null
  confidence?: string | null
  change_event?: ChangeEvent | null
  is_read: boolean
  created_at: string
}

export interface ParsedAPIMatch {
  api: APIBase
  sdk_version?: string
  already_watching: boolean
}

export interface RepoHit {
  api: string
  title: string
  term: string
  file: string
  line: number
  days_left: number | null
}
