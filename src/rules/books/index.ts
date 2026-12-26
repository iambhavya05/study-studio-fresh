import { indexOf } from '../index'
import type { World } from '../types'
import type { FileRec, PictureRec, PieceRec, PlaceRec, PrintedRec } from './types'

/** Lookups over the files, their pieces and the pictures. Built once per world and kept. */
export interface Books {
  files: FileRec[]
  file(id: string): FileRec | undefined
  byPrint(print: string): FileRec | undefined
  name(file: string): string
  printed(file: string): PrintedRec | undefined
  /** In page order. */
  pieces(file: string): PieceRec[]
  piece(id: string): PieceRec | undefined
  subject(piece: string): string | undefined
  piecesOn(subject: string): PieceRec[]
  place(piece: string): PlaceRec | undefined
  picturesOn(subject: string): PictureRec[]
  picturesFrom(file: string): PictureRec[]
}

const cache = new WeakMap<object, Books>()
const add = <T>(m: Map<string, T[]>, key: string, r: T) => { m.set(key, [...(m.get(key) ?? []), r]) }

export function booksOf(world: World): Books {
  const hit = cache.get(world.records)
  if (hit) return hit
  const ix = indexOf(world)
  const files = ix.all('file')
  const prints = new Map<string, FileRec>()
  for (const f of files) if (!prints.has(f.print)) prints.set(f.print, f)
  const names = new Map(ix.all('filename').map((r) => [r.file, r.text]))
  const printed = new Map(ix.all('printed').map((r) => [r.file, r]))
  const subjects = new Map(ix.all('piecesubject').map((r) => [r.piece, r.subject]))
  const places = new Map(ix.all('place').map((r) => [r.piece, r]))
  const pieces = new Map<string, PieceRec[]>()
  const on = new Map<string, PieceRec[]>()
  const order = new Map(files.map((f, i) => [f.id, i]))
  const sorted = [...ix.all('piece')].sort((a, b) => (order.get(a.file) ?? 0) - (order.get(b.file) ?? 0) || a.first - b.first || a.last - b.last || a.n - b.n)
  for (const p of sorted) {
    add(pieces, p.file, p)
    const s = subjects.get(p.id)
    if (s) add(on, s, p)
  }
  const shown = new Map<string, PictureRec[]>()
  const from = new Map<string, PictureRec[]>()
  for (const p of ix.all('picture')) {
    add(shown, p.subject, p)
    add(from, p.file, p)
  }
  const get = <T extends 'file' | 'piece'>(t: T, id: string) => {
    const r = world.records[id]
    return r?.t === t ? (r as Extract<typeof r, { t: T }>) : undefined
  }
  const books: Books = {
    files,
    file: (id) => get('file', id),
    byPrint: (print) => prints.get(print),
    name: (file) => names.get(file) ?? '',
    printed: (file) => printed.get(file),
    pieces: (file) => pieces.get(file) ?? [],
    piece: (id) => get('piece', id),
    subject: (piece) => subjects.get(piece),
    piecesOn: (subject) => on.get(subject) ?? [],
    place: (piece) => places.get(piece),
    picturesOn: (subject) => shown.get(subject) ?? [],
    picturesFrom: (file) => from.get(file) ?? [],
  }
  cache.set(world.records, books)
  return books
}

/** The number printed on a page, if it's known: from what was typed, otherwise from the PDF's own page numbers. */
export function printedPage(books: Books, file: string, page: number): string | undefined {
  const typed = books.printed(file)
  if (typed) return page >= typed.page ? String(page - typed.page + 1) : undefined
  return books.file(file)?.labels?.[page - 1]?.trim() || undefined
}

const shown = (books: Books, file: string, page: number) => printedPage(books, file, page) ?? String(page)

/** "page 20" or "pages 13 to 24", by the printed numbers if there are any. */
export const pagesLine = (books: Books, file: string, first: number, last = first): string =>
  (first === last ? `page ${shown(books, file, first)}` : `pages ${shown(books, file, first)} to ${shown(books, file, last)}`)

/** "From Test book, page 20" */
export const fromLine = (books: Books, file: string, first: number, last = first): string => `From ${books.name(file)}, ${pagesLine(books, file, first, last)}`
