import { describe, expect, it } from 'vitest'
import { booksOf } from '../../src/rules/books'
import { freshRows, joinAbove, rowProblem, savedRows, setFirst, setLast, startHere, takenAway, takesLine, changeRow } from '../../src/rules/books/rows'
import { modeFor, saveSplit, subjectsOf } from '../../src/rules/books/split'
import { indexOf } from '../../src/rules/index'
import { countsFor, viewOf } from '../../src/rules/progress'
import { offer } from '../../src/rules/today'
import type { World } from '../../src/rules/types'
import { CONTENTS, pages, pieceNames, rowsAt, save, splitBook, torts, withTestBook } from '../helpers/torts'
import { ctxFor, cuet, MON, newId, objective, packs, sid, withExams } from '../helpers/world'

const partOf = (w: World, name: string) => indexOf(w).from(sid(w, name)).map((c) => indexOf(w).name(c.to))
const on = (w: World, file: string) => booksOf(w).pieces(file).map((p) => { const s = booksOf(w).subject(p.id); return s ? indexOf(w).name(s) : '-' })
const counts = (w: World) => ['subject', 'connection', 'note', 'mark', 'theory', 'picture'].map((t) => Object.values(w.records).filter((r) => r.t === t).length)

describe('saving a split', () => {
  it('makes the new subjects under the place, and finds the one that is there', () => {
    const t = torts()
    const b = withTestBook(t.world)
    const place = sid(b.world, 'Law of torts')
    const rows = rowsAt(b.world, b.file)
    expect(modeFor(b.world, place)).toBe('new')
    expect([...subjectsOf(b.world, rows, 'new').values()].map((f) => f.is)).toEqual(['new', 'match', 'new', 'new'])
    const r = save(b.world, b.file, rows, place)
    expect(r.said).toBe('4 pieces saved. 3 new subjects under Law of torts.')
    expect(on(r.world, b.file)).toEqual(['Nature of torts', 'Negligence', 'Nuisance', 'Defamation'])
    expect(partOf(r.world, 'Nuisance')).toEqual(['Law of torts'])
    expect(partOf(r.world, 'Negligence')).toEqual(['Law of torts'])
    expect(viewOf(r.world, packs, undefined).theory(sid(r.world, 'Negligence'))).toBe('none')
  })

  it('smaller pieces go under the subject of the chapter they are inside, and every saved piece stays', () => {
    const { world, file } = splitBook()
    const before = booksOf(world).pieces(file).map((p) => p.id)
    const rows = rowsAt(world, file, 2)
    expect(takenAway(world, file, rows)).toEqual([])
    const r = save(world, file, rows, sid(world, 'Law of torts'))
    expect(r.said).toBe('8 pieces saved. 2 new subjects under Negligence. 6 have no subject yet.')
    const after = booksOf(r.world).pieces(file)
    expect(before.every((id) => after.some((p) => p.id === id))).toBe(true)
    expect(after.find((p) => p.id === before[1])?.name).toBe('2.1 Duty of care')
    expect(partOf(r.world, 'Duty of care')).toEqual(['Negligence'])
  })

  it('makes the subject of a chapter that is not there yet, under its own place', () => {
    const t = torts()
    const b = withTestBook(t.world)
    const rows = rowsAt(b.world, b.file, 2).filter((r) => r.on).map((r, i) => (i === 4 ? { ...r, name: 'Private nuisance' } : r))
    const r = save(b.world, b.file, rows, sid(b.world, 'Law of torts'))
    expect(r.said).toBe('8 pieces saved. 4 new subjects. 5 have no subject yet.')
    expect([partOf(r.world, 'Private nuisance'), partOf(r.world, 'Nuisance')]).toEqual([['Nuisance'], ['Law of torts']])
  })

  it('with an exam in front it changes neither the counts nor what Today offers', () => {
    const { world, objectives } = withExams(cuet)
    const id = objectives[cuet.id].id
    const b = withTestBook(world)
    const starts = ['Chapter 7. Fundamental Rights', 'Chapter 8. Directive Principles', 'Chapter 22. Parliament'].map((name, i) => ({ name, page: 1 + i * 20, inside: [] }))
    expect(modeFor(b.world, id)).toBe('none')
    expect(modeFor(b.world, sid(b.world, 'Legal aptitude'))).toBe('none')
    const r = save(b.world, b.file, freshRows(b.world, b.file, starts, 60), id, modeFor(b.world, id))
    expect(r.said).toBe('3 pieces saved. 1 has no subject yet.')
    expect(countsFor(r.world, packs, objective(r.world, id))).toEqual(countsFor(world, packs, objective(world, id)))
    expect(offer(r.world, ctxFor(MON))).toEqual(offer(world, ctxFor(MON)))
    expect(indexOf(r.world).all('connection').length).toBe(indexOf(world).all('connection').length)
  })

  it('connects a match that is elsewhere on the map, but never puts a subject inside itself', () => {
    const t = torts()
    const b = withTestBook(t.world)
    const starts = [{ name: 'Negligence', page: 1, inside: [] }, { name: 'Law of torts', page: 9, inside: [] }]
    const other = save(b.world, b.file, freshRows(b.world, b.file, [{ name: 'Property', page: 1, inside: [] }], 60), t.objective).world
    const property = sid(other, 'Property')
    const r = save(other, b.file, freshRows(other, b.file, starts, 60), property)
    expect(partOf(r.world, 'Negligence')).toEqual(['Law of torts', 'Property'])
    expect(partOf(r.world, 'Law of torts').length).toBe(2)
    const inside = save(r.world, b.file, freshRows(r.world, b.file, [{ name: 'Law of torts', page: 40, inside: [] }], 60), sid(r.world, 'Negligence'))
    expect(partOf(inside.world, 'Law of torts')).toEqual(partOf(r.world, 'Law of torts'))
    expect(inside.said).toBe('1 piece saved.')
  })

  it('twice makes no new subjects and no new connections the second time', () => {
    const { world, file } = splitBook()
    for (const rows of [savedRows(world, file, 60), rowsAt(world, file)]) {
      const r = save(world, file, rows, sid(world, 'Law of torts'))
      expect(r.said).toBe('4 pieces saved.')
      expect(counts(r.world)).toEqual(counts(world))
      expect(pieceNames(r.world, file)).toEqual(pieceNames(world, file))
    }
  })
})

