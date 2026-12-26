import { useEffect, useRef, useState, type RefObject } from 'react'
import type { Book, Box } from '../pdf/book'

/** The width of an element on the screen, kept up to date when the phone is turned. */
export function useWidth<E extends HTMLElement = HTMLDivElement>(): [RefObject<E | null>, number] {
  const ref = useRef<E>(null)
  const [width, setWidth] = useState(0)
  useEffect(() => {
    const el = ref.current
    const measure = () => setWidth(ref.current?.clientWidth || 360)
    measure()
    if (!el || typeof ResizeObserver === 'undefined') {
      window.addEventListener('resize', measure)
      return () => window.removeEventListener('resize', measure)
    }
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])
  return [ref, width]
}

/**
 * A page of a PDF, or a part of one, drawn as it is and sharp for this screen.
 * The one before stays until the new one is ready, so turning a page never shows an empty one.
 */
export function PageCanvas({ book, page, width, part, label }: { book: Book; page: number; width: number; part?: Box; label: string }) {
  const holder = useRef<HTMLDivElement>(null)
  const drawn = useRef('')
  const [shape, setShape] = useState(1.4)
  const [failed, setFailed] = useState(false)
  const [x, y, w, h] = part ?? [0, 0, 1, 1]
  useEffect(() => {
    if (!width) return
    let live = true
    const canvas = document.createElement('canvas')
    const is = [page, x, y, w, h].join()
    let stop: () => void = () => undefined
    const draw = () => {
      const drawing = book.draw(page, canvas, width * Math.max(1, window.devicePixelRatio || 1), part)
      stop = drawing.stop
      return drawing.done
    }
    setFailed(false)
    book.shape(page).then((s) => { if (live) setShape((s * h) / w) }).catch(() => undefined)
    // While the same page is being made bigger, it's drawn again only once that stops.
    const wait = new Promise((r) => setTimeout(r, drawn.current === is ? 200 : 0))
    wait.then(() => (live ? draw() : undefined)).then(() => {
      if (!live || !holder.current) return
      drawn.current = is
      for (const old of holder.current.querySelectorAll('canvas')) old.width = 0
      holder.current.replaceChildren(canvas)
    }, () => { if (live) setFailed(true) })
    return () => {
      live = false
      stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book, page, width, x, y, w, h])
  return (
    <div className="page" style={{ width: width || '100%', aspectRatio: `1 / ${shape}` }}>
      <div ref={holder} role="img" aria-label={label} />
      {failed ? <p role="alert">This page couldn't be drawn.</p> : null}
    </div>
  )
}
