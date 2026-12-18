import { notFound } from 'next/navigation'
import { BattleDemo } from './BattleDemo'

// «Кругосветка» — мировая битва кланов (черновик 17.12.2026) на настоящих кланах и метрах битвы 09.11–20.12.2026,
// без входа и без миграции: /voyage-preview (сразу на глобусе, с панелью «Демо»). Только для разработки.
export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <BattleDemo initial="world" demo />
}
