import { cleanName, MAX_NAME, nameKey } from './names'
import type { ConnectionType } from './types'

// One reader for packs, for people and, later, for an AI's answer.
// It returns subjects, connections and problems. It never throws and saves nothing.

export interface MapLookup {
  find(name: string): string | undefined
  name(id: string): string
  /** Every subject that is part of this one, by any connection on the map. */
  parts(id: string): string[]
  /** The WHY, ASK or TRY a subject already has. */
  detail?(id: string, key: 'why' | 'ask' | 'try'): string | undefined
}
export interface ReadOptions {
  map?: MapLookup
  /** Only for a pack's text: its source keys and the source of the paper. */
  pack?: { sources: string[]; paperSource?: string }
  /** The subject being broken down, if the text is for one. */
  target?: string
  /** An AI's answer: a name found only in NEEDED BEFORE THIS or RELATED TO is mentioned, and isn't a problem. */
  mentions?: boolean
}
export interface ReadSubject {
  ref: string; name: string; existing?: string; otherNames: string[]
  why?: string; ask?: string; try?: string; line: number
}
/** to is null for "whatever the text is for". */
export interface ReadConnection { type: ConnectionType; from: string; to: string | null; source?: string; line: number }
export interface Problem { line: number; text: string }
/** A SAME AS with the name of a different subject: the two could become one. */
export interface ReadJoin { name: string; other: string; line: number }
export interface Mention { name: string; type: ConnectionType; by: string; line: number }
export interface ReadResult { subjects: ReadSubject[]; connections: ReadConnection[]; problems: Problem[]; joins: ReadJoin[]; mentions: Mention[] }

const KEYS = ['PART OF', 'NEEDED BEFORE THIS', 'RELATED TO', 'SAME AS', 'WHY', 'ASK', 'TRY', 'FROM', 'PARTS FROM'] as const
type Key = (typeof KEYS)[number]
const LINKS: Partial<Record<Key, ConnectionType>> = { 'PART OF': 'part', 'NEEDED BEFORE THIS': 'before', 'RELATED TO': 'related' }

/** step is how far in the line is written. Its parent is the nearest line above that is less far in. */
interface Place { ref: string; parent: number; step: number; line: number; cut: boolean; from?: string; partsFrom?: string; partOf: boolean }
interface Pending { type: ConnectionType; place: number; names: string[]; line: number }

function keyLine(text: string): { key: Key; value: string } | undefined {
  const m = /^\s*([A-Za-z][A-Za-z ]*?)\s*:(.*)$/.exec(text)
  if (!m) return undefined
  const key = m[1].replace(/\s+/g, ' ').toUpperCase() as Key
  return KEYS.includes(key) ? { key, value: m[2].trim() } : undefined
}

function indentOf(text: string): number {
  let units = 0
  for (const ch of text) {
    if (ch === ' ') units += 1
    else if (ch === '\t') units += 2
    else break
  }
  return units
}

