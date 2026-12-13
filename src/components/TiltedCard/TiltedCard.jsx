import { useEffect, useRef, useState } from 'react'
import './TiltedCard.css'

// How far (in degrees) the phone has to tilt to reach the full rotateAmplitude.
const GYRO_RANGE = 25

// The card's resting pose: flat, normal size, no shine.
const REST = { rx: 0, ry: 0, scale: 1, px: 50, py: 50, shine: 0 }

const clamp = (v, min, max) => Math.min(Math.max(v, min), max)

const iosNeedsGyroPermission = () =>
  typeof window !== 'undefined' &&
  'DeviceOrientationEvent' in window &&
  typeof DeviceOrientationEvent.requestPermission === 'function' &&
  window.matchMedia('(pointer: coarse)').matches

/**
 * A card that tilts in 3D toward the mouse (desktop) or with the phone's
 * gyroscope (mobile), with an optional holographic shine.
 *
 * Props are modeled on React Bits' Tilted Card, plus `holo` and `gyro`.
 */
export default function TiltedCard({
  imageSrc,
  altText = '',
  captionText = '',
  containerHeight = '100%',
  containerWidth = '100%',
  imageHeight = '420px',
  imageWidth = '300px',
  borderRadius = '4.5% / 3.2%',
  scaleOnHover = 1.05,
  rotateAmplitude = 14,
  showTooltip = false,
  holo = true,
  holoIntensity = 0.7,
  // Width of the card's border as a % of card width. The border gets a foil
  // shine and the art inside it gets the starburst. 0 = no separate border.
  frame = 0,
  starburst = true,
  gyro = true,
  overlayContent = null,
  displayOverlayContent = false,
}) {
  const figureRef = useRef(null)
  const cardRef = useRef(null)
  const tooltipRef = useRef(null)

  // Where the card is heading (target) and where it is right now (current).
  // Each animation frame moves current a little toward target, which gives a
  // smooth spring-like motion without re-rendering React on every frame.
  const target = useRef({ ...REST })
  const current = useRef({ ...REST })
  const rafId = useRef(0)

  // iOS only lets a page read the gyroscope after the user taps to allow it.
  const [needsGyroPermission, setNeedsGyroPermission] = useState(
    () => gyro && iosNeedsGyroPermission(),
  )
  const gyroBaseline = useRef(null)

  // --- animation loop --------------------------------------------------------
  const animate = () => {
    const c = current.current
    const t = target.current
    let moving = false
    for (const key of Object.keys(t)) {
      const diff = t[key] - c[key]
      if (Math.abs(diff) > 0.01) moving = true
      c[key] += diff * 0.12
    }

    const el = cardRef.current
    if (el) {
      el.style.setProperty('--rx', `${c.rx}deg`)
      el.style.setProperty('--ry', `${c.ry}deg`)
      el.style.setProperty('--scale', c.scale)
      el.style.setProperty('--px', `${c.px}%`)
      el.style.setProperty('--py', `${c.py}%`)
      el.style.setProperty('--shine', c.shine * holoIntensity)
      // Spins the starburst's rainbow as the card tilts.
      el.style.setProperty('--burst-angle', `${(c.px + c.py) * 2.4}deg`)
    }

    rafId.current = moving ? requestAnimationFrame(animate) : 0
  }

  const kick = () => {
    if (!rafId.current) rafId.current = requestAnimationFrame(animate)
  }

  useEffect(() => () => cancelAnimationFrame(rafId.current), [])

  // Convert a position from -1..1 (center = 0) into tilt + shine targets.
  const aimAt = (nx, ny, { scale = 1, shine = 1 } = {}) => {
    target.current = {
      rx: -ny * rotateAmplitude,
      ry: nx * rotateAmplitude,
      scale,
      px: 50 + nx * 50,
      py: 50 + ny * 50,
      shine,
    }
    kick()
  }

  // --- mouse -----------------------------------------------------------------
  const handleMouseMove = (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return
    const rect = figureRef.current.getBoundingClientRect()
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1
    aimAt(clamp(nx, -1, 1), clamp(ny, -1, 1), { scale: scaleOnHover })

    if (tooltipRef.current) {
      tooltipRef.current.style.transform = `translate(${e.clientX - rect.left}px, ${e.clientY - rect.top}px)`
    }
  }

  const handleMouseLeave = (e) => {
    if (e.pointerType && e.pointerType !== 'mouse') return
    aimAt(0, 0, { scale: 1, shine: 0 })
  }

  // --- gyroscope (phones) ----------------------------------------------------
  useEffect(() => {
    if (!gyro || typeof window === 'undefined') return
    if (!('DeviceOrientationEvent' in window)) return
    if (!window.matchMedia('(pointer: coarse)').matches) return

    const handleOrientation = (e) => {
      if (e.beta == null || e.gamma == null) return

      // In landscape the phone's axes are swapped.
      const angle = screen.orientation?.angle ?? window.orientation ?? 0
      let x = e.gamma
      let y = e.beta
      if (angle === 90) [x, y] = [e.beta, -e.gamma]
      else if (angle === -90 || angle === 270) [x, y] = [-e.beta, e.gamma]

      // Treat however the phone was first held as "flat".
      if (!gyroBaseline.current) gyroBaseline.current = { x, y }
      const nx = clamp((x - gyroBaseline.current.x) / GYRO_RANGE, -1, 1)
      const ny = clamp((y - gyroBaseline.current.y) / GYRO_RANGE, -1, 1)
      aimAt(nx, ny, { shine: 0.6 + 0.4 * Math.max(Math.abs(nx), Math.abs(ny)) })
    }

    window.addEventListener('deviceorientation', handleOrientation)
    return () => window.removeEventListener('deviceorientation', handleOrientation)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gyro, rotateAmplitude])

  const enableGyro = async () => {
    try {
      const result = await DeviceOrientationEvent.requestPermission()
      if (result === 'granted') setNeedsGyroPermission(false)
    } catch {
      // Permission prompt failed (for example, the page isn't on HTTPS).
    }
  }

  // Tapping the card on a phone makes its current angle the new "flat".
  const recalibrate = () => {
    gyroBaseline.current = null
  }

  return (
    <figure
      ref={figureRef}
      className="tilted-card-figure"
      style={{ height: containerHeight, width: containerWidth }}
      onPointerMove={handleMouseMove}
      onPointerLeave={handleMouseLeave}
      onClick={recalibrate}
    >
      <div
        ref={cardRef}
        className="tilted-card-inner"
        style={{
          width: imageWidth,
          height: imageHeight,
          '--radius': borderRadius,
          '--mask': `url("${imageSrc}")`,
          '--frame': frame,
        }}
      >
        <img src={imageSrc} alt={altText} className="tilted-card-img" draggable={false} />

        {holo && (
          <>
            <div className="tilted-card-holo" aria-hidden="true">
              <div
                className={
                  starburst ? 'tilted-card-holo-art tilted-card-starburst' : 'tilted-card-holo-art'
                }
              />
            </div>
            {/* Separate from the art layer so it can use its own blend mode. */}
            {frame > 0 && (
              <>
                <div className="tilted-card-holo-frame" aria-hidden="true" />
                <div className="tilted-card-holo-frame tilted-card-frame-sheen" aria-hidden="true" />
              </>
            )}
            <div className="tilted-card-glare" aria-hidden="true" />
          </>
        )}

        {displayOverlayContent && overlayContent && (
          <div className="tilted-card-overlay">{overlayContent}</div>
        )}
      </div>

      {showTooltip && captionText && (
        <figcaption ref={tooltipRef} className="tilted-card-caption">
          {captionText}
        </figcaption>
      )}

      {needsGyroPermission && (
        <button
          type="button"
          className="tilted-card-gyro-btn"
          onClick={(e) => {
            e.stopPropagation()
            enableGyro()
          }}
        >
          Tap to enable tilt
        </button>
      )}
    </figure>
  )
}
