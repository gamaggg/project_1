'use client'

import { useEffect, useRef, useState } from 'react'
import { useTelegramBackButton } from '@/lib/telegram/useTelegramBackButton'
import { tn } from '@/lib/i18n'
import { createClient } from '@/lib/supabase/client'
import { showCameraHelp } from '@/lib/geoHelp'

// Long side of the saved photo. Was 1280 on the width alone — and with no
// resolution asked of the camera, phones streamed 640×480 anyway: catch
// photos averaged 126 KB (05.10), soft and grainy. Then 1920 / 0.88 made them
// ~700 KB and the storage filled by ~28 MB a day (16.10): 1600 / 0.82 is still
// sharp on a phone and about half the size.
const MAX_PHOTO_SIDE = 1600
const JPEG_QUALITY = 0.82
const CAMERA_GRANTED_KEY = 'fishzone:cameraGranted'

type CameraState = 'intro' | 'requesting' | 'live' | 'denied'

// iPhone / iPad, in Telegram or in a browser (iPadOS reports itself as a Mac with touch).
function isIOS() {
  if (typeof navigator === 'undefined') return false
  if (window.Telegram?.WebApp?.platform === 'ios') return true
  return /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
}

// Torch (flashlight) and focus capabilities aren't in TS's DOM lib —
// non-standard but real (Chrome/Android).
type TorchCapabilities = { torch?: boolean; focusMode?: string[] }

// ImageCapture (Chrome/Android) takes a real still from the sensor — full
// resolution, the phone's own processing — instead of a frame of the
// preview video. Not in TS's DOM lib; iOS has no such API.
type ImageCaptureLike = {
  takePhoto: (settings?: { fillLightMode?: 'auto' | 'off' | 'flash' }) => Promise<Blob>
  getPhotoCapabilities: () => Promise<{ fillLightMode?: string[] }>
}
declare const ImageCapture: { new (track: MediaStreamTrack): ImageCaptureLike } | undefined

