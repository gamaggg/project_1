import type { CityId } from '@/lib/data/city'

// «Мой год в RANGE» (Новый год, 04.12.2026): ответ функции базы get_my_year_recap / _ny_year_recap и его разбор.
// Отдельный файл без 'use client': его читают и экран (queries/newYear.ts), и сервер (app/api/year-story).
export type YearRecap = {
  year: number
  name: string | null
  avatarUrl: string | null
  city: CityId
  catches: number
  days: number
  species: number
  sectorsTaken: number
  sectorsHeld: number
  coinsEarned: number
  likes: number
  firstCatchAt: string | null
  topSpecies: { key: string; name: string; count: number }[]
  best: { species: string; name: string; lengthCm: number | null; weightKg: number | null; photoUrl: string | null; caughtAt: string } | null
  favSector: { territoryId: string; catches: number } | null
  months: number[]
  clan: { name: string; crest: unknown } | null
  awards: number
  rankInCity: number | null
  playersInCity: number
}

export type RawYear = {
  year: number
  name: string | null
  avatar_url: string | null
  city: string
  catches: number
  days: number
  species: number
  sectors_taken: number
  sectors_held: number
  coins_earned: number
  likes: number
  first_catch_at: string | null
  top_species: { key: string; name: string | null; count: number }[]
  best: { species: string; name: string | null; length_cm: number | null; weight_kg: number | null; photo_url: string | null; caught_at: string } | null
  fav_sector: { territory_id: string; catches: number } | null
  months: number[]
  clan: { name: string; crest: unknown } | null
  awards: number
  rank_in_city: number | null
  players_in_city: number
}

export function mapYearRecap(d: RawYear): YearRecap {
  return {
    year: d.year,
    name: d.name,
    avatarUrl: d.avatar_url,
    city: d.city as CityId,
    catches: d.catches,
    days: d.days,
    species: d.species,
    sectorsTaken: d.sectors_taken,
    sectorsHeld: d.sectors_held,
    coinsEarned: d.coins_earned,
    likes: d.likes,
    firstCatchAt: d.first_catch_at,
    topSpecies: (d.top_species ?? []).map((s) => ({ key: s.key, name: s.name ?? s.key, count: s.count })),
    best: d.best
      ? { species: d.best.species, name: d.best.name ?? d.best.species, lengthCm: d.best.length_cm, weightKg: d.best.weight_kg == null ? null : Number(d.best.weight_kg), photoUrl: d.best.photo_url, caughtAt: d.best.caught_at }
      : null,
    favSector: d.fav_sector ? { territoryId: d.fav_sector.territory_id, catches: d.fav_sector.catches } : null,
    months: d.months ?? Array(12).fill(0),
    clan: d.clan,
    awards: d.awards ?? 0,
    rankInCity: d.rank_in_city,
    playersInCity: d.players_in_city ?? 0,
  }
}

