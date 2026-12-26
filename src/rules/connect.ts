import type { NewId } from './apply'
import { change, type Draft } from './draft'
import { followAll, underOf } from './graph'
import { indexOf } from './index'
import { cleanName, MAX_NAME, nameKey } from './names'
import type { ConnectionRec, ConnectionType, LaterRec, SubjectRec, SuggestedRec, World } from './types'

// Connecting subjects and tidying by hand. Everything made here is the person's own.

/** From the subject on the screen: it's part of the other one, or the other one is needed before it, or they're related. */
export type Link = ConnectionType

/** Is this subject under that one, by any connection on the map? */
export function isInside(world: World, subject: string, place: string): boolean {
  return underOf(indexOf(world), place, followAll).includes(subject)
}

/** A suggested subject that the person uses by hand is accepted. */
export function acceptIn(d: Draft, subject: string): void {
  for (const r of indexOf(d.world()).all('suggested')) if (r.subject === subject) d.remove(r.id)
}

/** Finds a subject by its name, or makes it. */
export function subjectIn(d: Draft, name: string): string {
  const have = indexOf(d.world()).find(name)
  if (have) {
    acceptIn(d, have)
    return have
  }
  const id = d.add<SubjectRec>({ t: 'subject' }).id
  d.add({ t: 'name', subject: id, text: cleanName(name), main: true })
  return id
}

const ends = (type: Link, subject: string, other: string): [string, string] => (type === 'before' ? [other, subject] : [subject, other])

/** Why these two can't be connected this way, if they can't. */
export function linkProblem(world: World, subject: string | undefined, type: Link, name: string): string | undefined {
  const ix = indexOf(world)
  const text = cleanName(name)
  if (!text) return 'Type a name first.'
  if (text.length > MAX_NAME) return `A name can have up to ${MAX_NAME} characters.`
  const other = ix.find(text)
  if (!subject || !other) return undefined
  if (other === subject) return "That's this subject itself."
  const [from, to] = ends(type, subject, other)
  if (ix.from(from).some((c) => c.type === type && c.to === to) || (type === 'related' && ix.from(to).some((c) => c.type === type && c.to === from))) return "They're connected that way already."
  if (type === 'part' && isInside(world, other, subject)) return `${ix.name(other)} is inside ${ix.name(subject)}, so this would put it inside itself.`
  return undefined
}

function linkIn(d: Draft, type: Link, subject: string, other: string): void {
  const [from, to] = ends(type, subject, other)
  if (from === to || indexOf(d.world()).everyFrom(from).some((c) => c.type === type && c.to === to)) return
  d.add<ConnectionRec>({ t: 'connection', type, from, to, by: 'person' })
}

/** "Connect" on a subject. A name that isn't on the map becomes a subject. */
export function connect(world: World, newId: NewId, subject: string, type: Link, name: string): World {
  if (linkProblem(world, subject, type, name)) return world
  return change(world, newId, (d) => {
    acceptIn(d, subject)
    linkIn(d, type, subject, subjectIn(d, name))
  })
}

/** Subjects whose name or other name has these letters in it, those that start with them first. */
export function matches(world: World, typed: string, not?: string): string[] {
  const want = nameKey(typed)
  if (!want) return []
  const ix = indexOf(world)
  const found = new Map<string, number>()
  for (const n of ix.all('name')) {
    const at = nameKey(n.text).indexOf(want)
    if (at >= 0 && n.subject !== not) found.set(n.subject, Math.min(found.get(n.subject) ?? 9, at === 0 ? 0 : 1))
  }
  return [...found].sort((a, b) => a[1] - b[1]).map(([id]) => id).slice(0, 6)
}

/** How a word from a text is added: from the subject that's being read. */
export function addWord(world: World, newId: NewId, word: string, reading: string, as: 'part' | 'before' | 'related'): { world: World; subject: string } {
  let subject = ''
  const next = change(world, newId, (d) => {
    subject = subjectIn(d, word)
    // The word is needed before what's being read, so that one is the subject and the word the other.
    if (as === 'before') linkIn(d, 'before', reading, subject)
    else linkIn(d, as, subject, reading)
    for (const l of indexOf(d.world()).all('later')) if (nameKey(l.text) === nameKey(word)) d.remove(l.id)
  })
  return { world: next, subject }
}

/** Keeps a word for later, once. */
export function keepForLater(world: World, newId: NewId, word: string, from: string): World {
  if (indexOf(world).all('later').some((l) => nameKey(l.text) === nameKey(word))) return world
  return change(world, newId, (d) => { d.add<LaterRec>({ t: 'later', text: cleanName(word), from }) })
}
export const dropLater = (world: World, newId: NewId, id: string): World => change(world, newId, (d) => { d.remove(id) })

