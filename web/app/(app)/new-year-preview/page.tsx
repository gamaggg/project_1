import { notFound } from 'next/navigation'
import { NewYearPreview } from './NewYearPreview'

// Новый год в RANGE (04.12.2026) на одной странице, без входа: /new-year-preview. Только для разработки.
export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <NewYearPreview />
}
