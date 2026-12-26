import { describe, expect, it } from 'vitest'
import { choicesFor, secondsFor, shortLine, subjectSet, subjectsWithQuestions } from '../../src/rules/practice/choose'
import { stockOf } from '../../src/rules/practice/stock'
import { newObjective, startSubject } from '../../src/rules/apply'
import { emptyWorld } from '../../src/rules/types'
import { cuet, lighthouse, nameOf, newId, nlsat, objective, sid, withExams } from '../helpers/world'
import { doSet, examOf, itemsOf, load, madeUp, part, questions } from '../helpers/practice'

const A = part(nlsat, 'A')
const labels = (list: { label: string }[]) => list.map((c) => c.label)

describe('choosing a set', () => {
  it('a part by passage offers 1, 3 or 6 passages, 10 single questions, or the full part', () => {
    const world = load(withExams(nlsat).world)
    const list = choicesFor(world, examOf(world), A)
    expect(labels(list)).toEqual(['1 passage', '3 passages', '6 passages', '10 single questions', 'The full part'])
    expect(list.map((c) => c.items.length)).toEqual([9, 9, 9, 1, 10])
    expect(secondsFor(A, list[0].items.length)).toBe(432)
    expect(shortLine(list[0])).toBe(undefined)
    expect(shortLine(list[1])).toBe('There is only 1 passage for this, so the set uses that.')
    expect(shortLine(list[4])).toBe('There are only 10 questions for this, so the set uses those.')
  })

  it('any other part offers 10, 25 or the full part, with passages first in the full part', () => {
    const { world, objectives } = withExams(cuet)
    const w = load(load(world, madeUp(3, 'Algebra')))
    const list = choicesFor(w, objective(w, objectives[cuet.id].id), part(cuet, 'paper'))
    expect(labels(list)).toEqual(['10 questions', '25 questions', 'The full part'])
    const stock = stockOf(w)
    expect(list[2].items.length).toBe(19)
    expect(list[2].items.slice(0, 9).every((i) => stock.item(i)?.passage)).toBe(true)
    expect(shortLine(list[2])).toBe('There are only 19 questions for this, so the set uses those.')
  })

  it('takes what was never answered first, then what was last wrong, then the oldest', () => {
    let w = load(withExams(lighthouse).world, madeUp(6, 'Fog', 3))
    const o = examOf(w)
    const p = part(lighthouse, 'weather')
    const [a, b, c, d, e, f] = itemsOf(w).map((i) => i.id)
    w = doSet(w, o, p, [c, a], 2, 0).world
    w = doSet(w, o, p, [b, d], 1, 1).world
    expect(choicesFor(w, o, p)[0].items).toEqual([e, f, d, c, a, b])
  })

  it('the full part never has more than the pack says, and keeps passages whole while they fit', () => {
    const passages = Array.from({ length: 10 }, (_, n) => `PASSAGE: P${n}\nText ${n}\nEND PASSAGE\n${questions(8, 'Inference', 4, `P${n}`)}`)
    const w = load(withExams(nlsat).world, ['SOURCE: S', ...passages, 'NO PASSAGE', questions(5, 'Weaken')].join('\n'))
    const full = choicesFor(w, examOf(w), A)[4]
    const stock = stockOf(w)
    const onPassage = full.items.map((i) => Boolean(stock.item(i)?.passage))
    expect(full.items.length).toBe(75)
    expect([onPassage.filter(Boolean).length, onPassage.lastIndexOf(true)]).toEqual([72, 71])
  })

  it('"Only one subject" takes that subject and everything under it', () => {
    const w = load(withExams(nlsat).world)
    const full = (name: string) => choicesFor(w, examOf(w), A, sid(w, name))[4].items.length
    expect([full('Critical reasoning'), full('People, culture and society')]).toEqual([9, 1])
    expect(subjectsWithQuestions(w, examOf(w), A).map((s) => `${nameOf(w, s.id)} ${s.count}`).slice(0, 3)).toEqual(['Reading and comprehension 2', 'Main point 1', 'Inference 1'])
  })

  it('an objective with no pack has sets of up to 10 from its own subjects', () => {
    const o = newObjective(emptyWorld(), newId, { words: 'keep bees', kind: 'do' })
    const w = load(startSubject(o.world, newId, o.objective, 'Bees').world, `${madeUp(12, 'Bees')}\n${questions(1, 'Wasps')}`)
    const list = choicesFor(w, objective(w, o.objective))
    expect([list.length, list[0].items.length]).toEqual([1, 10])
  })

  it('a session offers up to 5 on its subject, with the marking of the part it belongs to', () => {
    const w = load(withExams(nlsat).world)
    const one = subjectSet(w, examOf(w), nlsat, sid(w, 'Critical reasoning'))
    expect([one.items.length, one.part?.id]).toEqual([5, 'A'])
    const law = subjectSet(w, examOf(w), nlsat, sid(w, 'Applying a rule to facts'))
    expect([law.items.length, law.part]).toEqual([1, undefined])
  })
})
