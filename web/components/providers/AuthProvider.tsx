'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'
import type { User } from '@supabase/supabase-js'
import { createClient } from '@/lib/supabase/client'
import { ensureSession, flushSessionReport, setExpectedUser } from '@/lib/supabase/session'
import { reportsEnabled, setGuestRefusalHandler } from '@/lib/errorReporting'
import { trySignInWithTelegram, type TelegramSignInResult } from '@/lib/telegram/signIn'
import { forgetOfflineData, lastKnownUser, rememberUser } from '@/lib/offlineCache'
import { installCrashBeacon } from '@/lib/crashBeacon'
import { TelegramClaim } from '@/components/app-shell/TelegramClaim'

type AuthState = {
  user: User | null
  loading: boolean
  // The stored session has been read (onAuthStateChange's first event), so
  // `user` is already the real one — well before `loading` clears, which
  // also waits on getUser()'s round trip to the auth server. For queries
  // keyed on the user that shouldn't fire once for "nobody" first.
  sessionReady: boolean
  signOut: () => Promise<void>
  // Re-runs the Telegram handshake on demand — used by WelcomeStep's
  // "Продолжить" when someone signed out mid-session (see NameStep's
  // "Войти по почте" and ProfileScreen's sign-out) and comes back to a
  // still-open Mini App: initData is still valid, so this logs them straight
  // back into the same telegram_id-linked account rather than leaving them
  // stuck navigating the wizard with no session.
  signInWithTelegram: () => Promise<boolean>
  // Welcome's «Войти через Telegram»: signs in only an account this Telegram already
  // belongs to — never makes one — and says why when it did not.
  signInWithExistingTelegram: () => Promise<TelegramSignInResult>
}

const AuthContext = createContext<AuthState>({ user: null, loading: true, sessionReady: false, signOut: async () => {}, signInWithTelegram: async () => false, signInWithExistingTelegram: async () => 'failed' })

type TelegramSafeAreaInset = { top: number; bottom: number; left: number; right: number }

declare global {
  interface Window {
    Telegram?: {
      WebApp?: {
        initData: string
        // Unverified copy of initData's fields — only for harmless hints like
        // the interface language; anything that matters goes through the
        // signed initData on the server.
        initDataUnsafe?: { user?: { language_code?: string; is_premium?: boolean }; start_param?: string }
        ready: () => void
        expand: () => void
        requestFullscreen?: () => void
        exitFullscreen?: () => void
        // 'ios' | 'android' | 'android_x' | 'tdesktop' | 'macos' | 'weba' |
        // 'webk' | 'unigram' | 'unknown'
        platform?: string
        // Bot API 8.0+: Telegram's own geolocation, asked through the app itself rather
        // than the web view — works where navigator.geolocation is refused by the web view.
        LocationManager?: {
          isInited: boolean
          isLocationAvailable: boolean
          init: (cb?: () => void) => unknown
          getLocation: (cb: (data: { latitude: number; longitude: number } | null) => void) => unknown
        }
        // Bot API 7.10+: the strip Telegram draws below the page on iOS (by
        // the home indicator) — white unless the app colours it.
        setBottomBarColor?: (color: string) => void
        // Bot API 6.1+: colour of Telegram's header above the page.
        setHeaderColor?: (color: string) => void
        isFullscreen?: boolean
        isVersionAtLeast?: (version: string) => boolean
        safeAreaInset?: TelegramSafeAreaInset
        contentSafeAreaInset?: TelegramSafeAreaInset
        onEvent?: (type: string, cb: () => void) => void
        offEvent?: (type: string, cb: () => void) => void
        enableClosingConfirmation?: () => void
        disableVerticalSwipes?: () => void
        // Opens a t.me link in Telegram itself rather than a browser tab —
        // needed for the bot deep link that connects notifications, since a
        // browser would only bounce back into Telegram anyway.
        openTelegramLink?: (url: string) => void
        // Opens an outside link (a maps app, a website) in the system
        // browser — a plain window.open is swallowed inside the Mini App.
        openLink?: (url: string) => void
        // Bot API 6.1+: opens a payment (an invoice link from createInvoiceLink) over the app; the callback gets
        // 'paid' | 'cancelled' | 'failed' | 'pending'. Used for purchases for Telegram Stars (25.11.2026).
        openInvoice?: (url: string, cb?: (status: string) => void) => void
        BackButton?: {
          show: () => void
          hide: () => void
          onClick: (cb: () => void) => void
          offClick: (cb: () => void) => void
        }
        HapticFeedback?: {
          impactOccurred: (style: 'light' | 'medium' | 'heavy' | 'rigid' | 'soft') => void
          notificationOccurred: (type: 'error' | 'success' | 'warning') => void
          selectionChanged: () => void
        }
        // Bot API 8.0+ — prompts the OS's own "add to home screen" flow.
        // checkHomeScreenStatus's callback fires once with the current state;
        // 'unsupported' covers both an old client and a platform that can't
        // do this at all (desktop Telegram, most notably).
        addToHomeScreen?: () => void
        checkHomeScreenStatus?: (cb: (status: 'unsupported' | 'unknown' | 'added' | 'missed') => void) => void
        // Bot API 7.8+ — opens Telegram's story editor with a public image.
        // widget_link (a tappable link sticker) needs Telegram Premium.
        shareToStory?: (mediaUrl: string, params?: { text?: string; widget_link?: { url: string; name?: string } }) => void
        // Bot API 8.0+ — Telegram's own «save file» prompt for a public URL.
        downloadFile?: (params: { url: string; file_name: string }, callback?: (accepted: boolean) => void) => void
      }
    }
  }
}

