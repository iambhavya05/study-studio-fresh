import { showDay } from './days'
import { indexOf } from './index'
import type { Day, Kind, Kinds, ObjectiveRec, Pack, World } from './types'

/** Open objectives in order: the one chosen on Today for that day, then those whose day is today or later, soonest first, then the rest, newest first. */
export function openOrder(world: World, today: Day): ObjectiveRec[] {
  const open = indexOf(world).all('objective').filter((o) => !o.closed)
  const front = world.settings.front
  const chosen = front && front.day === today ? open.find((o) => o.id === front.objective) : undefined
  const rest = open.filter((o) => o !== chosen)
  const coming = rest.filter((o) => o.day && o.day >= today).sort((a, b) => ((a.day as Day) < (b.day as Day) ? -1 : (a.day as Day) > (b.day as Day) ? 1 : a.n - b.n))
  const others = rest.filter((o) => !coming.includes(o)).sort((a, b) => b.n - a.n)
  return [...(chosen ? [chosen] : []), ...coming, ...others]
}

/** The exam's name, or the person's own words in quotation marks. */
export function objectiveLabel(o: ObjectiveRec): string {
  return o.pack ? o.words : `\u201c${o.words}\u201d`
}

/** The exam's own facts, with the person's day once they have changed it. */
export function examLine(pack: Pack, day?: Day): string {
  return `${pack.minutes} minutes, ${pack.mode}, ${pack.maxMarks} marks, on ${showDay(day ?? pack.examDay, true)}.`
}

export function kindOf(kinds: Kinds, id: string | undefined): Kind {
  return kinds.kinds.find((k) => k.id === id) ?? (kinds.kinds.find((k) => k.id === kinds.fallback) as Kind)
}

export function packOf(packs: Pack[], o: ObjectiveRec | undefined): Pack | undefined {
  return o?.pack ? packs.find((p) => p.id === o.pack) : undefined
}

const tokens = (words: string) => words.toLowerCase().match(/[\p{L}\p{N}'\u2019]+/gu) ?? []

/** The first whole word that's in a kind's list decides. If none is, the fallback. */
export function detectKind(words: string, kinds: Kinds): Kind {
  for (const t of tokens(words)) {
    const k = kinds.kinds.find((kind) => kind.words.includes(t))
    if (k) return k
  }
  return kindOf(kinds, kinds.fallback)
}

export const examKind = (kinds: Kinds): Kind => kinds.kinds.find((k) => k.forPacks) ?? kindOf(kinds, kinds.fallback)

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** A pack whose other names are in the words, unless that exam is already an objective. */
export function packNamed(words: string, packs: Pack[], world: World): Pack | undefined {
  const picked = new Set(indexOf(world).all('objective').map((o) => o.pack))
  const text = words.toLowerCase()
  return packs.find((p) => !picked.has(p.id) && p.otherNames.some((name) =>
    new RegExp(`(^|[^\\p{L}\\p{N}])${escape(name.toLowerCase())}($|[^\\p{L}\\p{N}])`, 'u').test(text)))
}
