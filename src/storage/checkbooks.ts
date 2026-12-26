import type { BookRec } from '../rules/books/types'
import { isDay } from '../rules/days'
import type { RecType } from '../rules/types'
import { listOf, maybe, number, one, text, words, type Check } from './checkpractice'

// What each record of a book or a picture must have, and what it may point to.

const page: Check = (v) => Number.isInteger(v) && (v as number) >= 1
const box: Check = (v) => Array.isArray(v) && v.length === 4 && v.every((x) => number(x) && x >= 0 && x <= 1) && v[2] > 0 && v[3] > 0

export const BOOK_FIELDS: Record<BookRec['t'], Record<string, Check>> = {
  file: { kind: one('pdf', 'picture'), print: words, size: number, type: text, pages: maybe(page), labels: maybe(listOf(text)) },
  filename: { file: text, text: words },
  printed: { file: text, page },
  piece: { file: text, name: words, first: page, last: page },
  piecesubject: { piece: text, subject: text },
  place: { piece: text, page, seq: number },
  readday: { piece: text, day: isDay },
  picture: { subject: text, file: text, caption: text, page: maybe(page), box: maybe(box) },
}

export function bookJoined(r: BookRec, is: (id: unknown, ...kinds: RecType[]) => boolean): boolean {
  switch (r.t) {
    case 'file': return true
    case 'filename': case 'printed': return is(r.file, 'file')
    case 'piece': return is(r.file, 'file') && r.last >= r.first
    case 'piecesubject': return is(r.piece, 'piece') && is(r.subject, 'subject')
    case 'place': case 'readday': return is(r.piece, 'piece')
    case 'picture': return is(r.file, 'file') && is(r.subject, 'subject') && (r.box === undefined) === (r.page === undefined)
  }
}