describe('changing the rows', () => {
  it('the last page of the row above moves with a first page, only if it ended just before', () => {
    const { world, file } = splitBook()
    let rows = savedRows(world, file, 60)
    const key = rows[2].key
    // Typed one figure at a time.
    for (const text of ['3', '', '3', '34']) rows = setFirst(rows, key, text)
    expect(pages(rows).slice(1, 3)).toEqual(['Chapter 2: Negligence 21-33', 'Chapter 3: Nuisance 34-44'])
    rows = setFirst(setLast(rows, rows[1].key, '36'), key, '38')
    expect(pages(rows).slice(1, 3)).toEqual(['Chapter 2: Negligence 21-36', 'Chapter 3: Nuisance 38-44'])
    expect(setFirst(savedRows(world, file, 60), key, '5')[1].last).toBe('21')
  })

  it('"Start a new piece here" and "Join with the one above"', () => {
    const { world, file } = splitBook()
    const rows = startHere(savedRows(world, file, 60), savedRows(world, file, 60)[1].key, 27, 'fresh')
    expect(pages(rows).slice(1, 3)).toEqual(['Chapter 2: Negligence 21-26', ' 27-32'])
    expect(rowProblem(rows[2], 60)).toBe('This piece needs a name.')
    const named = changeRow(rows, 'fresh', { name: 'Occupiers' })
    expect(subjectsOf(world, named, 'new').get('fresh')).toEqual({ is: 'new', name: 'Occupiers' })
    expect(pages(joinAbove(named, 'fresh'))).toEqual(pages(savedRows(world, file, 60)))
  })

  it('a ticked row needs pages that are in the file, in order', () => {
    const row = { key: 'a', on: true, name: 'x', first: '9', last: '20', tied: false }
    expect(rowProblem(row, 60)).toBe(undefined)
    expect(rowProblem({ ...row, last: '61' }, 60)).toBe("Its last page isn't in the file. The file has pages 1 to 60.")
    expect(rowProblem({ ...row, first: '' }, 60)).toBe("Its first page isn't in the file. The file has pages 1 to 60.")
    expect(rowProblem({ ...row, last: '8' }, 60)).toBe('Its last page comes before its first.')
    expect(rowProblem({ ...row, on: false, name: '' }, 60)).toBe(undefined)
  })

  it('a saved piece that goes is counted, and its subject and notes stay', () => {
    const { world, file } = splitBook()
    const rows = changeRow(savedRows(world, file, 60), savedRows(world, file, 60)[0].key, { on: false })
    expect(takenAway(world, file, rows).length).toBe(1)
    expect(takesLine(1)).toBe('This takes away 1 piece and your place in it. Subjects, notes, pictures, theory and marks stay.')
    const r = saveSplit(world, newId, { file, rows, mode: 'none' })
    expect(counts(r.world)).toEqual(counts(world))
    expect(booksOf(r.world).pieces(file).length).toBe(3)
  })

  it('with a shorter file, a last page past the end becomes the end, and later pieces cannot be saved', () => {
    const { world, file } = splitBook()
    const rows = savedRows(world, file, 30)
    expect(rows.map((r) => rowProblem(r, 30) === undefined)).toEqual([true, true, false, false])
    expect(rows[1].last).toBe('30')
    expect(CONTENTS.length).toBe(5)
  })
})
