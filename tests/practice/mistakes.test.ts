import { describe, expect, it } from 'vitest'
import { endSet, say, setFact, startSet } from '../../src/rules/practice/act'
import { groupsOf, missesOf, wentWrong } from '../../src/rules/practice/mistakes'
import { markPaper, minutesFor, readKey, setKey } from '../../src/rules/practice/paper'
import { accuracyLine, accuracyOf } from '../../src/rules/practice/result'
import { dayNumberOf, dayNumbersOf, doneToday, onlyToday, setDayNumber, setOnlyToday } from '../../src/rules/practice/today'
import { markSession, openSession, updateSession } from '../../src/rules/actions'
import type { World } from '../../src/rules/types'
import { ctxFor, cuet, lighthouse, MON, nameOf, newId, nlsat, sid, withExams } from '../helpers/world'
import { answer, answersOf, at, doSet, examOf, itemsOf, load, madeUp, part, questions } from '../helpers/practice'

const TUE = '2026-12-29'
const A = part(nlsat, 'A')
const start = () => {
  const w = load(withExams(nlsat).world, `${madeUp(3, 'Inference')}\n${questions(2, 'Weaken')}`)
  return { w, o: examOf(w), items: itemsOf(w).map((i) => i.id) }
}
const list = (w: World) => groupsOf(w, 'subject').map((g) => `${g.name} ${g.list.length}`)

describe('Mistakes', () => {
  it('groups by subject or by reason, with blanks apart', () => {
    const { w, o, items } = start()
    const r = doSet(w, o, A, items, 1, 3)
    expect(list(r.world)).toEqual(['Inference 2', 'Weaken 1', 'Blanks 1'])
    let said = say(r.world, newId, r.set, 2, 'reason', 'guessed')
    said = say(said, newId, r.set, 4, 'reason', 'guessed')
    expect(groupsOf(said, 'reason').map((g) => [g.name, g.list.length])).toEqual([['Guessed', 2], ['No reason yet', 1], ['Blanks', 1]])
  })

  it('a mistake answered right the same day stays, and leaves when it is right on a later day', () => {
    const { w, o, items } = start()
    const wrong = doSet(w, o, A, [items[0]], 0, 1).world
    const same = doSet(wrong, o, A, [items[0]], 1, 0).world
    expect(list(same)).toEqual(['Inference 1'])
    const next = doSet(same, o, A, [items[0]], 1, 0, TUE).world
    expect(list(next)).toEqual([])
    expect(list(doSet(next, o, A, [items[0]], 0, 1, TUE).world)).toEqual(['Inference 1'])
  })

  it('a question set aside leaves, and comes back when it is put back', () => {
    const { w, o, items } = start()
    const wrong = doSet(w, o, A, [items[0]], 0, 1).world
    const aside = setFact(wrong, newId, items[0], 'aside', MON)
    expect(list(aside)).toEqual([])
    expect(list(setFact(aside, newId, items[0], 'aside', undefined))).toEqual(['Inference 1'])
  })

  it('"What went wrong" has the line kept that time, and leaves with a Yes on a later day', () => {
    let w = withExams(lighthouse).world
    const session = (world: World, name: string, day: string, mark: 'yes' | 'partly', line = '') => {
      const s = openSession(world, newId, ctxFor(day), sid(world, name))
      return markSession(updateSession(s.world, newId, s.session, { line }), newId, ctxFor(day), s.session, mark)
    }
    w = session(w, 'Fog', MON, 'partly', 'Forgot the dew point')
    w = session(w, 'Tides', MON, 'yes')
    const said = (x: World) => wentWrong(x).map((g) => [nameOf(x, g.subject), g.mark, g.line])
    expect(said(w)).toEqual([['Fog', 'partly', 'Forgot the dew point']])
    w = session(w, 'Fog', MON, 'yes')
    expect(said(w)).toEqual([['Fog', 'partly', 'Forgot the dew point']])
    expect(said(session(w, 'Fog', TUE, 'yes'))).toEqual([])
  })
})

