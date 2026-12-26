import { describe, expect, it } from 'vitest'
import { addLink, markSession, openSession, setNotes, setQuestion, setTheory, setTyped } from '../../src/rules/actions'
import { addFromText } from '../../src/rules/apply'
import { booksOf } from '../../src/rules/books'
import { pictureOnSubject, addFile } from '../../src/rules/books/files'
import { addWord, cameFrom, connect, connectLater, dropLater, keepForLater, lastOpened, linkProblem, matches, opened, ownLink, removeLink, rename, renameProblem, sideTrips } from '../../src/rules/connect'
import { indexOf } from '../../src/rules/index'
import { join, joinLine, joinProblem, ONE } from '../../src/rules/join'
import { addQuestions } from '../../src/rules/practice/add'
import { readQuestions } from '../../src/rules/practice/read'
import { stockOf } from '../../src/rules/practice/stock'
import { countsFor, viewOf } from '../../src/rules/progress'
import { isFromPack, removeSubject, removeSubjectLine } from '../../src/rules/remove'
import { returnState } from '../../src/rules/returns'
import { serveLine } from '../../src/rules/serve'
import type { World } from '../../src/rules/types'
import { withBook } from '../helpers/bookrecords'
import { holes } from '../helpers/holes'
import { madeUp } from '../helpers/practice'
import { ctxFor, cuet, mark, MON, newId, objective, packs, sid, withExams } from '../helpers/world'

const TUE = '2026-12-29'
const count = (w: World) => ['mark', 'note', 'link', 'theory', 'picture', 'piece', 'item', 'connection'].map((t) => Object.values(w.records).filter((r) => r.t === t).length)

describe('a word opened from a text', () => {
  it('"Just related" is a side trip that changes no counts, and leads back', () => {
    const { world, objective: o, hole } = holes()
    const before = countsFor(world, packs, objective(world, o))
    const r = addWord(world, newId, 'Gravity', hole, 'related')
    expect(countsFor(r.world, packs, objective(r.world, o))).toEqual(before)
    expect(serveLine(r.world, r.subject, objective(r.world, o))).toBe('Side trip from Black holes.')
    expect(sideTrips(r.world)).toEqual([r.subject])
    const w = opened(opened(r.world, hole), r.subject)
    expect(lastOpened(w, r.subject)).toEqual([hole])
    expect(cameFrom(w, r.subject)).toBe(hole)
    expect(cameFrom(w, hole)).toBe(undefined)
  })

  it('"Part of" and "Needed before" join the objective', () => {
    const { world, objective: o, hole } = holes()
    const part = addWord(world, newId, 'Singularity', hole, 'part')
    expect(serveLine(part.world, part.subject, objective(world, o))).toContain('Part of Black holes')
    const before = addWord(world, newId, 'Mass', hole, 'before')
    expect(serveLine(before.world, before.subject, objective(world, o))).toContain('Needed before Black holes')
    expect(sideTrips(before.world)).toEqual([])
  })

  it('a word reached by another name is the same subject', () => {
    const { world } = holes()
    expect(indexOf(world).find('point  of no RETURN')).toBe(sid(world, 'Event horizon'))
    expect(matches(world, 'point')).toEqual([sid(world, 'Event horizon')])
  })

  it('"For later" keeps a word once, with where it was found, until it is connected or dropped', () => {
    const { world, hole } = holes()
    const w = keepForLater(keepForLater(world, newId, 'Gravity', hole), newId, 'gravity', hole)
    const [l] = indexOf(w).all('later')
    expect([l.text, l.from, indexOf(w).all('later').length, indexOf(w).find('Gravity')]).toEqual(['Gravity', hole, 1, undefined])
    expect(indexOf(dropLater(w, newId, l.id)).all('later')).toEqual([])
    const c = connectLater(w, newId, l.id, 'part', 'Black holes')
    expect([indexOf(c).all('later').length, indexOf(c).from(sid(c, 'Gravity')).map((x) => x.to)]).toEqual([0, [hole]])
  })
})

