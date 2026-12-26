import kindsJson from '../../src/data/kinds.json'
import cuetJson from '../../src/packs/cuet-pg-2027.json'
import nlsatJson from '../../src/packs/nlsat-llb-2027.json'
import lighthouseJson from '../packs/lighthouse.json'
import { pickExam } from '../../src/rules/apply'
import { change } from '../../src/rules/draft'
import { indexOf } from '../../src/rules/index'
import type { Ctx, Day, Kinds, MarkRec, MarkWord, ObjectiveRec, Pack, World } from '../../src/rules/types'
import { emptyWorld } from '../../src/rules/types'

export const kinds = kindsJson as unknown as Kinds
export const nlsat = nlsatJson as unknown as Pack
export const cuet = cuetJson as unknown as Pack
export const lighthouse = lighthouseJson as unknown as Pack
export const packs: Pack[] = [cuet, nlsat]
export const MON = '2026-12-28'

let counter = 0
export const newId = () => `id-${++counter}`

export const ctxFor = (today: Day, withPacks: Pack[] = [...packs, lighthouse]): Ctx => ({ packs: withPacks, kinds, today })

/** A world with these exams picked, in this order. */
export function withExams(...list: Pack[]): { world: World; objectives: Record<string, ObjectiveRec> } {
  let world = emptyWorld()
  const objectives: Record<string, ObjectiveRec> = {}
  for (const p of list) {
    const r = pickExam(world, newId, p, kinds)
    world = r.world
  }
  for (const p of list) objectives[p.id] = indexOf(world).all('objective').find((o) => o.pack === p.id) as ObjectiveRec
  return { world, objectives }
}

export const sid = (world: World, name: string): string => {
  const id = indexOf(world).find(name)
  if (!id) throw new Error(`No subject called ${name}`)
  return id
}
export const nameOf = (world: World, id: string) => indexOf(world).name(id)
export const objective = (world: World, id: string) => world.records[id] as ObjectiveRec

export function mark(world: World, subject: string, day: Day, word: MarkWord = 'yes'): World {
  return change(world, newId, (d) => {
    d.add<MarkRec>({ t: 'mark', subject, day, mark: word, uses: 'ASK', question: 'q', written: '' })
  })
}
