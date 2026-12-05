'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/components/providers/AuthProvider'
import { useUiState } from '@/lib/uiState'
import { useYearRecap } from '@/lib/supabase/queries/newYear'
import { NY_END, YEAR_TOP_FROM } from '@/lib/newYear'

const STORAGE_KEY = (userId: string) => `fishzone:seenYearTop:${userId}`
const UI_KEY = 'year_top_seen'

// «Мой год в RANGE» всплывающим окном (05.12.2026, по образцу «Итогов недели», useWeekTopModal): один раз каждому
// игроку при первом входе с 25 декабря (дата устройства) до конца Нового года (NY_END). Флаг и в localStorage, и
// на аккаунте (uiState), чтобы не показать снова на другом устройстве. Итоги считает база (_ny_year_recap); пока
// Новый год не выпущен для всех, обычный игрок их не получает — и окна нет.
export function useYearTopModal() {
  const { user } = useAuth()
  const ui = useUiState()
  const [now] = useState(() => Date.now())
  const inWindow = now >= YEAR_TOP_FROM && now < NY_END
  const { data: year } = useYearRecap(inWindow)
  const [seenLocal, setSeenLocal] = useState(true)

  useEffect(() => {
    if (!user) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser storage, only available after mount
    setSeenLocal(localStorage.getItem(STORAGE_KEY(user.id)) === '1')
  }, [user?.id])

  const seen = seenLocal || ui.state?.[UI_KEY] === true
  const show = inWindow && !!user && ui.ready && !seen && !!year

  function dismiss() {
    if (!user) return
    localStorage.setItem(STORAGE_KEY(user.id), '1')
    setSeenLocal(true)
    ui.set(UI_KEY, true)
  }

  return { show, year: year ?? null, dismiss }
}