describe('a paper', () => {
  it('reads a key in either form, and says what it left out', () => {
    const letters = (text: string, count = 5, options = 4) => { const r = readKey(text, count, options); return [[...r.letters].map(([no, c]) => `${no}${'ABCDEF'.charAt(c)}`).join(' '), r.problems.length] }
    expect(letters('1 C 2 A 3 D')).toEqual(['1C 2A 3D', 0])
    expect(letters('CADBB')).toEqual(['1C 2A 3D 4B 5B', 0])
    expect(letters('1. (c)\n2) a\n3-D, 4: b')).toEqual(['1C 2A 3D 4B', 0])
    expect(letters('c a d b b')).toEqual(['1C 2A 3D 4B 5B', 0])
    expect(letters('1 C 2 E 9 A')).toEqual(['1C', 2])
    expect(letters('CADBBA')).toEqual(['1C 2A 3D 4B 5B', 1])
    expect(letters('see the last page')).toEqual(['', 1])
    expect(letters('1 C and 2 A')).toEqual(['1C 2A', 1])
  })

  const marked = (keyCame: boolean) => {
    const { world } = withExams(nlsat)
    const paper = { name: 'Mock 1', options: 4, passages: 2, keyCame }
    const s = startSet(world, newId, { objective: examOf(world).id, part: A, way: 'timed', items: 4, now: at(), seconds: 192, until: at(MON, '10:03:12').iso, paper })
    let w = setKey(s.world, newId, s.set, readKey('CAD', 4, 4).letters)
    w = answersOf(w, s.set).slice(0, 2).reduce((x, a) => ({ ...x, records: { ...x.records, [a.id]: { ...a, choice: 2 } } }), w)
    const waiting = endSet(w, newId, s.set, at(MON, '10:02:00'))
    return { waiting, set: s.set, w: markPaper(waiting, newId, s.set, MON) }
  }

  it('waits for its key, then is marked. A number with no letter in the key is left out', () => {
    const { waiting, set, w } = marked(true)
    expect(missesOf(waiting)).toEqual([])
    expect(answersOf(w, set).map((a) => a.day)).toEqual([MON, MON, MON, undefined])
    expect(accuracyOf(w, examOf(w).id)).toEqual({ right: 1, all: 2 })
    expect(accuracyOf(marked(false).w, examOf(w).id)).toEqual({ right: 0, all: 0 })
    expect(list(w)).toEqual(['No subject yet 1', 'Blanks 1'])
    expect(list(say(w, newId, set, 2, 'done', TUE))).toEqual(['Blanks 1'])
  })

  it('counts its passages and questions towards today, and gives its minutes from the pack', () => {
    const { w } = marked(true)
    expect([doneToday(w, examOf(w).id, 'passages', MON), doneToday(w, examOf(w).id, 'questions', MON), doneToday(w, examOf(w).id, 'passages', TUE)]).toEqual([2, 2, 0])
    expect([minutesFor(A, 75), minutesFor(A, 9), minutesFor(part(cuet, 'paper'), 10)]).toEqual([60, 7.2, 12])
  })
})

describe("today's number", () => {
  it('comes from the pack, without written answers', () => {
    expect(dayNumbersOf(nlsat).map((d) => [d.unit, d.choices])).toEqual([['passages', [5, 6, 10]]])
    expect(dayNumbersOf(cuet).map((d) => [d.unit, d.choices])).toEqual([['questions', [25, 50, 75]]])
    expect(dayNumbersOf(undefined)).toEqual([])
  })

  it('counts passages finished today with an answer, and stays chosen until it is changed', () => {
    const w = load(withExams(nlsat).world)
    const o = examOf(w)
    const onPassage = itemsOf(w).filter((i) => i.passage).map((i) => i.id)
    const chosen = setDayNumber(w, o.id, { unit: 'passages', count: 6 })
    expect(dayNumberOf(chosen, o, nlsat)).toEqual({ unit: 'passages', count: 6 })
    expect(dayNumberOf(setDayNumber(chosen, o.id, undefined), o, nlsat)).toBe(undefined)
    const s = startSet(chosen, newId, { objective: o.id, part: A, way: 'timed', items: onPassage, now: at() })
    const going = answer(s.world, s.set, 4, 2)
    expect(doneToday(going, o.id, 'passages', MON)).toBe(0)
    const done = endSet(going, newId, s.set, at())
    expect([doneToday(done, o.id, 'passages', MON), doneToday(done, o.id, 'questions', MON), doneToday(done, o.id, 'passages', TUE)]).toEqual([1, 6, 0])
    expect(doneToday(endSet(s.world, newId, s.set, at()), o.id, 'passages', MON)).toBe(0)
  })

  it('"Only this subject today" lasts until midnight', () => {
    const w = withExams(nlsat).world
    const o = examOf(w)
    const only = setOnlyToday(w, o.id, sid(w, 'Inference'), MON)
    expect([onlyToday(only, o, MON), onlyToday(only, o, TUE)]).toEqual([sid(w, 'Inference'), undefined])
    expect(onlyToday(setOnlyToday(only, o.id, undefined, MON), o, MON)).toBe(undefined)
  })
})

it('accuracy says the number behind it', () => {
  expect([accuracyLine({ right: 39, all: 54 }), accuracyLine({ right: 1, all: 1 }), accuracyLine({ right: 0, all: 0 })])
    .toEqual(['72% right, from 54 checked questions', '100% right, from 1 checked question', 'No checked questions yet.'])
})
