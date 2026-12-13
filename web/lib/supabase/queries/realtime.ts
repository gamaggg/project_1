'use client'

import { useCallback, useEffect, useRef } from 'react'
import { useQueryClient, type QueryKey } from '@tanstack/react-query'
import { createClient } from '@/lib/supabase/client'
import { useAuth } from '@/components/providers/AuthProvider'
import { CITIES, type CityId } from '@/lib/data/city'
import { appInFront } from '@/lib/appFocus'

// How long after the first event of a burst the collected refetches fire.
// Measured from the first event, not reset by later ones, so a steady stream
// of catches still refreshes at least this often. Was 800 ms: every catch
// anywhere reloaded the sectors of everyone online within a second, the
// bulk of the database's view queries (13.11.2026). The player's own catch
// does not wait for it: its mutation invalidates at once.
const REALTIME_COALESCE_MS = 5000

// Fired on window for a clan notification to this player (kind clan_…): the
// clan screen (Clan2Live) reads the clan again at once instead of waiting for
// its next poll.
export const CLAN_NOTIFICATION_EVENT = 'range:clan-notification'

// What a broadcast from the database carries (supabase-drafts/realtime-broadcast-13-12): only which sectors / which kinds
// changed, never the rows themselves — a change just means "go refetch", as before.
type NotificationMsg = { kinds?: string[]; sectors?: string[] }

// Without this, territories/catches/activity only ever refresh from this
// tab's own mutations (the invalidateQueries calls below), a window refocus,
// or a reload — another user's capture never reaches an already-open tab on
// its own (see DECISIONS.md). The queries re-apply their own filtering/sorting/RLS as normal.
//
// 13.12.2026: broadcast from the database instead of Postgres Changes. Postgres Changes made the Realtime service ask the
// database "anything new?" about 1.4 times a second for as long as anyone was online (69 741 polls, 549 s of database time
// in 14 h for 22 catches and 25 sector changes). Now triggers send one short message per statement and Realtime streams it:
// - `city:<prefix>` (public): a sector or a catch of that city changed — only the city on screen is listened to, so another
//   city's catch reaches nobody here. Rejoined when the city changes.
// - `user:<uuid>` (private, RLS on realtime.messages lets only the player in): the player's notifications changed.
//
// Coalesced: one catch lands as a burst (the catch, its sector, notifications), so keys are collected and each is
// invalidated once per burst. While the app is away nothing is refetched: the keys are only marked stale and refetch
// when it is back in front (refetchOnWindowFocus).
export function useRealtimeSync(city: CityId) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const cityRef = useRef(city)
  useEffect(() => {
    cityRef.current = city
  }, [city])

  // Shared coalescing queue for both channels below.
  const queueRef = useRef<{ pending: Map<string, QueryKey>; timer: ReturnType<typeof setTimeout> | null }>({ pending: new Map(), timer: null })
  const schedule = useCallback(
    (...keys: QueryKey[]) => {
      const q = queueRef.current
      for (const key of keys) q.pending.set(JSON.stringify(key), key)
      if (q.timer) return
      q.timer = setTimeout(() => {
        q.timer = null
        const keysToRefetch = [...q.pending.values()]
        q.pending.clear()
        const refetchType = appInFront() ? 'active' : 'none'
        for (const queryKey of keysToRefetch) queryClient.invalidateQueries({ queryKey, refetchType })
      }, REALTIME_COALESCE_MS)
    },
    [queryClient]
  )
  useEffect(
    () => () => {
      const q = queueRef.current
      if (q.timer) clearTimeout(q.timer)
    },
    []
  )

  // The city on screen.
  const prefix = CITIES[city].idPrefix
  const userId = user?.id ?? null
  useEffect(() => {
    if (!userId) return
    const supabase = createClient()
    const channel = supabase
      .channel(`city:${prefix}`)
      .on('broadcast', { event: 'sector' }, () => schedule(['territories']))
      .on('broadcast', { event: 'catch' }, () => schedule(['territories'], ['catches']))
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId, prefix, schedule])

  // The player's own notifications: the feed, the unread badge, support; covers new_follower too.
  useEffect(() => {
    if (!userId) return
    const supabase = createClient()
    const elsewhere = (sector: string) => !sector.startsWith(CITIES[cityRef.current].idPrefix)
    const channel = supabase
      .channel(`user:${userId}`, { config: { private: true } })
      .on('broadcast', { event: 'notification' }, (msg) => {
        const p = (msg.payload ?? {}) as NotificationMsg
        schedule(['activity'], ['unread-notifications', userId], ['support'])
        // About one of the player's sectors in another city (taken from them, say).
        if ((p.sectors ?? []).some(elsewhere)) schedule(['territories'])
        if ((p.kinds ?? []).some((k) => typeof k === 'string' && k.startsWith('clan_'))) window.dispatchEvent(new Event(CLAN_NOTIFICATION_EVENT))
      })
      .subscribe()
    return () => {
      supabase.removeChannel(channel)
    }
  }, [userId, schedule])
}
