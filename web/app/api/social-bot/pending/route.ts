import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { withErrorReport } from '@/lib/serverErrors'

// A cheap question for the Mac (tools/social-runner): is there work for Claude? Only two numbers, no content:
//   posts: owner asked for a change in the bot (social_posts.status = 'changes') and nobody took it yet;
//   reels: videos from the owner waiting for editing (video_jobs.status new / changes);
//   week: 1 when the next week's posts are requested (social_requests 'week-request' = 'pending' or 'pending:<date>', see lib/weekPlan.ts).
// While both are 0 the Mac does not start Claude at all (no tokens spent). Plan: docs/10 Продукт/Продвижение в соцсетях.md
async function handleGET() {
  const admin = createAdminClient()
  const [posts, reels, week] = await Promise.all([
    admin.from('social_posts').select('id', { count: 'exact', head: true }).eq('status', 'changes').filter('captions->>_working', 'is', null),
    admin.from('video_jobs').select('id', { count: 'exact', head: true }).in('status', ['new', 'changes']),
    admin.from('social_requests').select('name', { count: 'exact', head: true }).eq('name', 'week-request').like('token', 'pending%'),
  ])
  return NextResponse.json({ posts: posts.count ?? 0, reels: reels.count ?? 0, week: week.count ?? 0 }, { headers: { 'Cache-Control': 'no-store' } })
}

export const GET = withErrorReport('social-bot/pending', handleGET)
