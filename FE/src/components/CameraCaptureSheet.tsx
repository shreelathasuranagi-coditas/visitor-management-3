/**
 * Camera capture (components.md D.4, screen 06, FR-3.3–FR-3.6).
 *
 * `getUserMedia` → `<video>` preview → `<canvas>.toBlob()` → the blob goes
 * straight to the multipart check-in call.
 *
 * **There is no `<input type="file">` in this component, and none anywhere in
 * this codebase** — not hidden, not disabled, not behind a flag. FR-3.3
 * requires a live photograph, and the design brief is that the affordance
 * should not exist rather than exist and be refused. A guard looking for a way
 * to attach an existing picture will not find one, because there isn't one.
 *
 * When the camera is denied or absent there is likewise **no bypass**: an
 * explicit error panel, two ways forward (retry, or back to the list), and no
 * placeholder, no "skip", no fallback. The visit stays `EXPECTED` and nothing
 * partial is written (NFR-1.3).
 *
 * Retake is unlimited (FR-3.4). Only the still present at confirmation is sent.
 */

import { useCallback, useEffect, useRef, useState } from 'react'

import { Button } from './Button'
import { Icon } from './Icon'

type CameraState = 'starting' | 'live' | 'captured' | 'error'

export function CameraCaptureSheet({
  onConfirm,
  onBack,
  submitting,
  /** Surfaced from the server when confirmation is refused at the last moment. */
  serverError,
}: {
  onConfirm: (photo: Blob) => void
  onBack: () => void
  submitting?: boolean
  serverError?: string | null
}) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const streamRef = useRef<MediaStream | null>(null)

  const [state, setState] = useState<CameraState>('starting')
  const [errorText, setErrorText] = useState('')
  const [still, setStill] = useState<{ blob: Blob; url: string } | null>(null)
  const [announcement, setAnnouncement] = useState('')

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
  }, [])

  const start = useCallback(async () => {
    setState('starting')
    setErrorText('')
    try {
      if (!navigator.mediaDevices?.getUserMedia) {
        throw new Error('unsupported')
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        // The rear camera: the guard is photographing the person in front of
        // them, not themselves.
        video: { facingMode: 'environment' },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
      }
      setState('live')
    } catch (err) {
      stop()
      setState('error')
      const name = err instanceof DOMException ? err.name : ''
      setErrorText(
        name === 'NotFoundError' || name === 'OverconstrainedError'
          ? 'No camera was found on this device.'
          : "This browser isn't allowed to use the camera. Open the site permissions and allow camera access, then reload.",
      )
    }
  }, [stop])

  useEffect(() => {
    void start()
    return () => {
      stop()
    }
  }, [start, stop])

  // Release the object URL when the still is replaced or the sheet closes.
  useEffect(() => {
    return () => {
      if (still) URL.revokeObjectURL(still.url)
    }
  }, [still])

  const capture = () => {
    const video = videoRef.current
    const canvas = canvasRef.current
    if (!video || !canvas) return

    const width = video.videoWidth || 960
    const height = video.videoHeight || 720
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0, width, height)

    canvas.toBlob(
      (blob) => {
        if (!blob) return
        if (still) URL.revokeObjectURL(still.url)
        setStill({ blob, url: URL.createObjectURL(blob) })
        setState('captured')
        setAnnouncement('Photo captured. Review, retake, or check in.')
      },
      'image/jpeg',
      0.9,
    )
  }

  const retake = () => {
    if (still) URL.revokeObjectURL(still.url)
    setStill(null)
    setAnnouncement('Camera live again. Take the photo.')
    setState(streamRef.current ? 'live' : 'starting')
    if (!streamRef.current) void start()
  }

  /* --- Camera unavailable: an explicit dead end, with no way around it ---- */
  if (state === 'error') {
    return (
      <div className="camera">
        <div className="camera__error" role="alert" tabIndex={-1}>
          <Icon name="camera" size={32} />
          <h2 className="t-section-title">Can&rsquo;t use the camera</h2>
          <p>{errorText}</p>
          <p className="t-secondary">
            A photograph is required, so this visitor can&rsquo;t be checked in
            until the camera works.
          </p>
          <div className="camera__error-actions">
            <Button variant="primary" onClick={() => void start()}>
              Try again
            </Button>
            <Button onClick={onBack}>Back to the gate list</Button>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="camera">
      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>

      <div className="camera__stage">
        {still ? (
          <img className="camera__still" src={still.url} alt="The photograph just captured" />
        ) : (
          <>
            <video
              ref={videoRef}
              className="camera__preview"
              playsInline
              muted
              aria-label="Live camera preview for the gate photograph"
            />
            <span className="camera__guide" aria-hidden="true" />
          </>
        )}
        {state === 'starting' ? (
          <p className="camera__status t-secondary">Starting the camera…</p>
        ) : null}
      </div>

      {serverError ? (
        <div className="camera__server-error" role="alert" tabIndex={-1}>
          <Icon name="alert-triangle" size={18} />
          <span>{serverError}</span>
        </div>
      ) : null}

      {still ? (
        <div className="camera__actions">
          {/* Unlimited retakes; only what is here at confirmation is stored. */}
          <Button icon="rotate-ccw" size="lg" onClick={retake} disabled={submitting}>
            Retake
          </Button>
          <Button
            variant="primary"
            size="lg"
            icon="check"
            loading={submitting}
            onClick={() => onConfirm(still.blob)}
          >
            Check in
          </Button>
        </div>
      ) : (
        <div className="camera__capture-zone">
          <button
            type="button"
            className="camera__shutter"
            onClick={capture}
            disabled={state !== 'live'}
            aria-label="Take the photograph"
          >
            <Icon name="camera" size={28} />
          </button>
          <p className="camera__hint t-secondary">Take the photo at the gate</p>
        </div>
      )}

      {/* Off-screen: the canvas is only ever a transfer surface. */}
      <canvas ref={canvasRef} className="sr-only" aria-hidden="true" />
    </div>
  )
}
