import type { Day, ObjectiveRec, Pack, World } from '../types'
import { stockOf } from './stock'
import type { DayNumbers } from './types'

type Unit = 'passages' | 'questions'
const UNITS: string[] = ['passages', 'questions'] satisfies Unit[]

/** The numbers a day can have, from the pack. Only what's counted here: written answers come later. */
export const dayNumbersOf = (pack: Pack | undefined): DayNumbers[] => (pack?.dayNumbers ?? []).filter((d) => UNITS.includes(d.unit))

/** The number chosen for an objective, if its pack still has one like it. */
export function dayNumberOf(world: World, o: ObjectiveRec, pack: Pack | undefined): { unit: Unit; count: number } | undefined {
  const n = world.settings.dayNumber?.[o.id]
  return n && dayNumbersOf(pack).some((d) => d.unit === n.unit) ? (n as { unit: Unit; count: number }) : undefined
}

export function setDayNumber(world: World, objective: string, n: { unit: string; count: number } | undefined): World {
  const { [objective]: _, ...others } = world.settings.dayNumber ?? {}
  return { ...world, settings: { ...world.settings, dayNumber: n ? { ...others, [objective]: n } : others } }
}

/** What's done today for an objective: questions answered, or passages finished with at least one answer. */
export function doneToday(world: World, objective: string, unit: Unit, today: Day): number {
  const stock = stockOf(world)
  let count = 0
  for (const set of stock.sets) {
    if (set.objective !== objective) continue
    const all = stock.answers(set.id)
    const did = all.filter((a) => a.day === today && a.choice !== undefined && stock.outcome(a))
    if (unit === 'questions') count += did.length
    else if (set.paper) count += did.length ? set.paper.passages : 0
    else {
      const passageOf = (item: string | undefined) => stock.item(item)?.passage
      const read = new Set(did.map((a) => passageOf(a.item)).filter(Boolean))
      for (const p of read) if (all.every((a) => passageOf(a.item) !== p || a.day === today)) count++
    }
  }
  return count
}

/** "Only this subject today", until midnight. */
export function onlyToday(world: World, o: ObjectiveRec, today: Day): string | undefined {
  const only = world.settings.onlyToday
  return only && only.objective === o.id && only.day === today && world.records[only.subject]?.t === 'subject' ? only.subject : undefined
}

/** Taking it back keeps an empty choice, because a setting is only ever replaced. */
export function setOnlyToday(world: World, objective: string, subject: string | undefined, today: Day): World {
  return { ...world, settings: { ...world.settings, onlyToday: { objective, subject: subject ?? '', day: today } } }
}
