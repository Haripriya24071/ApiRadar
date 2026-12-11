import React, { useEffect, useRef } from 'react'

export const API_BRANDS = [
  {
    name: 'Stripe',
    slug: 'stripe',
    color: '#635BFF',
    svg: (
      <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor">
        <path d="M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.591-7.305z" />
      </svg>
    ),
  },
  {
    name: 'OpenAI',
    slug: 'openai',
    color: '#10A37F',
    svg: (
      <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor">
        <path d="M22.282 9.821a5.985 5.985 0 0 0-.516-4.91 6.046 6.046 0 0 0-6.51-2.9A6.065 6.065 0 0 0 4.981 4.18a5.985 5.985 0 0 0-3.998 2.9 6.046 6.046 0 0 0 .743 7.097 5.98 5.98 0 0 0 .51 4.911 6.051 6.051 0 0 0 6.515 2.9A5.985 5.985 0 0 0 13.26 24a6.056 6.056 0 0 0 5.772-4.206 5.99 5.99 0 0 0 3.997-2.9 6.056 6.056 0 0 0-.747-7.073zM13.26 22.43a4.476 4.476 0 0 1-2.876-1.04l.141-.081 4.779-2.758a.795.795 0 0 0 .392-.681v-6.737l2.02 1.168a.071.071 0 0 1 .038.052v5.583a4.504 4.504 0 0 1-4.494 4.494z" />
      </svg>
    ),
  },
  {
    name: 'GitHub',
    slug: 'github',
    color: '#18181B',
    svg: (
      <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor">
        <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
      </svg>
    ),
  },
  {
    name: 'Twilio',
    slug: 'twilio',
    color: '#F22F46',
    svg: (
      <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor">
        <path d="M12 0C5.38 0 0 5.38 0 12s5.38 12 12 12 12-5.38 12-12S18.62 0 12 0zm0 20.67c-4.78 0-8.67-3.89-8.67-8.67S7.22 3.33 12 3.33s8.67 3.89 8.67 8.67-3.89 8.67-8.67 8.67zm2.95-11.62a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2zm-5.9 0a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2zm5.9 5.9a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2zm-5.9 0a2.1 2.1 0 1 0 0 4.2 2.1 2.1 0 0 0 0-4.2z" />
      </svg>
    ),
  },
  {
    name: 'Supabase',
    slug: 'supabase',
    color: '#3ECF8E',
    svg: (
      <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor">
        <path d="M13.57 21.84c-.58.73-1.75.33-1.77-.6l-.2-9.6h8.26c1.5 0 2.34 1.72 1.4 2.89l-7.69 7.31zM10.43 2.16c.58-.73 1.75-.33 1.77.6l.2 9.6H4.14c-1.5 0-2.34-1.72-1.4-2.89l7.69-7.31z" />
      </svg>
    ),
  },
  {
    name: 'Gemini',
    slug: 'gemini',
    color: '#4285F4',
    svg: (
      <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor">
        <path d="M12 0C12 6.627 6.627 12 0 12c6.627 0 12 5.373 12 12 0-6.627 5.373-12 12-12-6.627 0-12-5.373-12-12z" />
      </svg>
    ),
  },
  {
    name: 'SendGrid',
    slug: 'sendgrid',
    color: '#1A82E2',
    svg: (
      <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor">
        <path d="M8 0h8v8H8V0zm8 8h8v8h-8V8zM0 16h8v8H0v-8zm8-8h8v8H8V8z" />
      </svg>
    ),
  },
  {
    name: 'Groq',
    slug: 'groq',
    color: '#F55036',
    svg: (
      <svg viewBox="0 0 24 24" className="w-full h-full" fill="currentColor">
        <path d="M12 2a10 10 0 1 0 10 10h-4a6 6 0 1 1-6-6V2z" />
      </svg>
    ),
  },
]

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  rot: number
  vrot: number
  scale: number
  life: number
  maxLife: number
  brandIdx: number
}

const POOL_SIZE = 28

