import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFPageProxy } from 'pdfjs-dist'
import { type Book, NeedsPassword, type OpenBook } from './book'
import { contentsOf } from './contents'
import { drawPage } from './draw'

type Pdfjs = typeof import('pdfjs-dist')

/** Where the build keeps the worker and the helper files of pdfjs-dist: under the app's own address. */
export const helpersAt = (version: string): string => `${import.meta.env.BASE_URL}pdfjs/${version}/`

/** The library comes in only when the first PDF is opened. On a computer without a browser it finds its own worker. */
async function library(): Promise<Pdfjs> {
  const pdfjs: Pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs')
  pdfjs.GlobalWorkerOptions.workerSrc ||= `${helpersAt(pdfjs.version)}pdf.worker.min.mjs`
  return pdfjs
}

/** Answers each request with a slice of the file, so the whole of it is never read into memory. */
function reader(pdfjs: Pdfjs, file: Blob, failed: (why: unknown) => void) {
  return new (class extends pdfjs.PDFDataRangeTransport {
    constructor() { super(file.size, null) }
    override requestDataRange(begin: number, end: number) {
      file.slice(begin, end).arrayBuffer().then((part) => this.onDataRange(begin, new Uint8Array(part)), failed)
    }
  })()
}

/** helpers: the folder that holds cmaps, standard_fonts, wasm and iccs. */
export function opener(helpers = helpersAt): OpenBook {
  return async (file, password) => {
    const pdfjs = await library()
    const at = helpers(pdfjs.version)
    let fail: (why: unknown) => void = () => undefined
    const failed = new Promise<never>((_, reject) => { fail = reject })
    failed.catch(() => undefined)
    const task = pdfjs.getDocument({
      range: reader(pdfjs, file, fail), password, rangeChunkSize: 16384, disableAutoFetch: true, disableStream: true,
      cMapUrl: `${at}cmaps/`, cMapPacked: true, standardFontDataUrl: `${at}standard_fonts/`, wasmUrl: `${at}wasm/`, iccUrl: `${at}iccs/`,
      verbosity: pdfjs.VerbosityLevel.ERRORS,
    })
    try {
      return bookOf(await Promise.race([task.promise, failed]), task, (work) => Promise.race([work, failed]))
    } catch (e) {
      task.destroy().catch(() => undefined)
      if ((e as Error)?.name === 'PasswordException') throw new NeedsPassword((e as { code?: number }).code === pdfjs.PasswordResponses.INCORRECT_PASSWORD)
      throw e
    }
  }
}

function bookOf(pdf: PDFDocumentProxy, task: PDFDocumentLoadingTask, safe: <T>(work: Promise<T>) => Promise<T>): Book {
  const pageOf = (page: number): Promise<PDFPageProxy> => safe(pdf.getPage(page))
  return {
    pages: pdf.numPages,
    labels: async () => (await safe(pdf.getPageLabels())) ?? undefined,
    contents: () => safe(contentsOf(pdf)),
    words: async (page) => {
      const p = await pageOf(page)
      const { items } = await safe(p.getTextContent())
      p.cleanup()
      return items.map((i) => ('str' in i ? `${i.str}${i.hasEOL ? '\n' : ''}` : '')).join('').replace(/[ \t]+\n/g, '\n').trim()
    },
    shape: async (page) => {
      const v = (await pageOf(page)).getViewport({ scale: 1 })
      return v.height / v.width
    },
    draw: (page, canvas, width, part) => drawPage(() => pageOf(page), safe, canvas, width, part),
    take: async (first, last) => {
      const made = await safe(pdf.extractPages([{ document: null, includePages: [[first - 1, last - 1]] }]))
      if (!made) throw new Error('These pages could not be taken out.')
      return made
    },
    close: () => { task.destroy().catch(() => undefined) },
  }
}

export const openBook: OpenBook = opener()
