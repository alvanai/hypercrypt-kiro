import { useLayoutEffect, useState, type RefObject } from 'react'

/** Scale factor that fits `baseWidth` into the element's width, capped at `max`. */
export function useScale(ref: RefObject<HTMLElement | null>, baseWidth: number, max = 2): number {
  const [scale, setScale] = useState(1)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const update = () => {
      const w = el.clientWidth
      if (w > 0) setScale(Math.min(max, w / baseWidth))
    }
    update()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => ro.disconnect()
  }, [ref, baseWidth, max])

  return scale
}