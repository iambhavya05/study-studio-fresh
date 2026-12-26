import { useEffect, useRef } from 'react'
import type { Book } from '../pdf/book'
import { PageCanvas, useWidth } from './PageCanvas'

export const ZOOMS = [1, 1.5, 2, 3, 4]

const apart = (t: TouchList) => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY)

/** A page as wide as the screen, that can be made bigger with the buttons or by pinching, and then moved about. */
export function Sheet({ book, page, zoom, onZoom, label }: { book: Book; page: number; zoom: number; onZoom: (zoom: number) => void; label: string }) {
  const [ref, width] = useWidth()
  const now = useRef({ zoom, onZoom })
  now.current = { zoom, onZoom }
  const was = useRef(zoom)
  // What was in the middle stays in the middle.
  useEffect(() => {
    const el = ref.current
    if (el && was.current !== zoom) {
      const half = el.clientWidth / 2
      el.scrollLeft = ((el.scrollLeft + half) * zoom) / was.current - half
    }
    was.current = zoom
  }, [zoom, ref])
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let start: { apart: number; zoom: number } | null = null
    const down = (e: TouchEvent) => { start = e.touches.length === 2 ? { apart: apart(e.touches), zoom: now.current.zoom } : null }
    const move = (e: TouchEvent) => {
      if (!start || e.touches.length !== 2) return
      e.preventDefault()
      const to = (start.zoom * apart(e.touches)) / Math.max(1, start.apart)
      now.current.onZoom(Math.min(ZOOMS[ZOOMS.length - 1], Math.max(1, to)))
    }
    const up = () => { start = null }
    el.addEventListener('touchstart', down, { passive: true })
    el.addEventListener('touchmove', move, { passive: false })
    el.addEventListener('touchend', up)
    return () => {
      el.removeEventListener('touchstart', down)
      el.removeEventListener('touchmove', move)
      el.removeEventListener('touchend', up)
    }
  }, [ref])
  return (
    <div className="sheet" ref={ref} tabIndex={zoom > 1 ? 0 : undefined} role={zoom > 1 ? 'region' : undefined} aria-label={zoom > 1 ? 'The page, made bigger' : undefined}>
      <PageCanvas book={book} page={page} width={width * zoom} label={label} />
    </div>
  )
}
