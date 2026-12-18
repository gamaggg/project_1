import { currentLocale, tn } from '@/lib/i18n/runtime'

// Тексты Кругосветки на языке игрока: месяц по номеру (0 — январь) в нужной форме, числа с разделителями тысяч.
type MonthForm = 'months' | 'monthsIn' | 'monthsGen'
export const monthText = (month: number, form: MonthForm = 'months') => tn(`voyage.${form}`).split('|')[((month % 12) + 12) % 12] ?? ''
export const fmtKm = (n: number) => Math.round(n).toLocaleString(currentLocale())

// Ссылка из уведомления Кругосветки (?race=1&voyage=1): «Битва кланов» открывается сразу на глобусе.
export const VOYAGE_OPEN_FLAG = 'range:voyage-open'
