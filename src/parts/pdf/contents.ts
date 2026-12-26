import type { PDFDocumentProxy } from 'pdfjs-dist'
import type { Entry } from './book'

type Outline = NonNullable<Awaited<ReturnType<PDFDocumentProxy['getOutline']>>>

/** The page of the file that an entry leads to, if it leads to one. */
async function pageFor(pdf: PDFDocumentProxy, dest: Outline[number]['dest']): Promise<number | undefined> {
  try {
    const to = typeof dest === 'string' ? await pdf.getDestination(dest) : dest
    const at: unknown = to?.[0]
    if (typeof at === 'number') return at >= 0 && at < pdf.numPages ? at + 1 : undefined
    return at && typeof at === 'object' ? (await pdf.getPageIndex(at as Parameters<PDFDocumentProxy['getPageIndex']>[0])) + 1 : undefined
  } catch {
    return undefined
  }
}

/** The PDF's own contents list, with the page each entry leads to. */
export async function contentsOf(pdf: PDFDocumentProxy): Promise<Entry[]> {
  const read = async (list: Outline): Promise<Entry[]> => {
    const out: Entry[] = []
    for (const e of list) out.push({ title: e.title.replace(/\s+/g, ' ').trim(), page: await pageFor(pdf, e.dest), inside: await read(e.items as Outline) })
    return out
  }
  return read((await pdf.getOutline()) ?? [])
}
