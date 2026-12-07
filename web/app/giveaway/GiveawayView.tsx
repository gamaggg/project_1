import type { Metadata } from 'next'
import Link from 'next/link'
import { LANGS, typo, type Lang } from '@/lib/i18n/core'
import { nyRu } from '@/lib/i18n/ny.ru'
import { nyEn } from '@/lib/i18n/ny.en'
import { nyKa } from '@/lib/i18n/ny.ka'
import { SITE_URL } from '@/lib/site'
import '../privacy/privacy.css'
import '../new-year.css'

// Публичная страница правил розыгрыша «Первый улов 2027» (07.12.2026): /giveaway, /giveaway/en, /giveaway/ka.
// Открывается без входа и без игры (ссылка из соцсетей: catchrange.com/giveaway). Тексты — ny.{ru,en,ka}.ts
// (gp.* и ga.*), правила — из tools/social-week/GIVEAWAY-2027.md. Секретного слова нет (07.12.2026): победителей
// 8 января случайно выбирает программа.
// После 15 января страницу можно убрать вместе с остальным праздником.

const DICTS = { ru: nyRu, en: nyEn, ka: nyKa }
export const GIVEAWAY_PATHS: Record<Lang, string> = { ru: '/giveaway', en: '/giveaway/en', ka: '/giveaway/ka' }

export function giveawayMetadata(lang: Lang): Metadata {
  const t = DICTS[lang].gp
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: {
      canonical: `${SITE_URL}${GIVEAWAY_PATHS[lang]}`,
      languages: Object.fromEntries(LANGS.map((l) => [l.id, `${SITE_URL}${GIVEAWAY_PATHS[l.id]}`])),
    },
    openGraph: { title: t.metaTitle, description: t.metaDescription, url: `${SITE_URL}${GIVEAWAY_PATHS[lang]}` },
  }
}

const TicketSvg = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
    <path d="M2 7a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-2.5a2.5 2.5 0 0 0 0-5z" />
    <path d="M15 5.5v2M15 11v2M15 16.5v2" />
  </svg>
)

// Русский текст — с той же типографикой, что в приложении (предлог и тире не висят на краю строки).
function dressed<T extends Record<string, unknown>>(lang: Lang, dict: T): T {
  if (lang !== 'ru') return dict
  return Object.fromEntries(Object.entries(dict).map(([k, v]) => [k, typeof v === 'string' ? typo(v) : v])) as T
}

export function GiveawayView({ lang }: { lang: Lang }) {
  const t = dressed(lang, DICTS[lang].gp)
  const ga = dressed(lang, DICTS[lang].ga)
  return (
    <main className="privacy-page gp-page" lang={lang}>
      <div className="privacy-top">
        <Link className="privacy-back" href="/" prefetch={false}>
          ← RANGE
        </Link>
        <nav className="privacy-langs" aria-label="Language">
          {LANGS.map((l) =>
            l.id === lang ? (
              <span key={l.id} aria-current="page">
                {l.name}
              </span>
            ) : (
              <a key={l.id} href={GIVEAWAY_PATHS[l.id]} hrefLang={l.id}>
                {l.name}
              </a>
            ),
          )}
        </nav>
      </div>

      <header className="gp-hero">
        <div className="gp-hero-icon">
          <TicketSvg />
        </div>
        <div className="gp-kicker">{t.kicker}</div>
        <h1>{t.title}</h1>
        <p className="gp-lead">{t.lead}</p>
      </header>

      <h2>{t.prizesTitle}</h2>
      <div className="gp-prizes">
        <div className="gp-prize">{ga.prizeFrame}</div>
        <div className="gp-prize">{ga.prizeName}</div>
        <div className="gp-prize">{ga.prizeBg}</div>
        <div className="gp-prize coins">{ga.prizeCoins}</div>
      </div>
      <p className="gp-note">{t.prizesNote}</p>

      <h2>{t.datesTitle}</h2>
      <p>{t.dates}</p>

      <h2>{t.howTitle}</h2>
      <ol className="gp-how">
        <li>{t.how1}</li>
        <li>{t.how2}</li>
        <li>{t.how3}</li>
      </ol>

      <h2>{t.rulesTitle}</h2>
      <ol>
        {[t.rule1, t.rule2, t.rule3, t.rule4, t.rule5, t.rule6].map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ol>

      <h2>{t.pickTitle}</h2>
      <p>{t.pick}</p>

      <Link className="gp-open" href="/" prefetch={false}>
        {t.openApp}
      </Link>
    </main>
  )
}
