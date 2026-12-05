'use client'

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { hapticTap } from '@/lib/telegram/haptics'
import { tn } from '@/lib/i18n/runtime'

// Стикеры на карте пачкой (05.12.2026, идея владельца): когда их на карте два и больше («Неделя в городе», «Слоты»,
// «Где это?»), они лежат стопкой со счётчиком, а не рядом под разными углами. Тап по стопке раскрывает её веером:
// каждый стикер открывается своим тапом и убирается своим крестиком, «Скрыть все» убирает разом (каждый — «в этот
// раз», как его же крестик, см. useHideAllStickers), «Свернуть» складывает обратно. Один стикер — как раньше.
// Сколько стикеров на самом деле видно, решают они сами (каждый может вернуть null), поэтому стопка считает свои
// дочерние элементы с data-sticker в DOM.
export const HIDE_ALL_STICKERS = 'range:stickers-hide-all'

export function useHideAllStickers(hide: () => void) {
  const ref = useRef(hide)
  useEffect(() => {
    ref.current = hide
  })
  useEffect(() => {
    const on = () => ref.current()
    window.addEventListener(HIDE_ALL_STICKERS, on)
    return () => window.removeEventListener(HIDE_ALL_STICKERS, on)
  }, [])
}

const GAP = 8

export function StickerStack({ children }: { children: ReactNode }) {
  const boxRef = useRef<HTMLDivElement>(null)
  const [count, setCount] = useState(0)
  const [open, setOpen] = useState(false)
  // «Скрыть все» сначала спрашивает, как и крестик у каждого стикера.
  const [asking, setAsking] = useState(false)
  // Где каждый стикер стоит в раскрытом веере (сдвиг вправо от левого края) и общая ширина веера.
  const [fan, setFan] = useState<{ xs: number[]; width: number } | null>(null)

  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return
    const recount = () => setCount(box.querySelectorAll(':scope > [data-sticker]').length)
    recount()
    const mo = new MutationObserver(recount)
    mo.observe(box, { childList: true })
    return () => mo.disconnect()
  }, [])

  const stacked = count >= 2
  // Стало меньше двух (убрали крестиком) — веер больше не нужен.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- folds the fan when the stack falls apart
    if (!stacked && open) setOpen(false)
  }, [stacked, open])

  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box || !open || !stacked) {
      setFan(null)
      return
    }
    const items = Array.from(box.querySelectorAll<HTMLElement>(':scope > [data-sticker]'))
    const xs: number[] = []
    let x = 0
    for (const el of items) {
      xs.push(x)
      x += el.offsetWidth + GAP
    }
    setFan({ xs, width: Math.max(0, x - GAP) })
  }, [open, stacked, count])

  useLayoutEffect(() => {
    const box = boxRef.current
    if (!box) return
    const items = Array.from(box.querySelectorAll<HTMLElement>(':scope > [data-sticker]'))
    const n = items.length
    items.forEach((el, i) => {
      el.style.setProperty('--fan-x', `${fan?.xs[i] ?? 0}px`)
      // Веер: края наклонены наружу, середина чуть выше.
      const t = n > 1 ? i / (n - 1) - 0.5 : 0
      el.style.setProperty('--fan-rot', `${(t * 14).toFixed(1)}deg`)
      el.style.setProperty('--fan-y', `${(-Math.cos(t * Math.PI) * 8 + 8).toFixed(1)}px`)
      // Порядок по важности (владелец): первый — сверху стопки и слева в веере («Мой год», «Неделя», «Слоты»).
      el.style.setProperty('--stack-d', String(i))
      el.style.zIndex = String(n - i)
    })
  }, [fan, count])

  return (
    <div
      ref={boxRef}
      className={`sticker-stack${stacked ? ' stacked' : ''}${stacked && open ? ' open' : ''}`}
      style={stacked && open && fan ? { width: fan.width } : undefined}
    >
      {children}
      {stacked && !open && (
        <>
          <button
            type="button"
            className="sticker-stack-tap"
            aria-label={tn('stickers.openStack', { count })}
            onClick={() => {
              hapticTap()
              setOpen(true)
            }}
          />
          <span className="sticker-stack-count" aria-hidden>
            {count}
          </span>
        </>
      )}
      {stacked && open && (
        <div className="sticker-stack-bar">
          <button
            type="button"
            className="sticker-stack-btn"
            onClick={() => {
              hapticTap()
              setAsking(true)
            }}
          >
            {tn('stickers.hideAll')}
          </button>
          <button
            type="button"
            className="sticker-stack-btn dark"
            onClick={() => {
              hapticTap()
              setOpen(false)
            }}
          >
            {tn('stickers.fold')}
          </button>
        </div>
      )}
      {asking &&
        createPortal(
          <div className="modal-overlay" onClick={() => setAsking(false)}>
            <div className="modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="modal-title">{tn('stickers.hideAllTitle')}</div>
              <div className="modal-body" style={{ margin: '6px 0 16px' }}>
                {tn('stickers.hideAllText')}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button
                  className="btn-primary"
                  onClick={() => {
                    window.dispatchEvent(new Event(HIDE_ALL_STICKERS))
                    setAsking(false)
                    setOpen(false)
                  }}
                >
                  {tn('stickers.hideAll')}
                </button>
                <button className="btn-secondary" onClick={() => setAsking(false)}>
                  {tn('stickers.cancel')}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  )
}
