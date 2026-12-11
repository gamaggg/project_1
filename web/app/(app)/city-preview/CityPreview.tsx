'use client'

import { useEffect, useState } from 'react'
import type { CityId } from '@/lib/data/city'
import { CityScreen } from '@/components/app-shell/screens/CityScreen'
import { CountryCityPicker } from '@/components/app-shell/CountryCityPicker'

// The real CityScreen in the app's shell; picking a city only marks it here, nothing is saved.
// /city-preview?reg shows registration's picker instead.
export function CityPreview() {
  const [city, setCity] = useState<CityId>('moscow')
  const [reg, setReg] = useState(false)
  useEffect(() => setReg(new URLSearchParams(window.location.search).has('reg')), [])
  if (reg) {
    return (
      <div className="app-shell">
        <div className="intro-screen intro-screen--catch" style={{ padding: 20 }}>
          <CountryCityPicker selected={city} onSelect={setCity} variant="intro" />
        </div>
      </div>
    )
  }
  return (
    <div className="app-shell">
      <div className="screen active" id="screen-city">
        <CityScreen city={city} onPick={setCity} onBack={() => setCity('moscow')} />
      </div>
    </div>
  )
}
