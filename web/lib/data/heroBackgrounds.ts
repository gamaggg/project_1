import { tnd } from '@/lib/i18n/runtime'
import type { PremiumBackgroundKind } from '@/components/app-shell/PremiumBackgrounds'
import { GL_FAMILY_IDS, GL_LOOKS, glBgId, splitHeroBg } from '@/lib/data/glKits'

// Presets for the profile hero panel's background (see ChangeColorModal) —
// same "swatch, not free-form picker" approach as territoryColors.ts, and for
// the same reason: free colors would risk unreadable hero text, so every
// preset here is pre-tuned for the text colour it declares (white by
// default via textRgb's fallback — see globals.css's --hero-text-rgb — dark
// ink only for the one light-background preset, aurora-light). Chosen once,
// stored on the profile (hero_bg), and shown to every viewer of that
// profile — not just the owner (see profiles_with_stats).
// accentRgb is "R,G,B" (no alpha, no rgba() wrapper) — consumed as
// rgba(var(--hero-accent-rgb), <alpha>) so the avatar's glow and the hero's
// own animated background glow (globals.css) can each compose their own
// alpha instead of baking one in.
//
// `css` is the full combined look (radial glow + base) — used for the
// static swatches/preview bar in ChangeColorModal, where a still image
// benefits from the glow baked in. `base` is just the dark gradient/pattern
// with no radial — the actual hero panel uses this and layers its own
// *animated* glow on top via .profile-hero::before instead, so the glow can
// breathe without needing to animate the whole multi-layer background.
// `animated` marks the presets rendered with a live component (see
// HeroBgLive.tsx) instead of a plain CSS background — base/css still stay
// filled in for them as the pre-JS-paint fallback and the static picker
// preview swatch's/Shop card's own background-image. `kind` picks which
// live component HeroBgLive renders ('waves' is the default/legacy value,
// so the original 4 waves-* entries below don't need to spell it out); the
// *Color/*Gradient fields are that kind's own palette, unused by any other
// kind.
export type HeroBackground = {
  id: string
  label: string
  base: string
  css: string
  accentRgb: string
  animated?: boolean
  // 'gl' — the paid WebGL families (glFamilies.tsx): glFamily picks the scene, glPreset the ready preset the player chose
  // (resolveHeroBackground fills it in from the stored «id~preset»).
  kind?: 'waves' | 'aurora' | 'circles' | 'halftone' | 'bubbles' | 'fireflies' | 'gl' | PremiumBackgroundKind
  glFamily?: string
  glPreset?: string
  waveColors?: string[]
  waveBackgroundFill?: string
  auroraGradient?: string
  auroraLight?: boolean
  ringColor?: string
  dotColor?: string
  bubbleColor?: string
  fireflyColor?: string
  // "R,G,B" like accentRgb, consumed as rgb(var(--hero-text-rgb)) /
  // rgba(var(--hero-text-rgb), alpha) by every hero text/icon rule in
  // globals.css. Omitted almost everywhere — .profile-hero's own base rule
  // already defaults it to white — and set only by aurora-light, the one
  // preset light enough to need dark ink instead.
  textRgb?: string
}

