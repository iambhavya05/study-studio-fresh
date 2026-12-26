import { cleanName } from '../names'
import type { Books } from './index'

// Where each piece could start: from the PDF's own contents list, or from one the person types.

/** An entry of a PDF's own contents list. page is a page of the file, if it leads to one. */
export interface Entry { title: string; page?: number; inside: Entry[] }
/** inside: the entries it's inside, from the outside in, for a piece from further inside the list than the first suggestion. */
export interface Start { name: string; page: number; inside: string[] }
export interface Starts { starts: Start[]; leftOut: number }

type Node = Entry & { above: string[]; depth: number }

/** The entries at one depth. An entry with nothing inside it stays as it is. */
function level(entries: Entry[], depth: number): Node[] {
  const down = (list: Entry[], at: number, above: string[], page?: number): Node[] => list.flatMap((e, i) => {
    // The first entry inside another starts where that one starts.
    const node: Node = { ...e, page: i === 0 && page !== undefined ? page : e.page, above, depth: at }
    return at < depth && e.inside.length ? down(e.inside, at + 1, [...above, e.title], node.page) : [node]
  })
  return down(entries, 1, [])
}

const deepest = (entries: Entry[]): number => entries.reduce((most, e) => Math.max(most, 1 + deepest(e.inside)), 0)

/** The first depth that has more than one entry. */
export function firstDepth(entries: Entry[]): number {
  const end = deepest(entries)
  for (let d = 1; d <= end; d++) if (level(entries, d).length > 1) return d
  return Math.max(1, end)
}
export const lastDepth = (entries: Entry[]): number => Math.max(1, deepest(entries))

/** Where the pieces start at one depth, in page order, and how many entries lead to no page. */
export function startsAt(entries: Entry[], depth: number): Starts {
  const first = firstDepth(entries)
  const all = level(entries, depth).map((n) => ({ name: cleanName(n.title), page: n.page, inside: n.above.slice(first - 1) }))
  const starts = all.filter((s): s is Start => s.page !== undefined)
  return { starts: starts.map((s, i) => ({ s, i })).sort((a, b) => a.s.page - b.s.page || a.i - b.i).map((x) => x.s), leftOut: all.length - starts.length }
}

/** The depth that pieces saved before came from, as far as that shows. One less than the first if they came from elsewhere. */
export function depthOf(entries: Entry[], pages: number[]): number {
  const first = firstDepth(entries)
  let best = first - 1
  let most = 0
  for (let d = first; d <= lastDepth(entries); d++) {
    const starts = new Set(startsAt(entries, d).starts.map((s) => s.page))
    const hits = pages.filter((p) => starts.has(p)).length
    if (hits > most) [best, most] = [d, hits]
  }
  return best
}

export interface TypedContents { starts: Start[]; problems: { line: number; text: string }[] }

/** Typed contents: on each line a name, then the printed page it starts on. one is the page of the file with printed page 1. */
export function readContents(text: string, one: number, pages: number): TypedContents {
  const out: TypedContents = { starts: [], problems: [] }
  text.split(/\r\n|\r|\n/).forEach((raw, i) => {
    const line = i + 1
    const words = cleanName(raw)
    if (!words) return
    const problem = (says: string) => { out.problems.push({ line, text: says }) }
    const m = /^(.*?)\s*(\d+)$/.exec(words)
    if (!m) return problem("This line doesn't end in a page number, so it was left out.")
    // A row of dots that leads to the number.
    const name = m[1].replace(/(?:\s*[.\u2026\u00b7]){2,}\s*$|\s*\u2026\s*$/u, '').trim()
    if (!name) return problem("There's no name before this page number, so this line was left out.")
    const page = one + Number(m[2]) - 1
    if (page < 1 || page > pages) return problem(`Printed page ${m[2]} isn't in the file, so this line was left out.`)
    const last = out.starts[out.starts.length - 1]
    if (last && page < last.page) return problem(`Page ${m[2]} comes before the page of the line above, so this line was left out.`)
    out.starts.push({ name, page, inside: [] })
  })
  return out
}

/** The page of the file that has printed page 1: what was typed before, or what the PDF's own page numbers say, or the first. */
export function pageOne(books: Books, file: string, labels: string[] | undefined): number {
  return books.printed(file)?.page ?? Math.max(1, (labels ?? []).findIndex((l) => l.trim() === '1') + 1)
}
