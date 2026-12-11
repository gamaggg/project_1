import { notFound } from 'next/navigation'
import { EventPreview } from './EventPreview'

// The partner event window (PartnerEventOffer) without signing in: /event-preview.
// Development only — not part of the product.
export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <EventPreview />
}
