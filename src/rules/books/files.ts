import { dropTyped, startTheory } from '../actions'
import type { NewId } from '../apply'
import { change, type Draft } from '../draft'
import { indexOf } from '../index'
import { viewOf } from '../progress'
import type { Day, Pack, World } from '../types'
import { booksOf } from './index'
import type { FileInfo, FileNameRec, FileRec, PictureRec, PieceRec, PieceSubjectRec } from './types'

// What a person does with a file as a whole.

const infoOf = ({ kind, print, size, type }: FileInfo) => ({ kind, print, size, type })

export function addFile(world: World, newId: NewId, info: FileInfo): { world: World; file: string } {
  let file = ''
  const next = change(world, newId, (d) => {
    file = d.add<FileRec>({ t: 'file', ...infoOf(info) }).id
    d.add<FileNameRec>({ t: 'filename', file, text: info.name })
  })
  return { world: next, file }
}

/** After a restore, a file that's on the device and isn't in the backup stays in the list, with no pieces. */
export function listKept(world: World, newId: NewId, kept: FileInfo[]): World {
  return kept.reduce((w, info) => (booksOf(w).byPrint(info.print) ? w : addFile(w, newId, info).world), world)
}

/** How many pages a PDF has, and its own page numbers, once it has been opened. */
export function setPages(world: World, newId: NewId, file: string, pages: number, labels: string[] | undefined): World {
  const f = booksOf(world).file(file)
  if (!f || (f.pages === pages && JSON.stringify(f.labels) === JSON.stringify(labels))) return world
  return change(world, newId, (d) => { d.set<FileRec>({ ...f, pages, labels }) })
}

export function renameFile(world: World, newId: NewId, file: string, text: string): World {
  const have = indexOf(world).all('filename').find((r) => r.file === file)
  return change(world, newId, (d) => {
    if (have) d.set({ ...have, text })
    else d.add<FileNameRec>({ t: 'filename', file, text })
  })
}

/** Another file takes the place of this one. Its name, its pieces, the places and the pictures stay. */
export function swapFile(world: World, newId: NewId, file: string, info: FileInfo, pages?: number, labels?: string[]): World {
  const f = booksOf(world).file(file)
  return f ? change(world, newId, (d) => { d.set<FileRec>({ ...f, ...infoOf(info), pages, labels }) }) : world
}

/** Takes a piece out, with its place and the days it was read. */
export function dropPiece(d: Draft, world: World, piece: string): void {
  const ix = indexOf(world)
  for (const r of [...ix.all('piecesubject'), ...ix.all('place'), ...ix.all('readday')]) if (r.piece === piece) d.remove(r.id)
  d.remove(piece)
}

/** Takes a file out of the list, with its pieces and every picture from it. The kept file goes when nothing names it any more. */
export function removeFile(world: World, newId: NewId, file: string): World {
  const ix = indexOf(world)
  const books = booksOf(world)
  // What was half typed about it goes too.
  const next = ['split', 'contents', 'file'].reduce((w, box) => dropTyped(w, `${box}/${file}`), world)
  return change(next, newId, (d) => {
    for (const p of books.pieces(file)) dropPiece(d, world, p.id)
    for (const r of [...books.picturesFrom(file), ...ix.all('filename'), ...ix.all('printed')]) if (r.file === file) d.remove(r.id)
    d.remove(file)
  })
}

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

/** What goes when a file is removed. */
export function removeLine(world: World, file: string): string {
  const books = booksOf(world)
  const pictures = books.picturesFrom(file).length
  if (books.file(file)?.kind === 'picture') {
    const on = pictures === 1 ? ' It goes from the subject that shows it.' : pictures ? ` It goes from the ${pictures} subjects that show it.` : ''
    return `This removes the picture.${on} Subjects, notes, theory and marks stay.`
  }
  const pieces = books.pieces(file).length
  const goes = [
    'the file', ...(pieces ? [pieces === 1 ? 'its 1 piece' : `its ${pieces} pieces`] : []),
    ...(pictures ? [`the ${many(pictures, 'picture')} you cut from it`] : []),
  ]
  const list = goes.length === 3 ? `${goes[0]}, ${goes[1]} and ${goes[2]}` : goes.join(' and ')
  return `This removes ${list}. Subjects, notes, theory and marks stay.`
}

/** The whole file as one piece on a subject, unless it's there already. */
export function wholeOnSubject(world: World, newId: NewId, file: string, subject: string): World {
  const books = booksOf(world)
  const f = books.file(file)
  if (!f?.pages || books.pieces(file).some((p) => p.first === 1 && p.last === f.pages && books.subject(p.id) === subject)) return world
  const last = f.pages
  return change(world, newId, (d) => {
    const piece = d.add<PieceRec>({ t: 'piece', file, name: books.name(file), first: 1, last }).id
    d.add<PieceSubjectRec>({ t: 'piecesubject', piece, subject })
  })
}

/** A picture from the device under a subject's notes, unless it's there already. Like any note, it starts the theory. */
export function pictureOnSubject(world: World, newId: NewId, file: string, subject: string, today: Day): World {
  if (booksOf(world).picturesOn(subject).some((p) => p.file === file && p.page === undefined)) return world
  return startTheory(change(world, newId, (d) => { d.add<PictureRec>({ t: 'picture', subject, file, caption: '' }) }), newId, subject, today)
}

/** Takes a picture off a subject. A picture from the device goes with it, unless another subject shows it. */
export function removePicture(world: World, newId: NewId, id: string): World {
  const p = world.records[id]
  if (p?.t !== 'picture') return world
  const books = booksOf(world)
  if (books.file(p.file)?.kind === 'picture' && books.picturesFrom(p.file).length === 1) return removeFile(world, newId, p.file)
  return change(world, newId, (d) => { d.remove(id) })
}

export function sizeLine(size: number): string {
  if (size < 1_000_000) return `${Math.max(1, Math.round(size / 1000))} KB`
  const mb = size / 1_000_000
  return `${mb < 10 ? Number(mb.toFixed(1)) : Math.round(mb)} MB`
}

/** Under a file's name: its size and pages, then its pieces, or the subjects that show a picture. */
export function fileLines(world: World, packs: Pack[], file: string): string[] {
  const books = booksOf(world)
  const f = books.file(file)
  if (!f) return []
  const size = sizeLine(f.size)
  if (f.kind === 'picture') {
    const on = [...new Set(books.picturesFrom(file).map((p) => indexOf(world).name(p.subject)))]
    return [size, on.length ? `On ${on.join(', ')}.` : 'On no subject.']
  }
  const view = viewOf(world, packs, undefined)
  const pieces = books.pieces(file)
  const done = pieces.filter((p) => { const s = books.subject(p.id); return s !== undefined && view.theory(s) === 'done' }).length
  return [f.pages ? `${size}, ${many(f.pages, 'page')}` : size, pieces.length ? `${many(pieces.length, 'piece')}, theory done on ${done}` : 'No pieces yet.']
}
