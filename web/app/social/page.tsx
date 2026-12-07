import type { Metadata } from 'next'
import Link from 'next/link'
import { loadCalendar, ownerAdmin } from '@/lib/socialAdmin'
import { requestState } from '@/lib/weekPlan'
import { SocialCalendar } from './SocialCalendar'
import './social.css'

export const metadata: Metadata = { title: 'Посты RANGE', robots: { index: false, follow: false } }

// The owner's calendar of social posts. Everyone else sees only «нет доступа».
export default async function SocialPage() {
  const { admin, reason } = await ownerAdmin()
  if (!admin) {
    return (
      <main className="sc-gate">
        <p className="sc-gate-title">{reason === 'signin' ? 'Войдите в RANGE' : 'Нет доступа'}</p>
        <p className="sc-gate-text">
          {reason === 'signin' ? 'Эта страница для владельца. Сначала войдите в игру в этом браузере, потом вернитесь сюда.' : 'Эта страница только для владельца.'}
        </p>
        {reason === 'signin' && (
          <Link className="sc-btn sc-btn-primary" href="/">
            Открыть RANGE
          </Link>
        )}
      </main>
    )
  }
  const [posts, request] = await Promise.all([loadCalendar(admin), requestState(admin)])
  return <SocialCalendar initial={posts} initialRequest={request} />
}
