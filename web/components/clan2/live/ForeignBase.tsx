'use client'

import '@/app/clan2.css'
import { BaseView } from '@/components/clan2/BaseView'
import { hqBannerSvg } from '@/lib/clan2/live/hqMarker'
import { useQuery } from '@tanstack/react-query'
import { useOtherHqs, type OtherHq, type ServerBase } from '@/lib/clan2/live/otherHqs'
import { PROJECT_IDS } from '@/lib/clan2/rules'
import type { ProjectId, ProjectLevel } from '@/lib/clan2/types'
import type { CityId } from '@/lib/data/city'
import { hexCorners } from '@/lib/data/hexGrid'
import { createClient } from '@/lib/supabase/client'
import { resolveCrest } from '@/lib/data/clanCrests'
import { tn } from '@/lib/i18n/runtime'

// The base of a clan the player does not belong to, on that clan's screen (decided with the owner 09.11.2026): the HQ on
// its sector, the six plots with the levels that are really built, and «under siege» when it is. Nothing about the
// money (the treasury, the rate, the buff plan, who gave what) is ever shown here: the server's get_clan_bases does not
// give it. Only the server's real buildings count: the preview's made-up ones (no `projects`) are never shown as real,
// A clan of another city (whose HQ the map of this city does not have): since 17.12.2026 its base is read here, from
// get_clan_bases of that clan's city and the HQ sector's row (useAwayHq).

// The HQ of a clan the map has not got (another city): its city's bases and the HQ sector's centre and corners.
function useAwayHq(clanId: number, city: CityId, name: string, crest: unknown, skip: boolean): OtherHq | null {
  const { data } = useQuery({
    queryKey: ['clan2-away-hq', city, clanId],
    enabled: !skip,
    staleTime: 5 * 60_000,
    queryFn: async (): Promise<OtherHq | null> => {
      const supabase = createClient() as unknown as {
        rpc: (fn: string, args: Record<string, unknown>) => Promise<{ data: ServerBase[] | null; error: unknown }>
        from: (t: string) => { select: (c: string) => { eq: (k: string, v: string) => { maybeSingle: () => Promise<{ data: { lat: number; lng: number; corners: unknown } | null; error: unknown }> } } }
      }
      const b = await supabase.rpc('get_clan_bases', { p_city: city })
      if (b.error) throw b.error
      const row = (b.data ?? []).find((r) => Number(r.clan_id) === clanId)
      if (!row?.territory_id) return null
      const t = await supabase.from('territories').select('lat, lng, corners').eq('id', row.territory_id).maybeSingle()
      if (t.error) throw t.error
      if (!t.data) return null
      const c = (t.data.corners as [number, number][] | null) ?? hexCorners(t.data.lat, t.data.lng, city)
      const projects = Object.fromEntries(PROJECT_IDS.map((id) => [id, Math.min(3, Math.max(0, Number(row.projects?.[id] ?? 0))) as ProjectLevel])) as Record<ProjectId, ProjectLevel>
      return { clanId, name, crest, sectorId: row.territory_id, lat: t.data.lat, lng: t.data.lng, widthDeg: c.length >= 4 ? Math.abs(c[0][1] - c[3][1]) : 0.008, projects, siege: !!row.under_siege }
    },
  })
  return skip ? null : (data ?? null)
}

export function ForeignBase({ clanId, city, name, crest, level, members, capacity }: { clanId: number; city: CityId; name: string; crest: unknown; level: number; members: number; capacity: number }) {
  const fromMap = useOtherHqs().find((x) => x.clanId === clanId)
  const away = useAwayHq(clanId, city, name, crest, !!fromMap)
  const hq = fromMap ?? away
  if (!hq || !hq.projects) return null
  const color = resolveCrest(hq.crest).primary
  return (
    <div className={`c2-hq-card other${hq.siege ? ' siege' : ''}`} style={{ ['--hq' as string]: color }}>
      <div className="c2-hq-card-top">
        <span className="c2-hq-card-banner" dangerouslySetInnerHTML={{ __html: hqBannerSvg(hq.crest, 34, 50) }} />
        <div className="c2-hq-card-text">
          <b>{tn('clan2.other.title', { name: hq.name })}</b>
          <span className="c2-hq-card-name">{tn('clan2.other.meta', { level, n: members, cap: capacity })}</span>
        </div>
        {hq.siege && <span className="c2-hq-card-state">{tn('clan2.hq.siege')}</span>}
      </div>
      <div className="c2-hq-card-base">
        <BaseView crest={hq.crest} projects={hq.projects} geo={hq} />
      </div>
    </div>
  )
}
