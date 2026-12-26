import { describe, expect, it } from 'vitest'
import { openSession } from '../../src/rules/actions'
import { booksOf } from '../../src/rules/books'
import { cutPicture, findPage, openPiece, pieceFileName, placeIn, readingAt, takeWords, turnTo } from '../../src/rules/books/reading'
import { changeRow, joinAbove, savedRows, setFirst } from '../../src/rules/books/rows'
import { indexOf } from '../../src/rules/index'
import { viewOf } from '../../src/rules/progress'
import { aiText } from '../../src/rules/serve'
import { offer } from '../../src/rules/today'
import type { SessionRec, World } from '../../src/rules/types'
import { CONTENTS, rowsAt, save, splitBook } from '../helpers/torts'
import { ctxFor, MON, newId, packs, sid } from '../helpers/world'

const TUE = '2026-12-29'
const piece = (w: World, start: number) => Object.values(w.records).find((r) => r.t === 'piece' && r.first === start)?.id as string
const theory = (w: World, name: string) => viewOf(w, packs, undefined).theory(sid(w, name))
const all = (w: World, ...types: string[]) => Object.values(w.records).filter((r) => types.includes(r.t))

describe('reading a piece', () => {
  it('starts the theory, opens no session, and keeps the place and the days', () => {
    const { world } = splitBook()
    const id = piece(world, 21)
    expect(theory(world, 'Negligence')).toBe('none')
    let w = openPiece(world, newId, id, MON)
    expect(theory(w, 'Negligence')).toBe('reading')
    expect(indexOf(w).all('session')).toEqual([])
    expect(offer(w, ctxFor(MON))).toEqual(offer(world, ctxFor(MON)))
    w = turnTo(w, newId, id, 25, MON)
    expect(readingAt(w, sid(w, 'Negligence'))).toBe('page 5 of 12')
    w = turnTo(openPiece(w, newId, id, TUE), newId, id, 32, TUE)
    expect(all(w, 'readday').map((r) => r.t === 'readday' && r.day)).toEqual([MON, TUE])
    expect(all(w, 'place').length).toBe(1)
    expect(theory(w, 'Negligence')).toBe('reading')
    expect(turnTo(w, newId, id, 33, TUE)).toBe(w)
  })

  it('the Map shows the place in the piece that was opened last', () => {
    const { world, file } = splitBook()
    const rows = changeRow(savedRows(world, file, 60), piece(world, 33), { subject: sid(world, 'Negligence') })
    let w = save(world, file, rows).world
    w = turnTo(openPiece(w, newId, piece(w, 21), MON), newId, piece(w, 21), 25, MON)
    w = openPiece(w, newId, piece(w, 33), MON)
    expect(readingAt(w, sid(w, 'Negligence'))).toBe('page 1 of 12')
    w = openPiece(w, newId, piece(w, 21), MON)
    expect(readingAt(w, sid(w, 'Negligence'))).toBe('page 5 of 12')
  })

  it('splitting again keeps the place where it still fits, and changes nothing else', () => {
    const { world, file } = splitBook()
    const nuisance = piece(world, 33)
    let w = turnTo(openPiece(world, newId, nuisance, MON), newId, nuisance, 40, MON)
    w = cutPicture(w, newId, nuisance, 41, [0.1, 0.1, 0.5, 0.5], 'A fence', MON)
    let rows = setFirst(savedRows(w, file, 60), nuisance, '34')
    rows = joinAbove(rows, piece(w, 21))
    const next = save(w, file, rows).world
    const books = booksOf(next)
    expect(books.pieces(file).map((p) => [p.first, p.last])).toEqual([[9, 33], [34, 44], [45, 56]])
    expect(readingAt(next, sid(next, 'Nuisance'))).toBe('page 7 of 11')
    const kinds = ['subject', 'name', 'connection', 'note', 'picture', 'theory', 'mark']
    expect(all(next, ...kinds)).toEqual(all(w, ...kinds))
    const moved = save(next, file, setFirst(savedRows(next, file, 60), nuisance, '42')).world
    expect(placeIn(booksOf(moved), booksOf(moved).piece(nuisance) as never)).toBe(undefined)
  })

  it('smaller pieces keep the place in Chapter 2', () => {
    const { world, file } = splitBook()
    const id = piece(world, 21)
    const w = turnTo(openPiece(world, newId, id, MON), newId, id, 25, MON)
    const r = save(w, file, rowsAt(w, file, 2, CONTENTS), sid(w, 'Law of torts'))
    expect(r.said).toBe('8 pieces saved. 2 new subjects under Negligence. 6 have no subject yet.')
    expect(readingAt(r.world, sid(r.world, 'Duty of care'))).toBe('page 5 of 6')
  })

  it('"Go to page" uses the printed number if there is one, otherwise the file\'s own', () => {
    const { world, file } = splitBook()
    const books = booksOf(world)
    const p = books.piece(piece(world, 21)) as never
    expect([findPage(books, p, '17'), findPage(books, p, '25'), findPage(books, p, ' 13 '), findPage(books, p, 'x')]).toEqual([25, undefined, 21, undefined])
    const plain = booksOf({ ...world, records: { ...world.records, [file]: { ...world.records[file], labels: undefined } as never } })
    expect([findPage(plain, p, '25'), findPage(plain, p, '17')]).toEqual([25, undefined])
  })

  it('a piece or a picture counts as notes when a session decides where to open', () => {
    const { world } = splitBook()
    const step = (w: World, name: string) => { const s = openSession(w, newId, ctxFor(MON), sid(w, name)); return (s.world.records[s.session] as SessionRec).step }
    expect([step(world, 'Law of torts'), step(world, 'Negligence')]).toEqual(['try', 'read'])
  })
})

describe('what is taken from a page', () => {
  it('a cut picture is a file, a page and four numbers', () => {
    const { world, file } = splitBook()
    const w = cutPicture(world, newId, piece(world, 21), 28, [0.1, 0.4, 0.8, 0.4], `  ${'x'.repeat(150)}`, MON)
    const [p] = booksOf(w).picturesOn(sid(w, 'Negligence'))
    expect({ ...p, id: '', n: 0 }).toEqual({ id: '', n: 0, t: 'picture', subject: sid(w, 'Negligence'), file, page: 28, box: [0.1, 0.4, 0.8, 0.4], caption: 'x'.repeat(140) })
    expect(theory(w, 'Negligence')).toBe('reading')
  })

  it('words go under a line that says where they are from, and never to an AI', () => {
    const { world } = splitBook()
    const id = piece(world, 21)
    let w = takeWords(world, newId, id, 21, 21, 'Words of page 21\nin two lines', MON)
    w = takeWords(w, newId, id, 21, 32, 'All of it', MON)
    const s = sid(w, 'Negligence')
    expect(indexOf(w).note(s)?.text).toBe('From Test book, page 13.\nWords of page 21\nin two lines\n\nFrom Test book, pages 13 to 24.\nAll of it')
    expect(theory(w, 'Negligence')).toBe('reading')
    for (const word of ['Test book', 'Words of page', 'Chapter 2']) expect(aiText(w, ctxFor(MON), s)).not.toContain(word)
  })

  it("a piece's own file has no character that a file name can't hold", () => {
    const { world, file } = splitBook()
    const w = save(world, file, changeRow(savedRows(world, file, 60), piece(world, 21), { name: 'Chapter 2: "Duty" / breach?' })).world
    expect(pieceFileName(booksOf(w), booksOf(w).piece(piece(w, 21)) as never)).toBe('Test book - Chapter 2 Duty breach.pdf')
  })
})
