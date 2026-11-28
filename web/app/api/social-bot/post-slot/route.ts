import { NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { withErrorReport } from '@/lib/serverErrors'
import { VIDEO_BUCKET } from '@/lib/videoJobs'
import { postByEditKey } from '@/lib/postRevision'

// The Mac that makes the owner's requested change asks here for a one-time address to upload a new picture of the post to the storage.
// The key is captions._edit_key of the post (set when the owner asked for the change). Plan: tools/social-edits/EDITS.md
async function handleGET(req: Request) {
  const url = new URL(req.url)
  const id = Number(url.searchParams.get('post'))
  const ext = url.searchParams.get('ext') === 'jpg' ? 'jpg' : 'png'
  const admin = createAdminClient()
  const p = await postByEditKey(admin, id, url.searchParams.get('t'))
  if (!p) return NextResponse.json({ error: 'forbidden' }, { status: 403 })
  const path = `img/post-${p.id}-${randomUUID()}.${ext}`
  const { data, error } = await admin.storage.from(VIDEO_BUCKET).createSignedUploadUrl(path)
  if (error || !data) return NextResponse.json({ error: error?.message ?? 'no slot' }, { status: 500 })
  return NextResponse.json({ path, url: data.signedUrl })
}

export const GET = withErrorReport('social-bot/post-slot', handleGET)
