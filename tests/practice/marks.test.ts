import { describe, expect, it } from 'vitest'
import { say, setFact } from '../../src/rules/practice/act'
import { removeItems } from '../../src/rules/practice/add'
import { secondsFor } from '../../src/rules/practice/choose'
import { accuracyOf, resultOf, uncheckedLine, unfinished } from '../../src/rules/practice/result'
import { score, showMark, showTime, working } from '../../src/rules/practice/score'
import { cuet, lighthouse, MON, newId, nlsat, withExams } from '../helpers/world'
import { answersOf, doSet, examOf, itemsOf, load, madeUp, part } from '../helpers/practice'

const A = part(nlsat, 'A')
const whole = part(cuet, 'paper')
const total = (p: typeof A, [right, wrong, blank]: number[]) => showMark(score({ right, wrong, blank }, p.marking).total)
const outOf = (p: typeof A, [right, wrong, blank]: number[]) => showMark(score({ right, wrong, blank }, p.marking).of)

describe('marks, as right, wrong, blank', () => {
  it('NLSAT-LLB 2027', () => {
    expect([[50, 15, 10], [52, 23, 0], [50, 25, 0], [15, 60, 0], [16, 59, 0], [6, 2, 1], [38, 12, 4], [0, 0, 75]].map((c) => total(A, c)))
      .toEqual(['43.75', '46.25', '43.75', '0', '1.25', '5.25', '34', '-18.75'])
    expect([outOf(A, [6, 2, 1]), outOf(A, [38, 12, 4])]).toEqual(['9', '54'])
    expect(working({ right: 6, wrong: 2, blank: 1 }, A.marking)).toBe('6 right, 2 wrong, 1 blank: 6 - 0.50 - 0.25 = 5.25 of 9')
  })

  it('CUET PG 2027', () => {
    expect([[50, 15, 10], [52, 23, 0], [0, 75, 0], [6, 2, 1]].map((c) => total(whole, c))).toEqual(['185', '185', '-75', '22'])
    expect(working({ right: 6, wrong: 2, blank: 1 }, whole.marking)).toBe('6 right, 2 wrong, 1 blank: 24 - 2 - 0 = 22 of 36')
  })

  it('the made-up exam', () => {
    const [lamps, weather] = [part(lighthouse, 'lamps'), part(lighthouse, 'weather')]
    expect([total(lamps, [12, 5, 3]), outOf(lamps, [12, 5, 3])]).toEqual(['21.50', '40'])
    expect([total(weather, [6, 2, 2]), outOf(weather, [6, 2, 2])]).toEqual(['15', '30'])
  })

  it('time: 9 questions are 7 min 12 s in one exam, and 10 are 12 min in the other', () => {
    expect([showTime(secondsFor(A, 9)), showTime(secondsFor(whole, 10)), showTime(48)]).toEqual(['7 min 12 s', '12 min', '48 s'])
  })
})

describe('a marked set', () => {
  const start = (checked = 'yes') => {
    const world = load(withExams(nlsat).world, madeUp(9, 'Inference', 4, checked))
    return doSet(world, examOf(world), A, itemsOf(world).map((i) => i.id), 6, 2)
  }

  it('is not finished until every wrong answer has a reason', () => {
    const { world, set } = start()
    const o = examOf(world).id
    expect(resultOf(world, set)).toMatchObject({ counts: { right: 6, wrong: 2, blank: 1 }, needReason: 2, subjects: [{ name: 'Inference', right: 6, all: 9 }] })
    let w = say(world, newId, set, 7, 'reason', 'misread')
    expect(unfinished(w, o).map((x) => x.needReason)).toEqual([1])
    w = say(w, newId, set, 8, 'reason', 'time')
    expect(unfinished(w, o)).toEqual([])
  })

  it('setting a question aside corrects the score, and putting it back undoes that', () => {
    const { world, set } = start()
    const o = examOf(world).id
    const wrong = answersOf(world, set)[6].item as string
    const aside = setFact(world, newId, wrong, 'aside', MON)
    expect(working(resultOf(aside, set).counts, A.marking)).toBe('6 right, 1 wrong, 1 blank: 6 - 0.25 - 0.25 = 5.50 of 8')
    expect(accuracyOf(aside, o)).toEqual({ right: 6, all: 7 })
    const back = setFact(aside, newId, wrong, 'aside', undefined)
    expect(working(resultOf(back, set).counts, A.marking)).toBe('6 right, 2 wrong, 1 blank: 6 - 0.50 - 0.25 = 5.25 of 9')
    expect(accuracyOf(back, o)).toEqual({ right: 6, all: 8 })
    const gone = removeItems(aside, newId, [wrong])
    expect(resultOf(gone, set).counts).toEqual({ right: 6, wrong: 1, blank: 1 })
  })

  it('samples and unchecked questions never change accuracy, until the person checks them', () => {
    const { world, set } = start('no')
    const o = examOf(world).id
    expect(accuracyOf(world, o)).toEqual({ right: 0, all: 0 })
    expect(uncheckedLine(resultOf(world, set).unchecked)).toBe("9 questions here aren't checked, so they don't count in your accuracy.")
    const checked = setFact(world, newId, answersOf(world, set)[0].item as string, 'checked', MON)
    expect(accuracyOf(checked, o)).toEqual({ right: 1, all: 1 })
    const withSamples = load(world)
    const samples = itemsOf(withSamples).filter((i) => i.sample && !i.write).map((i) => i.id)
    const s = doSet(withSamples, examOf(withSamples), A, samples, 10, 2)
    expect(accuracyOf(setFact(s.world, newId, samples[0], 'checked', MON), o)).toEqual({ right: 0, all: 0 })
  })

  it('removing the samples takes their passage, their answers and their sets, and nothing else', () => {
    const { world } = start()
    const before = Object.keys(world.records).length
    const w = load(world)
    const samples = itemsOf(w).filter((i) => i.sample).map((i) => i.id)
    const s = doSet(w, examOf(w), A, samples.slice(0, 9), 5, 2)
    const said = say(s.world, newId, s.set, 6, 'reason', 'guessed')
    expect(Object.keys(removeItems(said, newId, samples).records).length).toBe(before)
  })
})
