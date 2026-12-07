import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { readPost, type SocialPost } from '@/lib/socialBot'

// The owner's posts calendar (/social and /api/social-admin): only a signed-in super admin.
// The same decisions as the bot's buttons (webhook): accept, cancel, ask for a change (the Mac
// rewrites it, EDITS.md), move the time, accept a whole Batumi day.
// Plan: docs/10 Продукт/Продвижение в соцсетях.md

export type CalendarPost = {
  id: number
  platform: string
  at: string
  status: string
  body: string
  media: { type: 'photo' | 'video'; url: string } | null
  link: string | null
  feedback: string | null
}

export async function ownerAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { admin: null, reason: 'signin' as const }
  const admin = createAdminClient()
  const { data } = await admin.from('profiles').select('is_super_admin').eq('id', user.id).maybeSingle()
  if (!data?.is_super_admin) return { admin: null, reason: 'forbidden' as const }
  return { admin, reason: null }
}

type Admin = ReturnType<typeof createAdminClient>

export function toCalendar(p: SocialPost): CalendarPost {
  const platform = p.platforms[0] ?? ''
  const link = p.captions[`_${platform}_link`] || null
  return { id: p.id, platform, at: p.scheduled_at, status: p.status, body: p.body, media: p.media[0] ?? null, link, feedback: p.feedback }
}

// From 5 weeks back to 10 weeks ahead: enough for the month grid either side of today.
export async function loadCalendar(admin: Admin, now = new Date()): Promise<CalendarPost[]> {
  const from = new Date(now.getTime() - 35 * 86_400_000).toISOString()
  const to = new Date(now.getTime() + 70 * 86_400_000).toISOString()
  const { data } = await admin
    .from('social_posts')
    .select('id,platforms,kind,scheduled_at,status,body,captions,media,feedback,tg_message_id')
    .gte('scheduled_at', from)
    .lt('scheduled_at', to)
    .order('scheduled_at')
    .limit(2000)
  return (data ?? []).map((r) => toCalendar(readPost(r)))
}
