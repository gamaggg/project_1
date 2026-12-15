'use client'

import { HexLoader } from '@/components/app-shell/HexLoader'
import { useState, type ReactNode } from 'react'
import { useSharePreview, useSectorsGeometry } from '@/lib/supabase/queries'
import type { GuestShare } from '@/lib/guestShare'
import type { AchievementPreview, CatchPreview, ClanPreview, PreviewCatch, TerritoryPreview, UserPreview } from '@/lib/data/sharePreview'
import type { Territory, TerritoryKind } from '@/lib/data/types'
import { KIND_LABEL, CATEGORY_GRADIENT, localSpeciesNameLoose, type SpeciesCategory } from '@/lib/data/species'
import { formatCatchMeta, formatWhen } from '@/lib/format'
import { thumbUrl } from '@/lib/supabase/imageUrl'
import { TerritoryThumbnailMapView } from '@/components/app-shell/TerritoryThumbnailMapView'
import { ClanHero } from '@/components/app-shell/ClanHero'
import { ClanCrest } from '@/components/app-shell/ClanCrest'
import { HexBadge } from '@/components/app-shell/HexBadge'
import { FishIcon, ACH_ICONS } from '@/components/app-shell/icons'
import { CLAN_ROLE_LABEL, type ClanRole } from '@/lib/data/clanLevels'
import { computeAchievements } from '@/lib/data/achievements'
import { DEFAULT_TERRITORY_COLOR } from '@/lib/data/territoryColors'
import { tn } from '@/lib/i18n'
import { CITIES, asCityId, cityForSectorId } from '@/lib/data/city'
import { nameInitials } from '@/lib/initials'

const BONUS = 100

function initials(name: string | null) {
  return nameInitials(name ?? tn('common.angler'), 2)
}

function Avatar({ url, name, size = 40 }: { url: string | null; name: string | null; size?: number }) {
  return (
    <span className="guest-avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}>
      {url ? <img src={thumbUrl(url, 96)} alt="" loading="lazy" decoding="async" /> : initials(name)}
    </span>
  )
}

function CatchRow({ c, onLocked }: { c: PreviewCatch; onLocked: () => void }) {
  const meta = formatCatchMeta(c.length_cm, c.weight_kg)
  return (
    <button className="guest-catch tap-scale" onClick={onLocked}>
      <span className="fish-thumb" style={{ width: 48, height: 48, background: c.photo_url ? undefined : CATEGORY_GRADIENT[(c.category as SpeciesCategory) ?? 'marine'] }}>
        {c.photo_url ? <img src={thumbUrl(c.photo_url, 160)} alt="" loading="lazy" decoding="async" /> : <FishIcon size={18} />}
      </span>
      <span className="guest-catch-text">
        <b>{(c.species ? localSpeciesNameLoose(c.species) : null) ?? tn('guest.fish')}</b>
        <span>
          {c.user.display_name ?? tn('common.angler')}
          {meta ? ` · ${meta}` : ''}
        </span>
      </span>
      <span className="guest-catch-when">{formatWhen(c.caught_at)}</span>
    </button>
  )
}

