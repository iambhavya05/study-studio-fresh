import type { Index } from './index'
import { indexOf } from './index'
import type { ConnectionRec, ObjectiveRec, Pack, World } from './types'

export type Follow = (c: ConnectionRec) => boolean

export const paperBy = (o: ObjectiveRec) => `${o.pack}/${o.paper}`
export const followAll: Follow = () => true

/** An exam follows only its own paper's connections and the person's. Any other objective follows all. */
export function follows(o: ObjectiveRec | undefined): Follow {
  if (!o?.pack) return followAll
  const own = paperBy(o)
  return (c) => c.by === 'person' || c.by === own
}

export function paperOnly(o: ObjectiveRec): Follow {
  const own = paperBy(o)
  return (c) => c.by === own
}

/** The parts of a subject or objective, in the order they were added. */
export function partsOf(ix: Index, id: string, follow: Follow): string[] {
  const out: string[] = []
  for (const c of ix.to(id)) {
    if (c.type === 'part' && follow(c) && ix.isSubject(c.from) && !out.includes(c.from)) out.push(c.from)
  }
  return out
}

/** Everything under a subject or objective by "part of", each once, in list order. */
export function underOf(ix: Index, root: string, follow: Follow): string[] {
  const out: string[] = []
  const seen = new Set<string>([root])
  const walk = (id: string) => {
    for (const p of partsOf(ix, id, follow)) {
      if (seen.has(p)) continue
      seen.add(p)
      out.push(p)
      walk(p)
    }
  }
  walk(root)
  return out
}

/** The smallest subjects inside: those under it with no parts. */
export function leavesOf(ix: Index, root: string, follow: Follow): string[] {
  return underOf(ix, root, follow).filter((id) => partsOf(ix, id, follow).length === 0)
}

/** How many steps each subject is below the objective, going down by "part of" and "needed before". */
export function distancesFrom(ix: Index, root: string, follow: Follow): Map<string, number> {
  const dist = new Map<string, number>([[root, 0]])
  let layer = [root]
  while (layer.length) {
    const next: string[] = []
    for (const id of layer) {
      for (const c of ix.to(id)) {
        if ((c.type !== 'part' && c.type !== 'before') || !follow(c) || dist.has(c.from)) continue
        dist.set(c.from, (dist.get(id) as number) + 1)
        next.push(c.from)
      }
    }
    layer = next
  }
  return dist
}

interface Returning { own: Set<string>; under: Set<string> }
const krCache = new WeakMap<object, Map<Pack[], Returning>>()

function returning(world: World, packs: Pack[]): Returning {
  const byPacks = krCache.get(world.records) ?? new Map<Pack[], Returning>()
  const hit = byPacks.get(packs)
  if (hit) return hit
  const ix = indexOf(world)
  const out: Returning = { own: new Set(), under: new Set() }
  const picked = new Set(ix.all('objective').map((o) => o.pack).filter(Boolean))
  for (const pack of packs) {
    if (!picked.has(pack.id)) continue
    for (const name of pack.keepReturning ?? []) {
      const id = ix.find(name)
      if (!id) continue
      for (const u of [id, ...underOf(ix, id, (c) => c.by.startsWith(`${pack.id}/`))]) out.own.add(u)
      for (const u of [id, ...underOf(ix, id, followAll)]) out.under.add(u)
    }
  }
  byPacks.set(packs, out)
  krCache.set(world.records, byPacks)
  return out
}

/** Subjects in a picked pack's keepReturning, and everything the pack puts under them. They can't be Done. */
export const keepReturning = (world: World, packs: Pack[]): Set<string> => returning(world, packs).own

/** The same subjects and everything under them, what the person added too. They keep coming back, and have no question for an AI. */
export const underKeepReturning = (world: World, packs: Pack[]): Set<string> => returning(world, packs).under