export function readMapText(text: string, options: ReadOptions = {}): ReadResult {
  const { map, pack, target } = options
  const subjects = new Map<string, ReadSubject>()
  const alias = new Map<string, string>()
  const places: Place[] = []
  const pending: Pending[] = []
  const problems: Problem[] = []
  const joins: ReadJoin[] = []
  const mentions: Mention[] = []
  const textParts = new Map<string, Set<string>>()
  const problem = (line: number, says: string) => problems.push({ line, text: says })
  const targetRef = target ? `@${target}` : null

  const resolve = (name: string): string | undefined => {
    const hit = alias.get(nameKey(name))
    if (hit) return hit
    const id = map?.find(name)
    return id ? `@${id}` : undefined
  }
  const ensure = (name: string, line: number): ReadSubject => {
    const ref = resolve(name) ?? `k:${nameKey(name)}`
    let s = subjects.get(ref)
    if (!s) {
      const existing = ref.startsWith('@') ? ref.slice(1) : undefined
      s = { ref, name: existing && map ? map.name(existing) : name, existing, otherNames: [], line }
      subjects.set(ref, s)
    }
    alias.set(nameKey(name), ref)
    return s
  }
  const partsOf = (ref: string): string[] => {
    const own = [...(textParts.get(ref) ?? [])]
    if (ref.startsWith('@') && map) own.push(...map.parts(ref.slice(1)).map((id) => `@${id}`))
    return own
  }
  /** Would putting child inside parent put a subject inside itself? */
  const loops = (child: string, parent: string): boolean => {
    if (child === parent) return true
    const seen = new Set<string>()
    const todo = [child]
    while (todo.length) {
      const at = todo.pop() as string
      for (const p of partsOf(at)) {
        if (p === parent) return true
        if (!seen.has(p)) {
          seen.add(p)
          todo.push(p)
        }
      }
    }
    return false
  }
  const addTextPart = (child: string, parent: string) => {
    const set = textParts.get(parent) ?? new Set<string>()
    set.add(child)
    textParts.set(parent, set)
  }

  const open: number[] = []
  let last: number | 'skipped' | null = null
  let skipping: number | null = null
  const lines = text.split(/\r\n|\r|\n/)
  lines.forEach((raw, i) => {
    const line = i + 1
    if (raw.trim() === '') return
    const kv = keyLine(raw)
    if (kv) {
      if (last === 'skipped') return
      if (last === null) return problem(line, `There's no subject above this ${kv.key}, so it was left out.`)
      const place = places[last]
      const subject = subjects.get(place.ref) as ReadSubject
      if (kv.value === '') return problem(line, `This ${kv.key} has nothing after it, so it was left out.`)
      const type = LINKS[kv.key]
      if (type) {
        if (kv.key === 'PART OF') place.partOf = true
        pending.push({ type, place: last, names: kv.value.split(';').map(cleanName).filter(Boolean), line })
      } else if (kv.key === 'SAME AS') {
        for (const name of kv.value.split(';').map(cleanName).filter(Boolean)) {
          const other = resolve(name)
          if (other && other !== subject.ref && !pack) joins.push({ name: subject.name, other: subjects.get(other)?.name ?? map?.name(other.slice(1)) ?? name, line })
          else if (other && other !== subject.ref) problem(line, `"${name}" is the name of a different subject, so it was left out.`)
          else if (!other) {
            alias.set(nameKey(name), subject.ref)
            subject.otherNames.push(name)
          }
        }
      } else if (kv.key === 'FROM' || kv.key === 'PARTS FROM') {
        if (!pack) problem(line, `${kv.key} is only for a pack's text, so it was left out.`)
        else if (!pack.sources.includes(kv.value)) problem(line, `This pack has no source called "${kv.value}", so it was left out.`)
        else if (kv.key === 'FROM') place.from = kv.value
        else place.partsFrom = kv.value
      } else {
        const field = kv.key === 'WHY' ? 'why' : kv.key === 'ASK' ? 'ask' : 'try'
        // A pack may bring its own up to date. In anyone else's text, the one it already has stays.
        const has = subject[field] ?? (subject.existing && !pack ? map?.detail?.(subject.existing, field) : undefined)
        if (has === undefined) subject[field] = kv.value
        else if (has !== kv.value) problem(line, `"${subject.name}" already has ${kv.key === 'ASK' ? 'an' : 'a'} ${kv.key}, so this one was left out.`)
      }
      return
    }
    const units = indentOf(raw)
    const step = Math.floor(units / 2)
    if (skipping !== null) {
      if (step > skipping) return
      skipping = null
    }
    while (open.length && places[open[open.length - 1]].step >= step) open.pop()
    const parent = open.length ? open[open.length - 1] : -1
    if (units % 2 === 1) problem(line, 'This indent isn\'t a whole step, so it was rounded down.')
    if (parent === -1 && step > 0) problem(line, 'There\'s no line above this one for it to go under, so its indent was left out.')
    else if (parent !== -1 && step > places[parent].step + 1) problem(line, 'This line goes in more than one step, so it was taken as one step in.')
    const name = cleanName(raw)
    if (name.length > MAX_NAME) {
      problem(line, `This name is over ${MAX_NAME} characters, so this line and everything inside it were left out.`)
      skipping = step
      last = 'skipped'
      return
    }
    const subject = ensure(name, line)
    const parentRef = parent === -1 ? targetRef : places[parent].ref
    let cut = false
    if (parentRef && loops(subject.ref, parentRef)) {
      problem(line, `This would put "${subject.name}" inside itself, so this place was left out. Lines inside it still go under it.`)
      cut = true
    } else if (parentRef) addTextPart(subject.ref, parentRef)
    places.push({ ref: subject.ref, parent, step, line, cut, partOf: false })
    last = places.length - 1
    open.push(last)
  })

  const connections: ReadConnection[] = []
  const placed = new Set<number>()
  for (const p of pending) {
    const self = places[p.place].ref
    for (const name of p.names) {
      const other = resolve(name)
      if (!other && options.mentions && p.type !== 'part') {
        mentions.push({ name, type: p.type, by: self, line: p.line })
        continue
      }
      if (!other) {
        problem(p.line, `"${name}" isn't in the text or on the map, so that connection was left out.`)
        continue
      }
      if (p.type === 'part') {
        if (loops(self, other)) {
          problem(p.line, `This would put "${subjects.get(self)?.name ?? name}" inside itself, so that connection was left out.`)
          continue
        }
        addTextPart(self, other)
        placed.add(p.place)
        connections.push({ type: 'part', from: self, to: other, line: p.line })
      } else if (other === self) {
        problem(p.line, `"${name}" is this subject itself, so that connection was left out.`)
      } else if (p.type === 'before') connections.push({ type: 'before', from: other, to: self, line: p.line })
      else connections.push({ type: 'related', from: self, to: other, line: p.line })
    }
  }

  const source = (i: number): string | undefined => places[i].from ?? inner(places[i].parent)
  const inner = (i: number): string | undefined => (i === -1 ? pack?.paperSource : places[i].partsFrom ?? source(i))
  const own: ReadConnection[] = []
  places.forEach((p, i) => {
    if (p.cut) return
    if (p.parent === -1 && p.partOf && placed.has(i)) return
    const to = p.parent === -1 ? null : places[p.parent].ref
    own.push({ type: 'part', from: p.ref, to, source: pack ? source(i) : undefined, line: p.line })
  })
  const seen = new Set<string>()
  const all = [...own, ...connections].filter((c) => {
    const k = `${c.type}|${c.from}|${c.to}`
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
  all.sort((a, b) => a.line - b.line)
  problems.sort((a, b) => a.line - b.line)
  return { subjects: [...subjects.values()], connections: all, problems, joins, mentions }
}
