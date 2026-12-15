import type { Metadata, Viewport } from 'next'
import { Manrope, Noto_Sans_Georgian, Oswald, Unbounded } from 'next/font/google'
import Script from 'next/script'
import { Analytics } from '@vercel/analytics/next'
import { CITIES_RU_SUMMARY } from '@/lib/data/landing.ru'
import { SITE_URL } from '@/lib/site'
// Only what every page needs. The app's own styles and providers (sign-in,
// data, languages) are in app/(app)/layout.tsx, so the landing and the privacy
// policy load as plain pages.
import './base.css'

const manrope = Manrope({
  subsets: ['latin', 'cyrillic'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-manrope',
})

const oswald = Oswald({
  subsets: ['latin', 'cyrillic'],
  weight: '700',
  variable: '--font-display',
})

// The welcome screen's headline only — not preloaded on every page, fetched
// when that screen shows it.
const unbounded = Unbounded({
  subsets: ['latin', 'cyrillic'],
  weight: '900',
  variable: '--font-welcome',
  preload: false,
})

// Manrope, Oswald and Unbounded have no Georgian letters. This one comes right
// after them in every font stack, so the browser takes Georgian text from it
// glyph by glyph and Russian and English stay as they were. Not preloaded:
// the file is fetched only when a Georgian letter is on screen.
const notoGeorgian = Noto_Sans_Georgian({
  subsets: ['georgian'],
  weight: ['500', '600', '700', '800'],
  variable: '--font-georgian',
  preload: false,
})

const TITLE = 'RANGE — рыболовная игра-карта: лови рыбу и захватывай сектора'
const DESCRIPTION =
  `Каждый улов меняет карту. Фотографируй улов, захватывай сектора у воды, собирай кланы и награды. ${CITIES_RU_SUMMARY}. Бесплатно, в Telegram и в браузере.`

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  keywords: [
    'рыбалка',
    'рыболовная игра',
    'карта рыбалки',
    'прогноз клёва',
    'Батуми',
    'Москва',
    'Московская область',
    'МО',
    'Санкт-Петербург',
    'Сочи',
    'Адлер',
    'Казань',
    'Нижний Новгород',
    'Анапа',
    'Варна',
    'Бургас',
    'Киев',
    'Одесса',
    'Ереван',
    'Севан',
    'Тбилиси',
    'сектора',
    'RANGE',
    'береговая рыбалка',
    'Грузия',
  ],
  // Search consoles (the «HTML tag» method of Google Search Console and Yandex Webmaster).
  // The codes are public — they sit in the page source — so they live here; the Vercel
  // variables, when set, take over. Both consoles were set up for https://catchrange.com on 26.10.2026.
  verification: {
    google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION ?? 'Xvr_2BtgjJxoRe1AiSDNdgjM1US1nKoBbLzeJbNNOeM',
    yandex: process.env.NEXT_PUBLIC_YANDEX_VERIFICATION ?? '974e85f35a586811',
  },
  alternates: {
    canonical: SITE_URL,
  },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: SITE_URL,
    siteName: 'RANGE',
    locale: 'ru_RU',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: TITLE,
    description: DESCRIPTION,
  },
  // Short label shown under the icon on iOS when someone adds the site to
  // their Home Screen — otherwise iOS falls back to the full <title>, which
  // is too long to fit under the icon. Matches manifest.ts's short_name.
  appleWebApp: {
    // Without `capable`, Next.js never emits apple-mobile-web-app-capable —
    // an iOS "Add to Home Screen" then opens in ordinary Safari chrome
    // (address bar and all) instead of standalone, silently defeating the
    // whole point of the manifest below.
    capable: true,
    title: 'RANGE',
    statusBarStyle: 'black-translucent',
  },
}

// themeColor alone turned out not to be enough on real devices (Safari kept
// its status-bar/toolbar chrome its own default gray instead of picking up
// the page color). viewportFit:'cover' makes the page actually extend under
// the notch/home-indicator safe areas — combined with the safe-area padding
// on .screen/.bottomnav in globals.css, that guarantees the app's own
// background (not <body>'s #DCDAD3 desktop-letterbox gray, and not
// whatever default Safari would otherwise show) fills those strips.
//
// maximumScale:1 stops iOS (Safari and Telegram's in-app view) zooming the
// whole page in when a text field with a font under 16px gets focus — the
// clan chat, comments, clan editor and search fields all are, and the page
// stayed zoomed with its right edge cut off. Only the auth fields used to be
// bumped to 16px for this; one page-wide setting covers every field, present
// and future. The map zooms with its own gestures, unaffected.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  themeColor: '#FFFFFF',
  viewportFit: 'cover',
}

// The iPhone home-screen app: marked before the first paint, so the CSS that
// stretches it to the full screen (globals.css, .ios-standalone) applies from
// the start rather than after the app loads. navigator.standalone exists only
// on iOS.
const IOS_STANDALONE = `if(navigator.standalone===true)document.documentElement.classList.add('ios-standalone')`

// A t.me/<bot>?startapp=… link (lib/telegram/startParam.ts) opens the Mini App with
// ?tgWebAppStartParam=<base64url query> (and start_param inside #tgWebAppData). The query is
// put back into the address here, before Next.js starts: the router keeps the address it saw
// at start and restores it, so a later replaceState (readLaunchSearch) lost ?catch= and the rest.
// Same rules as decodeStartParam in lib/telegram/startParamCodec.ts.
const TG_START_PARAM = `try{var s=new URLSearchParams(location.search),own=false;s.forEach(function(v,k){if(k.indexOf('tgWebApp')!==0)own=true});var p=s.get('tgWebAppStartParam');if(!p){var d=new URLSearchParams(location.hash.slice(1)).get('tgWebAppData');if(d)p=new URLSearchParams(d).get('start_param')}if(p&&!own&&p.length<=512&&/^[A-Za-z0-9_-]+$/.test(p)){var b=p.replace(/-/g,'+').replace(/_/g,'/');b+='===='.slice(0,(4-b.length%4)%4);var r=atob(b),u=new Uint8Array(r.length);for(var i=0;i<r.length;i++)u[i]=r.charCodeAt(i);var q=new TextDecoder().decode(u);if(q&&/^[A-Za-z0-9_=&%.:+\\-]*$/.test(q))history.replaceState(history.state,'',location.pathname+'?'+q+location.hash)}}catch(e){}`

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <body
        className={`${manrope.variable} ${oswald.variable} ${unbounded.variable} ${notoGeorgian.variable}`}
        style={{ fontFamily: 'var(--font-manrope), var(--font-georgian), -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif' }}
      >
        <Script id="ios-standalone" strategy="beforeInteractive">
          {IOS_STANDALONE}
        </Script>
        <Script id="tg-start-param" strategy="beforeInteractive">
          {TG_START_PARAM}
        </Script>
        {/* beforeInteractive so window.Telegram.WebApp exists by the time
            AuthProvider's effect checks for it — harmless no-op outside Telegram. */}
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
        {children}
        <Analytics />
      </body>
    </html>
  )
}