// Draws any image source down to MAX_PHOTO_SIDE on its long side and encodes
// one JPEG — the same pass for a live frame, a sensor still and an admin's
// gallery pick, so they all look and weigh alike in confirm/upload.
function encodePhoto(source: CanvasImageSource, width: number, height: number, done: (blob: Blob) => void, failed?: () => void) {
  const scale = Math.min(1, MAX_PHOTO_SIDE / Math.max(width, height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(width * scale)
  canvas.height = Math.round(height * scale)
  const ctx = canvas.getContext('2d')
  if (!ctx) return failed?.()
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
  canvas.toBlob((blob) => {
    if (blob) done(blob)
    else failed?.()
  }, 'image/jpeg', JPEG_QUALITY)
}

// No "continue without photo" path anywhere here — a catch cannot be logged
// without a real photo (see DECISIONS.md). Denied/error only ever offers a
// retry of getUserMedia, never a way to skip past the camera.
export function CameraScreen({
  active,
  onBack,
  onCapture,
  allowGallery,
  sectorId,
}: {
  active: boolean
  onBack: () => void
  onCapture: (blob: Blob) => void
  // Admin-only escape hatch (see FishZoneApp's startAdminCatch and the
  // can_add_catch_from_gallery permission) — a regular player's catch must
  // come from the live camera right there on the water, see the no-skip-past
  // camera note above, so this stays off unless the caller explicitly
  // enables it for an admin-initiated catch.
  allowGallery?: boolean
  // The sector this catch goes to — a chip on top of the live preview.
  sectorId?: string | null
}) {
  const [state, setState] = useState<CameraState>('intro')
  const [torchSupported, setTorchSupported] = useState(false)
  const [torchOn, setTorchOn] = useState(false)
  // No torch API on the phone, but the camera can still fire its flash with the shot (ImageCapture, Android) —
  // the same button then means "flash on the shutter" instead of a lit lamp.
  const [flashOnShot, setFlashOnShot] = useState(false)
  // A sensor still takes a moment (Android) — the shutter waits for it.
  const [shooting, setShooting] = useState(false)
  // A short white blink over the preview the moment the shutter is pressed —
  // the photo is taken, even while the still is still encoding.
  const [blink, setBlink] = useState(false)
  // One tap, one photo: set by the first tap and kept until this camera session ends (FishZoneApp remounts the
  // screen for every new one, key={cameraSessionId}). Without it the shutter on the preview-frame path (iPhone)
  // took a photo per tap while the first was still encoding, each one was uploaded (and counted by abuse_scan:
  // ~3 uploads per catch froze a real player on 17.11.2026), and the taps after the stream stopped gave black frames.
  const takenRef = useRef(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const galleryInputRef = useRef<HTMLInputElement>(null)
  // Fallback for an iPhone whose Telegram keeps refusing the in-page camera even though the camera is on for
  // Telegram in the phone's settings (07.12: one player, a refusal remembered by Telegram itself, no prompt).
  // A file input with `capture` opens the phone's own camera, under its own permission; on iOS it goes straight
  // to the camera, with no way to pick an old photo. Android may offer the gallery there, so it is iPhone only.
  const phoneCameraInputRef = useRef<HTMLInputElement>(null)
  const [phoneCameraFallback, setPhoneCameraFallback] = useState(false)

  function stopStream() {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
  }

  useEffect(() => () => stopStream(), [])

  // Same `active` gating as the permission effect below, for the same reason
  // (this screen never unmounts on its own) — routes Telegram's native
  // chrome back button to the same stopStream()+onBack() as the in-page X.
  useTelegramBackButton(active ? handleBack : undefined)

  // Skips the manual "Разрешить доступ к камере" gate when this browser has
  // granted camera access before. The Permissions API (checked first, where
  // supported) can confirm that without even touching getUserMedia — but
  // Safari doesn't support querying 'camera' and rejects/throws there, so a
  // localStorage flag (set once a request actually succeeds) is the fallback
  // that also works on iOS: getUserMedia itself resolves silently there when
  // the origin already has access, no repeat native prompt (see DECISIONS.md).
  //
  // Gated on `active`: this screen never unmounts on its own (screens stay
  // mounted app-wide, only their CSS 'active' class toggles — see
  // FishZoneApp), so it's already sitting in the tree, hidden, the moment the
  // app first loads. Without this check that first mount alone would fire
  // getUserMedia — and the native permission prompt with it — while the user
  // is still looking at the map, with no camera screen in sight.
  useEffect(() => {
    if (!active) return
    let cancelled = false
    if (localStorage.getItem(CAMERA_GRANTED_KEY) === '1') {
      void requestCamera()
      return
    }
    navigator.permissions
      ?.query({ name: 'camera' as PermissionName })
      .then((status) => {
        if (!cancelled && status.state === 'granted') void requestCamera()
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [active])

  // The <video> only mounts once state becomes 'live', so the stream can't be
  // attached at getUserMedia-resolve time (the ref is still null then) — attach
  // it here once the element exists instead.
  useEffect(() => {
    if (state === 'live' && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current
    }
  }, [state])

  useEffect(() => {
    if (state !== 'live' || torchSupported) return
    const timers = [300, 800, 1600, 3200].map((ms) =>
      window.setTimeout(() => {
        const track = streamRef.current?.getVideoTracks()[0]
        const caps = track?.getCapabilities?.() as unknown as TorchCapabilities | undefined
        if (caps?.torch) setTorchSupported(true)
      }, ms)
    )
    return () => timers.forEach(window.clearTimeout)
  }, [state, torchSupported])

  useEffect(() => {
    if (state !== 'live' || torchSupported || flashOnShot || typeof ImageCapture === 'undefined') return
    const track = streamRef.current?.getVideoTracks()[0]
    if (!track) return
    let cancelled = false
    new ImageCapture(track)
      .getPhotoCapabilities()
      .then((caps) => {
        if (!cancelled && caps.fillLightMode?.includes('flash')) setFlashOnShot(true)
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [state, torchSupported, flashOnShot])

  async function requestCamera() {
    setState('requesting')
    try {
      // Without a size the browser picks its default — 640×480 on many
      // phones. 4:3 like the phone's own camera; the closest mode wins.
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1920 }, height: { ideal: 1440 } },
        audio: false,
      })
      streamRef.current = stream
      localStorage.setItem(CAMERA_GRANTED_KEY, '1')
      const track = stream.getVideoTracks()[0]
      const caps = track?.getCapabilities?.() as unknown as TorchCapabilities | undefined
      if (caps?.focusMode?.includes('continuous')) {
        track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] } as unknown as MediaTrackConstraints).catch(() => {})
      }
      setTorchSupported(!!caps?.torch)
      setFlashOnShot(false)
      setTorchOn(false)
      setState('live')
      // Chrome on Android fills `torch` in only once the camera has started, so the read above can come
      // up empty: the effect below asks again while the preview warms up.
    } catch (err) {
      setState('denied')
      // Which refusal it was (NotAllowedError = the app or the phone says no, NotFoundError / NotReadableError =
      // no camera or another app holds it) is the only way to tell a player's settings from a bug of ours.
      const e = err as { name?: string; message?: string } | null
      // The player (or the phone's settings) said no: only they can switch it back on, so show
      // where, like for the location. No camera / camera busy is not theirs to fix here.
      if (e?.name === 'NotAllowedError') {
        const ios = isIOS()
        if (ios) setPhoneCameraFallback(true)
        showCameraHelp(() => void requestCamera(), ios ? () => phoneCameraInputRef.current?.click() : null)
      }
      const where = window.Telegram?.WebApp?.platform ?? 'web'
      void createClient()
        .rpc('report_client_error', { p_context: 'camera', p_message: `${e?.name ?? 'Error'}: ${e?.message ?? ''} · ${where}`.slice(0, 300) })
        .then(
          () => {},
          () => {}
        )
    }
  }

  // Real flashlight control, not just a lit-up icon — hidden entirely (see
  // JSX below) unless the active track's capabilities actually report torch
  // support. iOS Safari never does (no torch API at all, a WebKit
  // limitation), so this button simply won't appear there; it does work on
  // Chrome/Android.
  async function toggleTorch() {
    const track = streamRef.current?.getVideoTracks()[0]
    if (!track) return
    const next = !torchOn
    if (!torchSupported) {
      setTorchOn(next)
      return
    }
    try {
      await track.applyConstraints({ advanced: [{ torch: next }] } as unknown as MediaTrackConstraints)
      setTorchOn(next)
    } catch {
      // Reported support but failed to apply — leave torchOn as-is.
    }
  }

  function handleBack() {
    stopStream()
    onBack()
  }

  // Only one shot gets through; if it could not be encoded the shutter works again.
  function releaseShutter() {
    takenRef.current = false
    setShooting(false)
  }

  function grabFrame() {
    const video = videoRef.current
    if (!video || !video.videoWidth || !streamRef.current) return releaseShutter()
    encodePhoto(
      video,
      video.videoWidth,
      video.videoHeight,
      (blob) => {
        stopStream()
        onCapture(blob)
      },
      releaseShutter
    )
  }

  // A real still where the browser can take one (Android), else a frame of
  // the preview (iPhone). With the torch on, the frame: takePhoto may switch
  // the torch off for its own exposure.
  async function shoot() {
    const video = videoRef.current
    if (!video || !video.videoWidth || takenRef.current) return
    takenRef.current = true
    setShooting(true)
    setBlink(true)
    navigator.vibrate?.(15)
    const track = streamRef.current?.getVideoTracks()[0]
    const flashNow = torchOn && !torchSupported
    if (track && (!torchOn || flashNow) && typeof ImageCapture !== 'undefined') {
      try {
        const still = await new ImageCapture(track).takePhoto(flashNow ? { fillLightMode: 'flash' } : undefined)
        const bitmap = await createImageBitmap(still)
        encodePhoto(
          bitmap,
          bitmap.width,
          bitmap.height,
          (blob) => {
            bitmap.close()
            stopStream()
            onCapture(blob)
          },
          () => {
            bitmap.close()
            releaseShutter()
          }
        )
        return
      } catch {
        // Some devices refuse a still mid-preview — the frame still works.
      }
    }
    grabFrame()
  }

  // Same resize/encode pass as shoot() above — a gallery pick should look
  // and weigh the same as a live shot once it's in confirm/upload, not carry
  // through whatever resolution the source photo happened to be.
  function handleGalleryPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || takenRef.current) return
    takenRef.current = true
    const img = new Image()
    const url = URL.createObjectURL(file)
    img.onerror = () => {
      URL.revokeObjectURL(url)
      releaseShutter()
    }
    img.onload = () => {
      URL.revokeObjectURL(url)
      encodePhoto(
        img,
        img.naturalWidth,
        img.naturalHeight,
        (blob) => {
          stopStream()
          onCapture(blob)
        },
        releaseShutter
      )
    }
    img.src = url
  }

  const isLive = state === 'live'

  const torchButton = isLive && (torchSupported || flashOnShot) && (
    <button
      type="button"
      className={`cam-round-btn cam-side-btn tap-scale${torchOn ? ' active' : ''}`}
      onClick={toggleTorch}
      aria-label={tn('catch.torchAria')}
      aria-pressed={torchOn}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill={torchOn ? '#fff' : 'none'} stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z" />
      </svg>
    </button>
  )
  const galleryButton = allowGallery && (
    <button type="button" className="cam-round-btn cam-side-btn tap-scale" onClick={() => galleryInputRef.current?.click()} aria-label={tn('catch.fromGalleryAria')}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="16" rx="2" />
        <circle cx="9" cy="10" r="1.6" fill="#fff" stroke="none" />
        <path d="M3 16l5.5-5 4 4 3-3L21 17" />
      </svg>
    </button>
  )

  return (
    <div className={`camera-screen${isLive ? ' camera-screen-live' : ' camera-screen-intro'}`}>
      <div className={`camera-view${isLive ? ' camera-view-live' : ' camera-view-intro'}`}>
        <div className="camera-top">
          <button type="button" className="cam-round-btn tap-scale" onClick={handleBack} aria-label={tn('catch.closeCameraAria')}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={isLive ? '#fff' : '#17181B'} strokeWidth="2.4" strokeLinecap="round">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
          {isLive && sectorId && <div className="cam-chip">{tn('catch.cameraSector', { id: sectorId })}</div>}
          {isLive && <span className="cam-top-spacer" aria-hidden="true" />}
        </div>

        {isLive ? (
          <>
            <video ref={videoRef} className="camera-live-video" autoPlay playsInline muted disablePictureInPicture disableRemotePlayback controls={false} />
            <div className="cam-frame" aria-hidden="true">
              <i className="tl" />
              <i className="tr" />
              <i className="bl" />
              <i className="br" />
            </div>
            <div className="cam-hint">{tn('catch.cameraHint')}</div>
            {blink && <div className="cam-blink" onAnimationEnd={() => setBlink(false)} aria-hidden="true" />}
          </>
        ) : (
          <div className="camera-intro-content">
            <div className="camera-icon">
              <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 7h3.2L9 4.5h6L16.8 7H20a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z" />
                <circle cx="12" cy="13" r="3.4" />
              </svg>
            </div>
            <div className="camera-hint">
              {state === 'denied' ? (
                <>
                  <div className="h1">{tn('catch.cameraNoAccess')}</div>
                  <div className="h2">{tn('catch.cameraNoAccessText')}</div>
                </>
              ) : (
                <>
                  <div className="h1">{tn('catch.cameraAccess')}</div>
                  <div className="h2">{tn('catch.cameraAccessText')}</div>
                </>
              )}
            </div>
          </div>
        )}
      </div>
      <div className="camera-controls">
        {isLive ? (
          <div className="cam-row">
            <div className="cam-slot">{galleryButton}</div>
            <button
              type="button"
              className={`shutter${shooting ? ' busy' : ''}`}
              onClick={shoot}
              aria-label={tn('catch.shutterAria')}
            />
            <div className="cam-slot">{torchButton}</div>
          </div>
        ) : (
          <div className="camera-controls-btn">
            <button className="btn-primary" disabled={state === 'requesting'} onClick={requestCamera}>
              {state === 'requesting' ? tn('catch.requesting') : state === 'denied' ? tn('catch.askAgain') : tn('catch.allowCamera')}
            </button>
            {state === 'denied' && phoneCameraFallback && (
              <button className="btn-secondary" style={{ marginTop: 10 }} onClick={() => phoneCameraInputRef.current?.click()}>
                {tn('catch.openPhoneCamera')}
              </button>
            )}
            {allowGallery && (
              <button className="btn-secondary" style={{ marginTop: 10 }} onClick={() => galleryInputRef.current?.click()}>
                {tn('catch.pickGallery')}
              </button>
            )}
          </div>
        )}
      </div>
      {phoneCameraFallback && (
        <input ref={phoneCameraInputRef} type="file" accept="image/*" capture="environment" onChange={handleGalleryPick} style={{ display: 'none' }} />
      )}
      {allowGallery && <input ref={galleryInputRef} type="file" accept="image/*" onChange={handleGalleryPick} style={{ display: 'none' }} />}
    </div>
  )
}
