import { addFromText, newObjective, startSubject } from '../../src/rules/apply'
import { emptyWorld, type World } from '../../src/rules/types'
import { newId, sid } from './world'

/** "I'm just curious about black holes", with Black holes under it and Event horizon under that. */
export function holes(): { world: World; objective: string; hole: string } {
  const o = newObjective(emptyWorld(), newId, { words: "I'm just curious about black holes", kind: 'explore' })
  const s = startSubject(o.world, newId, o.objective, 'Black holes')
  const world = addFromText(s.world, newId, 'Event horizon\n  SAME AS: Point of no return', s.subject)
  return { world, objective: o.objective, hole: sid(world, 'Black holes') }
}
