'use client'

import { useState, type ReactNode } from 'react'
import { StickerStack, useHideAllStickers } from '@/components/app-shell/StickerStack'
import { SlotSymbol } from '@/components/app-shell/SlotSymbol'
import { YearSticker } from '@/components/app-shell/newyear/YearSticker'

type Id = 'recap' | 'slots' | 'year'
const ALL: Id[] = ['year', 'recap', 'slots']

function Close({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" className="recap-sticker-close" aria-label="Скрыть" onClick={onClick}>
      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden>
        <path d="M6 6l12 12M18 6L6 18" />
      </svg>
    </button>
  )
}

// Копии настоящих стикеров (те же классы), без данных: «Неделя в городе», «Слоты», «Где это?».
function Sticker({ id, onHide, onOpen, inStack }: { id: Id; onHide: () => void; onOpen: (id: Id) => void; inStack?: boolean }) {
  useHideAllStickers(() => {
    if (inStack) onHide()
  })
  if (id === 'recap')
    return (
      <div className="recap-sticker-wrap" data-sticker>
        <button type="button" className="recap-sticker" onClick={() => onOpen(id)}>
          <svg className="recap-sticker-spark" width="34" height="34" viewBox="0 0 24 24" fill="#FFE14D" aria-hidden>
            <path d="M12 2l2.2 6.6L21 11l-6.8 2.4L12 20l-2.2-6.6L3 11l6.8-2.4z" />
          </svg>
          <span className="recap-sticker-week">Неделя</span>
          <span className="recap-sticker-city">в Батуми</span>
          <span className="recap-sticker-dates">23.11–29.11</span>
        </button>
        <Close onClick={onHide} />
      </div>
    )
  if (id === 'slots')
    return (
      <div className="slots-sticker-wrap" data-sticker>
        <button type="button" className="slots-sticker" onClick={() => onOpen(id)}>
          <span className="slots-sticker-reels" aria-hidden>
            {(['katran', 'hook', 'hex'] as const).map((s) => (
              <span key={s} className="slots-sticker-reel">
                <SlotSymbol symbol={s} city="batumi" size={14} />
              </span>
            ))}
          </span>
          <span className="slots-sticker-title">Слоты</span>
          <span className="slots-sticker-count">2 вращения</span>
        </button>
        <Close onClick={onHide} />
      </div>
    )
  return <YearSticker year={2026} onOpen={() => onOpen(id)} />
}

function MapFrame({ title, about, children }: { title: string; about: string; children: ReactNode }) {
  return (
    <section style={{ marginBottom: 28 }}>
      <h2 style={{ fontSize: 17, fontWeight: 800, margin: '0 0 4px' }}>{title}</h2>
      <p style={{ fontSize: 13.5, color: 'var(--ink-soft)', margin: '0 0 12px', lineHeight: 1.45 }}>{about}</p>
      <div
        style={{
          position: 'relative',
          height: 330,
          borderRadius: 22,
          overflow: 'hidden',
          background: 'linear-gradient(180deg,#BFE3F2 0%,#A9D7EC 55%,#E8E2D2 56%,#EFEADF 100%)',
          border: '1px solid var(--line)',
        }}
      >
        <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 92, background: 'var(--surface)', borderRadius: '18px 18px 0 0', boxShadow: '0 -4px 14px rgba(0,0,0,.08)', padding: 14 }}>
          <div style={{ fontWeight: 800, fontSize: 14 }}>Карточка сектора</div>
          <div style={{ fontSize: 12.5, color: 'var(--ink-soft)', marginTop: 4 }}>стикеры стоят над ней</div>
        </div>
        <div className="map-sheet-extras" style={{ position: 'absolute', left: 0, right: 12, bottom: 104 }}>
          {children}
        </div>
      </div>
    </section>
  )
}

export function StickersPreview() {
  const [shown, setShown] = useState<Id[]>(ALL)
  const [old, setOld] = useState<Id[]>(ALL)
  const [opened, setOpened] = useState<string | null>(null)
  const names: Record<Id, string> = { recap: '«Неделя в городе»', slots: '«Слоты»', year: '«Мой год в RANGE»' }

  return (
    <div style={{ maxWidth: 420, margin: '0 auto', padding: '20px 16px 60px', minHeight: '100dvh', background: 'var(--bg)', overflowY: 'auto', position: 'fixed', inset: 0 }}>
      <h1 style={{ fontSize: 22, fontWeight: 900, margin: '0 0 6px' }}>Стикеры на карте</h1>
      <p style={{ fontSize: 13.5, color: 'var(--ink-soft)', margin: '0 0 20px', lineHeight: 1.45 }}>
        По важности: «Мой год в RANGE» (с 25 декабря до 15 января), «Неделя в городе» (итоги недели, до следующего понедельника), «Слоты» (пока есть вращение). Первый — сверху пачки и слева в веере. У новичков вместо «Слотов» — плашка «Первые шаги». Все одного размера.
      </p>

      <MapFrame title="Сейчас" about="Все видимые стикеры рядом, каждый под своим углом, у каждого крестик.">
        {old.map((id) => (
          <OldSticker key={id} id={id} onHide={() => setOld((s) => s.filter((x) => x !== id))} />
        ))}
      </MapFrame>

      <MapFrame title="Пачкой" about="Два и больше — стопка со счётчиком. Тап — раскрывается веером: тап по стикеру открывает его, крестик убирает один, «Скрыть все» — разом, «Свернуть» — обратно в стопку.">
        <StickerStack>
          {shown.map((id) => (
            <Sticker key={id} id={id} inStack onHide={() => setShown((s) => s.filter((x) => x !== id))} onOpen={(x) => setOpened(names[x])} />
          ))}
        </StickerStack>
      </MapFrame>

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        <button className="btn-secondary" onClick={() => setShown(ALL)}>
          Вернуть все
        </button>
        <button className="btn-secondary" onClick={() => setShown(['recap', 'slots'])}>
          Два стикера
        </button>
        <button className="btn-secondary" onClick={() => setShown(['slots'])}>
          Один
        </button>
        <button className="btn-secondary" onClick={() => setOld(ALL)}>
          Вернуть «Сейчас»
        </button>
      </div>
      {opened && (
        <div className="modal-overlay" onClick={() => setOpened(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">Открылся {opened}</div>
            <button className="btn-primary" onClick={() => setOpened(null)}>
              Понятно
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// «Как сейчас»: те же стикеры без стопки.
function OldSticker({ id, onHide }: { id: Id; onHide: () => void }) {
  return <Sticker id={id} onHide={onHide} onOpen={() => {}} />
}
