import { useLayoutEffect, useState } from 'react'

// Filled parts of the three-part meter. It shows the level, not grams.
// Missing and unclear levels have no meter, because an empty one would look like "low".
export const meterParts = { low: 1, medium: 2, high: 3 }

export const countDuration = 360

// CSS motion follows the same two conditions in index.css.
export const motionAllowed = (assisted, view = globalThis.window) =>
  !assisted && Boolean(view) && !view.matchMedia('(prefers-reduced-motion: reduce)').matches

export const countAt = (value, elapsed) =>
  Math.round(value * Math.min(1, Math.max(0, elapsed / countDuration)))

// Starts from the final value, so it is right even when no animation runs.
export function useCountUp(value, assisted) {
  const [shown, setShown] = useState(value)
  useLayoutEffect(() => {
    if (!value || document.hidden || !motionAllowed(assisted)) {
      setShown(value)
      return
    }
    const start = performance.now()
    let frame
    const step = now => {
      const next = countAt(value, now - start)
      setShown(next)
      if (next < value) frame = requestAnimationFrame(step)
    }
    setShown(0)
    frame = requestAnimationFrame(step)
    return () => cancelAnimationFrame(frame)
  }, [value, assisted])
  return shown
}
