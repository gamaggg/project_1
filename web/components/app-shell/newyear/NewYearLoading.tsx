'use client'

import { useEffect, useState, type CSSProperties } from 'react'
import { HexLoader } from '@/components/app-shell/HexLoader'
import { tn } from '@/lib/i18n/runtime'
import type { TKey } from '@/lib/i18n/core'

// Новогодний экран загрузки (04.12.2026): тот же белый экран с логотипом, но треугольники загрузчика горят
// гирляндой (красный, золото, зелёный, синий бегут по кругу), сверху идёт снег, под загрузчиком
// сменяются праздничные строки. Только CSS, без холста: экран виден секунду-две, телефону он ничего не стоит.

// Снежинки: позиция по горизонтали, размер, длительность падения и задержка — постоянные, чтобы сервер и браузер
// нарисовали одно и то же (без случайных чисел при отрисовке).
const FLAKES = Array.from({ length: 26 }, (_, i) => {
  const x = (i * 37 + 11) % 100
  const size = 3 + ((i * 7) % 5)
  const dur = 7 + ((i * 13) % 6)
  const delay = -((i * 1.7) % dur)
  const drift = ((i % 2 ? 1 : -1) * (8 + ((i * 5) % 14))) | 0
  return { x, size, dur, delay, drift }
})

// Строки по очереди: до полуночи 31-го — «С наступающим», после — «С Новым годом».
const BEFORE: TKey[] = ['ny.loadLine1', 'ny.loadLine2', 'ny.loadLine3', 'ny.loadLine4']
const AFTER: TKey[] = ['ny.loadLineAfter1', 'ny.loadLine2', 'ny.loadLine3', 'ny.loadLine4']
const NEW_YEAR_AT = Date.parse('2026-12-31T21:00:00Z')

export function NewYearSnowfall({ count = FLAKES.length, className }: { count?: number; className?: string }) {
  return (
    <div className={`ny-snowfall${className ? ` ${className}` : ''}`} aria-hidden>
      {FLAKES.slice(0, count).map((f, i) => (
        <i
          key={i}
          style={{ left: `${f.x}%`, width: f.size, height: f.size, animationDuration: `${f.dur}s`, animationDelay: `${f.delay}s`, '--drift': `${f.drift}px` } as CSSProperties}
        />
      ))}
    </div>
  )
}

export function NewYearLoading() {
  const [line, setLine] = useState(0)
  // Chosen once when the screen appears (it is on screen a second or two).
  const [lines] = useState(() => (Date.now() >= NEW_YEAR_AT ? AFTER : BEFORE))
  useEffect(() => {
    const id = window.setInterval(() => setLine((n) => (n + 1) % lines.length), 2200)
    return () => window.clearInterval(id)
  }, [lines.length])
  return (
    <div className="app-shell loading-shell ny-loading">
      <NewYearSnowfall />
      {/* eslint-disable-next-line @next/next/no-img-element -- static brand asset, same as the ordinary launch screen */}
      <img src="/brand/logo_2.svg" alt="RANGE" className="loading-shell-logo" />
      <HexLoader size={1.08} garland />
      <div className="ny-load-line" key={line} suppressHydrationWarning>
        {tn(lines[line])}
      </div>
    </div>
  )
}
