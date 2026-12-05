'use client'

import { useState } from 'react'
import { CoinIcon } from '@/components/app-shell/CoinIcon'
import { useDailyRewardState, useTreasury } from '@/lib/supabase/queries'
import { useNyAdvent } from '@/lib/supabase/queries/newYear'
import { tn } from '@/lib/i18n/runtime'
import { RewardsModal } from '@/components/app-shell/RewardsModal'
import { useI18n } from '@/lib/i18n'
import { hapticTap } from '@/lib/telegram/haptics'

// Казна and the daily login reward in the map's top panel, collected in one
// place: the chip by the logo opens a sheet with both, each with its own
// «Забрать». Small on purpose — it shares the bar with the logo and the
// layer switch. A sector holder sees what the Казна has ready («12/30»);
// anyone else sees it only while today's reward is waiting («+35»). A dot
// on a holder's chip means the daily reward is waiting too.
//
// Новый год (10_daily_pause.sql): пока ежедневная награда на паузе (по 31 декабря), вместо «+35» здесь
// красная «Дверца», пока сегодняшняя дверца календаря не открыта; тап ведёт на экран события.
export function TreasuryChip({ enabled, onToast, onOpenNewYear }: { enabled: boolean; onToast: (msg: string) => void; onOpenNewYear?: () => void }) {
  const { t } = useI18n()
  const { data } = useTreasury(enabled)
  const { data: daily } = useDailyRewardState()
  const paused = !!daily?.paused
  const { data: advent } = useNyAdvent(paused)
  const [open, setOpen] = useState(false)

  const holds = enabled && !!data && data.sectors > 0
  const dailyReady = !!daily && !daily.claimedToday && !paused
  const doorReady = paused && !!onOpenNewYear && !!advent?.days.some((d) => d.status === 'today')
  const sheet = open && <RewardsModal treasury={holds ? data : null} onClose={() => setOpen(false)} onToast={onToast} />
  if (doorReady)
    return (
      <>
        <button
          type="button"
          data-tour="treasury"
          className="treasury-chip treasury-chip-ny tap-scale"
          onClick={() => {
            hapticTap()
            onOpenNewYear()
          }}
          aria-label={tn('ny.chipDoorAria')}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="3.5" y="8" width="17" height="4.5" rx="1.2" />
            <path d="M5 12.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-7.5M12 8v13" />
            <path d="M12 8C10.5 4.5 6.5 4 6.5 6.3 6.5 8 10 8 12 8zM12 8c1.5-3.5 5.5-4 5.5-1.7C17.5 8 14 8 12 8z" />
          </svg>
          <span className="treasury-chip-num">{tn('ny.chipDoor')}</span>
        </button>
        {sheet}
      </>
    )
  // Nothing to show on the bar — but a sheet opened from it stays up (the
  // reward just taken there is what made the chip go).
  if (!holds && !dailyReady) return <>{sheet}</>
  const ready = (holds && data.available > 0) || dailyReady
  const capReached = holds && data.collectedToday >= data.dailyCap

  return (
    <>
      <button
        type="button"
        data-tour="treasury"
        className={`treasury-chip tap-scale${ready ? ' ready' : ''}${capReached && !dailyReady ? ' done' : ''}`}
        onClick={() => {
          hapticTap()
          setOpen(true)
        }}
        aria-label={
          holds ? `${t('treasury.title')}: ${t('treasury.amount', { available: data.available, cap: data.dailyCap })}` : t('daily.title')
        }
      >
        <CoinIcon size={16} />
        {holds ? (
          <>
            <span className="treasury-chip-num">{data.available}</span>
            <span className="treasury-chip-cap">/{data.dailyCap}</span>
          </>
        ) : (
          <span className="treasury-chip-num">+{daily!.amounts[daily!.day - 1]}</span>
        )}
        {holds && dailyReady && <span className="treasury-chip-dot" aria-hidden />}
      </button>
      {sheet}
    </>
  )
}
