'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'
import { isNewYearActive, NY_END, readSnowEnabled, SNOW_EVENT, writeSnowEnabled } from '@/lib/newYear'

// Идёт ли новогоднее событие (для экранов). Первая отрисовка — только по дате (как на сервере), ручной переключатель
// ?ny=1 / ?ny=0 подхватывается сразу после неё, так что сервер и браузер не расходятся.
export function useNewYearActive(): boolean {
  const [on, setOn] = useState(() => Date.now() < NY_END)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the device's own override, read once after the first paint
    setOn(isNewYearActive())
    // Приложение открыто в момент окончания (15.01, 22:00 UTC): событие гаснет без перезагрузки. Дальше ~24 дней
    // таймер не ставится (предел setTimeout), до конца тогда хватит перезапуска приложения.
    const left = NY_END - Date.now()
    if (left <= 0 || left > 2_147_000_000) return
    const id = window.setTimeout(() => setOn(isNewYearActive()), left + 1000)
    return () => window.clearTimeout(id)
  }, [])
  return on
}

// Снег на карте: включён, пока игрок не выключил его в профиле (на этом устройстве). Карта и переключатель в профиле
// читают одно значение, так что выключенный в профиле снег пропадает с карты сразу.
const subscribeSnow = (cb: () => void) => {
  window.addEventListener(SNOW_EVENT, cb)
  window.addEventListener('storage', cb)
  return () => {
    window.removeEventListener(SNOW_EVENT, cb)
    window.removeEventListener('storage', cb)
  }
}

export function useSnowEnabled(): [boolean, (on: boolean) => void] {
  const on = useSyncExternalStore(subscribeSnow, readSnowEnabled, () => true)
  return [on, writeSnowEnabled]
}