export const HERO_BACKGROUNDS: HeroBackground[] = [
  {
    id: 'default',
    get label() {
      return tnd('heroBg.default')
    },
    base: 'linear-gradient(180deg,#1E1E24,#111114 82%)',
    css: 'radial-gradient(120% 85% at 50% -15%, rgba(252,82,0,.5), rgba(252,82,0,0) 60%), linear-gradient(180deg,#1E1E24,#111114 82%)',
    accentRgb: '252,82,0',
  },
  {
    id: 'ocean',
    get label() {
      return tnd('heroBg.ocean')
    },
    base: 'linear-gradient(180deg,#12242E,#0A1216 82%)',
    css: 'radial-gradient(120% 85% at 50% -15%, rgba(62,123,250,.5), rgba(62,123,250,0) 60%), linear-gradient(180deg,#12242E,#0A1216 82%)',
    accentRgb: '62,123,250',
  },
  {
    id: 'forest',
    get label() {
      return tnd('heroBg.forest')
    },
    base: 'linear-gradient(180deg,#132A1E,#0B1610 82%)',
    css: 'radial-gradient(120% 85% at 50% -15%, rgba(60,180,110,.45), rgba(60,180,110,0) 60%), linear-gradient(180deg,#132A1E,#0B1610 82%)',
    accentRgb: '60,180,110',
  },
  {
    id: 'dusk',
    get label() {
      return tnd('heroBg.dusk')
    },
    base: 'linear-gradient(180deg,#221E2E,#131018 82%)',
    css: 'radial-gradient(120% 85% at 50% -15%, rgba(168,142,245,.45), rgba(168,142,245,0) 60%), linear-gradient(180deg,#221E2E,#131018 82%)',
    accentRgb: '168,142,245',
  },
  {
    id: 'crimson',
    get label() {
      return tnd('heroBg.crimson')
    },
    base: 'linear-gradient(180deg,#2A1416,#160B0C 82%)',
    css: 'radial-gradient(120% 85% at 50% -15%, rgba(230,57,70,.45), rgba(230,57,70,0) 60%), linear-gradient(180deg,#2A1416,#160B0C 82%)',
    accentRgb: '230,57,70',
  },
  {
    id: 'mono',
    get label() {
      return tnd('heroBg.mono')
    },
    base: 'linear-gradient(180deg,#26262B,#101012 82%)',
    css: 'linear-gradient(180deg,#26262B,#101012 82%)',
    accentRgb: '255,255,255',
  },
  {
    id: 'teal',
    get label() {
      return tnd('heroBg.teal')
    },
    base: 'linear-gradient(180deg,#102A28,#081615 82%)',
    css: 'radial-gradient(120% 85% at 50% -15%, rgba(45,212,191,.5), rgba(45,212,191,0) 60%), linear-gradient(180deg,#102A28,#081615 82%)',
    accentRgb: '45,212,191',
  },
  {
    id: 'rose',
    get label() {
      return tnd('heroBg.rose')
    },
    base: 'linear-gradient(180deg,#2A1420,#160A12 82%)',
    css: 'radial-gradient(120% 85% at 50% -15%, rgba(236,72,153,.45), rgba(236,72,153,0) 60%), linear-gradient(180deg,#2A1420,#160A12 82%)',
    accentRgb: '236,72,153',
  },
  {
    id: 'waves',
    get label() {
      return tnd('heroBg.waves')
    },
    base: 'linear-gradient(180deg,#241207,#120901 82%)',
    css: 'linear-gradient(180deg,#241207,#120901 82%)',
    accentRgb: '252,82,0',
    animated: true,
    waveColors: ['#FC5200', '#FF7A38', '#FF9A52', '#C7430B'],
    waveBackgroundFill: '#1B0F04',
  },
  {
    id: 'waves-ocean',
    get label() {
      return tnd('heroBg.waves_ocean')
    },
    base: 'linear-gradient(180deg,#0A1B2E,#040D17 82%)',
    css: 'linear-gradient(180deg,#0A1B2E,#040D17 82%)',
    accentRgb: '62,123,250',
    animated: true,
    waveColors: ['#3E7BFA', '#5B9BFF', '#7AB8FF', '#2557C7'],
    waveBackgroundFill: '#040D17',
  },
  {
    id: 'waves-purple',
    get label() {
      return tnd('heroBg.waves_purple')
    },
    base: 'linear-gradient(180deg,#1C0F30,#0D0718 82%)',
    css: 'linear-gradient(180deg,#1C0F30,#0D0718 82%)',
    accentRgb: '168,142,245',
    animated: true,
    waveColors: ['#8B5CF6', '#A78BFA', '#C4B5FD', '#6D28D9'],
    waveBackgroundFill: '#0D0718',
  },
  {
    id: 'waves-pink',
    get label() {
      return tnd('heroBg.waves_pink')
    },
    base: 'linear-gradient(180deg,#2A0F22,#180712 82%)',
    css: 'linear-gradient(180deg,#2A0F22,#180712 82%)',
    accentRgb: '236,72,153',
    animated: true,
    waveColors: ['#EC4899', '#F472B6', '#F9A8D4', '#BE185D'],
    waveBackgroundFill: '#180712',
  },
  // Aurora — slow-drifting diagonal colour bands (a repeating-linear-gradient
  // whose background-position animates, see HeroBgLive.tsx/AuroraBackground.tsx
  // and .hero-aurora-layer in globals.css). `default` keeps the original
  // teal/emerald ramp; the other three are the same effect recoloured into
  // the brand's own orange, plus pink and blue, each paired with the same
  // dark base its waves-* counterpart already uses.
  {
    id: 'aurora',
    get label() {
      return tnd('heroBg.aurora')
    },
    base: 'linear-gradient(180deg,#102A28,#081615 82%)',
    css: 'linear-gradient(180deg,#102A28,#081615 82%)',
    accentRgb: '20,184,166',
    animated: true,
    kind: 'aurora',
    auroraGradient: 'repeating-linear-gradient(100deg,#10b981 10%,#34d399 15%,#6ee7b7 20%,#2dd4bf 25%,#14b8a6 30%)',
  },
  {
    id: 'aurora-orange',
    get label() {
      return tnd('heroBg.aurora_orange')
    },
    base: 'linear-gradient(180deg,#241207,#120901 82%)',
    css: 'linear-gradient(180deg,#241207,#120901 82%)',
    accentRgb: '252,82,0',
    animated: true,
    kind: 'aurora',
    auroraGradient: 'repeating-linear-gradient(100deg,#FC5200 10%,#FF7A38 15%,#FF9A52 20%,#FFB347 25%,#C7430B 30%)',
  },
  {
    id: 'aurora-pink',
    get label() {
      return tnd('heroBg.aurora_pink')
    },
    base: 'linear-gradient(180deg,#2A0F22,#180712 82%)',
    css: 'linear-gradient(180deg,#2A0F22,#180712 82%)',
    accentRgb: '236,72,153',
    animated: true,
    kind: 'aurora',
    auroraGradient: 'repeating-linear-gradient(100deg,#EC4899 10%,#F472B6 15%,#F9A8D4 20%,#DB2777 25%,#BE185D 30%)',
  },
  {
    id: 'aurora-blue',
    get label() {
      return tnd('heroBg.aurora_blue')
    },
    base: 'linear-gradient(180deg,#0A1B2E,#040D17 82%)',
    css: 'linear-gradient(180deg,#0A1B2E,#040D17 82%)',
    accentRgb: '62,123,250',
    animated: true,
    kind: 'aurora',
    auroraGradient: 'repeating-linear-gradient(100deg,#3E7BFA 10%,#5B9BFF 15%,#7AB8FF 20%,#1E4FBF 25%,#2557C7 30%)',
  },
  // The reference (shadcn.io/view/backgrounds/aurora) actually renders on a
  // near-white ground by default, not dark — every other preset here is
  // tuned dark for white hero text, so this is the one exception: a near-
  // white base, dark ink (textRgb), and the aurora layer itself switched to
  // multiply blending (auroraLight — screen blending, right for the dark
  // presets above, would just wash out to white here).
  {
    id: 'aurora-light',
    get label() {
      return tnd('heroBg.aurora_light')
    },
    base: 'linear-gradient(180deg,#FAFAF8,#F1F1ED 82%)',
    css: 'linear-gradient(180deg,#FAFAF8,#F1F1ED 82%)',
    accentRgb: '20,184,166',
    textRgb: '23,24,27',
    animated: true,
    kind: 'aurora',
    // Unlike the dark presets' gradient (opaque wall-to-wall colour, meant
    // to glow via `screen` blending), this one bakes real transparent gaps
    // between the colour bands — over a near-white base, an opaque gradient
    // (even blended) just reads as a flat colour wash; actual transparency
    // is what lets the white ground show through as the reference's own
    // background does.
    auroraGradient:
      'repeating-linear-gradient(100deg,transparent 0%,transparent 20%,#10b981 26%,#34d399 30%,#6ee7b7 34%,#2dd4bf 38%,#14b8a6 42%,transparent 48%,transparent 100%)',
    auroraLight: true,
  },
  // Same light treatment as aurora-light — near-white base, transparent-gap
  // gradient, dark ink — recoloured into the brand's own orange, plus pink
  // and blue, mirroring the dark aurora family's own 3 extra colours.
  {
    id: 'aurora-light-orange',
    get label() {
      return tnd('heroBg.aurora_light_orange')
    },
    base: 'linear-gradient(180deg,#FAFAF8,#F1F1ED 82%)',
    css: 'linear-gradient(180deg,#FAFAF8,#F1F1ED 82%)',
    accentRgb: '252,82,0',
    textRgb: '23,24,27',
    animated: true,
    kind: 'aurora',
    auroraGradient:
      'repeating-linear-gradient(100deg,transparent 0%,transparent 20%,#FC5200 26%,#FF7A38 30%,#FF9A52 34%,#FFB347 38%,#C7430B 42%,transparent 48%,transparent 100%)',
    auroraLight: true,
  },
  {
    id: 'aurora-light-pink',
    get label() {
      return tnd('heroBg.aurora_light_pink')
    },
    base: 'linear-gradient(180deg,#FAFAF8,#F1F1ED 82%)',
    css: 'linear-gradient(180deg,#FAFAF8,#F1F1ED 82%)',
    accentRgb: '236,72,153',
    textRgb: '23,24,27',
    animated: true,
    kind: 'aurora',
    auroraGradient:
      'repeating-linear-gradient(100deg,transparent 0%,transparent 20%,#EC4899 26%,#F472B6 30%,#F9A8D4 34%,#DB2777 38%,#BE185D 42%,transparent 48%,transparent 100%)',
    auroraLight: true,
  },
  {
    id: 'aurora-light-blue',
    get label() {
      return tnd('heroBg.aurora_light_blue')
    },
    base: 'linear-gradient(180deg,#FAFAF8,#F1F1ED 82%)',
    css: 'linear-gradient(180deg,#FAFAF8,#F1F1ED 82%)',
    accentRgb: '62,123,250',
    textRgb: '23,24,27',
    animated: true,
    kind: 'aurora',
    auroraGradient:
      'repeating-linear-gradient(100deg,transparent 0%,transparent 20%,#3E7BFA 26%,#5B9BFF 30%,#7AB8FF 34%,#1E4FBF 38%,#2557C7 42%,transparent 48%,transparent 100%)',
    auroraLight: true,
  },
  // Circles — slow concentric rotating arcs (CirclesBackground.tsx), a cool
  // indigo so it reads as its own thing next to the warmer aurora family.
  {
    id: 'circles',
    get label() {
      return tnd('heroBg.circles')
    },
    base: 'linear-gradient(180deg,#141A30,#0A0D1A 82%)',
    css: 'linear-gradient(180deg,#141A30,#0A0D1A 82%)',
    accentRgb: '124,140,255',
    animated: true,
    kind: 'circles',
    ringColor: '#7C8CFF',
  },
  // Halftone — a dot grid whose dot size follows a slow-orbiting focal point
  // (HalftoneBackground.tsx), in the brand's own orange over a neutral base
  // so the dots themselves carry all the colour.
  {
    id: 'halftone',
    get label() {
      return tnd('heroBg.halftone')
    },
    base: 'linear-gradient(180deg,#26262B,#101012 82%)',
    css: 'linear-gradient(180deg,#26262B,#101012 82%)',
    accentRgb: '252,82,0',
    animated: true,
    kind: 'halftone',
    dotColor: '#FC5200',
  },
  // Premium (800+) — whole little scenes, each painted on one canvas with
  // its own fixed palette (PremiumBackgrounds.tsx); base/css are the same
  // ground as the scene, for the first paint and the picker swatch.
  // The paid live families (25.11.2026): seven backgrounds on a WebGL runner, each with its ready presets.
  ...GL_FAMILY_IDS.map(
    (f): HeroBackground => ({
      id: glBgId(f),
      get label() {
        return tnd(`heroBg.${glBgId(f)}`)
      },
      base: 'linear-gradient(180deg,#050912,#03060D)',
      css: `radial-gradient(70% 60% at 70% 70%, rgba(${GL_LOOKS[f].accent},.35), transparent 70%), linear-gradient(180deg,#050912,#03060D)`,
      accentRgb: GL_LOOKS[f].accent,
      animated: true,
      kind: 'gl',
      glFamily: f,
    }),
  ),
  // Новый год (04.12.2026, 150 ⭐, до 15 января): «Салют в полночь» — живой фон с пресетами (glFamilies.tsx).
  {
    id: 'bg_gl_salute',
    get label() {
      return tnd('heroBg.bg_gl_salute')
    },
    base: 'linear-gradient(180deg,#0B1230,#050814)',
    css: 'radial-gradient(60% 50% at 65% 30%, rgba(255,210,94,.35), transparent 70%), linear-gradient(180deg,#0B1230,#050814)',
    accentRgb: '255,210,94',
    animated: true,
    kind: 'gl',
    glFamily: 'salute',
  },
  {
    id: 'deepwater',
    get label() {
      return tnd('heroBg.deepwater')
    },
    base: 'linear-gradient(180deg,#0E4A5C,#082A38 55%,#03121A)',
    css: 'linear-gradient(180deg,#0E4A5C,#082A38 55%,#03121A)',
    accentRgb: '56,189,248',
    animated: true,
    kind: 'deep',
  },
  {
    id: 'moonpath',
    get label() {
      return tnd('heroBg.moonpath')
    },
    base: 'linear-gradient(180deg,#070B26,#1B2560 60%,#0C1440 60%,#03061A)',
    css: 'linear-gradient(180deg,#070B26,#1B2560 60%,#0C1440 60%,#03061A)',
    accentRgb: '200,210,255',
    animated: true,
    kind: 'moonpath',
  },
  {
    id: 'school',
    get label() {
      return tnd('heroBg.school')
    },
    base: 'linear-gradient(180deg,#0F4D4A,#04191A)',
    css: 'linear-gradient(180deg,#0F4D4A,#04191A)',
    accentRgb: '45,212,191',
    animated: true,
    kind: 'school',
  },
  {
    id: 'golddust',
    get label() {
      return tnd('heroBg.golddust')
    },
    base: 'linear-gradient(160deg,#2C1F08,#0D0803)',
    css: 'linear-gradient(160deg,#2C1F08,#0D0803)',
    accentRgb: '255,200,60',
    animated: true,
    kind: 'golddust',
  },
  // Новинки 24.11.2026 (shop_items sort_order −4…−1): snow 300, fog 700, floats 1 100, sunset 1 900.
  {
    id: 'snow',
    get label() {
      return tnd('heroBg.snow')
    },
    base: 'linear-gradient(180deg,#24344F,#141E33 70%,#0C1222)',
    css: 'linear-gradient(180deg,#24344F,#141E33 70%,#0C1222)',
    accentRgb: '190,215,255',
    animated: true,
    kind: 'snow',
  },
  {
    id: 'fog',
    get label() {
      return tnd('heroBg.fog')
    },
    base: 'linear-gradient(180deg,#4E6372,#34495A 58%,#22323F)',
    css: 'linear-gradient(180deg,#4E6372,#34495A 58%,#22323F)',
    accentRgb: '205,222,232',
    animated: true,
    kind: 'fog',
  },
  {
    id: 'floats',
    get label() {
      return tnd('heroBg.floats')
    },
    base: 'linear-gradient(180deg,#0B1226,#0E1B3A 50%,#07101F)',
    css: 'linear-gradient(180deg,#0B1226,#0E1B3A 50%,#07101F)',
    accentRgb: '255,150,60',
    animated: true,
    kind: 'floats',
  },
  {
    id: 'sunset',
    get label() {
      return tnd('heroBg.sunset')
    },
    base: 'linear-gradient(180deg,#5B2A6E,#B0466A 38%,#E8794F 60%,#3A1F4A 61%,#22122F)',
    css: 'linear-gradient(180deg,#5B2A6E,#B0466A 38%,#E8794F 60%,#3A1F4A 61%,#22122F)',
    accentRgb: '255,190,120',
    animated: true,
    kind: 'sunset',
  },
]

export const DEFAULT_HERO_BG = 'default'

export function resolveHeroBackground(value: string | null | undefined): HeroBackground {
  // A live family is stored as «id~preset» (glKits.ts): the preset rides along on the returned background.
  const { id, preset } = splitHeroBg(value)
  const bg = HERO_BACKGROUNDS.find((b) => b.id === id) ?? HERO_BACKGROUNDS[0]
  return preset && bg.kind === 'gl' ? { ...bg, glPreset: preset } : bg
}

// The animated presets are the ones sold in the Shop (see shop_items) — this
// id set is how ChangeColorModal decides which swatches need an ownership
// check instead of being freely selectable.
export const PREMIUM_HERO_BG_IDS = new Set(HERO_BACKGROUNDS.filter((b) => b.animated).map((b) => b.id))
