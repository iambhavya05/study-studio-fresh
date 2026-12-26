// @vitest-environment node
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { drawPage, MOST_PIXELS, sizeFor } from '../../src/parts/pdf/draw'
import type { Book, Box } from '../../src/parts/pdf/book'
import { opener } from '../../src/parts/pdf/open'
import { pdfOf, testBook } from '../helpers/pdf'

// The real pdfjs-dist, on real PDFs that are written here.
const kept = join(process.cwd(), 'node_modules', 'pdfjs-dist')
const open = opener(() => `${kept}/`)
const file = (made: Uint8Array<ArrayBuffer>) => new Blob([made], { type: 'application/pdf' })

/** A file that counts what's read of it. */
function counted(blob: Blob): { file: Blob; read(): number } {
  let read = 0
  const slice = (begin = 0, end = blob.size) => { read += Math.min(end, blob.size) - begin; return blob.slice(begin, end) }
  return { file: { size: blob.size, slice } as unknown as Blob, read: () => read }
}

type Canvas = { width: number; height: number; getContext(kind: '2d'): { getImageData(x: number, y: number, w: number, h: number): { data: Uint8ClampedArray } } }
// The canvas package that comes with pdfjs-dist, wherever it was put.
const { createCanvas } = createRequire(join(kept, 'package.json'))('@napi-rs/canvas') as { createCanvas(w: number, h: number): Canvas }

/** How much of the drawing isn't white, from 0 to 1. */
async function ink(book: Book, page: number, part?: Box): Promise<number> {
  const canvas = createCanvas(1, 1)
  await book.draw(page, canvas as unknown as HTMLCanvasElement, 420, part).done
  const { data } = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height)
  let dark = 0
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 0 && data[i] + data[i + 1] + data[i + 2] < 600) dark++
  return dark / (data.length / 4)
}

describe('reading a PDF', () => {
  it('a big file gives its contents list and its first words with less than a quarter of it read', async () => {
    const plan = { pages: Array.from({ length: 110 }, (_, i) => ({ words: [`Heavy page ${i + 1}`], heavy: 400_000 })), contents: [{ title: 'First', page: 1 }, { title: 'Last', page: 110 }] }
    const c = counted(file(pdfOf(plan)))
    expect(c.file.size).toBeGreaterThanOrEqual(40 * 1024 * 1024)
    const book = await open(c.file)
    expect(book.pages).toBe(110)
    expect(await book.contents()).toEqual([{ title: 'First', page: 1, inside: [] }, { title: 'Last', page: 110, inside: [] }])
    expect(await book.words(1)).toBe('Heavy page 1')
    expect(c.read()).toBeLessThan(c.file.size / 4)
    book.close()
  })

  it('the test book has its pages, its own page numbers, its contents list and its words', async () => {
    const book = await open(file(pdfOf(testBook())))
    expect(book.pages).toBe(60)
    const labels = await book.labels()
    expect([labels?.[0], labels?.[7], labels?.[8], labels?.[59]]).toEqual(['i', 'viii', '1', '52'])
    const contents = await book.contents()
    expect(contents.map((e) => [e.title, e.page])).toEqual([['Chapter 1: Nature of torts', 9], ['Chapter 2: Negligence', 21], ['Chapter 3: Nuisance', 33], ['Chapter 4: Defamation', 45], ['Index', 57]])
    expect(contents[1].inside.map((e) => [e.title, e.page])).toEqual([['2.1 Duty of care', 21], ['2.2 Breach of duty', 27]])
    expect(await book.words(21)).toBe('Test book, sheet 21.\nMade-up words number 21, for trying things out.')
    expect(await book.words(26)).toBe('')
    expect(await book.shape(26)).toBeCloseTo(595 / 420, 5)
    book.close()
  })

  it("an entry that leads nowhere has no page, and a file that isn't a PDF doesn't open", async () => {
    const book = await open(file(pdfOf({ pages: [{ words: ['One'] }], contents: [{ title: 'Here', page: 1 }, { title: 'Nowhere' }, { title: 'Gone', page: 7 }] })))
    expect((await book.contents()).map((e) => e.page)).toEqual([1, undefined, undefined])
    expect(await book.labels()).toBe(undefined)
    book.close()
    let opened = true
    await open(new Blob(['These are only words.'])).catch(() => { opened = false })
    expect(opened).toBe(false)
  })

  it('pages 26 and 28 of the test book are not blank when they are drawn', async () => {
    const book = await open(file(pdfOf(testBook())))
    // The scanned page is a black block, over three fifths of its width.
    const scanned = await ink(book, 26)
    expect(scanned).toBeGreaterThan(0.3)
    const lines = await ink(book, 28)
    expect(lines).toBeGreaterThan(0.002)
    // The words by themselves, at the top of the page, and the drawing by itself, under them.
    expect(await ink(book, 28, [0, 0, 1, 0.2])).toBeGreaterThan(0.002)
    expect(await ink(book, 28, [0.1, 0.4, 0.8, 0.45])).toBeGreaterThan(0.002)
    book.close()
  })

  it('Negligence saved as its own PDF has 12 pages, and its first has the words of page 21', async () => {
    const book = await open(file(pdfOf(testBook())))
    const small = await open(new Blob([(await book.take(21, 32)) as Uint8Array<ArrayBuffer>]))
    expect(small.pages).toBe(12)
    expect(await small.words(1)).toBe('Test book, sheet 21.\nMade-up words number 21, for trying things out.')
    expect(await small.words(12)).toContain('Test book, sheet 32.')
    expect(await ink(small, 6)).toBeGreaterThan(0.3)
    book.close()
    small.close()
  })

  it('at most three pages are drawn at a time, and one that is stopped is never drawn', async () => {
    let now = 0
    let most = 0
    const seen: number[] = []
    const waiting: (() => void)[] = []
    const page = (no: number) => async () => ({
      getViewport: () => ({ width: 100, height: 140 }), cleanup: () => undefined,
      render: () => {
        seen.push(no)
        most = Math.max(most, ++now)
        return { promise: new Promise<void>((done) => { waiting.push(() => { now--; done() }) }), cancel: () => undefined }
      },
    }) as never
    const drawings = [1, 2, 3, 4, 5].map((no) => drawPage(page(no), (work) => work, { width: 0, height: 0 } as HTMLCanvasElement, 100))
    const wait = () => new Promise((r) => setTimeout(r, 5))
    await wait()
    expect(seen).toEqual([1, 2, 3])
    drawings[3].stop()
    while (waiting.length) { waiting.shift()?.(); await wait() }
    await Promise.all(drawings.map((d) => d.done))
    expect([seen, most]).toEqual([[1, 2, 3, 5], 3])
  })

  it('a page never takes more than 16 million pixels', () => {
    expect(sizeFor(1000, 1.5)).toEqual({ width: 1000, height: 1500 })
    for (const [width, shape] of [[90000, 1.41], [5000, 40], [12000, 0.1]]) {
      const s = sizeFor(width, shape)
      expect(s.width * s.height).toBeLessThanOrEqual(MOST_PIXELS)
    }
  })
})
