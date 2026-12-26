import { setNotes, startTheory } from '../actions'
import type { NewId } from '../apply'
import { change } from '../draft'
import { indexOf } from '../index'
import type { Day, World } from '../types'
import { booksOf, fromLine, printedPage, type Books } from './index'
import type { PictureRec, PieceRec, PieceSubjectRec, PlaceRec, ReadDayRec } from './types'

// Reading a piece: the place in it, the days it was read, and what's taken from it.

export const CAPTION = 140
export const NO_WORDS = 'This page is a picture, so it has no words to take. Cut out the part you need.'
export const NO_WORDS_AT_ALL = 'These pages are pictures, so they have no words to take. Cut out the parts you need.'

/** The page of the file to open at: the place that was kept, if it's still in the piece, otherwise the first page. */
export function placeIn(books: Books, piece: PieceRec): number | undefined {
  const at = books.place(piece.id)?.page
  return at !== undefined && at >= piece.first && at <= piece.last ? at : undefined
}

/** "page 5 of 12" */
export const pageOf = (piece: PieceRec, page: number): string => `page ${page - piece.first + 1} of ${piece.last - piece.first + 1}`

function setPlace(world: World, newId: NewId, piece: PieceRec, page: number, today: Day, opening: boolean): World {
  const have = booksOf(world).place(piece.id)
  const read = indexOf(world).all('readday').some((r) => r.piece === piece.id && r.day === today)
  return change(world, newId, (d) => {
    const seq = opening || !have ? d.settings.nextN++ : have.seq
    if (have) d.set<PlaceRec>({ ...have, page, seq })
    else d.add<PlaceRec>({ t: 'place', piece: piece.id, page, seq })
    if (!read) d.add<ReadDayRec>({ t: 'readday', piece: piece.id, day: today })
  })
}

/** Opening a piece keeps the place and the day, and gives its subject a start day for theory. */
export function openPiece(world: World, newId: NewId, id: string, today: Day): World {
  const books = booksOf(world)
  const piece = books.piece(id)
  if (!piece) return world
  const next = setPlace(world, newId, piece, placeIn(books, piece) ?? piece.first, today, true)
  const subject = books.subject(id)
  return subject ? startTheory(next, newId, subject, today) : next
}

export function turnTo(world: World, newId: NewId, id: string, page: number, today: Day): World {
  const piece = booksOf(world).piece(id)
  return piece && page >= piece.first && page <= piece.last ? setPlace(world, newId, piece, page, today, false) : world
}

/** Where the person is in what they're reading on a subject: the place in the piece they opened last. */
export function readingAt(world: World, subject: string): string | undefined {
  const books = booksOf(world)
  const last = books.piecesOn(subject).map((piece) => ({ piece, at: books.place(piece.id) })).filter((x) => x.at)
    .sort((a, b) => (b.at?.seq ?? 0) - (a.at?.seq ?? 0))[0]
  return last ? pageOf(last.piece, placeIn(books, last.piece) ?? last.piece.first) : undefined
}

/** The page of the file for what's typed in "Go to page": the printed number if the piece has any, otherwise the file's own. */
export function findPage(books: Books, piece: PieceRec, text: string): number | undefined {
  const want = text.trim().toLowerCase()
  if (!want) return undefined
  let printed = false
  for (let p = piece.first; p <= piece.last; p++) {
    const label = printedPage(books, piece.file, p)
    if (label) printed = true
    if ((label ?? '').toLowerCase() === want) return p
  }
  const own = printed || !/^\d+$/.test(want) ? 0 : Number(want)
  return own >= piece.first && own <= piece.last ? own : undefined
}

export function setPieceSubject(world: World, newId: NewId, piece: string, subject: string): World {
  const have = indexOf(world).all('piecesubject').find((r) => r.piece === piece)
  return change(world, newId, (d) => {
    if (have) d.set<PieceSubjectRec>({ ...have, subject })
    else d.add<PieceSubjectRec>({ t: 'piecesubject', piece, subject })
  })
}

/** A picture cut from a page: the file, the page and the box as four fractions of it, never an image. */
export function cutPicture(world: World, newId: NewId, piece: string, page: number, box: NonNullable<PictureRec['box']>, caption: string, today: Day): World {
  const books = booksOf(world)
  const p = books.piece(piece)
  const subject = books.subject(piece)
  if (!p || !subject) return world
  const next = change(world, newId, (d) => { d.add<PictureRec>({ t: 'picture', subject, file: p.file, page, box, caption: caption.trim().slice(0, CAPTION) }) })
  return startTheory(next, newId, subject, today)
}

/** Adds the words of some pages to the notes, under a line that says where they're from. */
export function takeWords(world: World, newId: NewId, piece: string, first: number, last: number, words: string, today: Day): World {
  const books = booksOf(world)
  const p = books.piece(piece)
  const subject = books.subject(piece)
  if (!p || !subject || !words.trim()) return world
  const notes = indexOf(world).note(subject)?.text.trimEnd() ?? ''
  return setNotes(world, newId, subject, `${notes ? `${notes}\n\n` : ''}${fromLine(books, p.file, first, last)}.\n${words.trim()}`, today)
}

/** What a piece is called when it's saved as its own PDF, without any character a file name can't hold. */
export function pieceFileName(books: Books, piece: PieceRec): string {
  // eslint-disable-next-line no-control-regex
  const safe = (text: string) => text.replace(/[\\/:*?"<>|\u0000-\u001f\u007f]+/g, ' ').replace(/\s+/g, ' ').trim()
  return `${safe(`${books.name(piece.file)} - ${piece.name}`).slice(0, 180).trim()}.pdf`
}
