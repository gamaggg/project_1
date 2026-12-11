'use client'

import { useState } from 'react'
import type { CityId } from '@/lib/data/city'
import { CityScreen } from '@/components/app-shell/screens/CityScreen'

// The real CityScreen in the app's shell; picking a city only marks it here, nothing is saved.
export function CityPreview() {
  const [city, setCity] = useState<CityId>('moscow')
  return (
    <div className="app-shell">
      <div className="screen active" id="screen-city">
        <CityScreen city={city} onPick={setCity} onBack={() => setCity('moscow')} />
      </div>
    </div>
  )
}
