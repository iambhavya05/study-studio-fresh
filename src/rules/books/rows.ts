import type { World } from '../types'
import type { Start } from './contents'
import { booksOf } from './index'
import { isExtra, sameTitle } from './names'
import type { PieceRec } from './types'

// The rows of a split while they are being changed. Nothing here is saved.

/**
 * One row. Its pages are kept as they're typed. tied: the row above ends just before this one, and moves with it.
 * piece: the saved piece it still is. subject: the one it has, or '' for none by choice. Without either, one is looked for.
 */
export interface Row { key: string; on: boolean; name: string; first: string; last: string; tied: boolean; piece?: string; subject?: string; inside?: string[] }

/** A page of the file, or nothing if what's typed isn't one. */
export function pageIn(text: string, pages: number): number | undefined {
  const n = /^\d+$/.test(text.trim()) ? Number(text) : 0
  return n >= 1 && n <= pages ? n : undefined
}
const num = (text: string): number => (/^\d+$/.test(text.trim()) ? Number(text) : NaN)

const tie = (rows: Row[]): Row[] => rows.map((r, i) => ({ ...r, tied: i > 0 && num(rows[i - 1].last) === num(r.first) - 1 }))

const rowOf = (books: ReturnType<typeof booksOf>, p: PieceRec, pages: number): Row => ({
  key: p.id, on: true, name: p.name, first: String(p.first), last: String(Math.min(p.last, Math.max(pages, 1))), tied: false, piece: p.id, subject: books.subject(p.id),
})

/** A split that was saved before, as it is. A last page past the end becomes the end. */
export function savedRows(world: World, file: string, pages: number): Row[] {
  const books = booksOf(world)
  return tie(books.pieces(file).map((p) => rowOf(books, p, pages)))
}

/** New rows. The first that starts on the page of a saved piece is still that piece, and keeps its subject if its name is the same. */
export function freshRows(world: World, file: string, starts: Start[], pages: number): Row[] {
  const books = booksOf(world)
  const rows: Row[] = starts.map((s, i) => {
    const next = starts[i + 1]?.page
    return {
      key: `new-${i}`, on: !isExtra(s.name), name: s.name, first: String(s.page), last: String(next === undefined ? pages : Math.max(s.page, next - 1)), tied: false,
      ...(s.inside.length ? { inside: s.inside } : {}),
    }
  })
  const saved = books.pieces(file)
  // One with the same name is taken first, if two pieces start on the same page.
  for (const alike of [true, false]) {
    for (const p of saved) {
      if (rows.some((r) => r.piece === p.id)) continue
      const row = rows.find((r) => !r.piece && num(r.first) === p.first && (!alike || sameTitle(r.name, p.name)))
      if (!row) continue
      row.piece = p.id
      if (sameTitle(row.name, p.name)) row.subject = books.subject(p.id)
    }
  }
  return tie(rows)
}

const at = (rows: Row[], key: string, fn: (r: Row, i: number) => Row): Row[] => rows.map((r, i) => (r.key === key ? fn(r, i) : r))

export const changeRow = (rows: Row[], key: string, patch: Partial<Pick<Row, 'on' | 'name' | 'subject'>>): Row[] => at(rows, key, (r) => ({ ...r, ...patch }))

/** The last page of the row above moves with a first page, if it ended just before. */
export function setFirst(rows: Row[], key: string, text: string): Row[] {
  const i = rows.findIndex((r) => r.key === key)
  const first = num(text)
  return rows.map((r, j) => {
    if (j === i) return { ...r, first: text }
    if (j !== i - 1 || !rows[i].tied || Number.isNaN(first)) return r
    return { ...r, last: String(Math.max(num(r.first) || 1, first - 1)) }
  })
}

export function setLast(rows: Row[], key: string, text: string): Row[] {
  const i = rows.findIndex((r) => r.key === key)
  return rows.map((r, j) => (j === i ? { ...r, last: text } : j === i + 1 ? { ...r, tied: num(text) === num(r.first) - 1 } : r))
}

/** Ends this row on the page before, and adds a ticked one from there to its old last page. It still needs a name. */
export function startHere(rows: Row[], key: string, page: number, fresh: string): Row[] {
  return rows.flatMap((r) => (r.key !== key ? [r] : [
    { ...r, last: String(page - 1) },
    { key: fresh, on: true, name: '', first: String(page), last: String(Math.max(page, num(r.last) || page)), tied: true, ...(r.inside ? { inside: r.inside } : {}) },
  ]))
}

/** Two rows become one: from the first page of the upper one to the last page of the lower one. The rest is the upper one's. */
export function joinAbove(rows: Row[], key: string): Row[] {
  const i = rows.findIndex((r) => r.key === key)
  if (i < 1) return rows
  const [up, low] = [rows[i - 1], rows[i]]
  return [...rows.slice(0, i - 1), { ...up, on: up.on || low.on, last: low.last }, ...rows.slice(i + 1)]
}

/** What stops a ticked row from being saved. */
export function rowProblem(r: Row, pages: number): string | undefined {
  if (!r.on) return undefined
  if (!r.name.trim()) return 'This piece needs a name.'
  const [first, last] = [pageIn(r.first, pages), pageIn(r.last, pages)]
  if (first === undefined) return `Its first page isn't in the file. The file has pages 1 to ${pages}.`
  if (last === undefined) return `Its last page isn't in the file. The file has pages 1 to ${pages}.`
  return last < first ? 'Its last page comes before its first.' : undefined
}

/** The saved pieces that these rows would take away. */
export function takenAway(world: World, file: string, rows: Row[]): PieceRec[] {
  const stay = new Set(rows.filter((r) => r.on && r.piece).map((r) => r.piece))
  return booksOf(world).pieces(file).filter((p) => !stay.has(p.id))
}
export const takesLine = (n: number): string =>
  `This takes away ${n === 1 ? '1 piece and your place in it' : `${n} pieces and your places in them`}. Subjects, notes, pictures, theory and marks stay.`
