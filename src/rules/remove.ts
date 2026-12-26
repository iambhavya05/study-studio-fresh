import type { NewId } from './apply'
import { booksOf } from './books'
import { change } from './draft'
import { indexOf } from './index'
import type { Rec, World } from './types'

// Removing a subject the person added. Its pieces, its parts and its practice questions stay.

/** Something from a pack is on it, so it can't be removed. */
export function isFromPack(world: World, subject: string): boolean {
  const ix = indexOf(world)
  return [...ix.everyFrom(subject), ...ix.everyTo(subject)].some((c) => c.by !== 'person') || ix.details(subject).some((d) => d.by !== 'person')
}

const many = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

/** "This also removes 3 marks, your notes and 2 pictures." and what stays. */
export function removeSubjectLine(world: World, subject: string): string {
  const ix = indexOf(world)
  const books = booksOf(world)
  const marks = ix.marks(subject).length
  const links = ix.links(subject).length
  const pictures = books.picturesOn(subject).length
  const going = [
    ...(marks ? [many(marks, 'mark')] : []), ...(ix.note(subject)?.text.trim() || ix.aiNotes(subject).length ? ['your notes'] : []),
    ...(links ? [many(links, 'link')] : []), ...(pictures ? [many(pictures, 'picture')] : []),
  ]
  const list = going.length > 1 ? `${going.slice(0, -1).join(', ')} and ${going[going.length - 1]}` : going[0]
  const parts = ix.to(subject).filter((c) => c.type === 'part').length
  const pieces = books.piecesOn(subject).length
  return [
    `Remove ${ix.name(subject)}?`, ...(list ? [`This also removes ${list}.`] : []), ...(parts ? ['What is part of it stays on your map.'] : []),
    ...(pieces ? ['Its pages stay in their file, with no subject yet.'] : []),
  ].join(' ')
}

/** Every record that is only about this subject. */
const isOnly = (r: Rec, subject: string): boolean => {
  switch (r.t) {
    case 'subject': return r.id === subject
    case 'connection': return r.from === subject || r.to === subject
    case 'item': return false
    case 'itemfact': case 'about': return r.what === 'subject' && r.value === subject
    default: return 'subject' in r && r.subject === subject
  }
}

/** Takes out what's half typed about a subject. */
export function withoutTyped(world: World, subject: string): World {
  const typed = Object.fromEntries(Object.entries(world.settings.typed ?? {}).filter(([box]) => !box.includes(subject)))
  return world.settings.typed ? { ...world, settings: { ...world.settings, typed } } : world
}

export function removeSubject(world: World, newId: NewId, subject: string): World {
  const books = booksOf(world)
  const ix = indexOf(world)
  return change(withoutTyped(world, subject), newId, (d) => {
    const sessions = new Set<string>()
    for (const r of Object.values(world.records)) {
      if (r.t === 'session' && r.subject === subject) sessions.add(r.id)
      if (isOnly(r, subject)) d.remove(r.id)
      else if (r.t === 'item' && r.subject === subject) d.set({ ...r, subject: undefined })
      else if (r.t === 'later' && r.from === subject) d.set({ ...r, from: undefined })
    }
    for (const s of ix.all('set')) if (s.session && sessions.has(s.session)) d.set({ ...s, session: undefined })
    // A picture from the device goes with it, unless another subject shows it.
    for (const p of books.picturesOn(subject)) {
      if (books.file(p.file)?.kind !== 'picture' || books.picturesFrom(p.file).some((x) => x.subject !== subject)) continue
      for (const n of ix.all('filename')) if (n.file === p.file) d.remove(n.id)
      d.remove(p.file)
    }
  })
}
