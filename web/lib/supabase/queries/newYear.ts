'use client'

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/providers/AuthProvider'
import { ADVENT_REWARDS, type AdventReward } from '@/lib/newYear'
import { mapYearRecap, type RawYear, type YearRecap } from './newYearMap'

// Новый год (04.12.2026, supabase-drafts/new-year-2027/01_new_year.sql). Функции базы типизированы свободно: пока
// миграция не применена, их нет в сгенерированных типах, и каждый вызов отвечает «ничего нет» вместо ошибки.
type LooseRpc = (fn: string, args?: Record<string, unknown>) => Promise<{ data: unknown; error: { message: string } | null }>
const looseRpc = () => {
  const supabase = createClient()
  return supabase.rpc.bind(supabase) as unknown as LooseRpc
}

// ─── Адвент-календарь «До Нового года» (5–31 декабря) ───
export type AdventDayStatus = 'claimed' | 'missed' | 'today' | 'future'
export type AdventDay = { day: number; date: string; reward: AdventReward; status: AdventDayStatus; got?: string | null; amount?: number | null }
export type AdventState = { days: AdventDay[]; today: number | null; startDate: string }

export function useNyAdvent(enabled = true) {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['ny-advent', user?.id ?? null],
    enabled: !!user && enabled,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<AdventState | null> => {
      const { data, error } = await looseRpc()('get_ny_advent')
      if (error || !data || typeof data !== 'object') return null
      const d = data as { start_date: string; today: number | null; days: { day: number; date: string; claimed: boolean; got: string | null; amount?: number | null }[] }
      if (!d.start_date) return null
      return {
        startDate: d.start_date,
        today: d.today,
        days: d.days.map((x) => ({
          day: x.day,
          date: x.date,
          reward: ADVENT_REWARDS[x.day - 1] ?? { kind: 'coins', amount: 0 },
          got: x.got,
          amount: x.amount ?? null,
          status: x.claimed ? 'claimed' : d.today === null || x.day > d.today ? 'future' : x.day === d.today ? 'today' : 'missed',
        })),
      }
    },
  })
}

// Что пришло из дверцы: монеты, ключ, щит (или монеты вместо него при полном запасе), двойные монеты, скин.
export type AdventClaim = { day: number; kind: AdventReward['kind'] | 'shield_coins'; amount: number; itemId: string | null }

export function useClaimNyAdvent() {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  return useMutation({
    mutationFn: async (day: number): Promise<AdventClaim> => {
      const { data, error } = await looseRpc()('claim_ny_advent', { p_day: day })
      if (error) throw new Error(error.message)
      const d = data as { day: number; kind: AdventClaim['kind']; amount?: number; item_id?: string | null }
      return { day: d.day, kind: d.kind, amount: d.amount ?? 0, itemId: d.item_id ?? null }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['ny-advent', user?.id ?? null] })
      queryClient.invalidateQueries({ queryKey: ['profile', user?.id] })
      queryClient.invalidateQueries({ queryKey: ['my-inventory', user?.id ?? null] })
      queryClient.invalidateQueries({ queryKey: ['secret-box', user?.id ?? null] })
      queryClient.invalidateQueries({ queryKey: ['my-active-buffs'] })
      queryClient.invalidateQueries({ queryKey: ['my-coin-transactions', user?.id ?? null] })
    },
  })
}

// ─── «Мой год в RANGE» ───
// Тип и разбор итогов года — в newYearMap.ts (без 'use client': их читает и сервер, app/api/year-story).
export type { YearRecap } from './newYearMap'
export function useYearRecap(enabled = true) {
  const { user } = useAuth()
  return useQuery({
    queryKey: ['year-recap', user?.id ?? null],
    enabled: !!user && enabled,
    staleTime: 30 * 60_000,
    queryFn: async (): Promise<YearRecap | null> => {
      const { data, error } = await looseRpc()('get_my_year_recap', { p_year: 2026 })
      if (error || !data || typeof data !== 'object') return null
      return mapYearRecap(data as RawYear)
    },
  })
}
