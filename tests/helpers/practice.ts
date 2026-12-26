import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { addQuestions } from '../../src/rules/practice/add'
import { choose, endSet, startSet, type Moment } from '../../src/rules/practice/act'
import { choiceParts } from '../../src/rules/practice/choose'
import { readQuestions } from '../../src/rules/practice/read'
import { stockOf } from '../../src/rules/practice/stock'
import type { AnswerRec, ChoicePart } from '../../src/rules/practice/types'
import { indexOf } from '../../src/rules/index'
import type { ObjectiveRec, Pack, World } from '../../src/rules/types'
import { MON, newId } from './world'

export const SAMPLES = readFileSync(join(process.cwd(), 'src', 'data', 'samples.txt'), 'utf8')
export const at = (day = MON, clock = '10:00:00'): Moment => ({ iso: new Date(`${day}T${clock}+05:30`).toISOString(), day })
export const part = (pack: Pack, id: string): ChoicePart => choiceParts(pack).find((p) => p.id === id) as ChoicePart
export const load = (world: World, text = SAMPLES): World => addQuestions(world, newId, readQuestions(text))

/** Questions by themselves, with no SOURCE above them. The right answer is always B. */
export function questions(count: number, subject: string, options = 4, name = subject): string {
  const letters = 'ABCDEF'.slice(0, options).split('')
  return Array.from({ length: count }, (_, i) => [
    `Q: ${name} ${i + 1}: which one is right?`, ...letters.map((l) => `${l}) Option ${l}`), 'ANSWER: B', 'WHY: B is right.', `SUBJECT: ${subject}`,
  ].join('\n')).join('\n')
}
/** Made-up questions, ready to paste. */
export const madeUp = (count: number, subject: string, options = 4, checked = 'yes'): string =>
  `SOURCE: Made up for tests\nCHECKED: ${checked}\n\n${questions(count, subject, options)}`

/** Answers a set: so many right, so many wrong, and the rest left blank. */
export function answer(world: World, set: string, right: number, wrong: number, day = MON): World {
  const stock = stockOf(world)
  return stock.answers(set).reduce((w, a, i) => {
    if (i >= right + wrong) return w
    const ok = stock.item(a.item)?.answer as number
    return choose(w, newId, a.id, i < right ? ok : (ok + 1) % 3, day)
  }, world)
}

/** A whole set on these questions, answered and ended. */
export function doSet(world: World, o: ObjectiveRec, p: ChoicePart | undefined, items: string[], right: number, wrong: number, day = MON): { world: World; set: string } {
  const s = startSet(world, newId, { objective: o.id, part: p, way: 'timed', items, now: at(day), seconds: 60, until: at(day, '11:00:00').iso })
  return { world: endSet(answer(s.world, s.set, right, wrong, day), newId, s.set, at(day, '10:30:00')), set: s.set }
}

export const itemsOf = (world: World) => stockOf(world).items
export const answersOf = (world: World, set: string): AnswerRec[] => stockOf(world).answers(set)
export const examOf = (world: World): ObjectiveRec => indexOf(world).all('objective')[0]
