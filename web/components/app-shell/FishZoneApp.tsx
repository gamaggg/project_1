'use client'

import { VOYAGE_OPEN_FLAG } from '@/lib/voyage/text'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Clan2LiveLazy as Clan2Live } from '@/components/clan2/live/lazy'
import { useClan2Enabled } from '@/lib/clan2/live/flag'
import { useClan2Access } from '@/lib/clan2/live/access'
import { onMapRequest } from '@/lib/clan2/live/ui'
import { useAuth } from '@/components/providers/AuthProvider'
import {
  useTerritories,
  useConfirmCatch,
  useFirstSteps,
  useMyCatches,
  useSpecies,
  latestOwnCatchId,
  useProfile,
  useUpdateProfile,
  useRealtimeSync,
  useIsSuperAdmin,
  useCanAddCatchFromGallery,
  useCanReviewPanoramas,
  useCanViewLimits,
  useCanViewStats,
  useExtraSectors,
  extraSectorsKey,
  fetchSectorsById,
  useFindUserByPublicId,
  useUnreadNotificationCount,
  logChallengeEvent,
  useClan,
  useClanChatLive,
  useClanChatUnreadByClan,
  useMyClans,
  useClaimReferral,
  useSetSignupSource,
  useSubmitGeoGuess,
  reportClientError,
  useShopNew,
} from '@/lib/supabase/queries'
import { geoRefused, getCurrentCoords, nearestTerritory, queryGeolocationPermission } from '@/lib/geolocation'
import { showGeoHelp } from '@/lib/geoHelp'
import { GeoHelpModal } from '@/components/app-shell/GeoHelpModal'
import { uploadCatchPhoto } from '@/lib/supabase/storage'
import { ensureSession } from '@/lib/supabase/session'
import { useAdminActionsReadState } from '@/lib/activityRead'
import { useAchievementUnlock } from '@/lib/achievementUnlock'
import { APP_LINK_EVENT } from '@/components/app-shell/AppLinkText'
import { useWeekTopModal } from '@/lib/weekTopModal'
import { useYearTopModal } from '@/lib/yearTopModal'
import { InstallOffer } from '@/components/app-shell/InstallOffer'
import { SocialOffer } from '@/components/app-shell/SocialOffer'
import { PartnerEventOffer } from '@/components/app-shell/PartnerEventOffer'
import { useClanBattleCeremony } from '@/lib/clanBattleCeremony'
import { HotSectorsTour, useHotSectorsTour } from '@/components/app-shell/HotSectorsTour'
import { PartnerIntroTour, usePartnerIntroTour } from '@/components/app-shell/PartnerIntroTour'
import { AwayReplay } from '@/components/app-shell/AwayReplay'
import { markAwayReplaySeen, useAwayEvents } from '@/lib/supabase/queries/awayReplay'
import { pickAwayEvents, type AwayReplayData } from '@/lib/data/awayEvents'
import { useShopRewardsCount } from '@/lib/shopRewards'
import { hasVisibleTypedText, useAppUpdate } from '@/lib/appUpdate'
import { insideTelegram } from '@/lib/openExternal'
import { track } from '@/lib/analytics'
import { forgetRememberedSource, launchSource, peekRememberedSource, rememberSource } from '@/lib/signupSource'
import { useSheetSwipeToClose } from '@/lib/useSheetSwipeToClose'
import { addOfflineCatch } from '@/lib/offlineCatches'
import { useOfflineCatchQueue, useOnline } from '@/lib/useOfflineCatches'
import { useT } from '@/lib/i18n'
import { useQueryClient } from '@tanstack/react-query'
import { forgetRememberedRef, parseGuestShare, peekRememberedRef, refParam, rememberClanInvite, rememberRef, type ClanInvite } from '@/lib/guestShare'
import { readLaunchSearch, shareLink } from '@/lib/telegram/startParam'
import { GuestShareScreen } from '@/components/app-shell/GuestShareScreen'
import { formatCatchMeta, formatCooldown } from '@/lib/format'
import { DEFAULT_TERRITORY_COLOR, resolveTerritoryColor } from '@/lib/data/territoryColors'
import type { SectorMoment } from '@/components/app-shell/LeafletMap'
import { draftHexAt } from '@/lib/data/hexGrid'
import { CITIES, cityFirst, cityForSectorId, loadStoredCity, storeCity, type CityId } from '@/lib/data/city'
import { ShieldedSectorModal } from '@/components/app-shell/ShieldedSectorModal'
import { mostPopularSectorId } from '@/lib/data/sectorOrder'
import type { PendingCatch, Territory, TerritoryStatus } from '@/lib/data/types'
import { OnboardingFlow } from '@/components/app-shell/onboarding/OnboardingFlow'
import { useTelegramBackButton } from '@/lib/telegram/useTelegramBackButton'
import { hapticBuildUp, hapticSuccess, hapticTap } from '@/lib/telegram/haptics'
import { GeoMapOverlay } from '@/components/app-shell/GeoMapOverlay'
import { GEO_AREA_MAX_LAT, GEO_NEIGHBOUR_M, GEO_PAUSED, GEO_PAUSE_SEEN_KEY, type GeoResult } from '@/lib/geo'
import { useUiState } from '@/lib/uiState'
import { GeoPausedScreen } from '@/components/app-shell/screens/GeoPausedScreen'
import { BottomNav } from '@/components/app-shell/BottomNav'
import { HexLoader } from '@/components/app-shell/HexLoader'
import { NewYearLoading } from '@/components/app-shell/newyear/NewYearLoading'
import { isNewYearActive } from '@/lib/newYear'
import { SpotlightTours } from '@/components/app-shell/SpotlightTours'
import {
  ClanBattleCeremony,
  ForgotPasswordFlow,
  LinkEmailFlow,
  LastWeekScreen,
  ClanRaceScreen,
  ClanChatScreen,
  ClanEditorScreen,
  WeekTopModal,
  YearTopModal,
  UsersListScreen,
  PostAnnouncementModal,
  DeleteTerritoryModal,
  BulkDeleteTerritoriesModal,
  BulkAddTerritoriesModal,
  DeleteUserModal,
  ChangeUserIdModal,
  GrantCoinsModal,
  GrantSpinsModal,
  AchievementUnlockedModal,
  AdminReportsScreen,
  AdminActionsScreen,
  AdminAccessScreen,
  AdminPermissionsModal,
  AchievementsScreen,
  AchievementDetailScreen,
  ShopScreen,
  SlotsScreen,
  SecretBoxAppScreen,
  TopUpScreen,
  GeoScreen,
  SpeciesScreen,
  FaqScreen,
  PartnerStatsScreen,
  AdminGeoScreen,
  AdminStatsScreen,
  AdminLimitsScreen,
  AdminPartnersScreen,
  NewYearScreen,
  preloadLazyScreens,
} from '@/components/app-shell/lazyScreens'
import { CommentsSheet } from '@/components/app-shell/CommentsSheet'
import { MapScreen, type MapScreenHandle } from '@/components/app-shell/screens/MapScreen'
import { TerritoryScreen } from '@/components/app-shell/screens/TerritoryScreen'
import { TerritoriesListScreen, type Mode as RatingMode } from '@/components/app-shell/screens/TerritoriesListScreen'
import { BackButton } from '@/components/app-shell/BackButton'
import { ChallengesScreen } from '@/components/app-shell/screens/ChallengesScreen'
import { ClanListScreen } from '@/components/app-shell/screens/ClanListScreen'
import { ClanScreen } from '@/components/app-shell/screens/ClanScreen'
import { MyCatchesScreen } from '@/components/app-shell/screens/MyCatchesScreen'
import { CameraScreen } from '@/components/app-shell/screens/CameraScreen'
import { ConfirmScreen, type CatchFormData, type PhotoStatus } from '@/components/app-shell/screens/ConfirmScreen'
import { ActivityScreen } from '@/components/app-shell/screens/ActivityScreen'
import { ProfileScreen, EditProfileModal, ChangeColorModal } from '@/components/app-shell/screens/ProfileScreen'
import { CityScreen } from '@/components/app-shell/screens/CityScreen'
import { UserProfileScreen, AvatarPreviewModal } from '@/components/app-shell/screens/UserProfileScreen'
import { ReportPhotoModal } from '@/components/app-shell/screens/ReportPhotoModal'
import { DeleteCatchModal } from '@/components/app-shell/screens/DeleteCatchModal'
import { CatchPhotoScreen } from '@/components/app-shell/screens/CatchPhotoScreen'
import { PeopleListModal } from '@/components/app-shell/screens/PeopleListModal'
import type { ProfileSummary } from '@/lib/data/types'
import { AwardDetailModal } from '@/components/app-shell/AwardDetailModal'
import type { AwardGroup } from '@/components/app-shell/AwardsRing'
import type { Achievement } from '@/lib/data/achievements'
import { ACH_ICONS } from '@/components/app-shell/icons'
import { tn } from '@/lib/i18n'
import { LanguageSync } from '@/components/app-shell/LanguageSync'
import { MaintenanceModal } from '@/components/app-shell/MaintenanceModal'
import { MaintenanceScreen } from '@/components/app-shell/MaintenanceScreen'
import { useMaintenance } from '@/lib/supabase/queries/maintenance'

export type ScreenId =
  | 'screen-map'
  | 'screen-territory'
  | 'screen-territories'
  | 'screen-catches'
  | 'screen-catch-photo'
  | 'screen-users'
  | 'screen-camera'
  | 'screen-confirm'
  | 'screen-activity'
  | 'screen-profile'
  | 'screen-user-profile'
  | 'screen-admin-reports'
  | 'screen-admin-access'
  | 'screen-admin-log'
  | 'screen-admin-stats'
  | 'screen-admin-limits'
  | 'screen-admin-partners'
  | 'screen-partner-stats'
  | 'screen-faq'
  | 'screen-city'
  | 'screen-achievements'
  | 'screen-achievement-detail'
  | 'screen-species'
  | 'screen-last-week'
  | 'screen-shop'
  | 'screen-slots'
  | 'screen-secret-box'
  | 'screen-topup'
  | 'screen-geo'
  | 'screen-admin-geo'
  | 'screen-challenges'
  | 'screen-clans'
  | 'screen-clan'
  | 'screen-clan-editor'
  | 'screen-clan-race'
  | 'screen-clan-chat'
  | 'screen-newyear'

export type TabScreenId = 'screen-map' | 'screen-territories' | 'screen-activity' | 'screen-profile'
const NAV_SCREENS: ScreenId[] = ['screen-map', 'screen-territories', 'screen-activity', 'screen-profile']

// A real navigation stack, not a single "current screen" — so every back
// button returns to wherever you actually drilled in from (map, a list, a
// territory, someone else's profile, ...), including several levels deep.
// Territory/user-profile entries carry their own id so popping back through
// a chain that visited a *different* territory/profile in between restores
// the right one instead of whatever was opened last (see DECISIONS.md).
type StackEntry =
  | { screen: 'screen-map' }
  | { screen: 'screen-territory'; territoryId: string }
  | { screen: 'screen-territories'; initialFilter?: TerritoryStatus; initialMode?: RatingMode }
  | { screen: 'screen-catches'; userId?: string; territoryId?: string }
  | { screen: 'screen-catch-photo'; catchId: number }
  | { screen: 'screen-users' }
  | { screen: 'screen-camera' }
  | { screen: 'screen-confirm' }
  | { screen: 'screen-activity' }
  | { screen: 'screen-profile' }
  | { screen: 'screen-user-profile'; userId: string }
  | { screen: 'screen-admin-reports' }
  | { screen: 'screen-admin-access' }
  | { screen: 'screen-admin-log' }
  | { screen: 'screen-admin-stats' }
  | { screen: 'screen-admin-limits' }
  | { screen: 'screen-admin-partners' }
  | { screen: 'screen-partner-stats' }
  | { screen: 'screen-faq' }
  | { screen: 'screen-city' }
  | { screen: 'screen-achievements'; userId: string }
  | { screen: 'screen-achievement-detail'; userId: string; icon: Achievement['icon'] }
  | { screen: 'screen-species'; userId: string }
  | { screen: 'screen-last-week' }
  | { screen: 'screen-shop' }
  | { screen: 'screen-slots' }
  | { screen: 'screen-secret-box' }
  | { screen: 'screen-topup' }
  | { screen: 'screen-geo' }
  | { screen: 'screen-admin-geo' }
  | { screen: 'screen-challenges' }
  | { screen: 'screen-clans' }
  | { screen: 'screen-clan'; clanId: number }
  | { screen: 'screen-clan-editor'; mode: 'create' | 'edit'; clanId: number | null }
  | { screen: 'screen-clan-race' }
  | { screen: 'screen-clan-chat'; clanId: number }
  | { screen: 'screen-newyear'; openYear?: boolean }

