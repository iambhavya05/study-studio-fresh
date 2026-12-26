import type { PDFPageProxy, RenderTask } from 'pdfjs-dist'
import type { Box } from './book'

/** No page takes more than this many pixels, however far it's made bigger. */
export const MOST_PIXELS = 16_000_000
const AT_A_TIME = 3

let drawing = 0
const queue: (() => void)[] = []

/** At most three pages are drawn at a time. The others wait for their turn. */
async function turn(): Promise<() => void> {
  if (drawing >= AT_A_TIME) await new Promise<void>((go) => { queue.push(go) })
  else drawing++
  return () => {
    const next = queue.shift()
    if (next) next()
    else drawing--
  }
}

/** How big to draw something this wide and high, so that it stays within the most pixels. */
export function sizeFor(width: number, shape: number): { width: number; height: number } {
  const w = Math.max(1, Math.min(Math.round(width), Math.floor(Math.sqrt(MOST_PIXELS / shape))))
  return { width: w, height: Math.max(1, Math.min(Math.round(w * shape), Math.floor(MOST_PIXELS / w))) }
}

/** Draws a page as it is, or just a part of it, straight from the file. */
export function drawPage(
  open: () => Promise<PDFPageProxy>, safe: <T>(work: Promise<T>) => Promise<T>, canvas: HTMLCanvasElement, width: number, part: Box = [0, 0, 1, 1],
): { done: Promise<void>; stop(): void } {
  let stopped = false
  let task: RenderTask | undefined
  const run = async () => {
    const free = await turn()
    try {
      if (stopped) return
      const page = await open()
      if (stopped) return
      const whole = page.getViewport({ scale: 1 })
      const [x, y, w, h] = part
      const size = sizeFor(width, (whole.height * h) / (whole.width * w))
      const scale = size.width / (whole.width * w)
      canvas.width = size.width
      canvas.height = size.height
      task = page.render({ canvas, viewport: page.getViewport({ scale, offsetX: -x * whole.width * scale, offsetY: -y * whole.height * scale }) })
      await safe(task.promise)
      page.cleanup()
    } catch (e) {
      if (!stopped) throw e
    } finally {
      free()
    }
  }
  return {
    done: run(),
    stop: () => {
      stopped = true
      task?.cancel()
    },
  }
}