describe('connecting and tidying by hand', () => {
  it('connects each way, once, and never puts a subject inside itself', () => {
    const { world, hole } = holes()
    const horizon = sid(world, 'Event horizon')
    let w = connect(world, newId, horizon, 'before', 'Light')
    expect(indexOf(w).to(horizon).map((c) => [c.type, indexOf(w).name(c.from)])).toEqual([['before', 'Light']])
    expect(linkProblem(w, horizon, 'before', 'light')).toBe("They're connected that way already.")
    expect(linkProblem(w, hole, 'part', 'Event horizon')).toBe('Event horizon is inside Black holes, so this would put it inside itself.')
    expect(connect(w, newId, hole, 'part', 'Event horizon')).toBe(w)
    w = connect(w, newId, horizon, 'related', 'Light')
    const own = ownLink(w, 'related', horizon, sid(w, 'Light'))
    expect(own).toBeTruthy()
    expect(indexOf(removeLink(w, newId, own?.id as string)).from(horizon).some((c) => c.type === 'related')).toBe(false)
  })

  it('a renamed subject is still found by its old name', () => {
    const { world, hole } = holes()
    let w = rename(world, newId, hole, 'Black hole')
    expect([indexOf(w).name(hole), indexOf(w).otherNames(hole), indexOf(w).find('Black holes')]).toEqual(['Black hole', ['Black holes'], hole])
    w = rename(w, newId, hole, 'Black holes')
    expect([indexOf(w).name(hole), indexOf(w).otherNames(hole)]).toEqual(['Black holes', ['Black hole']])
    expect(indexOf(rename(w, newId, hole, 'BLACK HOLES')).otherNames(hole)).toEqual(['Black hole'])
    expect(renameProblem(w, hole, 'Event horizon')).toContain('different subject')
  })

  it('a removed subject says what goes, and its pages and questions stay with no subject', () => {
    const { world, hole } = holes()
    const horizon = sid(world, 'Event horizon')
    let w = withBook(addQuestions(world, newId, readQuestions(madeUp(2, 'Event horizon'))), newId, 'Event horizon')
    const file = addFile(w, newId, { print: 'p', name: 'Photo', kind: 'picture', type: 'image/png', size: 9 })
    w = pictureOnSubject(file.world, newId, file.file, horizon, MON)
    w = setNotes(mark(mark(mark(w, horizon, MON), horizon, TUE), horizon, TUE), newId, horizon, 'Mine', MON)
    w = setTyped(w, `add/${horizon}`, 'half')
    expect(removeSubjectLine(w, horizon)).toBe('Remove Event horizon? This also removes 3 marks, your notes and 2 pictures. Its pages stay in their file, with no subject yet.')
    const next = removeSubject(w, newId, horizon)
    expect(indexOf(next).find('Event horizon')).toBe(undefined)
    expect([booksOf(next).files.length, booksOf(next).pieces(booksOf(next).files[0].id).length]).toEqual([1, 1])
    expect(stockOf(next).items.map((i) => stockOf(next).subjectOf(i))).toEqual([undefined, undefined])
    expect(JSON.stringify(next)).not.toContain(horizon)
    expect(indexOf(next).isSubject(hole)).toBe(true)
  })

  it('what came from a pack stays', () => {
    const { world } = withExams(cuet)
    expect(isFromPack(world, sid(world, 'Fundamental Rights'))).toBe(true)
    const w = addFromText(world, newId, 'Right to equality', sid(world, 'Fundamental Rights'))
    expect(isFromPack(w, sid(w, 'Right to equality'))).toBe(false)
  })
})

