import type { NewId } from '../apply'
import { change, type Draft } from '../draft'
import { followAll, follows, underOf } from '../graph'
import { indexOf } from '../index'
import { cleanName, nameKey } from '../names'
import { objectiveLabel } from '../objectives'
import { serves } from '../serve'
import type { ConnectionRec, SubjectRec, World } from '../types'
import { dropPiece } from './files'
import { booksOf } from './index'
import { plainTitle, subjectTitle } from './names'
import { takenAway, type Row } from './rows'
import type { PieceRec, PieceSubjectRec, PrintedRec } from './types'

// Which subject each piece belongs to, and saving a split.

/** new: subjects are made for the names that aren't on the map. none: they wait, with no subject yet. */
export type Mode = 'new' | 'none'
export type Found = { is: 'has' | 'match'; subject: string } | { is: 'new'; name: string } | { is: 'none' }

export function placeLabel(world: World, place: string): string {
  const o = indexOf(world).objective(place)
  return o ? objectiveLabel(o) : indexOf(world).name(place)
}

/** An exam's syllabus is already set, so nothing new goes under one unless the person says so. */
export function modeFor(world: World, place: string | undefined): Mode {
  if (!place) return 'none'
  const exams = indexOf(world).all('objective').filter((o) => o.pack)
  return exams.some((o) => o.id === place || serves(world, place, o)) ? 'none' : 'new'
}

/** What each ticked row's subject is or would be. */
export function subjectsOf(world: World, rows: Row[], mode: Mode): Map<string, Found> {
  const ix = indexOf(world)
  const wanted = new Map<string, number>()
  const out = new Map<string, Found>()
  for (const r of rows.filter((x) => x.on)) {
    if (r.subject !== undefined && (r.subject === '' || ix.isSubject(r.subject))) {
      out.set(r.key, r.subject ? { is: 'has', subject: r.subject } : { is: 'none' })
      continue
    }
    const match = r.name.trim() ? ix.find(plainTitle(r.name)) : undefined
    if (match) out.set(r.key, { is: 'match', subject: match })
    else if (mode === 'none' || !r.name.trim()) out.set(r.key, { is: 'none' })
    else {
      const name = subjectTitle(r.name)
      wanted.set(nameKey(name), (wanted.get(nameKey(name)) ?? 0) + 1)
      const have = ix.find(name)
      out.set(r.key, have ? { is: 'match', subject: have } : { is: 'new', name })
    }
  }
  // Several pieces called "Introduction" aren't one subject.
  for (const [key, f] of out) if (f.is === 'new' && (wanted.get(nameKey(f.name)) ?? 0) > 1) out.set(key, { is: 'none' })
  return out
}

/** Makes subjects under their places while a split is saved, and connects the ones that were found. */
class Maker {
  readonly made: { subject: string; place: string }[] = []
  private readonly chains = new Map<string, Set<string>>()
  private readonly rowNames: Set<string>
  constructor(private readonly d: Draft, private readonly place: string, rows: Row[], found: Map<string, Found>) {
    this.rowNames = new Set([...found.values()].flatMap((f) => (f.is === 'new' ? [nameKey(f.name)] : [])))
    for (const r of rows) {
      (r.inside ?? []).forEach((name, i, all) => {
        const key = nameKey(subjectTitle(name))
        this.chains.set(key, (this.chains.get(key) ?? new Set()).add(all.slice(0, i + 1).join('\n')))
      })
    }
  }

  private connect(subject: string, place: string): void {
    const world = this.d.world()
    const ix = indexOf(world)
    const o = ix.objective(place)
    if (subject === place || underOf(ix, place, o ? follows(o) : followAll).includes(subject)) return
    // Never a subject inside itself.
    if (underOf(ix, subject, followAll).includes(place)) return
    this.d.add<ConnectionRec>({ t: 'connection', type: 'part', from: subject, to: place, by: 'person' })
  }

  private make(name: string, place: string): string {
    const id = this.d.add<SubjectRec>({ t: 'subject' }).id
    this.d.add({ t: 'name', subject: id, text: name, main: true })
    this.connect(id, place)
    this.made.push({ subject: id, place })
    return id
  }

  /** Where a row's subject goes: the subject of the entry it's inside, found or made the same way, or the chosen place. */
  private placeOf(inside: string[]): string {
    if (!inside.length) return this.place
    const above = inside.slice(0, -1)
    const name = subjectTitle(inside[inside.length - 1])
    const have = indexOf(this.d.world()).find(name)
    if (have) {
      this.connect(have, this.placeOf(above))
      return have
    }
    const key = nameKey(name)
    if ((this.chains.get(key)?.size ?? 0) > 1 || this.rowNames.has(key)) return this.placeOf(above)
    return this.make(name, this.placeOf(above))
  }

  /** The subject for a row that hadn't one. */
  subject(row: Row, f: Found): string | undefined {
    if (f.is === 'new') return this.make(f.name, this.placeOf(row.inside ?? []))
    if (f.is === 'none') return undefined
    if (f.is === 'match') this.connect(f.subject, this.placeOf(row.inside ?? []))
    return f.subject
  }
}

export interface Split { file: string; rows: Row[]; mode: Mode; place?: string; /** The page of the file with printed page 1, if it was typed. */ printed?: number }

/** Saves the ticked rows as the pieces of a file, and says what happened. Nothing but pieces is ever taken away. */
export function saveSplit(world: World, newId: NewId, split: Split): { world: World; said: string } {
  const { file, rows, place } = split
  const mode = place ? split.mode : 'none'
  const ix = indexOf(world)
  const books = booksOf(world)
  const ticked = rows.filter((r) => r.on)
  const found = subjectsOf(world, rows, mode)
  let made: Maker['made'] = []
  let without = 0
  const next = change(world, newId, (d) => {
    const maker = new Maker(d, place ?? '', ticked, found)
    for (const p of takenAway(world, file, rows)) dropPiece(d, world, p.id)
    for (const r of ticked) {
      const f = found.get(r.key) ?? { is: 'none' }
      const subject = mode === 'new' ? maker.subject(r, f) : 'subject' in f ? f.subject : undefined
      if (!subject) without++
      const is = { name: cleanName(r.name), first: Number(r.first), last: Number(r.last) }
      const old = r.piece ? books.piece(r.piece) : undefined
      const piece = old ? d.set<PieceRec>({ ...old, ...is }).id : d.add<PieceRec>({ t: 'piece', file, ...is }).id
      const has = ix.all('piecesubject').find((x) => x.piece === piece)
      if (has && !subject) d.remove(has.id)
      else if (has && subject) d.set<PieceSubjectRec>({ ...has, subject })
      else if (subject) d.add<PieceSubjectRec>({ t: 'piecesubject', piece, subject })
    }
    const typed = books.printed(file)
    if (split.printed && typed) d.set<PrintedRec>({ ...typed, page: split.printed })
    else if (split.printed) d.add<PrintedRec>({ t: 'printed', file, page: split.printed })
    made = maker.made
  })
  const says = [`${ticked.length} ${ticked.length === 1 ? 'piece' : 'pieces'} saved.`]
  if (made.length) {
    const together = made.every((m) => m.place === made[0].place)
    says.push(`${made.length} new ${made.length === 1 ? 'subject' : 'subjects'}${together ? ` under ${placeLabel(next, made[0].place)}` : ''}.`)
  }
  if (without) says.push(`${without} ${without === 1 ? 'has' : 'have'} no subject yet.`)
  return { world: next, said: says.join(' ') }
}
