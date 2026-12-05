'use client'

import type { CSSProperties } from 'react'
import { createPortal } from 'react-dom'
import { AvatarFrameRing } from '@/components/app-shell/AvatarFrameRing'
import { CoinIcon } from '@/components/app-shell/CoinIcon'
import { StarIcon } from '@/components/app-shell/StarsShop'
import { GlPresetPicker } from '@/components/app-shell/GlShop'
import type { GlFamily } from '@/components/app-shell/glFamilies'
import { joinHeroBg, type GlKit } from '@/lib/data/glKits'
import { kitInsteadLabel } from '@/components/app-shell/GlShop'
import { HeroBgLive } from '@/components/app-shell/HeroBgLive'
import { TerritoryColorPreviewMap } from '@/components/app-shell/TerritoryColorPreviewMap'
import { StyledName } from '@/components/app-shell/StyledName'
import { resolveHeroBackground } from '@/lib/data/heroBackgrounds'
import { jackpotChanceLabel, resolveAvatarFrame } from '@/lib/data/shopItems'
import { thumbUrl } from '@/lib/supabase/imageUrl'
import type { ShopItem } from '@/lib/supabase/queries'
import type { CityId } from '@/lib/data/city'
import { tn } from '@/lib/i18n/runtime'
import { nameInitials } from '@/lib/initials'

export type TryOnLook = {
  displayName: string
  avatarUrl: string | null
  heroBg: string | null
  frame: string | null
  nameStyle: string | null
  territoryColor: string
  city: CityId
}