// Telegram's own chrome (the header bar with the Close button, still shown
// even in fullscreen mode — see BotFather's "Launch Mode") floats on top of
// the page rather than reserving layout space, so our own back buttons need
// pushing down by however much it actually occupies. contentSafeAreaInset is
// specifically "how much of the top is covered by Telegram's UI, not the
// device's" (safeAreaInset alone is just the device notch, already covered
// by env(safe-area-inset-top)) — see globals.css's --tg-safe-area-top.
// Bot API 8.0+; both fields are undefined on older clients, hence the `?? 0`.
// What the page itself gets from env(safe-area-inset-top) (the notch / status bar): the iPhone WebView
// gives it, an Android WebView gives 0 — measured, since the CSS adds it on top of --tg-safe-area-top.
function envSafeAreaTop(): number {
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;top:0;left:0;visibility:hidden;pointer-events:none;padding-top:env(safe-area-inset-top)'
  document.body.appendChild(probe)
  const px = parseFloat(getComputedStyle(probe).paddingTop) || 0
  probe.remove()
  return px
}

function applyTelegramChrome() {
  const webApp = window.Telegram?.WebApp
  if (!webApp) return
  const content = webApp.contentSafeAreaInset?.top ?? null
  const device = webApp.safeAreaInset?.top ?? 0
  // Fullscreen: Telegram's «Закрыть» / «⋯» sit BELOW the device's own top inset, so the page has to clear
  // both (device + content, per Telegram's docs). The CSS already adds env(safe-area-inset-top), so only
  // what it lacks goes into the variable: on an iPhone that is just `content` (unchanged), on Android,
  // where env() is 0, the status bar too — without it the buttons covered the top of our panels.
  // Android only: the iPhone WebView's numbers already worked, so it keeps the plain `content` value.
  const isAndroid = webApp.platform === 'android' || webApp.platform === 'android_x'
  const top =
    isAndroid && webApp.isFullscreen === true && content !== null
      ? Math.max(content, device + content - envSafeAreaTop())
      : (content ?? device)
  const bottom = webApp.contentSafeAreaInset?.bottom ?? webApp.safeAreaInset?.bottom ?? 0
  document.documentElement.style.setProperty('--tg-safe-area-top', `${top}px`)
  document.documentElement.style.setProperty('--tg-safe-area-bottom', `${bottom}px`)
  // Telegram fullscreen: its own buttons float over the top band, and the screens
  // with a picture or a coloured banner at the top run up under it (globals/nav-glass .tg-band).
  document.documentElement.classList.toggle('tg-band', top > 0)
}

