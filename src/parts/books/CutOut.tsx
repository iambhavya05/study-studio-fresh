import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { CAPTION, cutPicture } from '../../rules/books/reading'
import type { PieceRec } from '../../rules/books/types'
import { dropTyped } from '../../rules/actions'
import { useApp, useTyped } from '../context'
import type { Book, Box as Part } from '../pdf/book'
import { Box, Button } from '../ui'
import { ForSubject } from './ForSubject'
import { PageCanvas, useWidth } from './PageCanvas'

const LEAST = 0.03
const STEP = 0.02
const within = (n: number, least: number, most: number) => Math.min(most, Math.max(least, n))
const round = (n: number) => Math.round(n * 10000) / 10000

/** Moves or sizes a box, and keeps it on the page. */
export function moveBox([x, y, w, h]: Part, dx: number, dy: number): Part {
  return [round(within(x + dx, 0, 1 - w)), round(within(y + dy, 0, 1 - h)), w, h]
}
export function sizeBox([x, y, w, h]: Part, dx: number, dy: number): Part {
  return [x, y, round(within(w + dx, LEAST, 1 - x)), round(within(h + dy, LEAST, 1 - y))]
}
/** The box between two points on the page. */
export function boxBetween(a: [number, number], b: [number, number]): Part {
  const [x, y] = [Math.min(a[0], b[0]), Math.min(a[1], b[1])]
  const [w, h] = [Math.max(LEAST, Math.abs(a[0] - b[0])), Math.max(LEAST, Math.abs(a[1] - b[1]))]
  return [round(within(x, 0, 1 - w)), round(within(y, 0, 1 - h)), round(w), round(h)]
}
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-STEP, 0], ArrowRight: [STEP, 0], ArrowUp: [0, -STEP], ArrowDown: [0, STEP] }

/** "Cut out a picture": drag a box round it, or move and size the box with the arrow keys. */
export function CutOut({ piece, page, book, onDone }: { piece: PieceRec; page: number; book: Book; onDone: () => void }) {
  const app = useApp()
  const [ref, width] = useWidth()
  const [box, setBox] = useState<Part>([0.1, 0.3, 0.8, 0.3])
  const [drawn, setDrawn] = useState(false)
  const words = `cut/${piece.id}`
  const [caption, setCaption] = useTyped(words)
  const drag = useRef<{ how: 'new' | 'move' | 'size'; from: [number, number]; box: Part } | null>(null)
  const point = (e: PointerEvent): [number, number] => {
    const r = ref.current?.getBoundingClientRect()
    return r && r.width && r.height ? [within((e.clientX - r.left) / r.width, 0, 1), within((e.clientY - r.top) / r.height, 0, 1)] : [0, 0]
  }
  const down = (how: 'new' | 'move' | 'size') => (e: PointerEvent<HTMLElement>) => {
    e.stopPropagation()
    ref.current?.setPointerCapture?.(e.pointerId)
    // Until a box has been drawn, a drag that starts inside the first one draws a new one too.
    drag.current = { how: how === 'move' && !drawn ? 'new' : how, from: point(e), box }
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d) return
    const to = point(e)
    const [dx, dy] = [to[0] - d.from[0], to[1] - d.from[1]]
    if (d.how === 'new' && Math.hypot(dx, dy) < 0.02) return
    setDrawn(true)
    setBox(d.how === 'new' ? boxBetween(d.from, to) : d.how === 'move' ? moveBox(d.box, dx, dy) : sizeBox(d.box, dx, dy))
  }
  const up = () => { drag.current = null }
  const keys = (fn: typeof moveBox) => (e: KeyboardEvent) => {
    const by = ARROWS[e.key]
    if (!by) return
    e.preventDefault()
    setDrawn(true)
    setBox((b) => fn(b, ...by))
  }
  const [x, y, w, h] = box.map((n) => `${n * 100}%`)
  return (
    <div className="cutout" role="group" aria-label="Cut out a picture">
      <p>Drag a box round it. Or go to the box or its corner, and use the arrow keys.</p>
      <div className="cutpage" ref={ref} onPointerDown={down('new')} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <PageCanvas book={book} page={page} width={width} label={`Page ${page} of the file`} />
        <button type="button" className="cutbox" aria-label="The box. The arrow keys move it." style={{ left: x, top: y, width: w, height: h }} onPointerDown={down('move')} onKeyDown={keys(moveBox)} />
        <button type="button" className="cutcorner" aria-label="The corner of the box. The arrow keys size it." style={{ left: `${(box[0] + box[2]) * 100}%`, top: `${(box[1] + box[3]) * 100}%` }}
          onPointerDown={down('size')} onKeyDown={keys(sizeBox)} />
      </div>
      <Box label="Caption" value={caption} hint={`Up to ${CAPTION} characters.`} onChange={(v) => setCaption(v.slice(0, CAPTION))} lines={2} />
      <ForSubject piece={piece}>{() => (
        <Button main onClick={() => { app.update((w2, id) => dropTyped(cutPicture(w2, id, piece.id, page, box, caption, app.ctx.today), words)); onDone() }}>Keep</Button>
      )}</ForSubject>
      <Button onClick={() => { app.update((w2) => dropTyped(w2, words)); onDone() }}>Go back</Button>
    </div>
  )
}
