import { notFound } from 'next/navigation'
import { CityPreview } from './CityPreview'

// The profile's «Город» screen (CityScreen) to click through without signing in: /city-preview.
// Development only — not part of the product.
export default function Page() {
  if (process.env.NODE_ENV === 'production') notFound()
  return <CityPreview />
}
