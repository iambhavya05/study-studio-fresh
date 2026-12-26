import { describe, expect, it } from 'vitest'
import { choose, endSet, say, setFact, startSet } from '../../src/rules/practice/act'
import { returnsOf } from '../../src/rules/practice/returns'
import { change } from '../../src/rules/draft'
import { returnState, stateLabel } from '../../src/rules/returns'
import { offer } from '../../src/rules/today'
import type { World } from '../../src/rules/types'
import { ctxFor, lighthouse, mark, newId, sid, withExams } from '../helpers/world'
import { answersOf, at, doSet, examOf, itemsOf, load, madeUp, part } from '../helpers/practice'

const DAYS = ['2026-12-28', '2026-12-29', '2027-01-03', '2027-01-17']
const LATER = '2027-01-20'

/** Fog, finished on 17 Jan, with three questions on it. */
function finished() {
  let w = load(withExams(lighthouse).world, madeUp(3, 'Fog', 3))
  const fog = sid(w, 'Fog')
  for (const d of DAYS) w = mark(w, fog, d)
  const state = (x: World) => { const s = returnState(returnsOf(x, fog), false); return [s.finished, s.due, stateLabel(s)] }
  return { w, fog, state, items: itemsOf(w).map((i) => i.id), o: examOf(w), p: part(lighthouse, 'weather') }
}

describe('a wrong answer on a finished subject', () => {
  it('brings it back the next day at the 1-day gap, and its state waits for the mark', () => {
    const { w, fog, state, items, o, p } = finished()
    expect(state(w)).toEqual([true, undefined, 'Can recall'])
    const after = doSet(w, o, p, items, 2, 1, LATER).world
    expect(state(after)).toEqual([false, '2027-01-21', 'Can recall'])
    expect(offer(after, ctxFor('2027-01-21'))).toMatchObject({ subject: fog, reason: 'Back today. Last time you said Yes.' })
    expect(state(mark(after, fog, '2027-01-21'))).toEqual([false, '2027-01-26', 'Can recall'])
    expect(state(mark(after, fog, '2027-01-21', 'partly'))).toEqual([false, '2027-01-22', 'Practised'])
  })

  it('a right or blank answer, or a question set aside, does nothing', () => {
    const { w, state, items, o, p } = finished()
    expect(state(doSet(w, o, p, items, 2, 0, LATER).world)).toEqual([true, undefined, 'Can recall'])
    const wrong = doSet(w, o, p, items.slice(0, 1), 0, 1, LATER).world
    const aside = setFact(wrong, newId, items[0], 'aside', LATER)
    expect(state(aside)).toEqual([true, undefined, 'Can recall'])
    expect(state(setFact(aside, newId, items[0], 'aside', undefined))).toEqual([false, '2027-01-21', 'Can recall'])
  })

  it('does not move a subject that is not finished, or mark one that is new', () => {
    const w = load(withExams(lighthouse).world, madeUp(2, 'Fog', 3))
    const fog = sid(w, 'Fog')
    const p = part(lighthouse, 'weather')
    const items = itemsOf(w).map((i) => i.id)
    const fresh = doSet(w, examOf(w), p, items, 0, 2).world
    expect(returnState(returnsOf(fresh, fog), false)).toEqual({ marked: false, finished: false, canRecall: false, gap: 0 })
    const going = doSet(mark(mark(w, fog, DAYS[0]), fog, DAYS[1]), examOf(w), p, items, 0, 2, '2026-12-30').world
    expect(returnState(returnsOf(going, fog), false).due).toBe('2027-01-03')
  })

  it('works for a number of a paper once the person gives it a subject', () => {
    const { w, fog, state, o, p } = finished()
    const s = startSet(w, newId, { objective: o.id, part: p, way: 'timed', items: 1, now: at(LATER), paper: { name: 'Mock 1', options: 3, passages: 0, keyCame: true } })
    const ended = endSet(choose(s.world, newId, answersOf(s.world, s.set)[0].id, 0, LATER), newId, s.set, at(LATER))
    const marked = change(ended, newId, (d) => {
      d.add({ t: 'key', set: s.set, no: 1, choice: 2 })
      d.set({ ...answersOf(ended, s.set)[0], day: LATER, seq: d.settings.nextN++ })
    })
    expect(state(marked)).toEqual([true, undefined, 'Can recall'])
    expect(state(say(marked, newId, s.set, 1, 'subject', fog))).toEqual([false, '2027-01-21', 'Can recall'])
  })
})
