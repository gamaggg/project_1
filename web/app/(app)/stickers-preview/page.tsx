import { notFound } from 'next/navigation'
import { StickersPreview } from './StickersPreview'

// Стикеры на карте: как сейчас и пачкой с веером (05.12.2026) — /stickers-preview. Только для разработки.
export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <StickersPreview />
}
