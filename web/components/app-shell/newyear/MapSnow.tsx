'use client'

import { useEffect, useRef } from 'react'
import { observeScreenActiveReleasing } from '@/lib/observeScreenActive'

// Снег над картой (Новый год, 04.12.2026). Один холст 2D поверх карты, сквозь него всё нажимается
// (pointer-events: none). Бережём слабые телефоны: плотность 1× (без двойного разрешения — хлопья круглые и мягкие,
// резкость им не нужна), не больше 70 хлопьев, ~30 кадров в секунду; на другом экране холст стоит, через 10 с
// отдаёт память; при «уменьшении движения» не рисуется вовсе.

type Flake = { x: number; y: number; r: number; vy: number; sway: number; phase: number; a: number }

export function MapSnow() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return

    let w = 0
    let h = 0
    let flakes: Flake[] = []
    let frame = 0
    let running = false
    let active = true
    let last = 0
    let acc = 0

    function make(atTop: boolean): Flake {
      const r = 0.9 + Math.random() * 2.3
      return {
        x: Math.random() * w,
        y: atTop ? -r * 2 - Math.random() * 40 : Math.random() * h,
        r,
        // Крупные хлопья ближе к нам: падают быстрее и ярче.
        vy: 14 + r * 11 + Math.random() * 8,
        sway: 6 + Math.random() * 16,
        phase: Math.random() * Math.PI * 2,
        a: 0.45 + r * 0.17,
      }
    }

    function fit() {
      w = canvas!.clientWidth
      h = canvas!.clientHeight
      if (!w || !h) return
      canvas!.width = w
      canvas!.height = h
      const n = Math.min(70, Math.round((w * h) / 9000))
      flakes = Array.from({ length: n }, () => make(false))
    }

    function draw(t: number) {
      ctx!.clearRect(0, 0, w, h)
      for (const f of flakes) {
        const x = f.x + Math.sin(t * 0.8 + f.phase) * f.sway
        ctx!.globalAlpha = Math.min(1, f.a)
        ctx!.fillStyle = '#FFFFFF'
        ctx!.beginPath()
        ctx!.arc(x, f.y, f.r, 0, Math.PI * 2)
        ctx!.fill()
        // Тонкая серо-голубая кромка, чтобы хлопья читались и на светлой карте.
        ctx!.globalAlpha = Math.min(1, f.a) * 0.55
        ctx!.strokeStyle = '#8FA9C8'
        ctx!.lineWidth = 0.6
        ctx!.stroke()
      }
      ctx!.globalAlpha = 1
    }

    function tick(now: number) {
      if (!running) return
      frame = requestAnimationFrame(tick)
      const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
      last = now
      acc += dt
      // ~30 кадров в секунду: снег медленный, чаще незачем.
      if (acc < 1 / 30) return
      const step = acc
      acc = 0
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i]
        f.y += f.vy * step
        if (f.y - f.r > h) flakes[i] = make(true)
      }
      draw(now / 1000)
    }

    function start() {
      if (running || !active || document.hidden) return
      running = true
      last = 0
      frame = requestAnimationFrame(tick)
    }
    function stop() {
      running = false
      cancelAnimationFrame(frame)
    }

    const ro = new ResizeObserver(() => {
      fit()
      draw(performance.now() / 1000)
    })
    ro.observe(canvas)
    fit()
    const stopObserving = observeScreenActiveReleasing(
      canvas,
      (on) => {
        active = on
        if (on) start()
        else stop()
      },
      fit,
    )
    const onVisibility = () => (document.hidden ? stop() : start())
    document.addEventListener('visibilitychange', onVisibility)
    start()
    return () => {
      stop()
      ro.disconnect()
      stopObserving()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  return <canvas ref={ref} className="ny-map-snow" aria-hidden />
}

// Кнопка-снежинка в столбике кнопок карты: включает и выключает снег.
export function SnowToggleIcon({ on }: { on: boolean }) {
  return (
    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke={on ? '#2F7BEF' : '#9AA0AA'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 2v20M3.3 7l17.4 10M3.3 17L20.7 7" />
      <path d="M9.5 3.5L12 6l2.5-2.5M9.5 20.5L12 18l2.5 2.5M3.7 10.4l3.4-.9-.9-3.4M20.3 13.6l-3.4.9.9 3.4M6.2 17.9l.9-3.4-3.4-.9M17.8 6.1l-.9 3.4 3.4.9" />
      {!on && <path d="M4 4l16 16" stroke="#E2261C" strokeWidth="2.2" />}
    </svg>
  )
}