// Signed in to a real (email) account inside the Mini App: tie this Telegram
// to it (app/api/auth/telegram/link), so the next launch opens that account
// directly and the empty one the Mini App may once have made lets go.
// Fire-and-forget — the server decides whether a link is safe to make.
function linkTelegramToAccount(accessToken: string) {
  const initData = window.Telegram?.WebApp?.initData
  if (!initData) return
  fetch('/api/auth/telegram/link', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ initData }),
  }).catch(() => {})
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [loading, setLoading] = useState(true)
  const [sessionReady, setSessionReady] = useState(false)

  useEffect(() => {
    const supabase = createClient()
    const webApp = window.Telegram?.WebApp
    webApp?.ready()
    webApp?.expand()
    // Without this, a downward drag on content already scrolled to the top
    // (map, any list) is read by Telegram's own chrome as "swipe to
    // minimize/close" instead of reaching our page — this is what was
    // collapsing the app out of fullscreen on a top-of-map scroll-down.
    webApp?.disableVerticalSwipes?.()
    // Tried Telegram's own "changes may be lost" confirmation
    // (enableClosingConfirmation) on Close/swipe-down, but its text is fixed
    // by the client — not something the Web App API lets a Mini App
    // customize — and it fired on every close regardless of whether
    // anything was actually unsaved, which read as just plain annoying.
    // Reverted; see git log if revisiting this.
    // BotFather's "Launch Mode: Fullscreen" is only a default hint — some
    // clients honor it inconsistently (this is the likely cause if fullscreen
    // opens for one Telegram account/device but not another). Requesting it
    // directly from the app is the more reliable path. Guarded twice: the
    // SDK's own compatibility shim (loaded even on a plain, non-Telegram
    // page — see layout.tsx) reports itself as version 6.0 and *throws* an
    // uncaught error if requestFullscreen (Bot API 8.0+) is called anyway,
    // so isVersionAtLeast has to gate the call, not just optional-chaining;
    // the try/catch is a second net in case some other client version does
    // the same for a method this build doesn't yet know to gate.
    // Only on a phone: on Telegram Desktop / macOS / Web the same request
    // turns the whole window fullscreen, which nobody wants for a map app
    // (asked 16.10.2026) — there, a launch-mode fullscreen is also undone.
    try {
      if (webApp?.isVersionAtLeast?.('8.0')) {
        if (webApp.platform === 'ios' || webApp.platform === 'android' || webApp.platform === 'android_x') webApp.requestFullscreen?.()
        else if (webApp.isFullscreen) webApp.exitFullscreen?.()
      }
    } catch {}
    applyTelegramChrome()
    webApp?.onEvent?.('contentSafeAreaChanged', applyTelegramChrome)
    webApp?.onEvent?.('safeAreaChanged', applyTelegramChrome)
    webApp?.onEvent?.('fullscreenChanged', applyTelegramChrome)

    // Who is signed in, asked of the auth server. A player the phone already
    // knows (lib/offlineCache.ts) is not kept waiting for it: with no network,
    // or an answer that takes over 5 s (the auth library retries an expired
    // session for minutes), they are taken as signed in at once and the app
    // opens from what the phone kept; the real answer follows by itself.
    const kept = lastKnownUser<User>()
    const ask = supabase.auth.getUser()
    const answer = kept
      ? Promise.race([ask, new Promise<'later'>((resolve) => setTimeout(() => resolve('later'), navigator.onLine ? 5000 : 0))])
      : ask
    answer.then(async (res) => {
      if (res === 'later') {
        setUser(kept)
        setLoading(false)
        setSessionReady(true)
        return
      }
      const { data, error } = res
      if (!data.user && kept && (!navigator.onLine || error?.name === 'AuthRetryableFetchError')) {
        setUser(kept)
        setLoading(false)
        setSessionReady(true)
        return
      }
      if (!data.user && (await trySignInWithTelegram(supabase, false)) === 'ok') {
        const { data: refreshed } = await supabase.auth.getUser()
        setUser(refreshed.user)
      } else {
        setUser(data.user)
      }
      setLoading(false)
      setSessionReady(true)
    })

    let linkTried = false
    const { data: subscription } = supabase.auth.onAuthStateChange((event, session) => {
      // With no network a session that can't be refreshed is not a sign-out:
      // keep the player (an explicit SIGNED_OUT still ends it).
      // (A late, empty INITIAL_SESSION is the auth library giving up on an
      // expired session it could not refresh — getUser above decides that case.)
      if (!session && event !== 'SIGNED_OUT' && lastKnownUser<User>() && (!navigator.onLine || event === 'INITIAL_SESSION')) return
      setUser(session?.user ?? null)
      setSessionReady(true)
      if (session) rememberUser(session.user)
      else if (event === 'SIGNED_OUT') forgetOfflineData()
      if (
        !linkTried &&
        session &&
        (event === 'INITIAL_SESSION' || event === 'SIGNED_IN') &&
        !session.user.email?.endsWith('@telegram.catchrange.com')
      ) {
        linkTried = true
        linkTelegramToAccount(session.access_token)
      }
    })

    return () => {
      subscription.subscription.unsubscribe()
      webApp?.offEvent?.('contentSafeAreaChanged', applyTelegramChrome)
      webApp?.offEvent?.('safeAreaChanged', applyTelegramChrome)
      webApp?.offEvent?.('fullscreenChanged', applyTelegramChrome)
    }
  }, [])

  // Leaves a note on the phone while the app is in front, so a launch that finds
  // the last one ended without warning (the OS killed the page) can say where.
  const signedIn = !!user
  useEffect(() => {
    if (!signedIn || process.env.NODE_ENV !== 'production') return
    return installCrashBeacon((message) => {
      if (!reportsEnabled) return
      void createClient()
        .rpc('report_client_error', { p_context: 'webview_killed', p_message: message.slice(0, 500) })
        .then(
          () => {},
          () => {}
        )
    })
  }, [signedIn])

  // The session watch (lib/supabase/session.ts) knows who should be signed
  // in, and a guest refusal from any request sends it to check.
  useEffect(() => {
    setExpectedUser(user?.id ?? null)
    if (user) flushSessionReport()
  }, [user])
  useEffect(() => {
    setGuestRefusalHandler(() => void ensureSession())
    return () => setGuestRefusalHandler(null)
  }, [])

  async function signOut() {
    const supabase = createClient()
    await supabase.auth.signOut()
    forgetOfflineData()
    setUser(null)
  }

  // Welcome's «start» inside Telegram: signs in, making the account if this
  // Telegram has none yet.
  async function signInWithTelegram() {
    const supabase = createClient()
    const ok = (await trySignInWithTelegram(supabase, true)) === 'ok'
    if (ok) {
      const { data } = await supabase.auth.getUser()
      setUser(data.user)
    }
    return ok
  }

  async function signInWithExistingTelegram() {
    const supabase = createClient()
    const result = await trySignInWithTelegram(supabase, false)
    if (result === 'ok') {
      const { data } = await supabase.auth.getUser()
      setUser(data.user)
    }
    return result
  }

  return (
    <AuthContext.Provider value={{ user, loading, sessionReady, signOut, signInWithTelegram, signInWithExistingTelegram }}>
      {children}
      {/* «Купить в Telegram» from the website: the launch key signs in to that account (26.11.2026). */}
      <TelegramClaim />
    </AuthContext.Provider>
  )
}

export function useAuth() {
  return useContext(AuthContext)
}
