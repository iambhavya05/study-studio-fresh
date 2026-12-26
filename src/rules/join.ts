import type { NewId } from './apply'
import { booksOf } from './books'
import { isInside } from './connect'
import { change, type Draft } from './draft'
import { keepReturning } from './graph'
import { indexOf } from './index'
import { nameKey } from './names'
import type { ConnectionRec, Pack, Rec, TheoryRec, World } from './types'

// "Same as" between two subjects makes them one. The one on the screen keeps its name.

export const ONE = 'These two will become one. All marks, notes and links are kept.'

/** Why two subjects can't be one: one of them would be inside itself. */
export function joinProblem(world: World, keep: string, other: string): string | undefined {
  const ix = indexOf(world)
  if (keep === other) return "That's this subject itself."
  const [a, b] = [ix.name(keep), ix.name(other)]
  if (isInside(world, other, keep)) return `${b} is inside ${a}, so ${a} would be inside itself. They can't be one.`
  if (isInside(world, keep, other)) return `${a} is inside ${b}, so ${b} would be inside itself. They can't be one.`
  return undefined
}

/** What can't be kept twice: a subject has one question of its own. */
export function joinLine(world: World, keep: string, other: string): string {
  const ix = indexOf(world)
  const both = (ix.question(keep) && ix.question(other)) || (ix.ownQuestion(keep) && ix.ownQuestion(other))
  return both ? `${ONE} The question you wrote for ${ix.name(other)} goes, because ${ix.name(keep)} has its own.` : ONE
}

function joinTheory(d: Draft, packs: Pack[], keep: string, a: ReturnType<ReturnType<typeof indexOf>['theory']>, b: typeof a): void {
  const take = (what: TheoryRec['what']) => {
    const [mine, its] = [a[what], b[what]]
    if (!its) return
    if (!mine) return void d.set({ ...its, subject: keep })
    // The earlier day stays.
    if (its.day < mine.day) d.set({ ...mine, day: its.day })
    d.remove(its.id)
  }
  take('start')
  take('done')
  const now = indexOf(d.world()).theory(keep)
  if (!now.done || !keepReturning(d.world(), packs).has(keep)) return
  // News never finishes, so it stops at Reading.
  if (now.start) d.remove(now.done.id)
  else d.set({ ...now.done, what: 'start' })
}

/** Makes the other subject one with this one: its names, marks, notes, links, pages, pictures and questions. */
export function join(world: World, newId: NewId, packs: Pack[], keep: string, other: string): World {
  if (joinProblem(world, keep, other)) return world
  const ix = indexOf(world)
  const books = booksOf(world)
  const moved = moveTyped(world, keep, other)
  return change(moved, newId, (d) => {
    const point = (id: string) => (id === other ? keep : id)
    const names = new Set([ix.name(keep), ...ix.otherNames(keep)].map(nameKey))
    for (const r of ix.all('name')) {
      if (r.subject !== other) continue
      if (names.has(nameKey(r.text))) d.remove(r.id)
      else d.set({ ...r, subject: keep, main: false })
    }
    const seen = new Set(ix.everyFrom(keep).concat(ix.everyTo(keep)).map((c) => `${c.type}|${c.from}|${c.to}|${c.by}`))
    for (const c of new Set([...ix.everyFrom(other), ...ix.everyTo(other)])) {
      const next: ConnectionRec = { ...c, from: point(c.from), to: point(c.to) }
      const key = `${next.type}|${next.from}|${next.to}|${next.by}`
      if (next.from === next.to || seen.has(key)) d.remove(c.id)
      else {
        seen.add(key)
        d.set(next)
      }
    }
    const [mine, its] = [ix.note(keep), ix.note(other)]
    if (its && mine) {
      const text = [mine.text.trimEnd(), its.text.trim()].filter(Boolean).join('\n\n')
      if (text !== mine.text) d.set({ ...mine, text })
      d.remove(its.id)
    } else if (its) d.set({ ...its, subject: keep })
    joinTheory(d, packs, keep, ix.theory(keep), ix.theory(other))
    const keys = new Set(ix.details(keep).map((x) => x.key))
    for (const x of ix.details(other)) if (keys.has(x.key)) d.remove(x.id); else d.set({ ...x, subject: keep })
    // One of each of these is enough.
    for (const [a, b] of [[ix.question(keep), ix.question(other)], [ix.ownQuestion(keep), ix.ownQuestion(other)], [ix.putOff(keep), ix.putOff(other)]] as [Rec | undefined, Rec | undefined][]) {
      if (b && a) d.remove(b.id)
      else if (b) d.set({ ...b, subject: keep } as Rec)
    }
    for (const r of ix.all('suggested')) if (r.subject === other || (r.subject === keep && !ix.isSuggested(other))) d.remove(r.id)
    const pictures = new Set(books.picturesOn(keep).filter((p) => p.page === undefined).map((p) => p.file))
    for (const r of Object.values(d.records)) {
      if ((r.t === 'mark' || r.t === 'ainote' || r.t === 'link' || r.t === 'session' || r.t === 'piecesubject' || r.t === 'item') && r.subject === other) d.set({ ...r, subject: keep } as Rec)
      else if (r.t === 'picture' && r.subject === other) {
        if (r.page === undefined && pictures.has(r.file)) d.remove(r.id)
        else d.set({ ...r, subject: keep })
      } else if ((r.t === 'itemfact' || r.t === 'about') && r.what === 'subject' && r.value === other) d.set({ ...r, value: keep } as Rec)
      else if (r.t === 'later' && r.from === other) d.set({ ...r, from: keep })
    }
    if (d.settings.onlyToday?.subject === other) d.settings.onlyToday = { ...d.settings.onlyToday, subject: keep }
    d.remove(other, keep)
  })
}

/** What's half typed about the other one goes with it. Two in the same box go one under the other. */
function moveTyped(world: World, keep: string, other: string): World {
  const { typed } = world.settings
  if (!typed) return world
  const next: Record<string, string> = {}
  for (const [box, text] of Object.entries(typed)) if (!box.includes(other)) next[box] = text
  for (const [box, text] of Object.entries(typed)) {
    if (!box.includes(other)) continue
    const to = box.replace(other, keep)
    next[to] = next[to]?.trim() ? `${next[to]}\n${text}` : text
  }
  return { ...world, settings: { ...world.settings, typed: next } }
}

/** A SAME AS from a text, once its lines are saved. The one that was on the map before keeps its name. */
export function joinNamed(world: World, newId: NewId, packs: Pack[], before: World, pair: { name: string; other: string }): World {
  const ix = indexOf(world)
  const [a, b] = [ix.find(pair.name), ix.find(pair.other)]
  if (!a || !b) return world
  const was = indexOf(before)
  return !was.find(pair.name) && was.find(pair.other) ? join(world, newId, packs, b, a) : join(world, newId, packs, a, b)
}
