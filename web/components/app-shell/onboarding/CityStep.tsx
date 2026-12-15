'use client'

import { storeCity, type CityId } from '@/lib/data/city'
import { CityScreen } from '@/components/app-shell/screens/CityScreen'

// The last step of sign-up, right after the colour. storeCity() below is just the same-device local cache (see
// lib/data/city); OnboardingFlow's onDone also persists the real choice to the profile row. Changeable any time
// later from the Профиль tab.
// 15.12.2026 (the owner): the same full-screen map as «Город» in the profile, in place of the pin picture with a
// small globe and the countries listed under it. Search on top, «Списком» for the countries and cities, a tap on
// a city's dot and «Играть здесь» picks it; «Нет твоего города?» is in the list and under an empty search.
// `preview` (the /onboarding-preview page only): don't keep the choice on this device, don't send a request.
export function CityStep({ onBack, onDone, preview }: { onBack: () => void; onDone: (city: CityId) => void; preview?: boolean }) {
  return (
    <div className="city-onb">
      <CityScreen
        city={null}
        intro
        preview={preview}
        onBack={onBack}
        onPick={(id) => {
          if (!preview) storeCity(id)
          onDone(id)
        }}
      />
    </div>
  )
}