// «Примерить»: the player's own profile header with one shop item swapped
// in — a background, frame or name style over whatever else they already
// wear — or, for a sector skin, a piece of their city's map with their
// sectors in it, in their colour. Same pieces the real profile and map use
// (HeroBgLive, AvatarFrameRing, StyledName, the color picker's preview map),
// so what's shown is what they'd get.
export function ShopTryOn({
  item,
  look,
  state,
  onBuy,
  onEquip,
  onClose,
  stars,
  oldStars,
  kit,
  glPreset,
  kitBlocked,
  kitOffer,
  glSave,
}: {
  item: ShopItem
  look: TryOnLook
  state: 'equipped' | 'owned' | 'locked'
  onBuy: () => void
  onEquip: () => void
  onClose: () => void
  // Sold only for Telegram Stars (25.11.2026): the price in Stars instead of coins.
  stars?: number
  // Новогодняя скидка (05.12.2026): прежняя цена в Звёздах.
  oldStars?: number | null
  // A kit of the paid live backgrounds: the background, frame and name style of one family at once (glKits.ts).
  kit?: GlKit
  // A live background (or a kit's): its ready presets, changed right here before buying and after.
  glPreset?: { family: GlFamily; value: string; onChange: (preset: string) => void }
  // Part of the kit is already the player's: it can't be bought whole.
  kitBlocked?: boolean
  // The whole kit of this item's family, offered under the buy button of a background, frame or name style.
  kitOffer?: { title: string; stars: number; instead: string; onView: () => void }
  // An owned live background or kit (26.11.2026): a tapped preset is a draft until this button saves it. `dirty` — the
  // draft differs from what is kept; `saved` — the last save went through.
  glSave?: { dirty: boolean; saved: boolean; busy: boolean; onSave: () => void }
}) {
  const bg = resolveHeroBackground(kit ? joinHeroBg(kit.bg, glPreset?.value) : item.category === 'hero_bg' ? joinHeroBg(item.id, glPreset?.value) : look.heroBg)
  const frame = resolveAvatarFrame(kit ? kit.frame : item.category === 'avatar_frame' ? item.id : look.frame)
  const nameStyle = kit ? kit.name : item.category === 'name_style' ? item.id : look.nameStyle
  const initials = nameInitials(look.displayName, 2)

  return createPortal(
    <div className="modal-overlay" onClick={onClose}>
      <div className="tryon-card" onClick={(e) => e.stopPropagation()}>
        {item.category === 'territory_skin' ? (
          <div className="tryon-map">
            <TerritoryColorPreviewMap city={look.city} myTerritoryColor={look.territoryColor} equippedSkin={item.id} />
          </div>
        ) : (
          <div
            className="tryon-hero"
            style={
              {
                background: bg.base,
                '--hero-accent-rgb': bg.accentRgb,
                '--hero-text-rgb': bg.textRgb ?? '255,255,255',
              } as CSSProperties
            }
          >
            <HeroBgLive bg={bg} variant="hero" />
            <div className="tryon-avatar">
              <AvatarFrameRing frame={frame} />
              <div className="profile-avatar">
                {/* eslint-disable-next-line @next/next/no-img-element -- Supabase thumbnail URL, same as the profile avatar */}
                {look.avatarUrl ? <img src={thumbUrl(look.avatarUrl, 240)} alt="" style={{ width: '100%', height: '100%', borderRadius: '50%', objectFit: 'cover' }} /> : initials}
              </div>
            </div>
            <div className="profile-hero-name">
              <StyledName name={look.displayName} styleId={nameStyle} />
            </div>
          </div>
        )}
        <div className="tryon-body">
          <div className="tryon-label">{tn(state === 'locked' ? 'shop.tryonLabel' : 'shop.alreadyOwn')}</div>
          <div className="modal-title">{item.name}</div>
          {glPreset && <GlPresetPicker family={glPreset.family} value={glPreset.value} onChange={glPreset.onChange} owned={!!glSave} />}
          {glSave ? (
            glSave.saved && !glSave.dirty ? (
              <button className="btn-secondary tryon-saved" disabled>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                  <path d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
                {tn('shop.savedOk')}
              </button>
            ) : state === 'owned' ? (
              <button className="btn-primary" onClick={glSave.onSave} disabled={glSave.busy}>
                {kit ? tn('shop.kitEquip') : tn('shop.apply')}
              </button>
            ) : glSave.dirty ? (
              <button className="btn-primary" onClick={glSave.onSave} disabled={glSave.busy}>
                {tn('shop.save')}
              </button>
            ) : (
              <button className="btn-secondary" disabled>
                {kit ? tn('shop.kitWorn') : tn('shop.activeNow')}
              </button>
            )
          ) : kitBlocked ? (
            <p className="kit-part-note" style={{ marginBottom: 10 }}>
              {tn('shop.kitPartOwned')}
            </p>
          ) : state === 'locked' && stars ? (
            <button className="btn-primary shop-price-btn" onClick={onBuy}>
              {tn('shop.buyFor')} <StarIcon size={16} /> {stars}
              {kit ? <span className="kit-instead">{kitInsteadLabel(oldStars)}</span> : oldStars ? <s className="ny-sale-old">{oldStars}</s> : null}
            </button>
          ) : state === 'locked' && !item.purchasable ? (
            <button className="btn-primary" onClick={onBuy}>
              {tn('shop.knockChance', { chance: jackpotChanceLabel() })}
            </button>
          ) : state === 'locked' ? (
            <button className="btn-primary shop-price-btn" onClick={onBuy}>
              {tn('shop.buyFor')} <CoinIcon size={16} /> {item.price}
            </button>
          ) : state === 'owned' ? (
            <button className="btn-primary" onClick={onEquip}>
              {kit ? tn('shop.kitEquip') : item.category === 'hero_bg' || item.category === 'territory_skin' ? tn('shop.apply') : tn('shop.equip')}
            </button>
          ) : (
            <button className="btn-secondary" disabled>
              {tn('shop.alreadyOwn')}
            </button>
          )}
          {kitOffer && (
            <div className="kit-offer">
              <div className="kit-offer-text">
                <div className="kit-offer-title">{kitOffer.title}</div>
                <div className="kit-offer-price">
                  <StarIcon size={13} />
                  <b>{kitOffer.stars}</b>
                  <span className="kit-instead">{kitOffer.instead}</span>
                </div>
              </div>
              <button className="btn-secondary kit-offer-btn" onClick={kitOffer.onView}>
                {tn('shop.kitViewShort')}
              </button>
            </div>
          )}
          <button className="btn-secondary" style={{ marginTop: 8 }} onClick={onClose}>
            {tn('common.close')}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
