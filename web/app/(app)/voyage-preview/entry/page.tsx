import { notFound } from 'next/navigation'
import { BattleDemo } from '../BattleDemo'

// Экран «Битва кланов» с переключателем «Неделя | Кругосветка» сверху (черновик 17.12.2026):
// /voyage-preview/entry открывается на неделе. Только для разработки.
export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <BattleDemo initial="week" demo />
}
