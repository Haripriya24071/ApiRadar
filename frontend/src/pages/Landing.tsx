import React, { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Activity,
  ArrowRight,
  Bell,
  CalendarClock,
  CheckCircle2,
  Code2,
  Cpu,
  Database,
  GitBranch,
  KeyRound,
  Layers,
  Settings as SettingsIcon,
  ShieldAlert,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import BrandMark from '../components/ui/BrandMark'
import UserMenu from '../components/ui/UserMenu'
import { API_BRANDS } from '../components/ui/ApiBrandCursor'
import { apisAPI, endpointsAPI } from '../lib/api'
import { EndpointProbeResult } from '../types'

const HERO_LETTERS = 'apiradar'.split('')

const STEPS = [
  {
    num: '01',
    icon: KeyRound,
    title: 'Connect an endpoint or API key',
    desc: 'Paste any REST URL with an optional Bearer or API key, or pick from 14+ tracked providers like Stripe, OpenAI, GitHub, and Twilio.',
    tag: '30 SECONDS SETUP',
  },
  {
    num: '02',
    icon: Activity,
    title: 'Live probe & schema diffing',
    desc: 'ApiRadar inspects HTTP status, latency, RFC 8594 Sunset & Deprecation headers, rate-limit remaining, and JSON response shapes.',
    tag: 'REAL-TIME + SCHEDULED',
  },
  {
    num: '03',
    icon: CalendarClock,
    title: '3-month outlook & alerts',
    desc: 'See upcoming retirements, quota burn, and historical breaking-change risk 90 days before production breaks.',
    tag: 'PRE-EMPTIVE',
  },
]

const ARCHITECTURE = [
  {
    icon: Cpu,
    title: 'Async FastAPI Engine',
    detail: 'Non-blocking Python 3.11 + SQLAlchemy async pipeline with an inline background scheduler.',
  },
  {
    icon: GitBranch,
    title: 'OpenAPI DeepDiff',
    detail: 'Compares live OpenAPI 3.x specs to catch removed endpoints, required fields, and type changes.',
  },
  {
    icon: ShieldAlert,
    title: 'RFC 8594 & Schema Probe',
    detail: 'Encrypted API-key probing extracts Sunset headers, rate-limit quotas, and JSON field fingerprints.',
  },
  {
    icon: Database,
    title: '90-Day Risk Model',
    detail: 'Beta-binomial historical cadence + announced provider deadlines linked directly to source evidence.',
  },
  {
    icon: Layers,
    title: 'Multi-Source Scrapers',
    detail: 'Ingests official RSS/Atom feeds, GitHub releases, and provider changelog pages.',
  },
  {
    icon: Bell,
    title: 'Digests & Watchlists',
    detail: 'Guest-ready local watchlists, account sync, and configurable daily breaking-change email digests.',
  },
]

export default function Landing() {
  const navigate = useNavigate()
  const [scrollY, setScrollY] = useState(0)
  const [scrollProgress, setScrollProgress] = useState(0)
  const [tilt, setTilt] = useState({ x: 0, y: 0 })
  const [cardTilt, setCardTilt] = useState({ x: 0, y: 0 })
  const [activeStep, setActiveStep] = useState(0)
  const [demoUrl, setDemoUrl] = useState('https://api.github.com/rate_limit')
  const [demoLoading, setDemoLoading] = useState(false)
  const [demoResult, setDemoResult] = useState<EndpointProbeResult | null>(null)
  const revealRefs = useRef<HTMLElement[]>([])

  const apisQuery = useQuery({
    queryKey: ['apis-catalog'],
    queryFn: () => apisAPI.list(),
    staleTime: 60_000,
  })
  const totalApis = apisQuery.data?.length || 14

  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      setScrollY(y)
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      setScrollProgress(Math.min(100, (y / max) * 100))
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible')
            observer.unobserve(entry.target)
          }
        })
      },
      { threshold: 0.1 }
    )
    revealRefs.current.forEach((el) => observer.observe(el))
    return () => observer.disconnect()
  }, [])

  const registerReveal = (el: HTMLElement | null) => {
    if (el && !revealRefs.current.includes(el)) {
      revealRefs.current.push(el)
    }
  }

  const runLiveDemo = async (targetUrl?: string) => {
    const urlToTest = targetUrl || demoUrl
    setDemoLoading(true)
    try {
      const res = await endpointsAPI.probePreview({ url: urlToTest, method: 'GET' })
      setDemoResult(res)
    } catch {
      setDemoResult(null)
    } finally {
      setDemoLoading(false)
    }
  }

  const explodeGap = Math.min(44, scrollY * 0.06)
  // Scroll-driven cascade progress (0 -> 1 between 120px and 820px scroll)
  const cascade = Math.max(0, Math.min(1, (scrollY - 80) / 620))

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#111111] selection:bg-[#111111] selection:text-white overflow-x-hidden">
      {/* Top Scroll Progress Hairline with vibrant gradient */}
      <div
        className="fixed top-0 left-0 h-[3px] bg-gradient-to-r from-[#635BFF] via-[#10A37F] to-[#F97316] z-50 transition-all duration-75"
        style={{ width: `${scrollProgress}%` }}
      />

      {/* Ultra-minimal Mushroom-style top bar: logo on far left, everything else on far right */}
      <header className="sticky top-0 z-40 bg-white/85 backdrop-blur-md border-b border-black/5">
        <div className="w-full px-6 md:px-10 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2 transition-transform hover:scale-105 shrink-0" aria-label="ApiRadar home">
            <BrandMark size={24} />
          </Link>

          <div className="flex items-center gap-6 md:gap-8 text-[12px]">
            <nav className="hidden sm:flex items-center gap-6 font-medium text-[#52525B]">
              <Link to="/dashboard/stack" className="hover:text-[#111111] transition">Watchlist</Link>
              <Link to="/dashboard/feed" className="hover:text-[#111111] transition">Changes</Link>
              <Link to="/dashboard/forecast" className="hover:text-[#111111] transition">3-Mo Outlook</Link>
              <Link to="/dashboard/apis" className="hover:text-[#111111] transition">APIs</Link>
            </nav>

            <div className="flex items-center gap-2.5">
              <Link
                to="/dashboard/settings"
                className="p-2 rounded-full text-[#71717A] hover:text-[#111111] hover:bg-gray-100 transition"
                aria-label="Settings"
                title="Settings"
              >
                <SettingsIcon className="w-4 h-4" />
              </Link>
              <UserMenu />
            </div>
          </div>
        </div>
      </header>

      {/* 01 // HERO: Crisp #111111 kinetic masked letters + colorful fanned cards from Pinterest ref */}
      <section className="relative max-w-[1320px] mx-auto px-6 md:px-10 pt-12 pb-10 md:pt-16 md:pb-12 border-b border-black/10 overflow-hidden">
        <div className="relative flex items-center justify-between text-[11px] font-mono uppercase tracking-widest text-gray-500 mb-6">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
            PRE-EMPTIVE API INTELLIGENCE
          </span>
          <span className="hidden sm:inline text-gray-400">SWIPE CURSOR · SCROLL TO WATCH ICONS CASCADE</span>
        </div>

        <h1
          className="relative flex justify-center items-baseline text-[19.5vw] md:text-[18vw] lg:text-[225px] font-bold tracking-[-0.06em] leading-[0.88] text-[#111111] select-none py-2 overflow-hidden"
          aria-label="apiradar"
        >
          {HERO_LETTERS.map((ch, idx) => (
            <span key={idx} className="inline-block overflow-hidden py-2">
              <span
                style={{ animationDelay: `${idx * 65}ms` }}
                className="animate-hero-word inline-block transition-transform duration-300 ease-out hover:-translate-y-4 hover:scale-105 cursor-default text-[#111111]"
              >
                {ch}
              </span>
            </span>
          ))}
        </h1>

        <div className="mt-10 md:mt-14 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div className="md:col-span-2">
            <div className="text-3xl font-light text-[#111111] tracking-tight">{totalApis}+</div>
            <div className="text-[11px] font-mono text-gray-400 mt-1">APIS MONITORED</div>
          </div>

          <div className="md:col-span-5 space-y-5">
            <p className="text-[14px] leading-relaxed text-[#52525B]">
              Don’t find out your API broke in production. Connect any endpoint URL and API key to detect breaking schema changes, Sunset headers, and 3-month usage risks before they hit your users.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <button
                onClick={() => navigate('/dashboard/stack')}
                className="group relative overflow-hidden inline-flex items-center justify-between gap-8 px-6 py-3.5 border border-[#111111] text-[12px] font-medium text-[#111111] transition-colors duration-300 hover:text-white"
              >
                <span className="absolute inset-0 bg-[#111111] translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
                <span className="relative z-10">Check Your API</span>
                <ArrowRight className="relative z-10 w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1.5" />
              </button>
              <button
                onClick={() => navigate('/dashboard/feed')}
                className="px-4 py-3 text-[12px] font-medium text-[#52525B] hover:text-[#111111] transition"
              >
                Explore Live Changes →
              </button>
            </div>
          </div>
        </div>

        {/* Colorful Fanned Card Deck inspired by first Pinterest reference */}
        <div className="mt-12 flex items-end justify-center gap-2 sm:gap-4 translate-y-6">
          {[
            { slug: 'github', name: 'GitHub', sub: 'OpenAPI Spec', bg: '#18181B', fg: '#FFFFFF', rot: '-7deg', delay: '0.25s' },
            { slug: 'stripe', name: 'Stripe', sub: 'Payments', bg: '#4F46E5', fg: '#FFFFFF', rot: '-3deg', delay: '0.35s' },
            { slug: 'twilio', name: 'Twilio', sub: '90-Day Forecast', bg: '#F59E0B', fg: '#111111', rot: '0deg', delay: '0.45s' },
            { slug: 'openai', name: 'OpenAI', sub: 'Model Sunsets', bg: '#10B981', fg: '#FFFFFF', rot: '3.5deg', delay: '0.55s' },
            { slug: 'sendgrid', name: 'SendGrid', sub: 'Email Delivery', bg: '#E11D48', fg: '#FFFFFF', rot: '7deg', delay: '0.65s' },
          ].map((card) => (
            <button
              key={card.slug}
              onClick={() => navigate(`/dashboard/apis/${card.slug}`)}
              style={{
                backgroundColor: card.bg,
                color: card.fg,
                animationDelay: card.delay,
              }}
              className="animate-fan-card group w-32 sm:w-44 h-36 sm:h-40 rounded-t-2xl shadow-lg p-4 text-left flex flex-col justify-between transition-transform duration-300 hover:-translate-y-5 hover:z-20 shrink-0"
            >
              <div className="text-[10px] font-mono uppercase opacity-75">{card.sub}</div>
              <div>
                <div className="text-sm sm:text-base font-semibold">{card.name}</div>
                <div className="text-[11px] opacity-80 mt-0.5 group-hover:translate-x-1 transition-transform">Inspect →</div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 02 // SCROLL-DOWN ICON CASCADE FUNNEL */}
      <section className="relative max-w-[1320px] mx-auto px-6 md:px-10 py-20 border-b border-black/10 overflow-hidden">
        <div className="text-center max-w-xl mx-auto mb-10">
          <div className="text-[11px] font-mono uppercase tracking-widest text-gray-400">
            01 // UNIFIED SIGNAL CASCADE
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight mt-2">
            Every provider update, funneled into one radar.
          </h2>
          <p className="text-xs sm:text-sm text-[#52525B] mt-2">
            Scroll to watch API signals drop from scattered changelogs and endpoints into a single actionable feed.
          </p>
        </div>

        {/* Scroll-driven falling icons */}
        <div className="relative h-64 flex flex-col items-center justify-between">
          <div className="w-full flex items-center justify-around max-w-3xl mx-auto">
            {API_BRANDS.map((brand, idx) => {
              const centerOffset = (idx - (API_BRANDS.length - 1) / 2) * 58
              const translateX = -centerOffset * cascade * 0.72
              const translateY = cascade * (125 + (idx % 2) * 18)
              const rotate = (idx % 2 === 0 ? 1 : -1) * cascade * 18
              const scale = 1 - cascade * 0.25
              return (
                <button
                  key={brand.slug}
                  onClick={() => navigate(`/dashboard/apis/${brand.slug}`)}
                  title={brand.name}
                  style={{
                    color: brand.color,
                    transform: `translate3d(${translateX}px, ${translateY}px, 0) rotate(${rotate}deg) scale(${scale})`,
                  }}
                  className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-white border border-black/10 shadow-md flex items-center justify-center p-3 transition-shadow hover:shadow-xl cursor-pointer"
                >
                  {brand.svg}
                </button>
              )
            })}
          </div>

          {/* Target Collector Bar */}
          <div
            className="w-full max-w-md rounded-2xl bg-gradient-to-r from-[#111111] via-[#312E81] to-[#111111] text-white px-6 py-4 flex items-center justify-between shadow-xl transition-transform duration-300"
            style={{ transform: `scale(${0.94 + cascade * 0.08})` }}
          >
            <div className="flex items-center gap-3">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <div>
                <div className="text-xs font-semibold">ApiRadar Collector</div>
                <div className="text-[11px] text-zinc-400">Normalizing schemas, headers &amp; sunsets</div>
              </div>
            </div>
            <span className="text-xs font-mono text-emerald-400">{Math.round(cascade * 100)}%</span>
          </div>
        </div>
      </section>

      {/* Dual Kinetic API Brand Marquee */}
      <section className="marquee-wrap py-5 border-b border-black/10 overflow-hidden bg-[#FAFAFA] space-y-3">
        <div className="animate-marquee-left gap-4">
          {[...API_BRANDS, ...API_BRANDS, ...API_BRANDS].map((b, i) => (
            <button
              key={`r1-${i}`}
              onClick={() => navigate(`/dashboard/apis/${b.slug}`)}
              className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full bg-white border border-black/10 text-xs font-medium text-[#111111] hover:border-black hover:-translate-y-0.5 transition shrink-0 mx-1.5"
            >
              <span className="w-4 h-4" style={{ color: b.color }}>{b.svg}</span>
              <span>{b.name}</span>
            </button>
          ))}
        </div>
        <div className="animate-marquee-right gap-4">
          {[...API_BRANDS.slice().reverse(), ...API_BRANDS.slice().reverse(), ...API_BRANDS.slice().reverse()].map((b, i) => (
            <button
              key={`r2-${i}`}
              onClick={() => navigate(`/dashboard/apis/${b.slug}`)}
              className="inline-flex items-center gap-2.5 px-5 py-2 rounded-full bg-white border border-black/10 text-xs font-medium text-[#52525B] hover:text-[#111111] hover:border-black transition shrink-0 mx-1.5"
            >
              <span className="w-4 h-4" style={{ color: b.color }}>{b.svg}</span>
              <span>{b.name}</span>
              <span className="text-[10px] font-mono text-emerald-600">● LIVE</span>
            </button>
          ))}
        </div>
      </section>

      {/* 03 // INTERACTIVE LIVE PROBE SANDBOX RIGHT ON THE LANDING PAGE */}
      <section
        ref={registerReveal}
        className="reveal-block max-w-[1320px] mx-auto px-6 md:px-10 py-20 border-b border-black/10"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-4">
            <div className="text-[11px] font-mono uppercase tracking-widest text-gray-400">
              02 // TRY IT LIVE RIGHT NOW
            </div>
            <h2 className="text-3xl font-bold tracking-tight">Test any endpoint in one click.</h2>
            <p className="text-[13px] leading-relaxed text-[#52525B]">
              See what ApiRadar extracts immediately: HTTP status, response latency, rate-limit quota remaining, Sunset headers, and JSON schema fields.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              {[
                { label: 'GitHub Rate Limit', url: 'https://api.github.com/rate_limit' },
                { label: 'World Bank JSON', url: 'https://api.worldbank.org/v2/country/us?format=json' },
              ].map((preset) => (
                <button
                  key={preset.url}
                  onClick={() => {
                    setDemoUrl(preset.url)
                    runLiveDemo(preset.url)
                  }}
                  className="px-3 py-1.5 rounded-full bg-gray-100 hover:bg-gray-200 text-xs font-medium text-[#111111] transition"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 bg-[#FAFAFA] border border-black/10 rounded-3xl p-6 space-y-4 shadow-sm">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="url"
                value={demoUrl}
                onChange={(e) => setDemoUrl(e.target.value)}
                placeholder="https://api.github.com/rate_limit"
                className="flex-1 px-4 py-2.5 rounded-full bg-white border border-black/15 text-xs font-mono focus:outline-none focus:border-black"
              />
              <button
                onClick={() => runLiveDemo()}
                disabled={demoLoading}
                className="px-5 py-2.5 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-black transition shrink-0 disabled:opacity-50"
              >
                {demoLoading ? 'Probing...' : 'Run Live Probe →'}
              </button>
            </div>

            {demoResult ? (
              <div className="bg-white border border-black/10 rounded-2xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                    <CheckCircle2 className="w-3.5 h-3.5" /> {demoResult.status.toUpperCase()} · HTTP {demoResult.status_code}
                  </span>
                  <span className="text-xs font-mono text-gray-500">{demoResult.latency_ms}ms</span>
                </div>
                <p className="text-xs text-gray-700">{demoResult.diff_summary}</p>
                {demoResult.rate_limit_limit != null && demoResult.rate_limit_remaining != null && (
                  <div className="text-xs font-mono text-gray-600">
                    Quota: {demoResult.rate_limit_remaining} / {demoResult.rate_limit_limit} remaining
                  </div>
                )}
                {demoResult.schema_fingerprint && (
                  <div className="flex flex-wrap gap-1">
                    {Object.entries(demoResult.schema_fingerprint)
                      .slice(0, 8)
                      .map(([k, v]) => (
                        <span key={k} className="px-2 py-0.5 rounded bg-gray-100 text-[10px] font-mono text-gray-700">
                          {k}: {v}
                        </span>
                      ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs text-gray-400 font-mono py-4 text-center">
                Click "Run Live Probe →" to inspect live headers, quota, and JSON schema.
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 04 // HOW TO USE IT: Interactive 3-Step Guide */}
      <section
        ref={registerReveal}
        className="reveal-block max-w-[1320px] mx-auto px-6 md:px-10 py-20 border-b border-black/10"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-widest text-gray-400">03 // HOW TO USE</div>
            <h2 className="text-3xl font-bold tracking-tight mt-2">From zero to protected in three steps.</h2>
          </div>
          <button
            onClick={() => navigate('/dashboard/stack')}
            className="text-xs font-medium text-[#111111] hover:underline"
          >
            Go to Watchlist →
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {STEPS.map((step, idx) => {
            const Icon = step.icon
            const isActive = activeStep === idx
            const activeColors = [
              'bg-gradient-to-br from-[#635BFF] to-[#4338CA] text-white border-transparent',
              'bg-gradient-to-br from-[#10A37F] to-[#047857] text-white border-transparent',
              'bg-gradient-to-br from-[#F97316] to-[#E11D48] text-white border-transparent',
            ]
            return (
              <div
                key={step.num}
                onMouseEnter={() => setActiveStep(idx)}
                onClick={() => navigate('/dashboard/stack')}
                className={`cursor-pointer rounded-3xl p-6 border transition-all duration-300 ${
                  isActive
                    ? `${activeColors[idx % activeColors.length]} -translate-y-1.5 shadow-xl`
                    : 'bg-white text-[#111111] border-black/10 hover:border-black/30'
                }`}
              >
                <div className="flex items-center justify-between mb-6">
                  <span className={`text-xs font-mono ${isActive ? 'text-white/80' : 'text-gray-400'}`}>
                    {step.num}
                  </span>
                  <Icon className="w-5 h-5" />
                </div>
                <h3 className="text-base font-semibold">{step.title}</h3>
                <p className={`text-xs leading-relaxed mt-2 ${isActive ? 'text-white/90' : 'text-[#52525B]'}`}>
                  {step.desc}
                </p>
                <div className={`mt-5 text-[10px] font-mono uppercase tracking-wider ${isActive ? 'text-white/80' : 'text-gray-400'}`}>
                  {step.tag}
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* 05 // CONCEPT + 3D TILT CARD + EXPLODED ANATOMY */}
      <section
        ref={registerReveal}
        className="reveal-block max-w-[1320px] mx-auto px-6 md:px-10 pt-20 pb-12 border-b border-black/10"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 items-center">
          <div className="md:col-span-2 self-start">
            <BrandMark size={20} />
          </div>
          <div className="md:col-span-4 space-y-4 text-[13px] leading-relaxed text-[#52525B]">
            <p>
              Instead of digging through scattered changelogs, ApiRadar continuously watches your live endpoints, rate-limit headers, and OpenAPI specs.
            </p>
            <p>
              When a field disappears, an auth key starts failing, or a provider sets a Sunset header, you know months in advance.
            </p>
          </div>
          <div className="md:col-span-6 flex justify-center md:justify-end [perspective:900px]">
            <div
              onMouseMove={(e) => {
                const r = e.currentTarget.getBoundingClientRect()
                setCardTilt({
                  x: ((e.clientY - r.top) / r.height - 0.5) * -16,
                  y: ((e.clientX - r.left) / r.width - 0.5) * 16,
                })
              }}
              onMouseLeave={() => setCardTilt({ x: 0, y: 0 })}
              onClick={() => navigate('/dashboard/apis')}
              style={{ transform: `rotateX(${cardTilt.x}deg) rotateY(${cardTilt.y}deg)` }}
              className="cursor-pointer w-80 h-48 rounded-3xl bg-[#111111] text-white p-6 flex flex-col justify-between shadow-2xl transition-transform duration-200 ease-out"
            >
              <div className="flex items-center justify-between text-[11px] font-mono text-zinc-400">
                <span className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  LIVE ENDPOINT PROBE
                </span>
                <span className="text-emerald-400">200 OK</span>
              </div>
              <div>
                <div className="text-lg font-semibold">Schema &amp; Sunset Watch</div>
                <div className="text-xs text-zinc-400 mt-1">Explore all {totalApis} monitored providers →</div>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-12 overflow-hidden">
          <div className="text-[18vw] md:text-[15vw] lg:text-[185px] font-bold tracking-[-0.06em] leading-[0.82] text-[#111111] select-none">
            concept
          </div>
        </div>
      </section>

      {/* 06 // HOW WE BUILT IT + EXPLODED 3D ANATOMY */}
      <section
        ref={registerReveal}
        className="reveal-block max-w-[1320px] mx-auto px-6 md:px-10 py-20 border-b border-black/10 space-y-16"
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-12 items-center">
          <div className="md:col-span-5 space-y-5">
            <div className="text-[11px] font-mono uppercase tracking-widest text-gray-400">
              04 // HOW WE BUILT IT
            </div>
            <h2 className="text-3xl font-bold tracking-tight">Three synchronized intelligence layers.</h2>
            <p className="text-[13px] leading-relaxed text-[#52525B]">
              Every watched API is inspected across live endpoint &amp; key health, structural OpenAPI/JSON schema diffs, and 90-day deprecation forecasting.
            </p>
            <button
              onClick={() => navigate('/dashboard/forecast')}
              className="group relative overflow-hidden inline-flex items-center justify-between gap-8 px-6 py-3.5 border border-[#111111] text-[12px] font-medium text-[#111111] transition-colors duration-300 hover:text-white"
            >
              <span className="absolute inset-0 bg-[#111111] translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
              <span className="relative z-10">3-Mo Outlook</span>
              <ArrowRight className="relative z-10 w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1.5" />
            </button>
          </div>

          <div
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect()
              setTilt({
                x: ((e.clientY - r.top) / r.height - 0.5) * -12,
                y: ((e.clientX - r.left) / r.width - 0.5) * 14,
              })
            }}
            onMouseLeave={() => setTilt({ x: 0, y: 0 })}
            className="md:col-span-7 flex flex-col items-center justify-center py-6 [perspective:1000px]"
          >
            <div
              className="space-y-3 transition-transform duration-200 ease-out"
              style={{ transform: `rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
            >
              <div
                style={{ transform: `translateY(${-explodeGap * 0.65}px)` }}
                className="w-72 sm:w-96 rounded-2xl bg-gradient-to-r from-[#F97316] to-[#E11D48] text-white px-6 py-4 shadow-lg transition-transform duration-300 hover:scale-[1.04]"
              >
                <div className="text-[10px] font-mono uppercase opacity-80">Layer 01 // Probe</div>
                <div className="text-sm font-semibold mt-0.5">API Key, Status &amp; Rate-Limit Check</div>
              </div>
              <div className="w-72 sm:w-96 rounded-2xl bg-gradient-to-r from-[#635BFF] to-[#7C3AED] text-white px-6 py-4 shadow-lg transition-transform duration-300 hover:scale-[1.04]">
                <div className="text-[10px] font-mono uppercase opacity-80">Layer 02 // Diff Engine</div>
                <div className="text-sm font-semibold mt-0.5">JSON Schema &amp; OpenAPI Breaking Diffs</div>
              </div>
              <div
                style={{ transform: `translateY(${explodeGap * 0.65}px)` }}
                className="w-72 sm:w-96 rounded-2xl bg-gradient-to-r from-[#10B981] to-[#0D9488] text-white px-6 py-4 shadow-md transition-transform duration-300 hover:scale-[1.04]"
              >
                <div className="text-[10px] font-mono uppercase opacity-85">Layer 03 // Outlook</div>
                <div className="text-sm font-semibold mt-0.5">90-Day Sunset &amp; Deprecation Forecast</div>
              </div>
            </div>
          </div>
        </div>

        {/* Architecture Bento */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {ARCHITECTURE.map((item, idx) => {
            const Icon = item.icon
            const iconColors = [
              'bg-indigo-50 text-indigo-600',
              'bg-emerald-50 text-emerald-600',
              'bg-orange-50 text-orange-600',
              'bg-rose-50 text-rose-600',
              'bg-sky-50 text-sky-600',
              'bg-violet-50 text-violet-600',
            ]
            return (
              <div
                key={item.title}
                className="group bg-[#FAFAFA] hover:bg-white border border-black/10 rounded-2xl p-5 transition-all duration-300 hover:-translate-y-1 hover:shadow-md"
              >
                <div className="flex items-center gap-2.5 mb-2">
                  <span className={`p-2 rounded-xl ${iconColors[idx % iconColors.length]}`}>
                    <Icon className="w-4 h-4" />
                  </span>
                  <h3 className="text-sm font-semibold text-[#111111]">{item.title}</h3>
                </div>
                <p className="text-xs text-[#52525B] leading-relaxed">{item.detail}</p>
              </div>
            )
          })}
        </div>
      </section>

      {/* 07 // FINAL CTA: "watch. catch." + Clean Footer */}
      <section
        ref={registerReveal}
        className="reveal-block max-w-[1320px] mx-auto px-6 md:px-10 pt-16 pb-14 border-b border-black/10"
      >
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xl md:text-2xl font-medium text-[#111111]">
              Start watching your APIs in 30 seconds
            </p>
            <button
              onClick={() => navigate('/dashboard/stack')}
              className="group relative overflow-hidden mt-4 inline-flex items-center justify-between gap-8 px-6 py-3.5 border border-[#111111] text-[12px] font-medium text-[#111111] transition-colors duration-300 hover:text-white"
            >
              <span className="absolute inset-0 bg-[#111111] translate-y-full group-hover:translate-y-0 transition-transform duration-300 ease-out" />
              <span className="relative z-10">Open Watchlist</span>
              <ArrowRight className="relative z-10 w-3.5 h-3.5 transition-transform duration-300 group-hover:translate-x-1.5" />
            </button>
          </div>
          <div className="flex items-center gap-2 text-xs font-mono text-gray-400">
            <Code2 className="w-3.5 h-3.5" />
            NO SIGN-IN REQUIRED · GUEST &amp; ACCOUNT SYNC
          </div>
        </div>

        <div className="text-[14.5vw] md:text-[13vw] lg:text-[165px] font-bold tracking-[-0.06em] leading-[0.85] text-[#111111] select-none">
          watch. catch.
        </div>
      </section>

      {/* Clean Minimal Footer Banner */}
      <footer className="max-w-[1320px] mx-auto px-6 md:px-10 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6 text-xs text-[#52525B]">
        <div className="flex items-center gap-3">
          <BrandMark size={20} />
          <div>
            <div className="font-semibold text-[#111111]">
              ApiRadar — Built by Haripriya
            </div>
            <div className="text-[11px] text-gray-400 mt-0.5">
              Pre-emptive API breaking-change &amp; deprecation intelligence · © {new Date().getFullYear()}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <Link to="/dashboard/stack" className="hover:text-[#111111] transition">Watchlist</Link>
          <Link to="/dashboard/feed" className="hover:text-[#111111] transition">Changes</Link>
          <Link to="/dashboard/forecast" className="hover:text-[#111111] transition">3-Mo Outlook</Link>
          <Link to="/dashboard/apis" className="hover:text-[#111111] transition">APIs</Link>
          <a
            href="https://github.com/Haripriya24071/ApiRadar"
            target="_blank"
            rel="noreferrer"
            className="hover:text-[#111111] transition font-medium"
          >
            GitHub ↗
          </a>
          <a
            href="mailto:haripriya@apiradar.dev"
            className="px-3.5 py-1.5 rounded-full border border-black/15 text-[#111111] hover:border-black transition font-medium"
          >
            haripriya@apiradar.dev
          </a>
        </div>
      </footer>
    </div>
  )
}