describe('joining two subjects', () => {
  function two(): { world: World; a: string; b: string } {
    const h = holes()
    let w = addFromText(h.world, newId, 'Gravity\nGravitation\n  RELATED TO: Event horizon\n  Tides', h.objective)
    const [a, b] = [sid(w, 'Gravity'), sid(w, 'Gravitation')]
    w = mark(mark(w, a, '2027-01-03'), b, MON)
    w = addLink(setNotes(setNotes(w, newId, a, 'Pulls things', MON), newId, b, 'Bends light', MON), newId, b, 'https://example.org/', 'A page')
    w = addQuestions(withBook(w, newId, 'Gravitation'), newId, readQuestions(madeUp(2, 'Gravitation')))
    return { world: w, a, b }
  }

  it('keeps every mark, note, link, page, picture and question, and gives one return', () => {
    const { world, a, b } = two()
    expect(joinLine(world, a, b)).toBe(ONE)
    const w = join(world, newId, packs, a, b)
    const ix = indexOf(w)
    expect([ix.name(a), ix.otherNames(a), ix.find('Gravitation'), ix.isSubject(b)]).toEqual(['Gravity', ['Gravitation'], a, false])
    expect(ix.marks(a).map((m) => m.day)).toEqual([MON, '2027-01-03'])
    expect(returnState(ix.marks(a), false)).toEqual(returnState([{ day: MON, mark: 'yes' }, { day: '2027-01-03', mark: 'yes' }], false))
    expect(ix.note(a)?.text).toBe('Pulls things\n\nBends light')
    expect([ix.links(a).length, booksOf(w).piecesOn(a).length, booksOf(w).picturesOn(a).length]).toEqual([1, 1, 1])
    expect(stockOf(w).items.every((i) => stockOf(w).subjectOf(i) === a)).toBe(true)
    expect(ix.to(a).map((c) => ix.name(c.from))).toContain('Tides')
    expect(count(w).slice(0, 1)).toEqual(count(world).slice(0, 1))
    expect(JSON.stringify(w.records)).not.toContain(b)
    expect(w.joined).toEqual({ [b]: a })
  })

  it('takes whichever theory is further on, and news stops at Reading', () => {
    const { world, a, b } = two()
    const done = setTheory(setTheory(world, newId, a, 'reading', MON), newId, b, 'done', TUE)
    expect(viewOf(join(done, newId, packs, a, b), packs, undefined).theory(a)).toBe('done')
    expect(viewOf(join(done, newId, packs, b, a), packs, undefined).theory(b)).toBe('done')
    const e = withExams(cuet).world
    const w = setTheory(addFromText(e, newId, 'My own news', sid(e, 'Legal aptitude')), newId, sid(addFromText(e, newId, 'My own news', sid(e, 'Legal aptitude')), 'My own news'), 'none', MON)
    const [news, mine] = [sid(w, 'News: national'), sid(w, 'My own news')]
    const one = join(setTheory(w, newId, mine, 'done', MON), newId, packs, news, mine)
    expect(viewOf(one, packs, undefined).theory(news)).toBe('reading')
    expect(indexOf(one).theory(news).done).toBe(undefined)
  })

  it('is refused when one would be inside itself, and says why', () => {
    const { world, hole } = holes()
    const horizon = sid(world, 'Event horizon')
    expect(joinProblem(world, hole, horizon)).toBe("Event horizon is inside Black holes, so Black holes would be inside itself. They can't be one.")
    expect(join(world, newId, packs, hole, horizon)).toBe(world)
    const deep = addFromText(world, newId, 'Radius', horizon)
    expect(joinProblem(deep, sid(deep, 'Radius'), hole)).toContain("They can't be one.")
  })

  it('says so when the other one has a question that would go, and keeps an open session', () => {
    const { world, a, b } = two()
    let w = setQuestion(setQuestion(world, newId, a, 'Mine?', false), newId, b, 'Its?', false)
    expect(joinLine(w, a, b)).toContain('The question you wrote for Gravitation goes')
    const s = openSession(w, newId, ctxFor(TUE), b)
    w = join(s.world, newId, packs, a, b)
    expect(indexOf(w).session(a)?.id).toBe(s.session)
    expect(indexOf(markSession(w, newId, ctxFor(TUE), s.session, 'yes')).marks(a).length).toBe(3)
  })
})