export default function ApiBrandCursor() {
  const ringRef = useRef<HTMLDivElement>(null)
  const dotRef = useRef<HTMLDivElement>(null)
  const particleRefs = useRef<(HTMLDivElement | null)[]>([])
  const particlesRef = useRef<Particle[]>([])
  const targetRef = useRef({ x: -100, y: -100, prevX: -100, prevY: -100, active: false, hoveringInteractive: false })
  const ringPosRef = useRef({ x: -100, y: -100, scale: 1 })
  const brandCursorIdx = useRef(0)
  const lastSpawnRef = useRef({ x: -100, y: -100, time: 0 })

  useEffect(() => {
    particlesRef.current = Array.from({ length: POOL_SIZE }, (_, i) => ({
      x: -200,
      y: -200,
      vx: 0,
      vy: 0,
      rot: 0,
      vrot: 0,
      scale: 0,
      life: 0,
      maxLife: 1,
      brandIdx: i % API_BRANDS.length,
    }))

    const spawnParticle = (x: number, y: number, vx: number, vy: number) => {
      const slot = particlesRef.current.find((p) => p.life <= 0) || particlesRef.current[0]
      brandCursorIdx.current = (brandCursorIdx.current + 1) % API_BRANDS.length
      slot.x = x
      slot.y = y
      slot.vx = vx
      slot.vy = vy
      slot.rot = (Math.random() - 0.5) * 35
      slot.vrot = (Math.random() - 0.5) * 8
      slot.scale = 0.85 + Math.random() * 0.45
      slot.maxLife = 46 + Math.random() * 18
      slot.life = slot.maxLife
      slot.brandIdx = brandCursorIdx.current
    }

    const onMove = (e: MouseEvent) => {
      const t = targetRef.current
      const dx = e.clientX - (t.prevX < 0 ? e.clientX : t.prevX)
      const dy = e.clientY - (t.prevY < 0 ? e.clientY : t.prevY)
      t.prevX = e.clientX
      t.prevY = e.clientY
      t.x = e.clientX
      t.y = e.clientY
      t.active = true

      const targetEl = e.target as HTMLElement | null
      t.hoveringInteractive = Boolean(targetEl?.closest('button, a, [role="button"]'))

      const now = performance.now()
      const dist = Math.hypot(e.clientX - lastSpawnRef.current.x, e.clientY - lastSpawnRef.current.y)
      if (dist > 34 && now - lastSpawnRef.current.time > 38) {
        lastSpawnRef.current = { x: e.clientX, y: e.clientY, time: now }
        spawnParticle(
          e.clientX,
          e.clientY,
          dx * 0.16 + (Math.random() - 0.5) * 2.4,
          dy * 0.16 - 1.2 + (Math.random() - 0.5) * 2
        )
      }
    }

    const onClick = (e: MouseEvent) => {
      for (let i = 0; i < 8; i++) {
        const angle = (Math.PI * 2 * i) / 8 + Math.random() * 0.3
        const speed = 3.2 + Math.random() * 3.5
        spawnParticle(e.clientX, e.clientY, Math.cos(angle) * speed, Math.sin(angle) * speed - 1.5)
      }
    }

    let rafId = 0
    const tick = () => {
      const t = targetRef.current
      const r = ringPosRef.current
      r.x += (t.x - r.x) * 0.2
      r.y += (t.y - r.y) * 0.2
      const desiredScale = t.hoveringInteractive ? 1.75 : 1
      r.scale += (desiredScale - r.scale) * 0.18

      if (ringRef.current) {
        ringRef.current.style.opacity = t.active ? '1' : '0'
        ringRef.current.style.transform = `translate3d(${r.x}px, ${r.y}px, 0) translate(-50%, -50%) scale(${r.scale})`
      }
      if (dotRef.current) {
        dotRef.current.style.opacity = t.active ? '1' : '0'
        dotRef.current.style.transform = `translate3d(${t.x}px, ${t.y}px, 0) translate(-50%, -50%)`
      }

      for (let i = 0; i < POOL_SIZE; i++) {
        const p = particlesRef.current[i]
        const el = particleRefs.current[i]
        if (!el) continue
        if (p.life > 0) {
          p.x += p.vx
          p.y += p.vy
          p.vy += 0.09 // gentle gravity
          p.vx *= 0.96 // air drag
          p.rot += p.vrot
          p.life -= 1
          const progress = p.life / p.maxLife
          const s = p.scale * (0.4 + 0.6 * progress)
          el.style.opacity = String(Math.min(1, progress * 1.4))
          el.style.transform = `translate3d(${p.x}px, ${p.y}px, 0) translate(-50%, -50%) rotate(${p.rot}deg) scale(${s})`
        } else {
          el.style.opacity = '0'
        }
      }

      rafId = requestAnimationFrame(tick)
    }

    rafId = requestAnimationFrame(tick)
    window.addEventListener('mousemove', onMove, { passive: true })
    window.addEventListener('mousedown', onClick, { passive: true })
    return () => {
      cancelAnimationFrame(rafId)
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mousedown', onClick)
    }
  }, [])

  return (
    <div className="pointer-events-none fixed inset-0 z-50 hidden md:block overflow-hidden" aria-hidden="true">
      {/* Spring-lagged outer cursor ring */}
      <div
        ref={ringRef}
        className="fixed top-0 left-0 w-8 h-8 rounded-full border border-black/35 opacity-0 transition-colors"
      />
      {/* Crisp center dot */}
      <div
        ref={dotRef}
        className="fixed top-0 left-0 w-1.5 h-1.5 rounded-full bg-[#111111] opacity-0"
      />
      {/* 60fps physics pool of pure SVG API logos */}
      {Array.from({ length: POOL_SIZE }, (_, i) => {
        const brand = API_BRANDS[i % API_BRANDS.length]
        return (
          <div
            key={i}
            ref={(el) => {
              particleRefs.current[i] = el
            }}
            style={{ color: brand.color, opacity: 0 }}
            className="fixed top-0 left-0 w-11 h-11 will-change-transform drop-shadow-sm"
          >
            {brand.svg}
          </div>
        )
      })}
    </div>
  )
}