/** Connects a word that was kept for later. It becomes a subject, and leaves that list. */
export function connectLater(world: World, newId: NewId, id: string, type: Link, name: string): World {
  const l = world.records[id]
  if (l?.t !== 'later' || linkProblem(world, indexOf(world).find(l.text), type, name)) return world
  return change(world, newId, (d) => {
    linkIn(d, type, subjectIn(d, l.text), subjectIn(d, name))
    d.remove(id)
  })
}

export function renameProblem(world: World, subject: string, name: string): string | undefined {
  const text = cleanName(name)
  if (!text) return 'Type a name first.'
  if (text.length > MAX_NAME) return `A name can have up to ${MAX_NAME} characters.`
  const other = indexOf(world).find(text)
  return other && other !== subject ? 'That\'s the name of a different subject. To make them one, use "Connect" and "Same as".' : undefined
}

/** The old name stays as another name, so everything still finds the subject by it. */
export function rename(world: World, newId: NewId, subject: string, name: string): World {
  const text = cleanName(name)
  const names = indexOf(world).all('name').filter((n) => n.subject === subject)
  const now = names.find((n) => n.main)
  if (renameProblem(world, subject, name) || !now || now.text === text) return world
  return change(world, newId, (d) => {
    if (nameKey(now.text) === nameKey(text)) return void d.set({ ...now, text })
    d.set({ ...now, main: false })
    const have = names.find((n) => nameKey(n.text) === nameKey(text))
    if (have) d.set({ ...have, text, main: true })
    else d.add({ t: 'name', subject, text, main: true })
  })
}

/** Another name for a subject, if nothing else has it. */
export function addOtherName(world: World, newId: NewId, subject: string, name: string): World {
  const text = cleanName(name)
  if (!text || text.length > MAX_NAME || indexOf(world).find(text)) return world
  return change(world, newId, (d) => { d.add({ t: 'name', subject, text, main: false }) })
}

/** The person's own connection between two subjects, if there is one. What came from a pack can't be removed. */
export const ownLink = (world: World, type: ConnectionType, from: string, to: string): ConnectionRec | undefined =>
  indexOf(world).everyFrom(from).find((c) => c.type === type && c.to === to && c.by === 'person')

export const removeLink = (world: World, newId: NewId, id: string): World => change(world, newId, (d) => { d.remove(id) })

/** "Accept": from now on it's the person's own, with its connections. */
export function accept(world: World, newId: NewId, subjects: string[]): World {
  return change(world, newId, (d) => { for (const r of indexOf(world).all('suggested')) if (subjects.includes(r.subject)) d.remove(r.id) })
}
export const suggestions = (world: World): string[] => indexOf(world).all('suggested').map((r: SuggestedRec) => r.subject)

/** The subjects that serve no objective, open or closed. */
export function sideTrips(world: World): string[] {
  const ix = indexOf(world)
  const served = new Set<string>()
  const todo = ix.all('objective').map((o) => o.id)
  while (todo.length) {
    for (const c of ix.to(todo.pop() as string)) {
      if (c.type === 'related' || served.has(c.from)) continue
      served.add(c.from)
      todo.push(c.from)
    }
  }
  return ix.all('subject').map((s) => s.id).filter((s) => !served.has(s) && !ix.isSuggested(s))
}

const LAST = 12
/** Remembers which subjects were opened, the latest first. */
export function opened(world: World, subject: string): World {
  const was = world.settings.opened ?? []
  return was[0] === subject ? world : { ...world, settings: { ...world.settings, opened: [subject, ...was.filter((s) => s !== subject)].slice(0, LAST) } }
}
/** The last three subjects opened before this one. */
export const lastOpened = (world: World, not: string): string[] =>
  (world.settings.opened ?? []).filter((s) => s !== not && indexOf(world).isSubject(s)).slice(0, 3)

/** For a side trip: the subject it was a side trip from. Of several, the one opened last. */
export function cameFrom(world: World, subject: string): string | undefined {
  if (!sideTrips(world).includes(subject)) return undefined
  const ix = indexOf(world)
  const near = [...ix.from(subject).map((c) => c.to), ...ix.to(subject).map((c) => c.from)].filter((s) => s !== subject && ix.isSubject(s))
  const order = lastOpened(world, subject)
  return (world.settings.opened ?? []).find((s) => near.includes(s)) ?? near[0] ?? order[0]
}
