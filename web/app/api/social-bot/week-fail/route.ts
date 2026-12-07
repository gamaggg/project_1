import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { withErrorReport } from '@/lib/serverErrors'
import { runnerFailed } from '@/lib/weekPlan'

// The Mac runner (tools/social-runner/run.sh): Claude did not start the week pass at all (login on hold, limit, crash).
// ?code=hold|limit|error. The waiting request becomes 'failed:<fixed reason>': the bot tells the owner, the calendar shows it.
// Not signed (the runner has no secrets): only fixed reasons, and only a request that waits or runs (lib/weekPlan.ts runnerFailed).
async function handleGET(req: Request) {
  const code = new URL(req.url).searchParams.get('code') ?? ''
  const ok = await runnerFailed(createAdminClient(), code)
  return NextResponse.json({ ok }, { headers: { 'Cache-Control': 'no-store' } })
}

export const GET = withErrorReport('social-bot/week-fail', handleGET)
