'use client'

import { useState } from 'react'
import { createPortal } from 'react-dom'
import { useYearRecap } from '@/lib/supabase/queries/newYear'
import { useUiState } from '@/lib/uiState'
import { useHideAllStickers } from '@/components/app-shell/StickerStack'
import { hapticTap } from '@/lib/telegram/haptics'
import { tn } from '@/lib/i18n/runtime'
import { NY_END, YEAR_TOP_FROM } from '@/lib/newYear'

const UI_KEY = 'year_sticker_hidden'

// Стикер «Мой год в RANGE» на карте (05.12.2026): с 25 декабря (дата устройства) до конца Нового года (NY_END),
// в общей пачке стикеров первым — сверху стопки и слева в веере. Тап — экран события и сразу история «Мой год».
// Крестик (с подтверждением) и «Скрыть все» убирают его насовсем: итоги остаются в профиле, на плашке «Новый год в
// RANGE». Нет итогов (событие не выпущено для игрока) — нет и стикера. `year` — для страницы-обзора, без базы.
export function YearSticker({ onOpen, year: yearProp }: { onOpen: () => void; year?: number }) {
  const ui = useUiState()
  const [now] = useState(() => Date.now())
  const inWindow = yearProp !== undefined || (now >= YEAR_TOP_FROM && now < NY_END)
  const { data } = useYearRecap(inWindow && yearProp === undefined)
  const [hiddenHere, setHiddenHere] = useState(false)
  const [asking, setAsking] = useState(false)
  const hide = () => {
    setHiddenHere(true)
    if (yearProp === undefined) ui.set(UI_KEY, true)
  }
  useHideAllStickers(hide)
  const year = yearProp ?? data?.year
  if (!inWindow || !year || hiddenHere || (yearProp === undefined && (!ui.ready || ui.state?.[UI_KEY] === true))) return null

  return (
    <>
      <div className="year-sticker-wrap" data-sticker>
        <button
          type="button"
          className="year-sticker"
          onClick={() => {
            hapticTap()
            onOpen()
          }}
          aria-label={tn('ny.yearTitle')}
        >
          <span className="year-sticker-top">{tn('ny.yearStickerTop')}</span>
          <span className="year-sticker-num">{year}</span>
          <span className="year-sticker-sub">{tn('ny.yearStickerSub')}</span>
        </button>
        <button type="button" className="recap-sticker-close" aria-label={tn('ny.yearStickerHide')} onClick={() => setAsking(true)}>
          <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" aria-hidden>
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
      </div>
      {asking &&
        createPortal(
          <div className="modal-overlay" onClick={() => setAsking(false)}>
            <div className="modal-card" onClick={(e) => e.stopPropagation()}>
              <div className="modal-title">{tn('ny.yearStickerHideTitle')}</div>
              <div className="modal-body" style={{ margin: '6px 0 16px' }}>
                {tn('ny.yearStickerHideText')}
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <button
                  className="btn-primary"
                  onClick={() => {
                    setAsking(false)
                    hide()
                  }}
                >
                  {tn('ny.yearStickerHideOk')}
                </button>
                <button className="btn-secondary" onClick={() => setAsking(false)}>
                  {tn('stickers.cancel')}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
