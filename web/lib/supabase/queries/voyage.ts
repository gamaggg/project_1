'use client'

import { useQuery } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/providers/AuthProvider'
import { useProfile } from '@/lib/supabase/queries/profile'
import type { CityId } from '@/lib/data/city'
import type { VoyageClan } from '@/lib/voyage/rules'

// «Кругосветка»: одна RPC (get_world_voyage) — все кланы мира с км, свой клан, конец месяца, итоги прошлого месяца.
export type WorldVoyage = {
  month: number // 0 — январь
  monthKey: string // «2026-12-01»
  daysLeft: number // до итогов (ночь после последнего воскресенья месяца)
  myClanId: number | null
  frameUntil: string | null // рамка «Кругосветка» своего клана действует до (ISO), иначе null
  clans: VoyageClan[]
  // Итоги прошлого месяца (для «Истории месяца»): свой клан и место, если клан был в Кругосветке.
  last: { monthKey: string; month: number; city: { city: CityId; km: number } | null; clans: VoyageMonthRow[] } | null
}
export type VoyageMonthRow = { clanId: number; worldPlace: number; group: string; groupPlace: number; km: number; trophies: number }

const monthOf = (iso: string) => Number(iso.slice(5, 7)) - 1

export function useWorldVoyage(enabled: boolean) {
  // Свой клан — клан города из профиля (как во всём приложении): сменил город — перечитываем.
  const { user } = useAuth()
  const city = useProfile(user?.id ?? null).data?.city ?? null
  return useQuery({
    queryKey: ['world-voyage', city],
    enabled,
    staleTime: 60_000,
    queryFn: async (): Promise<WorldVoyage> => {
      // Функции ещё нет в сгенерированных типах базы (появится с миграцией Кругосветки).
      const sb = createClient()
      const { data, error } = await (sb.rpc as unknown as (fn: string) => Promise<{ data: unknown; error: { message: string } | null }>).call(sb, 'get_world_voyage')
      if (error) throw error
      const r = (data ?? {}) as Record<string, unknown>
      const monthKey = String(r.month ?? new Date().toISOString().slice(0, 8) + '01')
      // Итоги подводятся в ночь после последнего воскресенья: считаем дни до полуночи после него.
      const ends = r.ends ? new Date(`${String(r.ends)}T00:00:00`) : null
      const daysLeft = ends ? Math.max(0, Math.ceil((ends.getTime() + 86_400_000 - Date.now()) / 86_400_000) - 1) : 0
      const last = r.last as Record<string, unknown> | null
      return {
        month: monthOf(monthKey),
        monthKey,
        daysLeft,
        myClanId: (r.my_clan_id as number | null) ?? null,
        frameUntil: (r.frame_until as string | null) ?? null,
        clans: ((r.clans as Record<string, unknown>[]) ?? []).map((c) => ({
          id: Number(c.id),
          name: String(c.name ?? ''),
          city: String(c.city) as CityId,
          crest: c.crest,
          frame: (c.frame as string | null) ?? null,
          trophies: Number(c.trophies ?? 0),
          members: Number(c.members ?? 0),
          totalKm: Number(c.total_km ?? 0),
          monthKm: Number(c.month_km ?? 0),
          monthLeague: (c.league as string | null) ?? undefined,
          groupId: (c.group as string | null) ?? undefined,
        })),
        last: last?.month
          ? {
              monthKey: String(last.month),
              month: monthOf(String(last.month)),
              city: last.city ? { city: String((last.city as Record<string, unknown>).city) as CityId, km: Number((last.city as Record<string, unknown>).km ?? 0) } : null,
              clans: ((last.clans as Record<string, unknown>[] | null) ?? []).map((v) => ({
                clanId: Number(v.clan_id),
                worldPlace: Number(v.world_place),
                group: String(v.grp ?? ''),
                groupPlace: Number(v.group_place),
                km: Number(v.km ?? 0),
                trophies: Number(v.trophies ?? 0),
              })),
            }
          : null,
      }
    },
  })
}