export function FishZoneApp() {
  const { user, loading: authLoading, signOut } = useAuth()
  // Новинки магазина (24.11.2026): the first app visit after an update starts each item's 7 days of «NEW».
  useShopNew()
  const tr = useT()
  const queryClient = useQueryClient()
  const { data: speciesList = [] } = useSpecies()
  const { data: myProfile, isLoading: myProfileLoading } = useProfile(user?.id ?? null)
  // «Первые шаги»: a newcomer gets the newcomer tours and the checklist;
  // undefined while loading, null when the server doesn't have it yet.
  const { data: firstSteps } = useFirstSteps()
  const isSuperAdmin = useIsSuperAdmin()
  // «Идут технические работы» (lib/supabase/queries/maintenance.ts): everybody but the super admin sees the
  // maintenance screen. adminEntry: «Вход для администратора» pressed — the sign-in is let through.
  const { data: maintenance, refetch: refetchMaintenance, isFetching: maintenanceChecking } = useMaintenance()
  const [adminEntry, setAdminEntry] = useState(false)
  const canAddCatchFromGallery = useCanAddCatchFromGallery()
  const canReviewPanoramas = useCanReviewPanoramas()
  const canViewStats = useCanViewStats()
  const canViewLimits = useCanViewLimits()
  const confirmCatchMutation = useConfirmCatch()
  const findUserByPublicId = useFindUserByPublicId()
  const mapHandleRef = useRef<MapScreenHandle>(null)
  const { data: unreadCount = 0 } = useUnreadNotificationCount()
  const { unreadCount: adminLogUnreadCount, markAllRead: markAdminLogRead } = useAdminActionsReadState()
  // Which city's sectors the map/territories tab/rating currently show — the
  // signed-in user's own `profiles.city` (see lib/data/city) once it loads.
  // Starts on Batumi and syncs from localStorage right after mount so
  // server-rendered and first-client-render markup still agree and there's
  // no flicker while the profile fetch is in flight; the profile value (once
  // loaded) then wins, since it's the real cross-device source of truth.
  // Declared before useAchievementUnlock below since that hook's achievement
  // computation is itself city-aware (see lib/data/achievements).
  const [city, setCity] = useState<CityId>('batumi')
  // The stored city is read right after mount; the sectors are fetched for it (and only it:
  // useTerritories), so nothing is asked of the database before that.
  const [cityReady, setCityReady] = useState(false)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads browser storage, only available after mount
    setCity(loadStoredCity())
    setCityReady(true)
  }, [])
  const { data: cityTerritoryRows = [], isLoading: territoriesFetching, isSuccess: territoriesReady } = useTerritories(cityReady ? city : null)
  // Sectors of other cities opened from an activity entry, a catch or a profile (the list above only has
  // the player's city and their own sectors elsewhere): fetched by id when first opened, kept for the session.
  const [extraSectorIds, setExtraSectorIds] = useState<string[]>([])
  const { data: extraSectors } = useExtraSectors(extraSectorIds)
  const territories = useMemo(() => {
    if (!extraSectors?.length) return cityTerritoryRows
    const have = new Set(cityTerritoryRows.map((t) => t.id))
    return [...cityTerritoryRows, ...extraSectors.filter((t) => !have.has(t.id))]
  }, [cityTerritoryRows, extraSectors])
  const territoriesLoading = territoriesFetching || !cityReady
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the profile city (a fetched value) overrides the stored one
    if (myProfile?.city) setCity(myProfile.city)
  }, [myProfile?.city])
  const updateProfile = useUpdateProfile()
  // Already loaded at launch by useAchievementUnlock (same query) — «no
  // catches yet» costs nothing extra.
  const { data: myCatchesForNewbie, isSuccess: myCatchesReady } = useMyCatches()
  const isNewbie = myCatchesReady && (myCatchesForNewbie?.length ?? 0) === 0
  const { current: unlockedAchievement, dismiss: dismissUnlockedAchievement } = useAchievementUnlock(territories, territoriesReady, city)
  const { show: showWeekTop, entry: weekTopEntry, leader: weekTopLeader, dismiss: dismissWeekTop } = useWeekTopModal(city)
  const yearTop = useYearTopModal()
  const clanCeremony = useClanBattleCeremony(city, myProfile?.clanId ?? null)
  // The clan update: for whom the server lets in (the super admin and the pilot clans during the hidden launch, then
  // everyone), or a developer's browser; the player's real clan, read, and a layer on top of the app.
  useClan2Access(myProfile)
  const clan2On = useClan2Enabled()
  const { data: myClanDetail } = useClan(clan2On ? (myProfile?.clanId ?? null) : null)
  useEffect(() => {
    if (!clan2On) return
    return onMapRequest((r) => {
      navClick('screen-map')
      if (r.sectorId) requestAnimationFrame(() => mapHandleRef.current?.showTerritory(r.sectorId!))
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clan2On])
  const hotTour = useHotSectorsTour(territories, city)
  // A new partner point in this city: the map flies to its pin once (PartnerIntroTour).
  const partnerTour = usePartnerIntroTour(city)
  // «Пока тебя не было»: picked once, when the city's sectors are in, and kept
  // until the replay closes (the sectors change under it as it plays).
  const awayRows = useAwayEvents(!!myProfile?.onboardingCompleted && territoriesReady)
  const [away, setAway] = useState<AwayReplayData | null | undefined>(undefined)
  // Settled during render (React's derived-state pattern), once: a failed fetch
  // is no news, and the tours below wait for this to be settled.
  if (away === undefined && (awayRows.isError || (awayRows.data && territoriesReady && myProfile))) {
    setAway(awayRows.data && myProfile ? pickAwayEvents(awayRows.data.rows, territories, myProfile.territoryColor ?? DEFAULT_TERRITORY_COLOR) : null)
  }
  useRealtimeSync(city)
  // One «app_open» per launch, signed in or not (the funnel starts before
  // an account exists).
  useEffect(() => {
    track('app_open', { tg: insideTelegram() })
  }, [])
  // Your clans' chats (this city's and the other cities'), live for the whole
  // session — keeps the unread badges on the clan and profile cards (and an
  // open chat) current. The profile tab's badge counts all of them, so a
  // message in another city's clan shows without switching city.
  const { data: myClans = [] } = useMyClans(myProfile ? (user?.id ?? null) : null)
  const myClanIds = [...new Set([...(myProfile?.clanId ? [myProfile.clanId] : []), ...myClans.map((c) => c.clanId)])]
  useClanChatLive(myClanIds)
  const clanUnreadByClan = useClanChatUnreadByClan(myClanIds)
  const clanChatUnreadTotal = myClanIds.reduce((sum, id) => sum + (clanUnreadByClan[id] ?? 0), 0)
  const shopRewards = useShopRewardsCount()

  // Rare screens live in their own chunks (see lazyScreens) — fetched once
  // the map's data is in and the page is idle, so opening one later is as
  // instant as before without competing with startup.
  const hasAdminTools = isSuperAdmin || !!myProfile?.isAdmin
  const signedIn = !!myProfile
  useEffect(() => {
    if (!signedIn || !territoriesReady) return
    const run = () => void preloadLazyScreens(hasAdminTools)
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(run, { timeout: 5000 })
      return () => window.cancelIdleCallback(id)
    }
    const id = setTimeout(run, 3000)
    return () => clearTimeout(id)
  }, [signedIn, territoriesReady, hasAdminTools])

  // One delegated listener for the whole app instead of wiring a haptic tap
  // into every individual button. Deliberately broader than just
  // `.tap-scale`: an audit found that class only actually landed on a small
  // minority of real tap targets (icon buttons, mostly) — the bulk of the
  // app's interactive surface (every .btn-primary/.btn-secondary, list rows,
  // filter chips, stat tiles, etc.) already reads as "tappable" visually via
  // its own :active rule but was never given the literal tap-scale class, so
  // it went silent here. Rather than hand-editing that class onto 100+ call
  // sites, this lists every such established interactive-component class
  // directly — one place to keep in sync instead of many. Elements with no
  // shared class at all (a handful of bare list rows) got `tap-scale` added
  // directly at the call site instead; Leaflet's Canvas-rendered map sectors
  // aren't real DOM clicks at all and are haptic'd explicitly in
  // LeafletMap.tsx's own click handler, not through this listener.
  useEffect(() => {
    const TAPPABLE_SELECTOR = [
      '.tap-scale',
      '.btn-primary',
      '.btn-secondary',
      '.btn-danger',
      '.section-link',
      '.filter-chip',
      '.hero-stat',
      '.terr-list-item',
      '.ach-card',
      '.activity-who-btn',
      '.fish-thumb',
      '.color-swatch',
      '.wheel-quick-btn',
      '.perm-switch',
      '.rating-tab',
      '.rating-view',
      '.shop-tab',
      '.diary-tabs button',
      '.swipe-act',
      'button.fish-cal-cell',
      '.rating-podium-item',
      '.city-chip',
      '.intro-cta',
      '.intro-back',
      '.otp-resend',
      '.owner-row',
      '.welcome-link',
      '.profile-hero-avatar-btn',
      '.map-selection-bar-btn',
      '.award-ring-badge',
    ].join(',')
    function onClick(e: MouseEvent) {
      if ((e.target as HTMLElement | null)?.closest?.(TAPPABLE_SELECTOR)) hapticTap()
    }
    document.addEventListener('click', onClick)
    return () => document.removeEventListener('click', onClick)
  }, [])

  // Jumps straight to the map tab on switch — the whole point of picking a
  // city is to see its sectors, and that's the one screen where the change
  // is immediately visible (unlike Territории/Профиль, which just relabel).
  function changeCity(next: CityId) {
    setCity(next)
    storeCity(next)
    if (user) updateProfile.mutate({ city: next })
    resetTo({ screen: 'screen-map' })
    setNavScreen('screen-map')
  }
  const cityTerritories = useMemo(() => territories.filter((t) => cityForSectorId(t.id) === city), [territories, city])
  // «Где это?» is played in the player's own city, whichever one the map shows.
  const geoSectors = useMemo(() => territories.filter((t) => cityForSectorId(t.id) === (myProfile?.city ?? city)), [territories, myProfile?.city, city])
  const mostPopularId = useMemo(() => mostPopularSectorId(cityTerritories), [cityTerritories])
  // The player's sectors in the other city — «Мои» on the territories list
  // shows them after this city's, so it matches the profile.
  const heldElsewhere = useMemo(
    () => territories.filter((t) => cityForSectorId(t.id) !== city && (t.status === 'mine' || t.coHolders.some((h) => h.isMe))),
    [territories, city]
  )

  const [stack, setStack] = useState<StackEntry[]>([{ screen: 'screen-map' }])
  // push/pop/resetTo below read this instead of `stack` directly so the
  // popstate listener (registered once, see the effect further down) always
  // sees the latest stack without needing to re-subscribe on every change.
  const stackRef = useRef(stack)
  useEffect(() => {
    stackRef.current = stack
  }, [stack])
  const [navScreen, setNavScreen] = useState<TabScreenId>('screen-map')
  const [viewingTerritoryId, setViewingTerritoryId] = useState<string | null>(null)
  const [viewingUserId, setViewingUserId] = useState<string | null>(null)
  const [viewingClanId, setViewingClanId] = useState<number | null>(null)
  const [chatClanId, setChatClanId] = useState<number | null>(null)
  // Bumped on every open so the editor starts from fresh state each time,
  // instead of keeping a half-finished draft on a never-unmounted screen.
  const [clanEditor, setClanEditor] = useState<{ mode: 'create' | 'edit'; clanId: number | null; session: number } | null>(null)
  const [viewingAchievementsUserId, setViewingAchievementsUserId] = useState<string | null>(null)
  const [viewingAchievementDetail, setViewingAchievementDetail] = useState<{ userId: string; icon: Achievement['icon'] } | null>(null)
  // Separate from viewingTerritoryId on purpose: this is which territory the
  // camera/confirm flow is for, not what TerritoryScreen should browse to —
  // conflating the two used to mean pressing "+" while browsing a territory
  // could clobber the one you were looking at (see DECISIONS.md).
  const [catchTerritoryId, setCatchTerritoryId] = useState<string | null>(null)
  // Only the admin-initiated catch flow (startAdminCatch) may skip the live
  // camera for a gallery pick — see can_add_catch_from_gallery. A regular
  // player's own "+" catch (handlePlus) always leaves this false, so
  // CameraScreen's allowGallery prop below never opens up for it.
  const [isAdminCatchFlow, setIsAdminCatchFlow] = useState(false)
  const [viewingCatchId, setViewingCatchId] = useState<number | null>(null)
  // Whose catches the photo screen pages through (opened from a profile or «Мои уловы»); null = the catch's sector.
  const [viewingCatchFeedUserId, setViewingCatchFeedUserId] = useState<string | null>(null)
  const [viewingCatchFeedIds, setViewingCatchFeedIds] = useState<number[] | null>(null)
  // Counts openings: the photo screen is keyed by it, so every tap on a catch starts from that catch (not where the last paging stopped).
  const [catchOpenSeq, setCatchOpenSeq] = useState(0)
  const [editingProfile, setEditingProfile] = useState(false)
  const [changingColor, setChangingColor] = useState(false)
  const [confirmingSignOut, setConfirmingSignOut] = useState(false)
  // Own gate, checked before the onboarding one below — verifyOtp('recovery')
  // sets a real session the moment the code is confirmed, and the onboarding
  // gate only keys off `!user`, so nesting this flow inside OnboardingFlow
  // would make it vanish mid-flow (right after the code step, before a new
  // password is even set) once that session appears. This flag keeps
  // ForgotPasswordFlow mounted regardless of session state until it's done.
  const [recoveryMode, setRecoveryMode] = useState(false)
  // Same top-level gate as recoveryMode, triggered from ProfileScreen instead
  // of OnboardingFlow — see LinkEmailFlow.
  const [linkingEmail, setLinkingEmail] = useState(false)
  const [openAward, setOpenAward] = useState<AwardGroup | null>(null)
  const [editingAdminAccessId, setEditingAdminAccessId] = useState<string | null>(null)
  const [cooldownSeconds, setCooldownSeconds] = useState<number | null>(null)
  // A catch refused by someone else's shield, kept so it can go to the diary.
  const [shieldBlock, setShieldBlock] = useState<{ territoryId: string; until: string; photoUrl: string; form: CatchFormData } | null>(null)
  // Why «Добавить в дневник» failed, shown inside the shield modal: a toast sits under it.
  const [shieldError, setShieldError] = useState<string | null>(null)
  const [reportingCatchId, setReportingCatchId] = useState<number | null>(null)
  const [deletingCatchId, setDeletingCatchId] = useState<number | null>(null)
  const [deletingTerritoryId, setDeletingTerritoryId] = useState<string | null>(null)
  // Multi-select on the map for bulk deletion (super admin only) — a Set so
  // toggling one sector doesn't touch the others, and a fresh Set instance on
  // every change so LeafletMap's redraw effect (keyed on this by reference)
  // picks it up.
  const [selectedTerritoryIds, setSelectedTerritoryIds] = useState<Set<string>>(new Set())
  const [confirmingBulkDelete, setConfirmingBulkDelete] = useState(false)
  // New-sector placement batch (super admin only) — each draft snapped to
  // the same hex grid as every existing sector (see lib/data/hexGrid.ts), no
  // id/kind yet (chosen once for the whole batch in the confirm modal).
  const [pendingAddDrafts, setPendingAddDrafts] = useState<{ lat: number; lng: number; corners: [number, number][]; gridX: number; gridY: number }[]>([])
  const [confirmingBulkAdd, setConfirmingBulkAdd] = useState(false)
  const [deletingUserId, setDeletingUserId] = useState<string | null>(null)
  const [editingPublicIdUserId, setEditingPublicIdUserId] = useState<string | null>(null)
  const [grantingCoinsUserId, setGrantingCoinsUserId] = useState<string | null>(null)
  const [grantingSpinsUserId, setGrantingSpinsUserId] = useState<string | null>(null)
  const [viewingLikersFor, setViewingLikersFor] = useState<ProfileSummary[] | null>(null)
  const [viewingCommentsFor, setViewingCommentsFor] = useState<{ catchId: number; highlightId: number | null } | null>(null)
  const [viewingFollowersFor, setViewingFollowersFor] = useState<ProfileSummary[] | null>(null)
  const [viewingAvatarUrl, setViewingAvatarUrl] = useState<string | null>(null)
  const [viewingSpeciesUserId, setViewingSpeciesUserId] = useState<string | null>(null)
  const [postingAnnouncement, setPostingAnnouncement] = useState(false)
  const [maintenanceModal, setMaintenanceModal] = useState(false)
  const { data: editingPublicIdProfile } = useProfile(editingPublicIdUserId)
  const { data: grantingCoinsProfile } = useProfile(grantingCoinsUserId)
  const { data: grantingSpinsProfile } = useProfile(grantingSpinsUserId)
  const { data: deletingUserProfile } = useProfile(deletingUserId)
  const [pendingCatch, setPendingCatch] = useState<PendingCatch | null>(null)
  const [confirmStep, setConfirmStep] = useState<'form' | 'success'>('form')
  const [wasFree, setWasFree] = useState(false)
  const [catchSpeciesCoins, setCatchSpeciesCoins] = useState(0)
  // The catch just saved — the success screen's «В историю» needs its id,
  // which confirm_catch doesn't return; read back right after.
  const [savedCatchId, setSavedCatchId] = useState<number | null>(null)
  const [catchCaptureCoins, setCatchCaptureCoins] = useState(0)
  // A catch on a clan-mate's sector: it stays theirs (see confirm_catch).
  const [catchClanSupport, setCatchClanSupport] = useState(false)
  // A clan-mate's sector with a free part (up to 4 holders) — the catch
  // joined its share (see territory_shares), not just supported it.
  const [catchClanShare, setCatchClanShare] = useState(false)
  // «Защита сектора»: the catch only wore the sector's defense down (its
  // defense after the catch), or null when it wasn't an attack.
  const [catchAttackDefense, setCatchAttackDefense] = useState<number | null>(null)
  // The attacked sector is under a shield (24.11): its armor can go to 0, but the sector is taken only after the shield.
  const [catchAttackShielded, setCatchAttackShielded] = useState(false)
  // Took the sector but the +25 was already paid for it today.
  const [catchCaptureNoCoins, setCatchCaptureNoCoins] = useState(false)
  // What the map plays over the sector once the success screen is closed (playSectorMoment).
  const [catchMoment, setCatchMoment] = useState<SectorMoment | null>(null)
  const [capturedPhoto, setCapturedPhoto] = useState<Blob | null>(null)
  const [photoUrl, setPhotoUrl] = useState<string | null>(null)
  const [photoStatus, setPhotoStatus] = useState<PhotoStatus>('uploading')
  // When the photo was taken — an offline catch counts at this moment.
  const [capturedAt, setCapturedAt] = useState<string | null>(null)
  // The photo upload failed for want of a connection (not a server error):
  // the catch can still be saved on the phone and sent later.
  const [uploadNetworkFail, setUploadNetworkFail] = useState(false)
  // CameraScreen never unmounts on its own (screens stay mounted, only their CSS
  // 'active' class toggles) — bump this on every fresh entry into screen-camera
  // and pass it as `key` so getUserMedia state resets instead of reusing a
  // stopped stream from a previous catch.
  const [cameraSessionId, setCameraSessionId] = useState(0)
  const [locating, setLocating] = useState(false)
  const [outOfZone, setOutOfZone] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  function showToast(msg: string, ms = 1700) {
    setToast(msg)
    if (toastTimer.current) clearTimeout(toastTimer.current)
    toastTimer.current = setTimeout(() => setToast(null), ms)
  }
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current) }, [])

  const topEntry = stack[stack.length - 1]
  const currentScreen: ScreenId = topEntry.screen
  // Screens whose contents stay built while hidden: the bottom-nav tabs and
  // whatever «назад» can still return to. Everything else lets go (see Screen).
  const keptScreens = useMemo(() => new Set<ScreenId>([...NAV_SCREENS, ...stack.map((e) => e.screen)]), [stack])
  const territoriesInitialFilter = topEntry.screen === 'screen-territories' ? topEntry.initialFilter : undefined
  const territoriesInitialMode = topEntry.screen === 'screen-territories' ? topEntry.initialMode : undefined
  // Usage stats (lib/analytics): which screens get opened, and the camera
  // as its own event — the newcomer funnel counts it.
  useEffect(() => {
    if (!user) return
    track('screen', { id: currentScreen }, city)
    if (currentScreen === 'screen-camera') track('camera_open', undefined, city)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per screen change, not per city/user refresh
  }, [currentScreen, !!user])
  // The catch photo reel pages big photos under the bottom nav: a blurred-glass nav (backdrop-filter) over
  // them is re-blurred every frame of a swipe, which made paging stutter, and on an iPhone short of video
  // memory the system dropped the blur and the nav's background went blank. html.on-catch-photo swaps the
  // glass for a plain fill there (nav-glass.css).
  useEffect(() => {
    document.documentElement.classList.toggle('on-catch-photo', currentScreen === 'screen-catch-photo')
  }, [currentScreen])
  const catchesTerritoryId = topEntry.screen === 'screen-catches' ? topEntry.territoryId : undefined
  const catchesUserId = topEntry.screen === 'screen-catches' && !catchesTerritoryId ? (topEntry.userId ?? user?.id) : undefined
  // The trophy-card celebration is full-bleed and edge-to-edge on purpose —
  // both the nav and any achievement popup stay off it, see below.
  const showingTrophyScene = currentScreen === 'screen-confirm' && confirmStep === 'success'
  // «Мой год» (с 25.12): всегда первым (владелец, 05.12.2026) — «Итоги недели», достижение и остальное ждут, пока его закроют.
  const yearTopShown = yearTop.show && !!myProfile?.onboardingCompleted && !showingTrophyScene
  // Telegram on iPhone paints its own strip under the page (by the home
  // indicator), white by default — a white band under the dark camera and
  // the dark trophy scene. Match it to whatever dark screen is up.
  const darkScreen = currentScreen === 'screen-camera' || currentScreen === 'screen-secret-box' || showingTrophyScene
  useEffect(() => {
    const webApp = window.Telegram?.WebApp
    if (!webApp?.setBottomBarColor || !webApp.isVersionAtLeast?.('7.10')) return
    try {
      webApp.setBottomBarColor(darkScreen ? (showingTrophyScene ? '#0B0C10' : '#0E1013') : '#FFFFFF')
    } catch {
      // An older Telegram without the method — the strip just stays white.
    }
  }, [darkScreen, showingTrophyScene])
  // The camera is dark edge to edge: Telegram's own header above the page
  // (outside full screen) goes dark with it and back to white after.
  const cameraUp = currentScreen === 'screen-camera'
  useEffect(() => {
    const webApp = window.Telegram?.WebApp
    if (!webApp?.setHeaderColor || !webApp.isVersionAtLeast?.('6.1')) return
    try {
      webApp.setHeaderColor(cameraUp ? '#0E1013' : '#FFFFFF')
    } catch {
      // An older Telegram — the header keeps its colour.
    }
  }, [cameraUp])
  const online = useOnline()
  // Offline mode: a word when the connection goes or comes back, and one at
  // launch when there is none — the screens then show what the phone kept.
  const wasOnlineRef = useRef(true)
  useEffect(() => {
    if (wasOnlineRef.current === online) return
    wasOnlineRef.current = online
    // Next tick, not inside the effect itself: the toast sets state.
    const id = window.setTimeout(() => showToast(online ? tr('offline.backOnline') : tr('offline.noticeOff')), 0)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [online])
  useEffect(() => {
    if (typeof navigator === 'undefined' || navigator.onLine) return
    wasOnlineRef.current = false
    const id = window.setTimeout(() => showToast(tr('offline.noticeOff')), 400)
    return () => window.clearTimeout(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // Every bottom sheet closes with a swipe down too (see the hook).
  useSheetSwipeToClose()
  const offlineMode = photoStatus === 'error' && (!online || uploadNetworkFail)
  // Catches saved without a connection go out by themselves; each outcome
  // is said in a toast.
  const offlineQueue = useOfflineCatchQueue(user?.id ?? null, (r) => {
    const speciesName = (key: string) => speciesList.find((sp) => sp.key === key)?.name ?? key
    if (r.kind === 'sent') {
      showToast(r.late ? tr('offline.sentLate', { species: speciesName(r.item.species) }) : tr('offline.sent', { species: speciesName(r.item.species) }))
      queryClient.invalidateQueries({ queryKey: ['territories'] })
      queryClient.invalidateQueries({ queryKey: ['catches'] })
      queryClient.invalidateQueries({ queryKey: ['profile', user?.id] })
      queryClient.invalidateQueries({ queryKey: ['ny-giveaway'] })
    } else if (r.kind === 'expired') {
      showToast(tr('offline.expired'))
    } else {
      showToast(tr('offline.rejected'))
    }
  })

  // Reveals whichever entry a pop landed on, restoring its territory/user-id
  // (see StackEntry comment above) — shared by the in-app pop() (below) and
  // the hardware/gesture back button (via the popstate listener further
  // down), since both ultimately need to do the same "slice the stack, sync
  // the viewing-id" work.
  function applyPopTo(targetLen: number) {
    setStack((s) => {
      if (targetLen >= s.length) return s
      const next = s.slice(0, Math.max(1, targetLen))
      const top = next[next.length - 1]
      if (top.screen === 'screen-territory') setViewingTerritoryId(top.territoryId)
      if (top.screen === 'screen-user-profile') setViewingUserId(top.userId)
      if (top.screen === 'screen-clan') setViewingClanId(top.clanId)
      if (top.screen === 'screen-clan-chat') setChatClanId(top.clanId)
      if (top.screen === 'screen-achievements') setViewingAchievementsUserId(top.userId)
      if (top.screen === 'screen-species') setViewingSpeciesUserId(top.userId)
      if (top.screen === 'screen-achievement-detail') setViewingAchievementDetail({ userId: top.userId, icon: top.icon })
      return next
    })
  }
  // Drill-in navigation (territory, camera, confirm, someone's profile) —
  // push onto the stack AND onto real browser/History-API history, so the
  // phone's own hardware/gesture back button (which the Telegram BackButton
  // API doesn't cover — that's a WebApp-chrome button, not the OS one) closes
  // this screen instead of leaving the page entirely. See the popstate
  // listener below for the other half of this.
  // An identical entry is never pushed on top of itself, nor the same one
  // twice in a quick double tap (the second tap lands before the first
  // render has updated stackRef): two chats stacked up front made «назад»
  // close only one of them — the same chat stayed on screen while the page
  // under it rolled back.
  const lastPushRef = useRef<{ key: string; at: number } | null>(null)
  function push(entry: StackEntry) {
    const key = JSON.stringify(entry)
    const top = stackRef.current[stackRef.current.length - 1]
    if (top && JSON.stringify(top) === key) return
    const last = lastPushRef.current
    if (last && last.key === key && Date.now() - last.at < 800) return
    lastPushRef.current = { key, at: Date.now() }
    window.history.pushState({ rangeDepth: stackRef.current.length }, '')
    setStack((s) => [...s, entry])
  }
  // Generic back button target for every screen below — pops the stack
  // directly, synchronously, the same way it always did.
  //
  // This used to go through window.history.back() instead (relying on the
  // resulting popstate event to call applyPopTo), so an in-app tap and a
  // hardware back press would unwind identically. That turned out to be
  // unreliable in exactly the environment this needs to work in: calling
  // history.back() from inside a *trusted* click handler (a real tap/click,
  // not a script-dispatched one) reproducibly forced a full page reload
  // instead of the same-document popstate transition it's supposed to be —
  // confirmed with a plain test element whose only handler was
  // history.back(), with Telegram's SDK object deleted first, and even via
  // this pane's own "navigate back" action, so it isn't specific to
  // anything above. A script-triggered or synthetic-event-triggered
  // history.back() never showed the problem — only ones stemming from a
  // real tap did.
  //
  // Going back to a direct, synchronous pop for the in-app path sidesteps
  // that entirely: it never calls history.back()/go(), so it can't hit
  // whatever this is. replaceState still re-tags the *current* history
  // entry with the new depth so a *later* hardware back stays reasonably
  // in sync — it just can't collapse the now-stale pushed entries below it
  // the way a real back-traversal would, so a hardware back right after a
  // run of in-app taps may take a couple of extra presses before it does
  // anything visible. That's a minor, non-crashing rough edge; it beats the
  // alternative of reliably reloading on every single in-app back tap.
  // «Точки партнёров» opens its point statistics and its point form inside the same screen: Telegram's
  // «Назад» first closes that inner view (the screen sets this and says whether it closed one).
  const partnersBackRef = useRef<(() => boolean) | null>(null)
  function pop() {
    if (stackRef.current.length <= 1) return
    const targetLen = stackRef.current.length - 1
    window.history.replaceState({ rangeDepth: targetLen - 1 }, '')
    applyPopTo(targetLen)
  }
  // Bottom-nav taps replace the whole stack — each tab starts its own fresh
  // drill-down, it doesn't resume wherever you left off inside another tab.
  // replaceState (not pushState) re-tags the current history entry as the
  // new depth-0 baseline instead of growing history — a tab switch isn't
  // something the back button should have to unwind separately.
  function resetTo(entry: StackEntry) {
    window.history.replaceState({ rangeDepth: 0 }, '')
    setStack([entry])
  }
  // Makes the phone's own hardware/gesture back button close a drilled-into
  // screen (sector popup, someone's profile, catch photo, …) instead of
  // navigating off the page — without this, Android's back button just runs
  // the browser's default history.back(), and since none of our screens ever
  // corresponded to a real history entry, that immediately leaves the app.
  // rangeDepth tags each entry *we* pushed; landing on one with a lower (or
  // missing/foreign) depth means the user went back past something of ours,
  // so we unwind the in-app stack to match instead of doing nothing.
  useEffect(() => {
    window.history.replaceState({ rangeDepth: 0 }, '')
    function onPopState(e: PopStateEvent) {
      const targetDepth = typeof e.state?.rangeDepth === 'number' ? e.state.rangeDepth : 0
      const targetLen = targetDepth + 1
      if (targetLen < stackRef.current.length) applyPopTo(targetLen)
    }
    window.addEventListener('popstate', onPopState)
    return () => window.removeEventListener('popstate', onPopState)
  }, [])
  function navClick(id: TabScreenId) {
    resetTo({ screen: id })
    setNavScreen(id)
  }
  // «На карте» on a sector screen: back to the map tab with that sector
  // flown to and its card up, as if it had been tapped there. A frame later
  // so the map screen is the visible one when the carousel scrolls.
  function showTerritoryOnMap(id: string) {
    navClick('screen-map')
    requestAnimationFrame(() => mapHandleRef.current?.showTerritory(id))
  }
  // "Все мои территории" from the profile — jumps to the same Территории tab
  // (pre-filtered to "Мои"), same as tapping the tab itself, not a drill-in
  // (see DECISIONS.md: TerritoriesListScreen has no back button, it's a tab).
  function openMyTerritories() {
    resetTo({ screen: 'screen-territories', initialFilter: 'mine', initialMode: 'territories' })
    setNavScreen('screen-territories')
  }
  // "Перейти к текущему рейтингу" from the last-week recap — same reset-tab
  // pattern as openMyTerritories, landing straight on the live Рейтинг view
  // instead of wherever Территории was last left (see TerritoriesListScreen's
  // initialMode re-sync effect).
  function openWeeklyRating() {
    resetTo({ screen: 'screen-territories', initialMode: 'rating' })
    setNavScreen('screen-territories')
  }
  // Drill-in from the WeekTopModal (which can show over any tab) — a real
  // push so its back button returns to wherever the modal actually caught you.
  function openLastWeek() {
    push({ screen: 'screen-last-week' })
  }
  function openShop() {
    push({ screen: 'screen-shop' })
  }
  function openSlots() {
    push({ screen: 'screen-slots' })
  }
  // «Пополнить» from the Shop's balance card: coins and keys for Telegram Stars on their own screen (25.11.2026).
  function openTopUp() {
    push({ screen: 'screen-topup' })
  }
  function openSecretBox() {
    push({ screen: 'screen-secret-box' })
  }
  // Новый год: экран события (стикер на карте, поздравление 31.12, ?year=1).
  // Снять одноразовый флаг «открыть историю» с записи экрана «Новый год» в стеке.
  const clearNewYearOpenYear = useCallback(() => {
    setStack((s) => (s.some((e) => e.screen === 'screen-newyear' && e.openYear) ? s.map((e) => (e.screen === 'screen-newyear' && e.openYear ? { ...e, openYear: false } : e)) : s))
  }, [])
  function openNewYear(openYear = false) {
    push({ screen: 'screen-newyear', openYear })
  }
  function openClans() {
    push({ screen: 'screen-clans' })
  }
  function openClan(id: number) {
    setViewingClanId(id)
    push({ screen: 'screen-clan', clanId: id })
  }
  // The player's own clan in another city (its card in the profile): the city switches to the clan's, staying off
  // the map, so the clan opens with its management — the clan update is bound to the clan of the city on screen.
  function openMyClanInCity(id: number, clanCity: CityId) {
    if (clanCity !== city) {
      setCity(clanCity)
      storeCity(clanCity)
      if (user) updateProfile.mutate({ city: clanCity })
    }
    openClan(id)
  }
  function openClanRace() {
    push({ screen: 'screen-clan-race' })
  }
  function openClanChat(id: number) {
    setChatClanId(id)
    push({ screen: 'screen-clan-chat', clanId: id })
  }
  function openClanEditor(mode: 'create' | 'edit', clanId: number | null) {
    // A fresh session number remounts the editor with clean state each open.
    setClanEditor((prev) => ({ mode, clanId, session: (prev?.session ?? 0) + 1 }))
    push({ screen: 'screen-clan-editor', mode, clanId })
  }
  // Invites land best as a Telegram share (the Mini App's own share sheet,
  // straight to a chat); a plain browser copies the link instead. With the
  // clan's invite code (leaders, co-leaders, elders) the link itself is the
  // invitation — it opens the clan with a working «Вступить».
  async function shareClan(clanId: number, name: string, inviteCode?: string | null) {
    const invite = inviteCode ? `&invite=${encodeURIComponent(inviteCode)}` : ''
    const url = shareLink(`clan=${clanId}${invite}${refParam(myProfile?.publicId)}`)
    const text = tn('shell.joinClan', { name })
    const webApp = window.Telegram?.WebApp
    if (insideTelegram() && webApp?.openTelegramLink) {
      webApp.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`)
      return
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`)
      showToast(tn('shell.clanLinkCopied'))
    } catch {
      showToast(tn('common.linkCopyFailed'))
    }
  }
  function openChallenges() {
    push({ screen: 'screen-challenges' })
  }
  function openGeo() {
    push({ screen: 'screen-geo' })
  }
  // «Где это?» on pause (GEO_PAUSED): everyone, the super admin included,
  // gets GeoPausedScreen on screen-geo instead of the game.
  const uiState = useUiState()
  function okGeoPause() {
    uiState.set(GEO_PAUSE_SEEN_KEY, true)
    pop()
  }
  // «Где это?» on the app's own map: the pick, then the reveal (GeoMapOverlay).
  const [geoPlay, setGeoPlay] = useState<
    | { phase: 'pick'; picked: string | null; panorama: { image: string; heading: number } | null }
    | { phase: 'reveal'; result: GeoResult; panorama: { image: string; heading: number } | null }
    | null
  >(null)
  const [geoError, setGeoError] = useState<string | null>(null)
  const submitGeo = useSubmitGeoGuess()
  const geoCity = myProfile?.city ?? city
  function startGeoPick(panorama: { image: string; heading: number }) {
    setGeoError(null)
    setGeoPlay({ phase: 'pick', picked: null, panorama })
    if (city !== geoCity) setCity(geoCity)
    // The whole of the city's play area, zoomed out and already there when
    // the map shows (no fly) — opening on the centre, or flying out over the
    // sectors, looked like a hint. Again a frame later, once it's visible.
    const area = geoSectors.filter((t) => t.lat <= GEO_AREA_MAX_LAT[geoCity]).flatMap((t) => t.corners)
    const showArea = () => (area.length ? mapHandleRef.current?.showArea(area, 11) : mapHandleRef.current?.flyToView(CITIES[geoCity].center, 12))
    showArea()
    navClick('screen-map')
    requestAnimationFrame(showArea)
  }
  function revealGeo(result: GeoResult, panorama: { image: string; heading: number } | null) {
    setGeoPlay({ phase: 'reveal', result, panorama })
    requestAnimationFrame(() => mapHandleRef.current?.focusTerritories([result.guessTerritoryId, result.territoryId ?? result.guessTerritoryId]))
  }
  // «На карте» from the result screen: the usual map, out of the game, with
  // the answer's sector flown to and its card up — as if tapped there.
  function showGeoOnMap(result: GeoResult) {
    const id = result.territoryId ?? result.guessTerritoryId
    setGeoPlay(null)
    // The answer's own city — the player may have moved since answering.
    const answerCity = cityForSectorId(id)
    if (city !== answerCity) setCity(answerCity)
    showTerritoryOnMap(id)
  }
  function sendGeoGuess() {
    if (geoPlay?.phase !== 'pick' || !geoPlay.picked) return
    const panorama = geoPlay.panorama
    setGeoError(null)
    submitGeo.mutate(geoPlay.picked, {
      onSuccess: (res) => {
        if (res.correct) hapticSuccess()
        else hapticBuildUp()
        queryClient.invalidateQueries({ queryKey: ['profile', user?.id] })
        revealGeo(res, panorama)
      },
      onError: (e) => {
        if ((e as { message?: string }).message?.includes('GEO:already')) {
          queryClient.invalidateQueries({ queryKey: ['geo-today'] })
          endGeoPlay()
        } else setGeoError(tn('shell.sendFailed'))
      },
    })
  }
  function endGeoPlay() {
    setGeoPlay(null)
    push({ screen: 'screen-geo' })
  }
  // «Где это?»'s result — a line or two and the link that opens the game.
  async function shareGeo(text: string) {
    const url = shareLink(`geo=1${refParam(myProfile?.publicId)}`)
    const webApp = window.Telegram?.WebApp
    if (insideTelegram() && webApp?.openTelegramLink) {
      webApp.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`)
      return
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`)
      showToast(tn('shell.copiedSend'))
    } catch {
      showToast(tn('common.copyFailed'))
    }
  }
  async function openTerritory(id: string) {
    // A "Последние действия"/activity link can point at a sector a super
    // admin has since deleted (admin_delete_territory) — it's gone from
    // `territories` (see useTerritories' is_deleted filter), so guard
    // against pushing a screen that'd render blank. A sector of another city is
    // not in the list either (only the player's city is loaded): fetch it by id
    // first, and only a sector that really is gone says so.
    if (!territories.some((t) => t.id === id)) {
      const ids = extraSectorIds.includes(id) ? extraSectorIds : [...extraSectorIds, id].slice(-30)
      let found: Awaited<ReturnType<typeof fetchSectorsById>> = []
      try {
        found = await queryClient.fetchQuery({
          queryKey: extraSectorsKey(user?.id, ids),
          queryFn: () => fetchSectorsById(ids, user?.id, queryClient),
          staleTime: 60_000,
        })
      } catch {
        found = []
      }
      if (!found.some((t) => t.id === id)) {
        showToast(tn('shell.sectorGone'))
        return
      }
      setExtraSectorIds(ids)
    }
    setViewingTerritoryId(id)
    push({ screen: 'screen-territory', territoryId: id })
    // Fire-and-forget: feeds the "Разведка"/"Картограф" soft challenges,
    // which read this back as count(distinct territory_id)/count(distinct
    // kind) — a re-visit costs nothing since both are already deduping.
    logChallengeEvent({ eventType: 'territory_viewed', territoryId: id })
  }
  // A real stack entry, not a bare overlay (see the removed PhotoLightbox) —
  // so both the in-app back button and Telegram's native one pop just the
  // photo, and the screen underneath is never left showing through a photo
  // that back button didn't actually close (see DECISIONS.md).
  // commentId comes from a comment notification or a ?comment= link — the
  // sheet opens on top of the catch with that comment flashed.
  // feedUserId: opened from a player's catches, so the swipe goes through theirs, not the sector's.
  // feedIds: only these of the player's catches, in this order («Трофеи» on a profile); without feedUserId — these
  // catches of different players, in this order (the clan's «Зал славы»).
  function openCatchPhoto(id: number, commentId?: number | null, feedUserId?: string | null, feedIds?: number[] | null) {
    setViewingCatchId(id)
    setViewingCatchFeedUserId(feedUserId ?? null)
    setViewingCatchFeedIds(feedIds?.length ? feedIds : null)
    setCatchOpenSeq((n) => n + 1)
    push({ screen: 'screen-catch-photo', catchId: id })
    if (commentId) setViewingCommentsFor({ catchId: id, highlightId: commentId })
    // Feeds "Наблюдатель" — own-catch views are logged too but don't count
    // toward it (sync_my_challenges' query already excludes them).
    logChallengeEvent({ eventType: 'catch_viewed', catchId: id })
  }
  function toggleTerritorySelection(id: string) {
    setSelectedTerritoryIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }
  // Long-press start of a bulk-delete selection — only ever wired up for a
  // super admin (see the <MapScreen> prop below), but double-checked here too.
  function handleLongPressTerritory(id: string) {
    if (!isSuperAdmin || pendingAddDrafts.length > 0) return
    toggleTerritorySelection(id)
  }
  // While a selection is active, a plain tap on the map picks/unpicks sectors
  // instead of opening TerritoryScreen — but only for the map itself, so
  // territory links elsewhere (list, activity feed) keep navigating normally
  // even mid-selection.
  function handleMapTerritoryClick(id: string) {
    if (isSuperAdmin && selectedTerritoryIds.size > 0) {
      toggleTerritorySelection(id)
      return
    }
    openTerritory(id)
  }
  function cancelTerritorySelection() {
    setSelectedTerritoryIds(new Set())
  }
  // Toggling by grid cell (not lat/lng) means tapping the same spot twice
  // removes it again, and two taps that snap to the same cell never double
  // it up — mirrors toggleTerritorySelection's add/remove-by-id symmetry.
  function toggleAddDraft(lat: number, lng: number) {
    const { lat: cLat, lng: cLng, corners, gridX, gridY } = draftHexAt(lat, lng, 'sea', city)
    // Belt-and-suspenders on top of LeafletMap's own stopPropagation fix
    // (which is what actually stops a press on an existing sector from also
    // reaching this handler): every existing territory's own lat/lng came
    // from this exact same grid math, so a genuine cell match lands far
    // closer than 0.0001° — real neighboring cells are ~0.003°+ apart. A
    // sector already there means this press missed the stopPropagation
    // guard somehow; no-op rather than stack a duplicate on top of it.
    const collides = territories.some((t) => Math.abs(t.lat - cLat) < 0.0001 && Math.abs(t.lng - cLng) < 0.0001)
    if (collides) return
    setPendingAddDrafts((prev) => {
      const i = prev.findIndex((d) => d.gridX === gridX && d.gridY === gridY)
      if (i >= 0) return prev.filter((_, idx) => idx !== i)
      return [...prev, { lat: cLat, lng: cLng, corners, gridX, gridY }]
    })
  }
  // Long-press on empty map starts a new-sector batch — blocked while a
  // delete selection is active so the two admin gestures never overlap.
  function handleLongPressEmptyMap(lat: number, lng: number) {
    if (!isSuperAdmin || selectedTerritoryIds.size > 0) return
    toggleAddDraft(lat, lng)
  }
  function handleClickEmptyMap(lat: number, lng: number) {
    if (!isSuperAdmin || pendingAddDrafts.length === 0) return
    toggleAddDraft(lat, lng)
  }
  function cancelAddDrafts() {
    setPendingAddDrafts([])
  }
  // Viewing yourself through this path (e.g. tapping your own name somewhere)
  // just goes to the real (editable) profile tab instead of a second read-only
  // copy of it.
  function openUserProfile(id: string) {
    if (id === user?.id) {
      navClick('screen-profile')
      return
    }
    setViewingUserId(id)
    push({ screen: 'screen-user-profile', userId: id })
  }
  function openAchievements(userId: string) {
    setViewingAchievementsUserId(userId)
    push({ screen: 'screen-achievements', userId })
  }
  function openSpecies(userId: string) {
    setViewingSpeciesUserId(userId)
    push({ screen: 'screen-species', userId })
  }
  function openAchievementDetail(userId: string, icon: Achievement['icon']) {
    setViewingAchievementDetail({ userId, icon })
    push({ screen: 'screen-achievement-detail', userId, icon })
  }
  function openReportModal(catchId: number) {
    if (!user) {
      navClick('screen-profile')
      return
    }
    setReportingCatchId(catchId)
  }
  // Admin-only escape hatch from TerritoryScreen: same tail end as handlePlus()
  // after a successful nearestTerritory() match, minus the geolocation call —
  // see DECISIONS.md, confirm_catch never checked location server-side anyway.
  function startAdminCatch(territoryId: string) {
    setCatchTerritoryId(territoryId)
    setIsAdminCatchFlow(true)
    setCameraSessionId((n) => n + 1)
    push({ screen: 'screen-camera' })
  }
  // "+" in the bottom nav is the ONLY way into the camera/catch flow — picking a
  // sector by hand (map/list) only ever opens the read-only TerritoryScreen, see
  // DECISIONS.md. Finds the visitor's current position (asked on-demand here, not
  // eagerly on the map screen), always drops a marker for it on the map, and only
  // proceeds to the camera if that position actually lands on a sector.
  async function handlePlus() {
    if (!user) {
      navClick('screen-profile')
      return
    }
    setLocating(true)
    showToast(tn('shell.locating'))
    const coords = await getCurrentCoords()
    setLocating(false)
    if (!coords) {
      // "Попробуй ещё раз" is actively wrong once permission is explicitly
      // denied — the browser blocks getCurrentPosition silently forever
      // after that, no retry will ever succeed without a settings change.
      const permission = await queryGeolocationPermission()
      // A refusal (code 1 or the stored decision) gets the steps for this phone; any other
      // failure keeps the plain «try again».
      if (permission === 'denied' || geoRefused()) showGeoHelp(handlePlus)
      else showToast(tn('shell.geoFailed'))
      return
    }
    mapHandleRef.current?.showUserLocation(coords.lat, coords.lng)
    const found = nearestTerritory(coords.lat, coords.lng, cityTerritories)
    setToast(null)
    if (found) {
      mapHandleRef.current?.flyToTerritory(found.id)
      setCatchTerritoryId(found.id)
      setIsAdminCatchFlow(false)
      setCatchMoment(null)
      setCameraSessionId((n) => n + 1)
      push({ screen: 'screen-camera' })
      return
    }
    setOutOfZone(true)
  }
  // Tags each upload attempt so a slow, since-abandoned upload (backed out of
  // via backToCamera, or superseded by a retry) can't win the race and land
  // photoUrl/photoStatus after a newer capture already took over — see
  // handleCapture/retryUpload, both of which start a fresh attempt here.
  const uploadSeqRef = useRef(0)
  async function startUpload(blob: Blob) {
    if (!user) return
    const seq = ++uploadSeqRef.current
    try {
      let url: string
      try {
        url = await uploadCatchPhoto(user.id, blob)
      } catch (first) {
        // Refused as a guest — the phone lost the session (lib/supabase/session.ts):
        // restore it and try once more before showing an error.
        const msg = first instanceof Error ? first.message : String(first)
        if (!/row-level security|unauthorized|jwt/i.test(msg) || !(await ensureSession())) throw first
        url = await uploadCatchPhoto(user.id, blob)
      }
      if (uploadSeqRef.current !== seq) return
      setPhotoUrl(url)
      setPhotoStatus('success')
    } catch (err) {
      if (uploadSeqRef.current !== seq) return
      setPhotoStatus('error')
      const msg = err instanceof Error ? err.message : String(err)
      const network = !navigator.onLine || /failed to fetch|networkerror|load failed|network request failed/i.test(msg)
      setUploadNetworkFail(network)
      if (!network) reportClientError('photo_upload', err)
    }
  }
  // Upload starts right after the shutter fires, not at form submit — the user
  // fills in species/length/etc. on screen-confirm while it runs in the background.
  function handleCapture(blob: Blob) {
    if (!catchTerritoryId) return
    setCapturedPhoto(blob)
    setCapturedAt(new Date().toISOString())
    setUploadNetworkFail(false)
    setPhotoUrl(null)
    setPhotoStatus('uploading')
    setConfirmStep('form')
    push({ screen: 'screen-confirm' })
    void startUpload(blob)
  }
  // The photo is taking too long and the person chose not to wait: drop this
  // attempt (a late finish is ignored, see uploadSeqRef) and fall into the offline
  // mode, where the catch is saved with the photo and goes out by itself later.
  function giveUpUpload() {
    uploadSeqRef.current += 1
    setUploadNetworkFail(true)
    setPhotoStatus('error')
  }
  function retryUpload() {
    if (!capturedPhoto) return
    setPhotoStatus('uploading')
    void startUpload(capturedPhoto)
  }
  function backToCamera() {
    setCapturedPhoto(null)
    setPhotoUrl(null)
    setCameraSessionId((n) => n + 1)
    pop()
  }
  // No connection: keep the catch on the phone; it goes out by itself later
  // (useOfflineCatchQueue) and counts at the moment the photo was taken.
  async function saveCatchOffline(form: CatchFormData, url: string | null) {
    if (!catchTerritoryId) return
    await addOfflineCatch({
      territoryId: catchTerritoryId,
      ...form,
      caughtAt: capturedAt ?? new Date().toISOString(),
      ...(url ? { photoUrl: url } : { photo: capturedPhoto ?? undefined }),
    })
    track('catch_offline', { territory: catchTerritoryId }, city)
    showToast(tr('offline.saved'))
    finishCatchFlow()
  }
  async function submitCatch(form: CatchFormData) {
    if (catchTerritoryId && !photoUrl && offlineMode && capturedPhoto) {
      await saveCatchOffline(form, null)
      return
    }
    if (!catchTerritoryId || !photoUrl) return
    const t = territories.find((x) => x.id === catchTerritoryId)
    const payload: PendingCatch = { territoryId: catchTerritoryId, photoUrl, ...form }
    try {
      const result = await confirmCatchMutation.mutateAsync(payload)
      const captured = t?.status !== 'mine' && !result.clanSupport && !result.attacked
      setWasFree(captured)
      setCatchAttackDefense(result.attacked ? (result.defense ?? 0) : null)
      setCatchAttackShielded(!!t?.shieldUntil && Date.parse(t.shieldUntil) > Date.now())
      setCatchCaptureNoCoins(captured && result.defense !== null && result.captureCoins === 0)
      setCatchSpeciesCoins(result.speciesCoins)
      setCatchCaptureCoins(result.captureCoins)
      setCatchClanSupport(result.clanSupport)
      setCatchClanShare(result.clanSupport && !!t && (t.coHolders.some((h) => h.isMe) || t.coHolders.length < 3))
      const myColor = myProfile?.territoryColor ?? DEFAULT_TERRITORY_COLOR
      const fromColor = t ? resolveTerritoryColor(t.status, myColor, t.ownerColor) : resolveTerritoryColor('free', myColor)
      setCatchMoment({
        id: catchTerritoryId,
        kind: result.attacked ? 'attack' : captured ? (t?.status === 'other' ? 'steal' : 'capture') : 'own',
        fromColor,
        toColor: captured ? myColor : fromColor,
        fromAvatarUrl: t?.ownerAvatarUrl ?? null,
        fromName: t?.ownerDisplayName ?? null,
        toAvatarUrl: myProfile?.avatarUrl ?? null,
        toName: myProfile?.displayName ?? null,
        defense: result.defense ?? null,
        coins: result.speciesCoins + result.captureCoins,
      })
      setPendingCatch(payload)
      track('catch_saved', { territory: catchTerritoryId }, city)
      setSavedCatchId(null)
      if (user) latestOwnCatchId(user.id).then(setSavedCatchId)
      setConfirmStep('success')
      hapticBuildUp()
    } catch (err) {
      // Supabase's PostgrestError isn't an Error instance — duck-type the
      // message instead of `instanceof Error` (see confirm_catch's
      // COOLDOWN: exception, surfaced verbatim as error.message).
      const message = typeof err === 'object' && err !== null && 'message' in err ? String((err as { message: unknown }).message) : ''
      if (!navigator.onLine || /failed to fetch|networkerror|load failed|network request failed/i.test(message)) {
        await saveCatchOffline(form, photoUrl)
        return
      }
      const cooldownMatch = /COOLDOWN:(\d+)/.exec(message)
      const shieldedMatch = /SHIELDED:(\d+)/.exec(message)
      if (cooldownMatch) {
        setCooldownSeconds(Number(cooldownMatch[1]))
      } else if (shieldedMatch) {
        setShieldError(null)
        setShieldBlock({ territoryId: catchTerritoryId, until: new Date(Number(shieldedMatch[1]) * 1000).toISOString(), photoUrl, form })
      } else if (message === 'account blocked') {
        showToast(tn('shell.blocked'))
      } else if (message === 'FROZEN') {
        showToast(tn('shell.frozen'))
      } else if (message.startsWith('RATE_LIMIT')) {
        showToast(tn('shell.catchLimit'))
      } else {
        reportClientError('confirm_catch', err)
        showToast(tn('shell.catchSaveFailed'))
      }
    }
  }
  // «Добавить в дневник» from the shield modal (04.11): the same photo and fish
  // go in as a late catch — confirm_catch with the moment of the photo — so it
  // counts in the stats, challenges and awards like any catch and shows in the
  // diary, and the sector stays with its holder. A catch added by hand from the
  // gallery in the diary still does not count.
  async function addShieldedCatchToDiary() {
    if (!shieldBlock || !user || confirmCatchMutation.isPending) return
    // The server takes a moment from 24 hours back to 2 minutes ahead: the photo's own time, else now.
    const photoMs = capturedAt ? new Date(capturedAt).getTime() : NaN
    const caughtAt = new Date(Number.isFinite(photoMs) && Date.now() - photoMs < 23 * 3_600_000 ? Math.min(photoMs, Date.now()) : Date.now()).toISOString()
    const errorText = (err: unknown) => (typeof err === 'object' && err !== null && 'message' in err ? String((err as { message: unknown }).message) : '')
    const save = (at: string) => confirmCatchMutation.mutateAsync({ ...shieldBlock.form, territoryId: shieldBlock.territoryId, photoUrl: shieldBlock.photoUrl, caughtAt: at })
    setShieldError(null)
    try {
      try {
        await save(caughtAt)
      } catch (err) {
        // COOLDOWN:0 — the photo's moment is within 2.5 min of another catch
        // (17.11: a second fish snapped a minute after the first). Waiting
        // can't change that, so the catch goes in at the moment of saving,
        // which counts the pause from now, as an ordinary catch does.
        if (!/COOLDOWN:0\b/.test(errorText(err))) throw err
        await save(new Date().toISOString())
      }
      track('catch_to_diary_shielded', { territory: shieldBlock.territoryId }, city)
      setShieldBlock(null)
      showToast(tn('shell.savedToDiary'))
      finishCatchFlow()
    } catch (err) {
      const message = errorText(err)
      const cooldown = /COOLDOWN:(\d+)/.exec(message)
      if (cooldown && Number(cooldown[1]) > 0) {
        setShieldBlock(null)
        setCooldownSeconds(Number(cooldown[1]))
      } else if (cooldown) {
        // The last catch was under 2.5 min ago even counted from now: an expected refusal, not an alarm.
        setShieldError(tn('shell.diaryWait'))
      } else if (message === 'FROZEN') {
        setShieldError(tn('shell.frozen'))
      } else if (message.startsWith('RATE_LIMIT')) {
        setShieldError(tn('shell.catchLimit'))
      } else {
        reportClientError('diary_from_shield', err)
        setShieldError(tn('shell.diarySaveFailed'))
      }
    }
  }
  function finishCatchFlow() {
    setPendingCatch(null)
    setCapturedPhoto(null)
    setPhotoUrl(null)
    setCatchTerritoryId(null)
    navClick('screen-map')
    // Once the map has faded back in (.screen transition, .3 s).
    const moment = catchMoment
    setCatchMoment(null)
    if (moment) window.setTimeout(() => mapHandleRef.current?.playSectorMoment(moment), 380)
  }
  // Real clipboard write, not a fake toast — the link round-trips through the
  // deep-link effect below, which opens screen-territory straight from it.
  async function shareTerritory(territoryId: string) {
    track('share', { what: 'territory' }, city)
    const url = shareLink(`territory=${territoryId}${refParam(myProfile?.publicId)}`)
    try {
      await navigator.clipboard.writeText(url)
      showToast(tn('shell.sectorLinkCopied'))
    } catch {
      showToast(tn('common.linkCopyFailed'))
    }
  }
  // Same shape as shareTerritory above, keyed by the short public_id (not
  // the internal uuid) so the URL matches the format people already see as
  // their own "ID: 12345" — the ?user=<id> deep-link effect below resolves
  // it back via the same lookup the admin/territories "find by ID" search
  // already uses (useFindUserByPublicId).
  // «Пригласи друзей» in the profile: the app link credited to you — the
  // friend gets +100 on sign-up, you +100 on their first catch (claim_referral
  // and the catches_referral_reward trigger). Telegram's own share sheet in
  // the Mini App, the clipboard elsewhere — same as shareClan.
  async function inviteFriends() {
    if (!myProfile?.publicId) return
    const url = shareLink(`ref=${encodeURIComponent(myProfile.publicId)}`)
    const text = tn('shell.inviteText')
    const webApp = window.Telegram?.WebApp
    if (insideTelegram() && webApp?.openTelegramLink) {
      webApp.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`)
      return
    }
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`)
      showToast(tn('shell.inviteLinkCopied'))
    } catch {
      showToast(tn('common.linkCopyFailed'))
    }
  }
  async function shareProfile(publicId: string, text: string) {
    track('share', { what: 'profile' }, city)
    const url = shareLink(`user=${publicId}${refParam(myProfile?.publicId)}`)
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`)
      showToast(tn('shell.profileLinkCopied'))
    } catch {
      showToast(tn('common.linkCopyFailed'))
    }
  }
  // Same idea again, one level more specific: publicId identifies whose
  // achievement it is, icon identifies which one (colon-joined into a single
  // param rather than two — nothing else needs ':' in either half). The
  // ?achievement= deep-link effect below splits on the first ':' and
  // resolves publicId the same way the ?user= one does.
  async function shareAchievement(publicId: string, icon: string, text: string) {
    const url = shareLink(`achievement=${publicId}:${icon}${refParam(myProfile?.publicId)}`)
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`)
      showToast(tn('shell.achievementLinkCopied'))
    } catch {
      showToast(tn('common.linkCopyFailed'))
    }
  }

  // Simpler than shareTerritory/shareProfile above — a catch id is already
  // the public, stable identifier (no short-id resolve step needed), so the
  // ?catch= deep-link effect below can open it straight away.
  async function shareCatch(catchId: number, text: string) {
    track('share', { what: 'catch' }, city)
    const url = shareLink(`catch=${catchId}${refParam(myProfile?.publicId)}`)
    try {
      await navigator.clipboard.writeText(`${text}\n${url}`)
      showToast(tn('shell.catchLinkCopied'))
    } catch {
      showToast(tn('common.linkCopyFailed'))
    }
  }

  const viewingTerritory = territories.find((t) => t.id === viewingTerritoryId) ?? null
  const catchTerritory = territories.find((t) => t.id === catchTerritoryId) ?? null
  // Every sector the player holds — their own and their share in a
  // clan-mate's, both cities, this city's first.
  const myTerritories = cityFirst(territories.filter((t) => t.status === 'mine' || t.coHolders.some((h) => h.isMe)), city)

  // Opens a ?territory=<id> link (from shareTerritory above) straight into
  // that sector on first load. Guarded by a ref, not just the effect's deps,
  // since territories can re-fetch/re-render many times over the session but
  // this should only ever fire once. Query string is cleared afterwards so a
  // later refresh/back doesn't reopen it.
  const deepLinkOpened = useRef(false)
  useEffect(() => {
    if (deepLinkOpened.current || territoriesLoading || !territories.length) return
    const id = new URLSearchParams(window.location.search).get('territory')
    if (id) {
      deepLinkOpened.current = true
      // eslint-disable-next-line react-hooks/set-state-in-effect -- opens a screen once from the launch URL (external input)
      openTerritory(id)
      window.history.replaceState(null, '', window.location.pathname)
    }
  }, [territories, territoriesLoading])

  // The support chat open on «Вопросы и ответы» (FaqScreen is controlled):
  // from «Активность»'s «Новое сообщение в чате с поддержкой» and from the
  // bot's «Перейти» (?support=<ticket>), straight into that request's chat.
  const [supportChatId, setSupportChatId] = useState<number | null>(null)
  // «Город» closes an open country on back before the screen itself (CityScreen, 12.12.2026).
  const cityBackRef = useRef<(() => boolean) | null>(null)
  function openSupportChat(ticketId?: number | null) {
    push({ screen: 'screen-faq' })
    setSupportChatId(ticketId ?? null)
  }
  const supportLinkOpened = useRef(false)
  useEffect(() => {
    if (supportLinkOpened.current || !user) return
    const ticketId = Number(new URLSearchParams(window.location.search).get('support'))
    if (!ticketId) return
    supportLinkOpened.current = true
    window.history.replaceState(null, '', window.location.pathname)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- opens the support chat once from the launch URL (external input)
    openSupportChat(ticketId)
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, from the launch URL
  }, [user])

  // ?camera=1 — the «📷 Сфоткать улов» button under the bot's «Я на
  // рыбалке» message (lib/telegram/fishing.ts): straight into the catch flow,
  // same as tapping the camera button. Once, then the query string goes.
  const cameraLinkOpened = useRef(false)
  useEffect(() => {
    if (cameraLinkOpened.current || !user || territoriesLoading || !territories.length) return
    if (new URLSearchParams(window.location.search).get('camera') !== '1') return
    cameraLinkOpened.current = true
    window.history.replaceState(null, '', window.location.pathname)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- opens the camera once from the launch URL (external input)
    void handlePlus()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, from the launch URL
  }, [user, territories, territoriesLoading])

  // Opens a ?user=<publicId> link (from shareProfile above) straight into
  // that profile on first load — same pattern as the ?territory= effect,
  // just resolving the short public_id to the real id first since
  // openUserProfile takes the uuid. A separate ref/effect from the
  // territory one so an app that's shared as both kinds of link in the
  // same session (unlikely, but cheap to keep correct) doesn't have one
  // guard block the other.
  const userDeepLinkOpened = useRef(false)
  useEffect(() => {
    if (userDeepLinkOpened.current || !user) return
    const publicId = new URLSearchParams(window.location.search).get('user')
    if (!publicId) return
    userDeepLinkOpened.current = true
    findUserByPublicId.mutate(publicId, {
      onSuccess: (resolvedId) => {
        if (resolvedId) openUserProfile(resolvedId)
        window.history.replaceState(null, '', window.location.pathname)
      },
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // Opens a ?catch=<id> link (from shareCatch above) straight into that
  // catch's photo on first load — simpler than the ?user=/?achievement=
  // effects since a catch id is already the real identifier, no public_id
  // resolve step needed.
  const catchDeepLinkOpened = useRef(false)
  useEffect(() => {
    if (catchDeepLinkOpened.current || !user) return
    const params = new URLSearchParams(window.location.search)
    const raw = params.get('catch')
    if (!raw) return
    const id = Number(raw)
    if (!Number.isFinite(id)) return
    const commentId = Number(params.get('comment'))
    catchDeepLinkOpened.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- opens a screen once from the launch URL (external input)
    openCatchPhoto(id, Number.isFinite(commentId) && commentId > 0 ? commentId : null)
    window.history.replaceState(null, '', window.location.pathname)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // Opens a ?clan=<id> link (from shareClan — an invite sent to a chat)
  // straight into that clan, where the join/request button is.
  const clanDeepLinkOpened = useRef(false)
  useEffect(() => {
    if (clanDeepLinkOpened.current || !user) return
    const raw = new URLSearchParams(window.location.search).get('clan')
    if (!raw) return
    const id = Number(raw)
    if (!Number.isFinite(id) || id <= 0) return
    clanDeepLinkOpened.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- opens a screen once from the launch URL (external input)
    openClan(id)
    window.history.replaceState(null, '', window.location.pathname)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // A tap on a RANGE link inside the clan chat or comments (AppLinkText) —
  // routed in place to the same targets as the launch-URL deep links above,
  // without reloading the app. Re-subscribed every render so it always sees
  // the current open* functions.
  useEffect(() => {
    function onAppLink(e: Event) {
      const href = (e as CustomEvent<string>).detail
      let params: URLSearchParams
      try {
        params = new URL(/^https?:\/\//i.test(href) ? href : `https://${href}`).searchParams
      } catch {
        return
      }
      const territory = params.get('territory')
      const catchId = Number(params.get('catch'))
      const clanId = Number(params.get('clan'))
      const publicId = params.get('user')
      if (territory) openTerritory(territory)
      else if (catchId > 0) {
        const commentId = Number(params.get('comment'))
        openCatchPhoto(catchId, commentId > 0 ? commentId : null)
      } else if (clanId > 0) openClan(clanId)
      else if (publicId) findUserByPublicId.mutate(publicId, { onSuccess: (id) => id && openUserProfile(id) })
    }
    window.addEventListener(APP_LINK_EVENT, onAppLink)
    return () => window.removeEventListener(APP_LINK_EVENT, onAppLink)
  })

  // Opens a ?achievement=<publicId>:<icon> link (from shareAchievement
  // above) straight into that achievement on first load — same resolve-
  // then-open shape as the ?user= effect, plus validating the icon half
  // against ACH_ICONS (the full Achievement['icon'] union) since it comes
  // from an untrusted URL rather than a value this app generated itself.
  const achievementDeepLinkOpened = useRef(false)
  useEffect(() => {
    if (achievementDeepLinkOpened.current || !user) return
    const raw = new URLSearchParams(window.location.search).get('achievement')
    if (!raw) return
    const [publicId, icon] = raw.split(':')
    if (!publicId || !icon || !(icon in ACH_ICONS)) return
    achievementDeepLinkOpened.current = true
    findUserByPublicId.mutate(publicId, {
      onSuccess: (resolvedId) => {
        if (resolvedId) openAchievementDetail(resolvedId, icon as Achievement['icon'])
        window.history.replaceState(null, '', window.location.pathname)
      },
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // Opens a ?lastweek=1 link (from a weekly_result Telegram notification)
  // straight into the recap screen — no id to resolve, just needs `city` to
  // have loaded so LastWeekScreen knows which leaderboard to show.
  const lastWeekDeepLinkOpened = useRef(false)
  useEffect(() => {
    // Waits for the real profile city, not just the 'batumi' default city
    // starts as — firing before myProfile loads could open the wrong city's
    // recap for a Moscow user.
    if (lastWeekDeepLinkOpened.current || !user || myProfileLoading) return
    if (new URLSearchParams(window.location.search).get('lastweek') !== '1') return
    lastWeekDeepLinkOpened.current = true
    openLastWeek()
    window.history.replaceState(null, '', window.location.pathname)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, myProfileLoading])

  // Opens a ?rating=1 link (from a rating_overtaken Telegram notification)
  // straight into the weekly rating — of the profile city, the one the
  // notification is about, so it waits for the profile like ?lastweek=1.
  const ratingDeepLinkOpened = useRef(false)
  useEffect(() => {
    if (ratingDeepLinkOpened.current || !user || myProfileLoading) return
    if (new URLSearchParams(window.location.search).get('rating') !== '1') return
    ratingDeepLinkOpened.current = true
    openWeeklyRating()
    window.history.replaceState(null, '', window.location.pathname)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, myProfileLoading])

  // Opens a ?challenges=1 link (from a challenge_completed/challenges_week_done
  // Telegram notification) straight into the weekly challenges screen.
  const challengesDeepLinkOpened = useRef(false)
  useEffect(() => {
    if (challengesDeepLinkOpened.current || !user) return
    if (new URLSearchParams(window.location.search).get('challenges') !== '1') return
    challengesDeepLinkOpened.current = true
    openChallenges()
    window.history.replaceState(null, '', window.location.pathname)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // Новый год: ?year=1 (поздравление 31.12 в Telegram) — экран события и сразу «Мой год в RANGE»;
  // ?advent=1 (напоминание «дверца ждёт») — просто экран события с календарём.
  const yearDeepLinkOpened = useRef(false)
  useEffect(() => {
    if (yearDeepLinkOpened.current || !user) return
    const q = new URLSearchParams(window.location.search)
    const year = q.get('year') === '1'
    if (!year && q.get('advent') !== '1') return
    yearDeepLinkOpened.current = true
    openNewYear(year)
    window.history.replaceState(null, '', window.location.pathname)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // Opens a ?geo=1 link (a shared «Где это?» result) straight into the game.
  const geoDeepLinkOpened = useRef(false)
  useEffect(() => {
    if (geoDeepLinkOpened.current || !user) return
    if (new URLSearchParams(window.location.search).get('geo') !== '1') return
    geoDeepLinkOpened.current = true
    openGeo()
    window.history.replaceState(null, '', window.location.pathname)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // Opens a ?clanchat=<id> link (from a clan_chat_mention Telegram
  // notification) straight into that clan's chat.
  const clanChatDeepLinkOpened = useRef(false)
  useEffect(() => {
    if (clanChatDeepLinkOpened.current || !user) return
    const raw = new URLSearchParams(window.location.search).get('clanchat')
    if (!raw) return
    const id = Number(raw)
    if (!Number.isFinite(id) || id <= 0) return
    clanChatDeepLinkOpened.current = true
    // eslint-disable-next-line react-hooks/set-state-in-effect -- opens a screen once from the launch URL (external input)
    openClanChat(id)
    window.history.replaceState(null, '', window.location.pathname)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user])

  // Opens a ?buy=<Stars product> link (26.11.2026, «Купить в Telegram» from the website or the installed app): coins and
  // keys on «Пополнить», anything else in the Shop with that product's window open. While ?tglink= is still being
  // redeemed inside Telegram (TelegramClaim), it waits: that signs in to the right account and reloads with ?buy= alone.
  const [shopBuy, setShopBuy] = useState<string | null>(null)
  const buyDeepLinkOpened = useRef(false)
  useEffect(() => {
    if (buyDeepLinkOpened.current || !user || myProfileLoading) return
    const params = new URLSearchParams(window.location.search)
    const product = params.get('buy')
    if (!product || !/^[a-z0-9_]{1,24}$/.test(product) || (params.has('tglink') && insideTelegram())) return
    buyDeepLinkOpened.current = true
    /* eslint-disable react-hooks/set-state-in-effect -- opens a screen once from the launch URL (external input) */
    if (product.startsWith('coins_') || product.startsWith('keys_')) openTopUp()
    else {
      setShopBuy(product)
      openShop()
    }
    /* eslint-enable react-hooks/set-state-in-effect */
    window.history.replaceState(null, '', window.location.pathname)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, myProfileLoading])

  // Opens a ?race=1 link (from a clan_race_* Telegram notification) straight
  // into the regatta — it's per city, so it waits for the real profile.
  const raceDeepLinkOpened = useRef(false)
  useEffect(() => {
    if (raceDeepLinkOpened.current || !user || myProfileLoading) return
    const q = new URLSearchParams(window.location.search)
    if (q.get('race') !== '1') return
    raceDeepLinkOpened.current = true
    // Уведомления Кругосветки (?race=1&voyage=1) открывают «Битву» сразу на глобусе.
    if (q.get('voyage') === '1') {
      try {
        sessionStorage.setItem(VOYAGE_OPEN_FLAG, '1')
      } catch {}
    }
    openClanRace()
    window.history.replaceState(null, '', window.location.pathname)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, myProfileLoading])

  // Someone else's «Поделиться» link, opened without an account: they see
  // that screen (GuestShareScreen) instead of Welcome, and the link's ref is
  // kept so signing up pays the invite bonus (claim_referral below).
  // Read once at launch: the deep-link effects below clear the query string
  // after opening their screen, but the guest view must keep what it was opened with.
  const [launchSearch] = useState(readLaunchSearch)
  const guestShare = useMemo(() => parseGuestShare(launchSearch), [launchSearch])
  const [guestAuth, setGuestAuth] = useState<'account' | 'signin' | null>(null)
  // Development only: «&guest=1» shows the guest view in a signed-in session,
  // to check it without signing out.
  const forceGuest = process.env.NODE_ENV !== 'production' && new URLSearchParams(launchSearch).has('guest')
  // Any launch link with a ref counts — a shared screen or the profile's
  // plain «Пригласить друзей» link (?ref= alone, which opens Welcome).
  const launchRef = useMemo(() => new URLSearchParams(launchSearch).get('ref'), [launchSearch])
  useEffect(() => {
    if (!user && launchRef) rememberRef(launchRef, guestShare?.kind ?? 'invite')
  }, [user, launchRef, guestShare])
  // A link from RANGE's social accounts (?from=tiktok…): every opening is
  // counted, and without an account the label waits for sign-up (lib/signupSource).
  const launchFrom = useMemo(() => launchSource(launchSearch), [launchSearch])
  const launchFromSeen = useRef(false)
  useEffect(() => {
    if (!launchFrom || authLoading || launchFromSeen.current) return
    launchFromSeen.current = true
    track('visit_source', { from: launchFrom, signed_in: !!user }, city)
    if (!user) rememberSource(launchFrom)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [launchFrom, authLoading, user])
  // An invite link's code (?clan=<id>&invite=<code>) — or one remembered from
  // an earlier launch — for that clan's join button.
  const [clanInvite, setClanInvite] = useState<ClanInvite | null>(null)
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- reads the launch URL and browser storage, only available after mount
    setClanInvite(rememberClanInvite(launchSearch))
  }, [launchSearch])
  // Coming back to an open app after a new deploy reloads it onto the live
  // version (see lib/appUpdate) — never mid-catch, in the clan editor, in an
  // auth flow or with anything typed, and it reopens the screen that was up.
  const { data: viewingUserProfile } = useProfile(viewingUserId)
  useAppUpdate(
    () =>
      !UPDATE_BUSY_SCREENS.includes(currentScreen) &&
      !confirmCatchMutation.isPending &&
      !recoveryMode &&
      !linkingEmail &&
      !guestAuth &&
      !hasVisibleTypedText(),
    // Without an account (a guest on a shared screen, or mid-signup) the
    // launch link is what brings the same screen back.
    () => (user ? resumeUrlFor(topEntry, viewingUserProfile?.publicId ?? null) : window.location.pathname + launchSearch),
  )
  // Signed up from a link: +100 coins once the wizard is done (the server
  // only pays a brand-new account, once — see claim_referral).
  const claimReferral = useClaimReferral()
  const referralChecked = useRef(false)
  useEffect(() => {
    if (!user || !myProfile?.onboardingCompleted || referralChecked.current) return
    referralChecked.current = true
    const remembered = peekRememberedRef()
    if (!remembered) return
    claimReferral.mutate(remembered, {
      // Only an answer from the server clears the remembered ref; a failed
      // request (no network, a 5xx) leaves it for the next launch.
      onSuccess: (r) => {
        forgetRememberedRef()
        track('referral_claim', { ok: r.ok, reason: r.ok ? null : r.reason, source: remembered.source }, city)
        if (r.ok) showToast(r.referrerName ? tn('shell.referralBonusFrom', { coins: r.coins, name: r.referrerName }) : tn('shell.referralBonus', { coins: r.coins }))
      },
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, myProfile?.onboardingCompleted])

  // The remembered ?from= label goes to the server once the wizard is done
  // (only a brand-new account keeps it — see set_signup_source).
  const setSignupSource = useSetSignupSource()
  const sourceChecked = useRef(false)
  useEffect(() => {
    if (!user || !myProfile?.onboardingCompleted || sourceChecked.current) return
    sourceChecked.current = true
    const from = peekRememberedSource()
    if (!from) return
    setSignupSource.mutate(from, {
      // Only an answer from the server clears it; a failed request is tried on the next launch.
      onSuccess: (r) => {
        forgetRememberedSource()
        track('signup_source', { from, ok: r.ok, reason: r.reason }, city)
      },
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, myProfile?.onboardingCompleted])

  // Above the loading gate: the moment the recovery code is confirmed a
  // session appears and the profile starts loading (`user && myProfileLoading`),
  // which would swap this flow for LoadingShell and drop its step — the visitor
  // came back to the account without ever setting a new password.
  if (recoveryMode) {
    return (
      <div className="app-shell">
        <ForgotPasswordFlow onDone={() => setRecoveryMode(false)} onCancel={() => setRecoveryMode(false)} />
      </div>
    )
  }

  if (authLoading || (user && myProfileLoading)) {
    return <LoadingShell />
  }

  // Maintenance: the super admin passes; a guest who pressed «Вход для администратора» gets the sign-in (and, signed
  // in as somebody else, is back here); anyone signed in who is not the super admin can sign out to sign in as them.
  if (maintenance?.enabled && !myProfile?.isSuperAdmin && !(adminEntry && !user)) {
    return (
      <MaintenanceScreen
        message={maintenance.message}
        checking={maintenanceChecking}
        onRetry={() => void refetchMaintenance()}
        adminLabel={user ? tn('maintenance.adminOther') : tn('maintenance.admin')}
        onAdmin={() => {
          setAdminEntry(true)
          if (user) void signOut()
        }}
      />
    )
  }

  if (linkingEmail) {
    return (
      <div className="app-shell">
        <LinkEmailFlow onDone={() => setLinkingEmail(false)} onCancel={() => setLinkingEmail(false)} />
      </div>
    )
  }

  // Onboarding gate: no account, or an account that hasn't finished the
  // wizard (onboarding_completed=false) — never render the real map/screens
  // in either case. See DECISIONS.md.
  // A guest on a shared screen stays there until they choose to sign up or
  // sign in — nothing else of the app (map, other screens) is reachable.
  if ((!user || forceGuest) && guestShare && !guestAuth) {
    return (
      <div className="app-shell">
        <GuestShareScreen share={guestShare} onSignUp={() => setGuestAuth('account')} onSignIn={() => setGuestAuth('signin')} />
      </div>
    )
  }

  if (!user || (myProfile && !myProfile.onboardingCompleted)) {
    return (
      <div className="app-shell">
        <OnboardingFlow
          onCityChosen={changeCity}
          onForgotPassword={() => setRecoveryMode(true)}
          initialStep={!user && adminEntry && maintenance?.enabled ? 'signin' : !user && guestAuth ? guestAuth : undefined}
          onBackToShare={!user && guestShare ? () => setGuestAuth(null) : undefined}
          invited={!!launchRef}
        />
      </div>
    )
  }

  if (territoriesLoading) {
    return <LoadingShell />
  }

  const myTerritoryColor = myProfile?.territoryColor ?? DEFAULT_TERRITORY_COLOR

  return (
    <div className="app-shell">
      <div className="screens">
        <KeptScreens.Provider value={keptScreens}>
        <Screen id="screen-map" current={currentScreen} eager>
          <MapScreen
            ref={mapHandleRef}
            territories={cityTerritories}
            myTerritoryColor={myTerritoryColor}
            onOpenTerritory={handleMapTerritoryClick}
            onOpenUser={openUserProfile}
            selectedIds={isSuperAdmin ? selectedTerritoryIds : undefined}
            onLongPressTerritory={isSuperAdmin ? handleLongPressTerritory : undefined}
            onDeleteSelected={() => setConfirmingBulkDelete(true)}
            onCancelSelection={cancelTerritorySelection}
            pendingAddDrafts={isSuperAdmin ? pendingAddDrafts : undefined}
            onLongPressEmptyMap={isSuperAdmin ? handleLongPressEmptyMap : undefined}
            onClickEmptyMap={isSuperAdmin ? handleClickEmptyMap : undefined}
            onConfirmAdd={() => setConfirmingBulkAdd(true)}
            onCancelAdd={cancelAddDrafts}
            city={city}
            onOpenClan={openClan}
            race={myProfile?.clanId ? { city: myProfile.city, clanId: myProfile.clanId, onOpen: openClanRace } : null}
            onToast={showToast}
            onOpenSlots={openSlots}
            onOpenGeo={openGeo}
            onOpenNewYear={() => openNewYear()}
            onOpenYear={() => openNewYear(true)}
            giveaway={{ onCatch: () => void handlePlus(), onOpenCatch: (id, ids) => openCatchPhoto(id, null, null, ids) }}
            newbie={isNewbie}
            offlinePending={offlineQueue}
            geo={
              geoPlay?.phase === 'pick'
                ? { picked: geoPlay.picked, answer: null, spot: null, dim: false, onPick: (id) => setGeoPlay({ ...geoPlay, picked: id }) }
                : geoPlay?.phase === 'reveal'
                  ? { picked: geoPlay.result.guessTerritoryId, answer: geoPlay.result.territoryId, spot: [geoPlay.result.answerLat, geoPlay.result.answerLng], dim: true }
                  : null
            }
          />
        </Screen>
        <Screen id="screen-territory" current={currentScreen} onBack={pop} releaseAfterMs={400}>
          {viewingTerritory && (
            <TerritoryScreen
              territory={viewingTerritory}
              isMostPopular={mostPopularId === viewingTerritory.id}
              myTerritoryColor={myTerritoryColor}
              onBack={pop}
              onOpenUser={openUserProfile}
              onOpenPhoto={openCatchPhoto}
              onAdminCatch={startAdminCatch}
              onDeleteTerritory={setDeletingTerritoryId}
              onShare={() => shareTerritory(viewingTerritory.id)}
              onOpenAllCatches={() => push({ screen: 'screen-catches', territoryId: viewingTerritory.id })}
              onOpenClan={openClan}
              onShowOnMap={cityForSectorId(viewingTerritory.id) === city ? showTerritoryOnMap : undefined}
            />
          )}
        </Screen>
        <Screen id="screen-territories" current={currentScreen}>
          <TerritoriesListScreen
            territories={cityTerritories}
            heldElsewhere={heldElsewhere}
            myTerritoryColor={myTerritoryColor}
            city={city}
            initialFilter={territoriesInitialFilter}
            initialMode={territoriesInitialMode}
            onOpenTerritory={openTerritory}
            onOpenUsersList={() => push({ screen: 'screen-users' })}
            onOpenUser={openUserProfile}
            onOpenClan={openClan}
            onOpenClans={openClans}
            onShowOnMap={showTerritoryOnMap}
          />
        </Screen>
        <Screen id="screen-last-week" current={currentScreen} onBack={pop}>
          <LastWeekScreen city={city} onBack={pop} onOpenUser={openUserProfile} onOpenCurrentRating={openWeeklyRating} />
        </Screen>
        {/* Both gated on the profile being loaded: they scope the caller's
            real weekly-challenge state to profiles.city, and mounting them
            before it resolves would fire sync_my_challenges under the
            'batumi' default first — creating a throwaway week in the wrong
            city for every Moscow account on every boot. */}
        <Screen id="screen-shop" current={currentScreen} onBack={pop}>
          {myProfile && (
            <ShopScreen onBack={pop} onOpenSlots={openSlots} onOpenSecretBox={openSecretBox} onOpenTopUp={openTopUp} buyRequest={shopBuy} onBuyRequestDone={() => setShopBuy(null)} />
          )}
        </Screen>
        {/* The slots on their own screen, from the card under the Shop's
            balance — no longer a tab at the far end of the Shop's row. */}
        <Screen id="screen-slots" current={currentScreen} onBack={pop}>
          {myProfile && (
            <>
              <div className="header-row">
                <BackButton onClick={pop} registerNative={false} />
                <div />
                <div style={{ width: 36 }} />
              </div>
              <div className="screen-inner">
                {/* The machine's sign: its own line under «Назад», full size. */}
                <div className="slots-title">{tr('slots.title')}</div>
                <SlotsScreen city={myProfile.city} />
              </div>
            </>
          )}
        </Screen>
        {/* «Секретный бокс» on its own dark screen, from the card under the slots (24.11.2026). */}
        <Screen id="screen-secret-box" current={currentScreen} onBack={pop}>
          {myProfile && <SecretBoxAppScreen onBack={pop} />}
        </Screen>
        {/* «Пополнить»: coins and keys for Telegram Stars (25.11.2026). */}
        <Screen id="screen-topup" current={currentScreen} onBack={pop}>
          {myProfile && <TopUpScreen onBack={pop} />}
        </Screen>
        <Screen id="screen-newyear" current={currentScreen} onBack={pop}>
          {myProfile && currentScreen === 'screen-newyear' && (
            <NewYearScreen
              onBack={pop}
              onOpenShop={openShop}
              onOpenTopUp={openTopUp}
              openYear={topEntry.screen === 'screen-newyear' && !!topEntry.openYear}
              onYearConsumed={clearNewYearOpenYear}
            />
          )}
        </Screen>
        {/* «Где это?» — the panorama of the day; the profile's card opens it. */}
        <Screen id="screen-geo" current={currentScreen} onBack={pop}>
          {myProfile && (
            <>
              <div className="header-row">
                <BackButton onClick={pop} registerNative={false} />
                <div className="geo-header-title">{tn('shell.geoTitle')}</div>
                <div style={{ width: 36 }} />
              </div>
              <div className="screen-inner geo-inner">
                {GEO_PAUSED ? (
                  <GeoPausedScreen onOk={okGeoPause} />
                ) : (
                  <GeoScreen
                    sectors={territories}
                    active={currentScreen === 'screen-geo'}
                    onStartPick={startGeoPick}
                    onShowOnMap={showGeoOnMap}
                    onOpenTerritory={openTerritory}
                    onOpenCatch={openCatchPhoto}
                    onOpenUser={openUserProfile}
                    onShare={(text) => void shareGeo(text)}
                  />
                )}
              </div>
            </>
          )}
        </Screen>
        {/* Eager: sync_my_challenges runs on mount and is what settles
            finished challenges, pays their coins and sends the
            "Выполнен челлендж" notification — on every launch, whether
            or not this screen is ever opened. */}
        <Screen id="screen-challenges" current={currentScreen} onBack={pop} eager>
          {myProfile && (
            <ChallengesScreen
              onBack={pop}
              active={currentScreen === 'screen-challenges'}
              // Back to the city the week's challenges were given for: the same switch as the profile's
              // picker, but staying on this screen, where the set now appears.
              onSwitchCity={(next) => {
                setCity(next)
                storeCity(next)
                updateProfile.mutate({ city: next })
              }}
            />
          )}
        </Screen>
        <Screen id="screen-clans" current={currentScreen} onBack={pop}>
          {myProfile && <ClanListScreen city={myProfile.city} onBack={pop} onOpenClan={openClan} onCreate={() => openClanEditor('create', null)} />}
        </Screen>
        <Screen id="screen-clan" current={currentScreen} onBack={pop}>
          {viewingClanId && (
            <ClanScreen
              clanId={viewingClanId}
              inviteCode={clanInvite?.clanId === viewingClanId ? clanInvite.code : null}
              onBack={pop}
              onOpenUser={openUserProfile}
              onEdit={(clan) => openClanEditor('edit', clan.id)}
              onShareClan={shareClan}
              onOpenRace={openClanRace}
              onOpenChat={openClanChat}
              onOpenTerritory={openTerritory}
              onOpenCatch={(id, ids) => openCatchPhoto(id, null, null, ids)}
            />
          )}
        </Screen>
        <Screen id="screen-clan-chat" current={currentScreen} onBack={pop}>
          {chatClanId && (
            <ClanChatScreen clanId={chatClanId} active={currentScreen === 'screen-clan-chat'} onBack={pop} onOpenUser={openUserProfile} />
          )}
        </Screen>
        <Screen id="screen-clan-race" current={currentScreen} onBack={pop}>
          {myProfile && <ClanRaceScreen city={myProfile.city} active={currentScreen === 'screen-clan-race'} onBack={pop} onOpenClan={openClan} onOpenUser={openUserProfile} onOpenClans={openClans} />}
        </Screen>
        <Screen id="screen-clan-editor" current={currentScreen} onBack={pop}>
          {clanEditor && (
            <ClanEditorHost
              key={clanEditor.session}
              mode={clanEditor.mode}
              clanId={clanEditor.clanId}
              onBack={pop}
              onShareClan={shareClan}
              onDone={(id) => {
                // Replaces the editor with the clan itself — back from the clan
                // shouldn't land on a finished creation form.
                pop()
                if (clanEditor.mode === 'create') openClan(id)
              }}
            />
          )}
        </Screen>
        <Screen id="screen-catches" current={currentScreen} onBack={pop}>
          {(catchesUserId || catchesTerritoryId) && (
            <MyCatchesScreen userId={catchesUserId} territoryId={catchesTerritoryId} onBack={pop} onOpenPhoto={(id) => openCatchPhoto(id, null, catchesTerritoryId ? null : catchesUserId)} onOpenUser={openUserProfile} onOpenTerritory={openTerritory} onToast={showToast} />
          )}
        </Screen>
        {/* Let go right after the fade-out (.3s): the photos and their blurred copies are the heaviest pictures in the app. */}
        <Screen id="screen-catch-photo" current={currentScreen} onBack={pop} releaseAfterMs={400}>
          {viewingCatchId !== null && (
            <CatchPhotoScreen
              key={catchOpenSeq}
              catchId={viewingCatchId}
              feedUserId={viewingCatchFeedUserId}
              feedIds={viewingCatchFeedIds}
              active={currentScreen === 'screen-catch-photo'}
              onBack={pop}
              onOpenUser={openUserProfile}
              onOpenTerritory={openTerritory}
              onShare={shareCatch}
              onToast={showToast}
              onReportPhoto={openReportModal}
              onDeleteCatch={setDeletingCatchId}
              onOpenLikers={setViewingLikersFor}
              onOpenComments={(id) => setViewingCommentsFor({ catchId: id, highlightId: null })}
            />
          )}
        </Screen>
        <Screen id="screen-users" current={currentScreen} onBack={pop}>
          <UsersListScreen onBack={pop} onOpenUser={openUserProfile} onToast={showToast} />
        </Screen>
        <Screen id="screen-camera" current={currentScreen}>
          <CameraScreen
            key={cameraSessionId}
            active={currentScreen === 'screen-camera'}
            onBack={pop}
            onCapture={handleCapture}
            allowGallery={isAdminCatchFlow && canAddCatchFromGallery}
            sectorId={catchTerritoryId}
          />
        </Screen>
        <Screen id="screen-confirm" current={currentScreen} onBack={backToCamera}>
          {catchTerritory && capturedPhoto && (confirmStep === 'form' || pendingCatch) && (
            <ConfirmScreen
              territory={catchTerritory}
              pendingCatch={pendingCatch}
              wasFree={wasFree}
              speciesCoins={catchSpeciesCoins}
              savedCatchId={savedCatchId}
              onToast={showToast}
              offlineMode={offlineMode}
              captureCoins={catchCaptureCoins}
              clanSupport={catchClanSupport}
              clanShare={catchClanShare}
              attackDefense={catchAttackDefense}
              attackShielded={catchAttackShielded}
              captureNoCoins={catchCaptureNoCoins}
              step={confirmStep}
              pending={confirmCatchMutation.isPending}
              capturedPhoto={capturedPhoto}
              photoStatus={photoStatus}
              onRetryUpload={retryUpload}
              onGiveUpUpload={giveUpUpload}
              onSubmit={submitCatch}
              onFinish={finishCatchFlow}
              onBack={backToCamera}
              onShare={() => shareTerritory(catchTerritory.id)}
              onOpenSpecies={
                user
                  ? () => {
                      finishCatchFlow()
                      openSpecies(user.id)
                    }
                  : undefined
              }
            />
          )}
        </Screen>
        <Screen id="screen-activity" current={currentScreen}>
          {/* Every screen in this shell stays mounted and is shown/hidden by
              CSS, so ActivityScreen can't treat "I rendered" as "someone is
              looking at me" — without this it would mark everything read the
              moment the app opened, on whatever tab. */}
          <ActivityScreen
            active={currentScreen === 'screen-activity'}
            city={city}
            onOpenUser={openUserProfile}
            onOpenTerritory={openTerritory}
            onOpenPhoto={openCatchPhoto}
            onOpenRating={openWeeklyRating}
            onOpenOwnAwards={() => navClick('screen-profile')}
            onOpenLastWeek={openLastWeek}
            onOpenChallenges={openChallenges}
            onOpenClan={openClan}
            onOpenRace={openClanRace}
            onOpenClanChat={openClanChat}
            onOpenShop={openShop}
            onOpenMap={() => navClick('screen-map')}
            onOpenFaq={openSupportChat}
            onOpenNewYear={() => openNewYear(true)}
          />
        </Screen>
        <Screen id="screen-profile" current={currentScreen}>
          <ProfileScreen
            myTerritories={myTerritories}
            allTerritories={territories}
            city={city}
            onOpenTerritory={openTerritory}
            onOpenAllTerritories={openMyTerritories}
            onOpenAllCatches={() => push({ screen: 'screen-catches' })}
            onSignOut={() => setConfirmingSignOut(true)}
            onEditProfile={() => setEditingProfile(true)}
            onChangeColor={() => setChangingColor(true)}
            onLinkEmail={() => setLinkingEmail(true)}
            onOpenCityPicker={() => push({ screen: 'screen-city' })}
            onOpenPhoto={(id, feedIds) => openCatchPhoto(id, null, user?.id, feedIds)}
            onOpenReports={() => push({ screen: 'screen-admin-reports' })}
            onOpenAdminAccess={() => push({ screen: 'screen-admin-access' })}
            onOpenAdminStats={() => push({ screen: 'screen-admin-stats' })}
            onOpenAdminLimits={() => push({ screen: 'screen-admin-limits' })}
            onOpenAdminPartners={() => push({ screen: 'screen-admin-partners' })}
            onOpenPartnerStats={() => push({ screen: 'screen-partner-stats' })}
            onOpenFaq={() => push({ screen: 'screen-faq' })}
            onOpenAdminLog={() => {
              markAdminLogRead()
              push({ screen: 'screen-admin-log' })
            }}
            adminLogUnreadCount={adminLogUnreadCount}
            onOpenAchievements={() => user && openAchievements(user.id)}
            onOpenAchievementDetail={(icon) => user && openAchievementDetail(user.id, icon)}
            onOpenAward={setOpenAward}
            onShareProfile={shareProfile}
            onInviteFriends={inviteFriends}
            onOpenFollowers={setViewingFollowersFor}
            onOpenSpecies={() => user && openSpecies(user.id)}
            onPostAnnouncement={() => setPostingAnnouncement(true)}
            onEditPublicId={setEditingPublicIdUserId}
            onGrantCoins={setGrantingCoinsUserId}
            onGrantSpins={setGrantingSpinsUserId}
            onOpenShop={openShop}
            onOpenNewYear={() => openNewYear()}
            onCatchFish={() => void handlePlus()}
            onOpenChallenges={openChallenges}
            onOpenClans={openClans}
            onOpenClan={openClan}
            onOpenClanInCity={openMyClanInCity}
            onOpenGeo={openGeo}
            onOpenAdminGeo={() => push({ screen: 'screen-admin-geo' })}
            active={currentScreen === 'screen-profile'}
            adminPanelActive={currentScreen === 'screen-profile' && !postingAnnouncement && !maintenanceModal && editingPublicIdUserId === null && grantingCoinsUserId === null && grantingSpinsUserId === null}
            maintenanceOn={!!maintenance?.enabled}
            onOpenMaintenance={() => setMaintenanceModal(true)}
          />
        </Screen>
        <Screen id="screen-user-profile" current={currentScreen} onBack={pop}>
          {viewingUserId && (
            <UserProfileScreen
              userId={viewingUserId}
              // Their own sectors and their shares in a clan-mate's — a share counts
              // as a sector everywhere (heldTerritories, lib/data/achievements.ts).
              territories={cityFirst(territories.filter((t) => t.ownerId === viewingUserId || t.coHolders.some((h) => h.id === viewingUserId)), city)}
              allTerritories={territories}
              onBack={pop}
              onOpenTerritory={openTerritory}
              onOpenPhoto={(id, feedIds) => openCatchPhoto(id, null, viewingUserId, feedIds)}
              onOpenAchievements={() => openAchievements(viewingUserId)}
              onOpenAchievementDetail={(icon) => openAchievementDetail(viewingUserId, icon)}
              onOpenAllCatches={() => push({ screen: 'screen-catches', userId: viewingUserId })}
              onDeleteUser={setDeletingUserId}
              onOpenAward={setOpenAward}
              onEditAdminAccess={setEditingAdminAccessId}
              onEditPublicId={setEditingPublicIdUserId}
              onGrantCoins={setGrantingCoinsUserId}
              onGrantSpins={setGrantingSpinsUserId}
              onShareProfile={shareProfile}
              onOpenFollowers={setViewingFollowersFor}
              onOpenAvatarPreview={setViewingAvatarUrl}
              onOpenSpecies={() => openSpecies(viewingUserId)}
              onOpenClan={openClan}
            />
          )}
        </Screen>
        <Screen id="screen-achievements" current={currentScreen} onBack={pop}>
          {viewingAchievementsUserId && (
            <AchievementsScreen
              userId={viewingAchievementsUserId}
              territories={territories}
              onBack={pop}
              onOpenDetail={(icon) => openAchievementDetail(viewingAchievementsUserId, icon)}
            />
          )}
        </Screen>
        <Screen id="screen-species" current={currentScreen} onBack={pop}>
          {viewingSpeciesUserId && <SpeciesScreen
              userId={viewingSpeciesUserId}
              city={city}
              onBack={pop}
              onOpenCatch={(id) => openCatchPhoto(id)}
              onOpenCatches={() => push(viewingSpeciesUserId === user?.id ? { screen: 'screen-catches' } : { screen: 'screen-catches', userId: viewingSpeciesUserId })}
              onToast={showToast}
            />}
        </Screen>
        <Screen id="screen-achievement-detail" current={currentScreen} onBack={pop}>
          {viewingAchievementDetail && (
            <AchievementDetailScreen
              userId={viewingAchievementDetail.userId}
              icon={viewingAchievementDetail.icon}
              territories={territories}
              onBack={pop}
              onShareAchievement={shareAchievement}
            />
          )}
        </Screen>
        <Screen id="screen-admin-reports" current={currentScreen} onBack={pop}>
          <AdminReportsScreen onBack={pop} onOpenPhoto={openCatchPhoto} onOpenUser={openUserProfile} onOpenTerritory={openTerritory} />
        </Screen>
        <Screen id="screen-admin-access" current={currentScreen} onBack={pop}>
          <AdminAccessScreen onBack={pop} onOpenUser={openUserProfile} onEditAccess={setEditingAdminAccessId} />
        </Screen>
        <Screen id="screen-faq" current={currentScreen} onBack={pop}>
          <FaqScreen onBack={pop} onToast={showToast} chatTicketId={supportChatId} onChatChange={setSupportChatId} />
        </Screen>
        <Screen id="screen-city" current={currentScreen} onBack={() => cityBackRef.current?.() || pop()}>
          <CityScreen city={city} onPick={changeCity} onBack={pop} backRef={cityBackRef} />
        </Screen>
        <Screen id="screen-admin-geo" current={currentScreen} onBack={pop}>
          {canReviewPanoramas && (
            <>
              <div className="header-row">
                <BackButton onClick={pop} registerNative={false} />
                <div style={{ fontWeight: 800, fontSize: 15 }}>Панорамы «Где это?»</div>
                <div style={{ width: 36 }} />
              </div>
              <div className="screen-inner">
                <AdminGeoScreen active={currentScreen === 'screen-admin-geo'} />
              </div>
            </>
          )}
        </Screen>
        <Screen id="screen-admin-stats" current={currentScreen} onBack={pop}>
          {canViewStats && <AdminStatsScreen onBack={pop} active={currentScreen === 'screen-admin-stats'} />}
        </Screen>
        <Screen id="screen-admin-limits" current={currentScreen} onBack={pop}>
          {canViewLimits && <AdminLimitsScreen onBack={pop} active={currentScreen === 'screen-admin-limits'} />}
        </Screen>
        <Screen id="screen-admin-partners" current={currentScreen} onBack={() => partnersBackRef.current?.() || pop()}>
          {isSuperAdmin && <AdminPartnersScreen onBack={pop} active={currentScreen === 'screen-admin-partners'} backRef={partnersBackRef} />}
        </Screen>
        <Screen id="screen-partner-stats" current={currentScreen} onBack={pop}>
          <PartnerStatsScreen onBack={pop} active={currentScreen === 'screen-partner-stats'} />
        </Screen>
        <Screen id="screen-admin-log" current={currentScreen} onBack={pop}>
          <AdminActionsScreen title="Последние действия" onBack={pop} onOpenUser={openUserProfile} onOpenTerritory={openTerritory} />
        </Screen>
        </KeptScreens.Provider>
      </div>

      <div className={`toast${toast ? ' show' : ''}`}>{toast}</div>
      <GeoHelpModal />

      {outOfZone && (
        <div className="modal-overlay" onClick={() => setOutOfZone(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-icon">
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 21c-4-4.5-7-8-7-11a7 7 0 0 1 14 0c0 3-3 6.5-7 11z" />
                <circle cx="12" cy="10" r="2.3" />
                <path d="M4 4l16 16" />
              </svg>
            </div>
            <div className="modal-title">{tn('shell.outOfZoneTitle')}</div>
            <div className="modal-body">{tn('shell.outOfZoneBody')}</div>
            <button className="btn-primary" onClick={() => setOutOfZone(false)}>
              {tn('common.gotIt')}
            </button>
          </div>
        </div>
      )}

      {shieldBlock && (
        <ShieldedSectorModal
          territoryId={shieldBlock.territoryId}
          until={shieldBlock.until}
          ownerName={territories.find((x) => x.id === shieldBlock.territoryId)?.ownerDisplayName ?? null}
          ownerAvatarUrl={territories.find((x) => x.id === shieldBlock.territoryId)?.ownerAvatarUrl ?? null}
          ownerClanCrest={territories.find((x) => x.id === shieldBlock.territoryId)?.ownerClanCrest ?? null}
          ownerClanName={territories.find((x) => x.id === shieldBlock.territoryId)?.ownerClanName ?? null}
          catchPhotoUrl={shieldBlock.photoUrl}
          speciesName={speciesList.find((sp) => sp.key === shieldBlock.form.species)?.name ?? shieldBlock.form.species}
          catchMeta={formatCatchMeta(shieldBlock.form.lengthCm, shieldBlock.form.weightKg)}
          saving={confirmCatchMutation.isPending}
          error={shieldError}
          onAddToDiary={() => void addShieldedCatchToDiary()}
          onClose={() => setShieldBlock(null)}
        />
      )}

      {cooldownSeconds !== null && (
        <div className="modal-overlay" onClick={() => setCooldownSeconds(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-icon" style={{ background: 'linear-gradient(160deg,#FFB067,#FC5200 65%)' }}>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="9" />
                <path d="M12 7v5l3.5 2" />
              </svg>
            </div>
            <div className="modal-title">{tn('shell.cooldownTitle')}</div>
            <div className="modal-body">{tn('shell.cooldownBody', { time: formatCooldown(cooldownSeconds) })}</div>
            <button className="btn-primary" onClick={() => setCooldownSeconds(null)}>
              {tn('common.gotIt')}
            </button>
          </div>
        </div>
      )}

      {confirmingSignOut && (
        <div className="modal-overlay" onClick={() => setConfirmingSignOut(false)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-icon" style={{ background: 'linear-gradient(160deg,#FF6B6B,#D33 65%)' }}>
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <path d="M16 17l5-5-5-5" />
                <path d="M21 12H9" />
              </svg>
            </div>
            <div className="modal-title">{tn('shell.signOutTitle')}</div>
            <div className="modal-body">{tn('shell.signOutBody')}</div>
            <button
              className="btn-danger"
              onClick={() => {
                setConfirmingSignOut(false)
                void signOut()
              }}
            >
              {tn('common.signOut')}
            </button>
            <button className="btn-secondary" style={{ marginTop: 8 }} onClick={() => setConfirmingSignOut(false)}>
              {tn('common.cancel')}
            </button>
          </div>
        </div>
      )}

      {editingProfile && <EditProfileModal onClose={() => setEditingProfile(false)} />}
      {changingColor && <ChangeColorModal onClose={() => setChangingColor(false)} city={city} />}
      {editingAdminAccessId && <AdminPermissionsModal userId={editingAdminAccessId} onClose={() => setEditingAdminAccessId(null)} />}
      {reportingCatchId !== null && (
        <ReportPhotoModal
          catchId={reportingCatchId}
          onClose={() => setReportingCatchId(null)}
          onSubmitted={() => showToast(tn('shell.reportSent'))}
        />
      )}
      {deletingCatchId !== null && (
        <DeleteCatchModal
          catchId={deletingCatchId}
          onClose={() => setDeletingCatchId(null)}
          onDeleted={() => showToast(tn('shell.catchDeleted'))}
        />
      )}
      {deletingTerritoryId !== null && (
        <DeleteTerritoryModal
          territoryId={deletingTerritoryId}
          onClose={() => setDeletingTerritoryId(null)}
          onDeleted={() => {
            pop()
            showToast(tn('shell.sectorDeleted'))
          }}
        />
      )}
      {confirmingBulkDelete && (
        <BulkDeleteTerritoriesModal
          territoryIds={[...selectedTerritoryIds]}
          onClose={() => setConfirmingBulkDelete(false)}
          onDeleted={() => {
            const count = selectedTerritoryIds.size
            setSelectedTerritoryIds(new Set())
            showToast(count === 1 ? 'Сектор удалён' : `Секторов удалено: ${count}`)
          }}
        />
      )}
      {confirmingBulkAdd && (
        <BulkAddTerritoriesModal
          drafts={pendingAddDrafts}
          city={city}
          onClose={() => setConfirmingBulkAdd(false)}
          onAdded={() => {
            const count = pendingAddDrafts.length
            setPendingAddDrafts([])
            showToast(count === 1 ? 'Сектор создан' : `Секторов создано: ${count}`)
          }}
        />
      )}
      {deletingUserId !== null && (
        <DeleteUserModal
          userId={deletingUserId}
          userName={deletingUserProfile?.displayName ?? 'этого пользователя'}
          onClose={() => setDeletingUserId(null)}
          onDeleted={() => {
            pop()
            showToast('Пользователь удалён')
          }}
        />
      )}
      {editingPublicIdUserId !== null && editingPublicIdProfile && (
        <ChangeUserIdModal
          userId={editingPublicIdUserId}
          currentPublicId={editingPublicIdProfile.publicId}
          onClose={() => setEditingPublicIdUserId(null)}
        />
      )}
      {grantingCoinsUserId !== null && grantingCoinsProfile && (
        <GrantCoinsModal
          userId={grantingCoinsUserId}
          displayName={grantingCoinsProfile.displayName}
          currentCoins={grantingCoinsProfile.coins ?? 0}
          onClose={() => setGrantingCoinsUserId(null)}
        />
      )}
      {grantingSpinsUserId !== null && grantingSpinsProfile && (
        <GrantSpinsModal
          userId={grantingSpinsUserId}
          displayName={grantingSpinsProfile.displayName}
          onClose={() => setGrantingSpinsUserId(null)}
        />
      )}
      {viewingCommentsFor !== null && (
        <CommentsSheet
          key={viewingCommentsFor.catchId}
          catchId={viewingCommentsFor.catchId}
          highlightCommentId={viewingCommentsFor.highlightId}
          onClose={() => setViewingCommentsFor(null)}
          onOpenUser={openUserProfile}
        />
      )}
      {viewingLikersFor !== null && (
        <PeopleListModal
          title={tn('shell.likesTitle')}
          people={viewingLikersFor}
          onClose={() => setViewingLikersFor(null)}
          onOpenUser={(id) => {
            setViewingLikersFor(null)
            openUserProfile(id)
          }}
        />
      )}
      {viewingFollowersFor !== null && (
        <PeopleListModal
          title={tn('shell.followersTitle')}
          people={viewingFollowersFor}
          onClose={() => setViewingFollowersFor(null)}
          onOpenUser={(id) => {
            setViewingFollowersFor(null)
            openUserProfile(id)
          }}
        />
      )}
      {viewingAvatarUrl !== null && <AvatarPreviewModal url={viewingAvatarUrl} onClose={() => setViewingAvatarUrl(null)} />}
      {postingAnnouncement && <PostAnnouncementModal onClose={() => setPostingAnnouncement(false)} />}
      {maintenanceModal && <MaintenanceModal onClose={() => setMaintenanceModal(false)} />}
      {/* The super admin goes on using the app under maintenance: a red pill says the players see the maintenance screen. */}
      {isSuperAdmin && maintenance?.enabled && !maintenanceModal && (
        <button type="button" className="maintenance-banner" onClick={() => setMaintenanceModal(true)}>
          Заглушка включена · игроки видят техработы
        </button>
      )}
      {/* Held back while the trophy-card success screen is up so it never stacks
          on top of that screen's own celebration — it shows right after
          "Готово"/"Поделиться уловом" moves on, instead. */}
      {unlockedAchievement && !showingTrophyScene && !yearTopShown && (
        <AchievementUnlockedModal achievement={unlockedAchievement} onClose={dismissUnlockedAchievement} onShowToast={showToast} />
      )}
      {openAward && <AwardDetailModal group={openAward} city={city} onClose={() => setOpenAward(null)} />}
      {/* Deferred behind the achievement modal above so the two celebrations
          never stack — this one waits its turn and appears once that clears. */}
      {showWeekTop && weekTopLeader && !unlockedAchievement && !showingTrophyScene && !yearTopShown && (
        <WeekTopModal
          entry={weekTopEntry}
          leader={weekTopLeader}
          city={city}
          onViewRecap={() => {
            dismissWeekTop()
            openLastWeek()
          }}
          onOpenBox={() => {
            dismissWeekTop()
            openSecretBox()
          }}
          onClose={dismissWeekTop}
        />
      )}
      {/* «Мой год в RANGE» с 25 декабря — один раз, первым из всех окон (одно окно за раз). */}
      {yearTopShown && yearTop.year && (
        <YearTopModal
          data={yearTop.year}
          userId={user?.id ?? null}
          onWatch={() => {
            yearTop.dismiss()
            openNewYear(true)
          }}
          onClose={yearTop.dismiss}
        />
      )}
      {clan2On && (
        <Clan2Live territories={cityTerritories} profile={myProfile} clan={myClanDetail} visible={currentScreen === 'screen-map' || currentScreen === 'screen-clan'} onOpenClan={openClan} />
      )}
      {/* The clan battle's results wait their turn behind the personal week
          recap and the achievement modal — one celebration at a time. */}
      {clanCeremony.show && clanCeremony.race && clanCeremony.clanId && !showWeekTop &&
        !yearTopShown && !unlockedAchievement && !showingTrophyScene && (
        <ClanBattleCeremony
          race={clanCeremony.race}
          clanId={clanCeremony.clanId}
          onOpenRace={() => {
            clanCeremony.dismiss()
            openClanRace()
          }}
          onClose={clanCeremony.dismiss}
        />
      )}
      <LanguageSync />
      {/* Once: «add RANGE to your home screen», after the celebrations and tours,
          on the map only. */}
      <InstallOffer
        blocked={
          !myProfile?.onboardingCompleted ||
          currentScreen !== 'screen-map' ||
          !!geoPlay ||
          showWeekTop ||
          yearTopShown ||
          clanCeremony.show ||
          !!unlockedAchievement ||
          showingTrophyScene ||
          hotTour.show ||
          away !== null
        }
        onToast={showToast}
      />
      {/* Partner windows (PARTNER_EVENTS), each once, for players of that city, after 3 s on the map; one per launch. */}
      <PartnerEventOffer
        city={myProfile?.city ?? null}
        blocked={
          !myProfile?.onboardingCompleted ||
          currentScreen !== 'screen-map' ||
          !!geoPlay ||
          showWeekTop ||
          yearTopShown ||
          clanCeremony.show ||
          !!unlockedAchievement ||
          showingTrophyScene ||
          hotTour.show ||
          away !== null
        }
      />
      {/* Once, from the player's second day: our Telegram channel, chat and
          social networks (and where to find them in the profile). */}
      <SocialOffer
        blocked={
          !myProfile?.onboardingCompleted ||
          currentScreen !== 'screen-map' ||
          !!geoPlay ||
          showWeekTop ||
          yearTopShown ||
          clanCeremony.show ||
          !!unlockedAchievement ||
          showingTrophyScene ||
          hotTour.show ||
          away !== null
        }
        memberSince={myProfile?.createdAt ?? null}
      />
      {/* The week's hot sectors, once per week — a tour over the map after
          onboarding, behind every celebration above. Seen from the moment it
          starts: leaving the map or closing the app halfway ends it for good. */}
      {/* «Пока тебя не было»: right after the celebrations, before the hot-sector
          tour. The map stays at the last sector when it closes. */}
      {away &&
        !geoPlay &&
        currentScreen === 'screen-map' &&
        !showWeekTop &&
        !yearTopShown &&
        !clanCeremony.show &&
        !unlockedAchievement &&
        !showingTrophyScene && (
          <AwayReplay
            events={away.events}
            me={{ name: myProfile?.displayName ?? null, avatarUrl: myProfile?.avatarUrl ?? null, color: myProfile?.territoryColor ?? DEFAULT_TERRITORY_COLOR }}
            play={(moment, onDone) => {
              markAwayReplaySeen(away.newest)
              if (mapHandleRef.current) mapHandleRef.current.playSectorMoment(moment, onDone)
              else onDone()
            }}
            onOpenSector={(id) => mapHandleRef.current?.showTerritory(id)}
            onClose={() => setAway(null)}
          />
        )}
      {hotTour.show &&
        away === null &&
        !geoPlay &&
        myProfile?.onboardingCompleted &&
        currentScreen === 'screen-map' &&
        !showWeekTop &&
        !yearTopShown &&
        !clanCeremony.show &&
        !unlockedAchievement &&
        !showingTrophyScene && (
          <HotSectorsTour
            sectors={hotTour.sectors}
            map={mapHandleRef}
            onStart={hotTour.start}
            onDone={(finished) => {
              hotTour.end()
              if (finished && hotTour.sectors[0]) mapHandleRef.current?.showTerritory(hotTour.sectors[0].id)
            }}
          />
        )}

      {partnerTour.show &&
        partnerTour.point &&
        away === null &&
        !geoPlay &&
        myProfile?.onboardingCompleted &&
        currentScreen === 'screen-map' &&
        !showWeekTop &&
        !yearTopShown &&
        !clanCeremony.show &&
        !unlockedAchievement &&
        !showingTrophyScene && (
          <PartnerIntroTour key={partnerTour.point.id} point={partnerTour.point} map={mapHandleRef} onStart={partnerTour.start} onDone={partnerTour.end} />
        )}

      {geoPlay && currentScreen === 'screen-map' && (
        <GeoMapOverlay
          city={geoCity}
          phase={geoPlay.phase}
          panorama={geoPlay.panorama}
          picked={geoPlay.phase === 'pick' && geoPlay.picked ? (geoSectors.find((t) => t.id === geoPlay.picked) ?? null) : null}
          result={geoPlay.phase === 'reveal' ? geoPlay.result : null}
          neighbour={geoPlay.phase === 'reveal' && isGeoNeighbour(geoPlay.result, geoSectors)}
          sending={submitGeo.isPending}
          error={geoError}
          onSend={sendGeoGuess}
          onBack={endGeoPlay}
          onStory={endGeoPlay}
        />
      )}

      <SpotlightTours
        screen={geoPlay ? 'screen-geo' : currentScreen}
        audience={!myProfile?.onboardingCompleted || firstSteps === undefined ? null : firstSteps?.eligible ? 'newcomer' : 'whatsNew'}
        memberSince={myProfile?.createdAt ?? null}
      />
      {/* No bottom menu on the secret box's own screen either (owner, 25.11.2026): it is a game screen, «Назад» leads out.
          Nor on «Город»: the whole screen is its map (15.12.2026). */}
      {currentScreen !== 'screen-camera' && currentScreen !== 'screen-clan-editor' && currentScreen !== 'screen-clan-chat' && currentScreen !== 'screen-secret-box' && currentScreen !== 'screen-city' && !showingTrophyScene && !(geoPlay && currentScreen === 'screen-map') && (
        <BottomNav
          active={NAV_SCREENS.includes(currentScreen) ? (currentScreen as TabScreenId) : navScreen}
          onNavigate={navClick}
          onPlus={handlePlus}
          plusPending={locating}
          unreadCount={unreadCount}
          clanChatUnread={clanChatUnreadTotal}
          shopRewards={myProfile?.onboardingCompleted ? shopRewards.total : 0}
        />
      )}
    </div>
  )
}

// Owns native-BackButton registration for every screen in the stack (see
// BackButton's registerNative doc) — gated on `current === id` so only the
// actually-visible screen ever holds it, regardless of how many earlier
// screens are still mounted underneath.
// A screen's contents are built the first time it's opened. Building all of
// them at launch meant rendering, and firing the queries of, screens most
// sessions never open — shop, last week's podium, and for admins a
// ~5000-node action log plus the full user list — which is what slowed
// startup on older phones. The .screen wrapper itself always exists, so
// the CSS fade still runs on first open. `eager` is for a screen that has
// to be live from launch whether or not it's opened.
//
// Once built, the contents stay only while the screen is kept (a tab, or
// still in the stack under the top — see keptScreens). A screen left any
// other way lets its contents go UNMOUNT_AFTER_MS later: kept for a whole
// session, every shop, clan, profile and photo ever opened held its
// pictures and canvases, and iOS discarded the page once enough piled up
// (30.10: up to 11 screens, 13 canvases and 351 pictures in a report). The
// delay lets the fade-out finish, a quick return find the screen as it
// was, and work started there (a slot spin, a request) settle first.
// `releaseAfterMs` shortens that for a screen no quick return can reach (the
// catch photo: every opening builds it anew), so its pictures go as soon as
// the fade-out ends. The sector screen too (13.11.2026): «Назад» from it brings
// back the catch photo's original at the same moment, and for 10 s the sector's
// Leaflet map (@2x tiles, its canvases) and catch list stayed beside it — the
// owner's page was discarded right on that «Назад» (activity → photo → sector).
const UNMOUNT_AFTER_MS = 10_000
const KeptScreens = createContext<ReadonlySet<ScreenId>>(new Set())

function Screen({
  id,
  current,
  onBack,
  eager,
  releaseAfterMs = UNMOUNT_AFTER_MS,
  children,
}: {
  id: ScreenId
  current: ScreenId
  onBack?: () => void
  eager?: boolean
  releaseAfterMs?: number
  children: React.ReactNode
}) {
  useTelegramBackButton(current === id ? onBack : undefined)
  const isCurrent = current === id
  const [visited, setVisited] = useState(isCurrent)
  // Set during render, not in an effect, so the first open renders the
  // contents in the same pass instead of flashing an empty screen first.
  if (isCurrent && !visited) setVisited(true)
  const keptScreens = useContext(KeptScreens)
  const kept = eager || isCurrent || keptScreens.has(id)
  useEffect(() => {
    if (kept || !visited) return
    const timer = window.setTimeout(() => setVisited(false), releaseAfterMs)
    return () => window.clearTimeout(timer)
  }, [kept, visited, releaseAfterMs])
  return (
    <div className={`screen${isCurrent ? ' active' : ''}`} id={id}>
      {(eager || visited) && children}
    </div>
  )
}

// Screens where a reload would lose work in progress: the catch being made
// and the clan being built or edited.
const UPDATE_BUSY_SCREENS: ScreenId[] = ['screen-camera', 'screen-confirm', 'screen-clan-editor']

// The launch link (the same params the deep-link effects above open) that
// brings back the screen on top after an update reload. Tabs and screens
// without such a link start from the map, like a fresh launch.
function resumeUrlFor(entry: StackEntry, userPublicId: string | null): string {
  const path = window.location.pathname
  switch (entry.screen) {
    case 'screen-territory':
      return `${path}?territory=${encodeURIComponent(entry.territoryId)}`
    case 'screen-catch-photo':
      return `${path}?catch=${entry.catchId}`
    case 'screen-user-profile':
      return userPublicId ? `${path}?user=${encodeURIComponent(userPublicId)}` : path
    case 'screen-clan':
      return `${path}?clan=${entry.clanId}`
    case 'screen-clan-chat':
      return `${path}?clanchat=${entry.clanId}`
    case 'screen-clan-race':
      return `${path}?race=1`
    case 'screen-last-week':
      return `${path}?lastweek=1`
    case 'screen-challenges':
      return `${path}?challenges=1`
    case 'screen-geo':
      return `${path}?geo=1`
    default:
      return path
  }
}

function LoadingShell() {
  // Новый год (04.12.2026): с выкладки до конца 15.01 — новогодний экран загрузки.
  if (isNewYearActive()) return <NewYearLoading />
  return (
    <div className="app-shell loading-shell">
      {/* eslint-disable-next-line @next/next/no-img-element -- static brand asset, same as MapScreen's brandmark */}
      <img src="/brand/logo_2.svg" alt="RANGE" className="loading-shell-logo" />
      <HexLoader size={1.08} />
    </div>
  )
}

// Edit mode needs the clan's current settings before the editor can seed its
// state from them — this waits for useClan, then mounts the editor once.
function ClanEditorHost({
  mode,
  clanId,
  onBack,
  onDone,
  onShareClan,
}: {
  mode: 'create' | 'edit'
  clanId: number | null
  onBack: () => void
  onDone: (clanId: number) => void
  onShareClan: (clanId: number, name: string, inviteCode?: string | null) => void
}) {
  const { data: clan } = useClan(mode === 'edit' ? clanId : null)
  if (mode === 'edit' && !clan)
    return (
      <div style={{ padding: 40 }}>
        <HexLoader size={0.6} />
      </div>
    )
  return <ClanEditorScreen mode={mode} clan={clan ?? null} onBack={onBack} onDone={onDone} onShareClan={onShareClan} />
}

// Sector centres are 600 m apart — a guess this close to the answer was the
// cell next door.
function isGeoNeighbour(result: GeoResult, sectors: Territory[]): boolean {
  if (result.correct) return false
  const a = sectors.find((t) => t.id === result.guessTerritoryId)
  const b = sectors.find((t) => t.id === result.territoryId)
  if (!a || !b) return false
  const r = (d: number) => (d * Math.PI) / 180
  const h = Math.sin(r(b.lat - a.lat) / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(r(b.lng - a.lng) / 2) ** 2
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h))) <= GEO_NEIGHBOUR_M
}