// A «Поделиться» link opened without an account: the shared screen itself,
// read-only, with a sign-up panel pinned underneath. Everything that would
// act or lead elsewhere (a profile, a catch, the map) asks to sign in
// first — there's no way out to the rest of the app until they do. Sector
// coordinates stay hidden: the point and the route come with an account.
export function GuestShareScreen({ share, onSignUp, onSignIn }: { share: GuestShare; onSignUp: () => void; onSignIn: () => void }) {
  const { data, isLoading } = useSharePreview(share.kind, share.key)
  const [nudge, setNudge] = useState<string | null>(null)
  const bonus = !!share.ref
  const locked = (what: string) => () => setNudge(what)

  let body: ReactNode = null
  let lead = tn('guest.leadDefault')
  let sub = bonus ? tn('guest.subDefaultBonus', { bonus: BONUS }) : tn('guest.subDefault')

  // A shared catch is shown full-screen, like the catch screen inside the app.
  const reel = share.kind === 'catch' && !isLoading && !!data

  if (isLoading) {
    body = (
      <div className="guest-empty">
        <HexLoader size={0.6} />
      </div>
    )
  } else if (!data) {
    body = (
      <div className="guest-empty">
        <b>{tn('guest.empty')}</b>
        <span>{tn('guest.emptyText')}</span>
      </div>
    )
  } else if (share.kind === 'territory') {
    const t = data as TerritoryPreview
    body = <TerritoryBody t={t} onLocked={locked} />
    lead = t.owner ? tn('guest.sectorHeld', { name: t.owner.display_name ?? tn('common.angler') }) : tn('guest.sectorFree')
    sub = t.owner
      ? bonus
        ? tn('guest.sectorTakeBonus', { bonus: BONUS })
        : tn('guest.sectorTake')
      : bonus
        ? tn('guest.sectorClaimBonus', { bonus: BONUS })
        : tn('guest.sectorClaim')
  } else if (share.kind === 'user') {
    const u = data as UserPreview
    body = <UserBody u={u} onLocked={locked} />
    lead = tn('guest.userLead', { name: u.display_name ?? tn('common.angler') })
    sub = bonus ? tn('guest.userSubBonus', { bonus: BONUS }) : tn('guest.userSub')
  } else if (share.kind === 'catch') {
    const c = data as CatchPreview
    body = <CatchBody c={c} onLocked={locked} />
    lead = tn('guest.catchLead')
    sub = bonus ? tn('guest.catchSubBonus', { bonus: BONUS }) : tn('guest.catchSub')
  } else if (share.kind === 'clan') {
    const c = data as ClanPreview
    body = <ClanBody c={c} onLocked={locked} />
    lead = share.invite ? tn('guest.clanLeadInvite', { name: c.name }) : tn('guest.clanLead', { name: c.name })
    sub = bonus ? tn('guest.clanSubBonus', { bonus: BONUS }) : tn('guest.clanSub')
  } else if (share.kind === 'achievement') {
    const a = data as AchievementPreview
    body = <AchievementBody a={a} onLocked={locked} />
    lead = tn('guest.achLead')
    sub = bonus ? tn('guest.achSubBonus', { bonus: BONUS }) : tn('guest.achSub')
  }

  return (
    <div className={`guest-share${reel ? ' is-reel' : ''}`}>
      <div className="guest-share-scroll">
        {!reel && (
          <div className="guest-topbar">
            {/* eslint-disable-next-line @next/next/no-img-element -- static brand asset */}
            <img src="/brand/logo_2.svg" alt="RANGE" className="guest-logo" />
            <span>{tn('guest.tagline')}</span>
          </div>
        )}
        {body}
      </div>

      <div className="guest-cta">
        <div className="guest-cta-lead">{lead}</div>
        <div className="guest-cta-sub">{sub}</div>
        <div className="guest-cta-actions">
          <button className="btn-primary" onClick={onSignUp}>
            {tn('guest.signUp')}
          </button>
          <button className="btn-secondary guest-cta-signin" onClick={onSignIn}>
            {tn('guest.signIn')}
          </button>
        </div>
      </div>

      {nudge && (
        <div className="modal-overlay guest-nudge-overlay" onClick={() => setNudge(null)}>
          <div className="modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-title">{nudge}</div>
            <div className="modal-body">
              {bonus ? tn('guest.lockedBonus', { bonus: BONUS }) : tn('guest.locked')}
            </div>
            <button className="btn-primary" onClick={onSignUp}>
              {tn('guest.signUp')}
            </button>
            <button className="comments-dialog-cancel" onClick={onSignIn}>
              {tn('guest.haveAccount')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function TerritoryBody({ t, onLocked }: { t: TerritoryPreview; onLocked: (what: string) => () => void }) {
  const { data: geometry } = useSectorsGeometry(cityForSectorId(t.id))
  const corners = t.corners ?? geometry?.sectors.find((g) => g.id === t.id)?.corners ?? null
  // Only what the static mini-map reads; no coordinates beyond the outline.
  const territory: Territory | null = corners
    ? {
        id: t.id,
        kind: t.kind as TerritoryKind,
        lat: 0,
        lng: 0,
        corners,
        status: t.owner ? 'other' : 'free',
        ownerId: t.owner ? 'owner' : null,
        ownerAvatarUrl: t.owner?.avatar_url ?? null,
        ownerDisplayName: t.owner?.display_name ?? null,
        catchCount: t.catch_count,
        lastCatchAt: t.last_catch_at,
        shieldUntil: t.shield_until,
        ownerEquippedSkin: null,
        ownerColor: null,
        ownerClanId: t.clan?.id ?? null,
        ownerClanName: t.clan?.name ?? null,
        ownerClanCrest: t.clan?.crest ?? null,
        coHolders: (t.co_holders ?? []).map((h) => ({ id: h.id, avatarUrl: h.avatar_url, displayName: h.display_name, isMe: false, equippedSkin: null, color: null })),
        capturerId: null,
        hotUntil: null,
        legendId: null,
        defense: 0,
      }
    : null

  return (
    <>
      {territory && (
        <div className="guest-hero-map">
          <TerritoryThumbnailMapView
            territory={territory}
            myTerritoryColor={DEFAULT_TERRITORY_COLOR}
            ownerAvatarUrl={t.owner?.avatar_url ?? null}
            ownerInitials={initials(t.owner?.display_name ?? null)}
          />
        </div>
      )}
      <div className="guest-card">
        <div className="page-title" style={{ marginTop: 2 }}>
          {tn('guest.sectorTitle', { id: t.id })}
        </div>
        <div className="page-sub" style={{ marginBottom: 0 }}>
          {KIND_LABEL[t.kind as TerritoryKind] ?? t.kind}
        </div>
        {t.owner ? (
          <button className="guest-owner tap-scale" onClick={onLocked(tn('guest.profileAfter'))}>
            <Avatar url={t.owner.avatar_url} name={t.owner.display_name} size={44} />
            <span>
              <small>{tn('guest.ownerLabel')}</small>
              <b>{t.owner.display_name ?? tn('common.angler')}</b>
            </span>
          </button>
        ) : (
          <div className="guest-free">{tn('guest.free')}</div>
        )}
        {t.clan && (
          <div className="guest-clan-line">
            <ClanCrest crest={t.clan.crest} size={24} />
            <span>
              {tn('sector.clanPre')}<b>{tn('sector.qOpen')}{t.clan.name}{tn('sector.qClose')}</b>
            </span>
          </div>
        )}
        <button className="guest-locked tap-scale" onClick={onLocked(tn('guest.pinAfter'))}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="5" y="11" width="14" height="9" rx="2" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          <span>{tn('guest.pinAfterText')}</span>
        </button>
        <div className="guest-stats">
          <div>
            <b>{t.catch_count}</b>
            <span>{tn('guest.catchesLower')}</span>
          </div>
          <div>
            <b>{t.last_catch_at ? formatWhen(t.last_catch_at) : '—'}</b>
            <span>{tn('guest.lastLower')}</span>
          </div>
        </div>
      </div>
      {t.recent.length > 0 && (
        <div className="guest-section">
          <div className="guest-section-title">{tn('guest.recentHere')}</div>
          {t.recent.map((c) => (
            <CatchRow key={c.id} c={c} onLocked={onLocked(tn('guest.fullCatchAfter'))} />
          ))}
        </div>
      )}
    </>
  )
}

function UserBody({ u, onLocked }: { u: UserPreview; onLocked: (what: string) => () => void }) {
  return (
    <>
      <div className="guest-card guest-profile">
        <Avatar url={u.avatar_url} name={u.display_name} size={84} />
        <div className="guest-profile-name">{u.display_name ?? tn('common.angler')}</div>
        <div className="guest-profile-meta">
          {CITIES[asCityId(u.city)].name}
          {u.public_id ? ` · ID ${u.public_id}` : ''}
        </div>
        {u.clan && (
          <div className="guest-clan-line" style={{ justifyContent: 'center' }}>
            <ClanCrest crest={u.clan.crest} size={22} />
            <span>
              {tn('map.clan')} <b>{tn('sector.qOpen')}{u.clan.name}{tn('sector.qClose')}</b>
            </span>
          </div>
        )}
        <div className="guest-stats">
          <div>
            <b>{u.sectors}</b>
            <span>{tn('guest.sectorsLower')}</span>
          </div>
          <div>
            <b>{u.catches}</b>
            <span>{tn('guest.catchesLower')}</span>
          </div>
        </div>
      </div>
      {u.recent.length > 0 && (
        <div className="guest-section">
          <div className="guest-section-title">{tn('guest.recent')}</div>
          <div className="guest-grid">
            {u.recent.map((c) => (
              <button key={c.id} className="guest-grid-item tap-scale" onClick={onLocked(tn('guest.fullCatchAfter'))}>
                {c.photo_url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- same thumb pipeline as the rest of the app
                  <img src={thumbUrl(c.photo_url, 240)} alt={c.species ? localSpeciesNameLoose(c.species) : ''} loading="lazy" decoding="async" />
                ) : (
                  <FishIcon size={20} />
                )}
                <span>{(c.species ? localSpeciesNameLoose(c.species) : null) ?? tn('guest.fish')}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  )
}

// A shared catch looks like the catch screen players see (CatchPhotoScreen): the photo over the
// whole screen, who/what/where at the bottom left, like and comments at the right. Everything
// that would act asks to sign in first.
function CatchBody({ c, onLocked }: { c: CatchPreview; onLocked: (what: string) => () => void }) {
  const meta = formatCatchMeta(c.length_cm, c.weight_kg)
  const species = (c.species ? localSpeciesNameLoose(c.species) : null) ?? tn('guest.catchTitle')
  const name = c.user.display_name ?? tn('common.angler')
  const photo = c.photo_url ? thumbUrl(c.photo_url, 960) : null
  return (
    <div className="guest-reel catch-reel">
      {photo ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element -- same thumb pipeline as the rest of the app */}
          <img className="guest-reel-bg" src={photo} alt="" aria-hidden decoding="async" />
          {/* eslint-disable-next-line @next/next/no-img-element -- same thumb pipeline as the rest of the app */}
          <img className="guest-reel-photo" src={photo} alt={species} decoding="async" />
        </>
      ) : (
        <div className="guest-reel-photo guest-reel-nophoto" style={{ background: CATEGORY_GRADIENT[(c.category as SpeciesCategory) ?? 'marine'] }}>
          <FishIcon size={44} />
        </div>
      )}
      <div className="catch-reel-top" />
      <div className="catch-reel-shade" />
      <div className="guest-reel-brand">
        {/* eslint-disable-next-line @next/next/no-img-element -- static brand asset */}
        <img src="/brand/logo_2.svg" alt="RANGE" className="guest-logo" />
        <span>{tn('guest.tagline')}</span>
      </div>

      <div className="catch-reel-rail">
        <div className="reel-act-col">
          <button className="reel-act tap-scale" onClick={onLocked(tn('guest.likeAfter'))} aria-label={tn('guest.likeAfter')}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
            </svg>
          </button>
          <span className="reel-count">{c.likes}</span>
        </div>
        <div className="reel-act-col">
          <button className="reel-act tap-scale" onClick={onLocked(tn('guest.commentsAfter'))} aria-label={tn('guest.commentsAfter')}>
            <svg width="29" height="29" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 9 9 0 0 1-4-.9L3 20l1.1-4a8.4 8.4 0 0 1-1.1-4.5A8.5 8.5 0 0 1 12 3a8.5 8.5 0 0 1 9 8.5z" />
            </svg>
          </button>
          <span className="reel-count">{c.comments}</span>
        </div>
      </div>

      <div className="catch-reel-info">
        <div className="reel-author-row">
          <button className="reel-author" onClick={onLocked(tn('guest.profileAfter'))}>
            <span className="reel-avatar" aria-hidden>
              {/* eslint-disable-next-line @next/next/no-img-element -- same thumb pipeline as the rest of the app */}
              {c.user.avatar_url ? <img src={thumbUrl(c.user.avatar_url, 96)} alt="" loading="lazy" decoding="async" /> : nameInitials(name, 1)}
            </span>
            <span className="reel-author-name">{name}</span>
          </button>
        </div>
        <div className="reel-species">
          {species}
          {meta && <span className="reel-meta">{meta}</span>}
        </div>
        <div className="reel-where">
          <span>
            {tn('guest.sectorLine')}
            <b className="reel-sector">{c.territory_id}</b>
          </span>
          <span>· {formatWhen(c.caught_at)}</span>
        </div>
      </div>
    </div>
  )
}

function ClanBody({ c, onLocked }: { c: ClanPreview; onLocked: (what: string) => () => void }) {
  return (
    <>
      <ClanHero crest={c.crest} name={c.name} motto={c.motto} background={c.background}>
        <div className="clan-chips">
          <span className="clan-chip">{tn('guest.level', { level: c.level })}</span>
          <span className="clan-chip">{tn('guest.trophies', { count: c.trophies })}</span>
          <span className="clan-chip">
            {c.members}/{c.capacity}
          </span>
          <span className="clan-chip">{CITIES[asCityId(c.city)].name}</span>
        </div>
      </ClanHero>
      {c.top.length > 0 && (
        <div className="guest-section">
          <div className="guest-section-title">{tn('guest.members')}</div>
          {c.top.map((m, i) => (
            <button key={i} className="guest-member tap-scale" onClick={onLocked(tn('guest.profileAfter'))}>
              <Avatar url={m.avatar_url} name={m.display_name} size={38} />
              <b>{m.display_name ?? tn('common.angler')}</b>
              {m.role !== 'member' && <span>{CLAN_ROLE_LABEL[m.role as ClanRole]}</span>}
            </button>
          ))}
        </div>
      )}
    </>
  )
}

function AchievementBody({ a, onLocked }: { a: AchievementPreview; onLocked: (what: string) => () => void }) {
  // Titles and texts live with the achievements themselves; which one — from the link.
  const meta = computeAchievements([], { myTerritories: [], allTerritories: [], followersCount: 0, claimedFromOthers: false }, 'batumi').find(
    (x) => x.icon === a.icon
  )
  return (
    <div className="guest-card guest-achievement">
      <div className="guest-ach-badge">
        <HexBadge unlocked icon={ACH_ICONS[a.icon] ?? null} strokeWidth={3} />
      </div>
      <div className="guest-profile-name">{meta?.title ?? tn('guest.achievement')}</div>
      {meta?.desc && <div className="guest-profile-meta">{meta.desc}</div>}
      {meta?.flavor && <div className="guest-ach-flavor">«{meta.flavor}»</div>}
      <button className="guest-owner tap-scale" style={{ justifyContent: 'center' }} onClick={onLocked(tn('guest.profileAfter'))}>
        <Avatar url={a.avatar_url} name={a.display_name} size={36} />
        <span>
          <small>{tn('guest.opened')}</small>
          <b>{a.display_name ?? tn('common.angler')}</b>
        </span>
      </button>
    </div>
  )
}
