'use client'

import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/providers/AuthProvider'
import { useNewYearActive } from '@/lib/useNewYear'
import type { GiveawayState } from '@/lib/giveaway'

// Розыгрыш «Первый улов 2027» (supabase-drafts/ny-giveaway-2027/01_giveaway.sql). Пока миграции нет, функция
// отвечает ошибкой — тогда «билетов 0», чип живёт на одних часах. Кэш 5 минут; новый улов сбрасывает его
// (useConfirmCatch и очередь офлайн-уловов: ключ 'ny-giveaway').
type LooseRpc = (fn: string) => Promise<{ data: unknown; error: { message: string } | null }>

export function useGiveaway(enabled = true) {
  const { user } = useAuth()
  const nyOn = useNewYearActive()
  return useQuery({
    queryKey: ['ny-giveaway', user?.id ?? null],
    enabled: !!user && enabled && nyOn,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<GiveawayState | null> => {
      const supabase = createClient()
      const { data, error } = await (supabase.rpc.bind(supabase) as unknown as LooseRpc)('ny_giveaway_state')
      if (error || !data || typeof data !== 'object') return null
      const d = data as {
        eligible: boolean
        my_tickets: number
        participants: number
        total_tickets: number
        counts: number[] | null
        winners: { place: number; catch_id: number; photo_url: string; name: string | null; tickets: number; mine: boolean }[] | null
        am_i_winner: boolean
      }
      return {
        eligible: !!d.eligible,
        myTickets: d.my_tickets ?? 0,
        participants: d.participants ?? 0,
        totalTickets: d.total_tickets ?? 0,
        counts: d.counts ?? [],
        winners: (d.winners ?? []).map((w) => ({
          place: w.place,
          catchId: w.catch_id,
          photoUrl: w.photo_url,
          name: w.name ?? '',
          tickets: w.tickets ?? 0,
          mine: !!w.mine,
        })),
        amIWinner: !!d.am_i_winner,
      }
    },
  })
}
