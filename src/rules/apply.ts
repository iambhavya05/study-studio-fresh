import { change, type Draft } from './draft'
import { partsOf } from './graph'
import { indexOf } from './index'
import { readMapText, type MapLookup, type ReadResult } from './maptext'
import { nameKey } from './names'
import { examKind } from './objectives'
import type { ConnectionRec, DetailRec, Kinds, ObjectiveRec, Pack, SubjectRec, SuggestedRec, World } from './types'

export type NewId = () => string

/** The map as the reader sees it. A paper being read again leaves out the connections it made before. */
export function mapLookup(world: World, again?: string): MapLookup {
  const ix = indexOf(world)
  return {
    find: (name) => ix.find(name),
    name: (id) => ix.name(id),
    parts: (id) => partsOf(ix, id, (c) => c.by !== again),
    detail: (id, key) => ix.details(id).find((d) => d.key === key)?.text,
  }
}

/** Makes a subject with its names, or finds it. Returns its id. suggest: a new one is only suggested. Without it, one that was suggested is accepted. */
function subjectFor(d: Draft, name: string, otherNames: string[] = [], suggest = false): string {
  const ix = indexOf(d.world())
  const id = ix.find(name) ?? d.add<SubjectRec>({ t: 'subject' }).id
  if (!ix.find(name)) {
    d.add({ t: 'name', subject: id, text: name, main: true })
    if (suggest) d.add<SuggestedRec>({ t: 'suggested', subject: id })
  } else if (!suggest && ix.isSuggested(id)) for (const r of ix.all('suggested')) if (r.subject === id) d.remove(r.id)
  const known = new Set([nameKey(name), ...[...ix.otherNames(id), ix.name(id)].map(nameKey)])
  for (const other of otherNames) {
    if (known.has(nameKey(other)) || indexOf(d.world()).find(other)) continue
    known.add(nameKey(other))
    d.add({ t: 'name', subject: id, text: other, main: false })
  }
  return id
}

/** Saves what the reader found. Top lines go under target (an objective or a subject). */
function save(d: Draft, read: Pick<ReadResult, 'subjects' | 'connections'>, by: string, target: string, suggest = false): { subjects: Map<string, string>; wanted: Set<string> } {
  const ids = new Map<string, string>()
  for (const s of read.subjects) ids.set(s.ref, s.existing ?? subjectFor(d, s.name, s.otherNames, suggest))
  for (const s of read.subjects) {
    const id = ids.get(s.ref) as string
    if (s.existing) subjectFor(d, indexOf(d.world()).name(id), s.otherNames, suggest)
    for (const key of ['why', 'ask', 'try'] as const) {
      const text = s[key]
      if (text === undefined) continue
      const ix = indexOf(d.world())
      const mine = ix.details(id).find((x) => x.key === key && x.by === by)
      if (mine) {
        if (mine.text !== text) d.set({ ...mine, text })
      } else if (!ix.details(id).some((x) => x.key === key)) d.add<DetailRec>({ t: 'detail', subject: id, key, text, by })
    }
  }
  // A ref is a line in the text, or "@id" for a subject that is only on the map.
  const idOf = (ref: string): string => ids.get(ref) ?? (ref.startsWith('@') ? ref.slice(1) : ref)
  const wanted = new Set<string>()
  for (const c of read.connections) {
    const from = idOf(c.from)
    const to = c.to === null ? target : idOf(c.to)
    const k = `${c.type}|${from}|${to}`
    wanted.add(k)
    const have = indexOf(d.world()).everyFrom(from).find((x) => x.type === c.type && x.to === to && x.by === by)
    if (have) {
      if (have.source !== c.source) d.set({ ...have, source: c.source })
    } else d.add<ConnectionRec>({ t: 'connection', type: c.type, from, to, by, source: c.source })
  }
  return { subjects: ids, wanted }
}

/** "Add subjects" or "Break this down": the person's own text. */
export function addFromText(world: World, newId: NewId, text: string, target: string): World {
  const ix = indexOf(world)
  const read = readMapText(text, { map: mapLookup(world), target: ix.isSubject(target) ? target : undefined })
  return change(world, newId, (d) => { save(d, read, 'person', target) })
}

/** Adds what was ticked of an AI's answer. New subjects are only suggested, until the person accepts them. */
export function addSuggested(world: World, newId: NewId, read: Pick<ReadResult, 'subjects' | 'connections'>, target: string): World {
  return change(world, newId, (d) => { save(d, read, 'person', target, true) })
}

export function readPaper(world: World, pack: Pack, code: string, target?: string): ReadResult {
  const paper = pack.papers.find((p) => p.code === code) ?? pack.papers[0]
  return readMapText(paper.syllabus.join('\n'), {
    map: mapLookup(world, `${pack.id}/${paper.code}`), target, pack: { sources: Object.keys(pack.sources), paperSource: paper.from },
  })
}

/** Brings one paper of an exam up to date with its pack. Keeps every mark, note and theory day. */
export function syncPaper(world: World, newId: NewId, o: ObjectiveRec, pack: Pack, code: string): World {
  const read = readPaper(world, pack, code)
  const by = `${pack.id}/${code}`
  return change(world, newId, (d) => {
    const { subjects, wanted } = save(d, read, by, o.id)
    for (const c of indexOf(d.world()).all('connection')) {
      if (c.by === by && !wanted.has(`${c.type}|${c.from}|${c.to}`)) d.remove(c.id)
    }
    // A WHY, ASK or TRY the paper no longer has goes. A subject it has dropped loses only its place, so it keeps its own.
    const says = new Map(read.subjects.map((s) => [subjects.get(s.ref), s]))
    for (const det of indexOf(d.world()).all('detail')) {
      const s = says.get(det.subject)
      if (det.by === by && s && s[det.key] === undefined) d.remove(det.id)
    }
    const now = d.records[o.id] as ObjectiveRec
    if (!now.dayOwn && now.day !== pack.examDay) d.set({ ...now, day: pack.examDay })
  })
}

/** Picking an exam: one objective made from its pack, on its default paper. */
export function pickExam(world: World, newId: NewId, pack: Pack, kinds: Kinds): { world: World; objective: string } {
  let id = ''
  const made = change(world, newId, (d) => {
    id = d.add<ObjectiveRec>({ t: 'objective', words: pack.name, kind: examKind(kinds).id, day: pack.examDay, pack: pack.id, paper: pack.defaultPaper }).id
  })
  return { world: syncPaper(made, newId, made.records[id] as ObjectiveRec, pack, pack.defaultPaper), objective: id }
}

/** Changing the paper reads in that paper's syllabus. Changing back finds the first one as it was. */
export function changePaper(world: World, newId: NewId, objective: string, pack: Pack, code: string): World {
  const o = { ...(world.records[objective] as ObjectiveRec), paper: code }
  const next = change(world, newId, (d) => { d.set(o) })
  return syncPaper(next, newId, o, pack, code)
}

/** When the app starts: each picked exam, every paper it has used, up to date with its pack file. */
export function syncPacks(world: World, newId: NewId, packs: Pack[]): World {
  let w = world
  for (const o of indexOf(world).all('objective')) {
    const pack = packs.find((p) => p.id === o.pack)
    if (!pack) continue
    const used = new Set(indexOf(w).all('connection').filter((c) => c.by.startsWith(`${pack.id}/`)).map((c) => c.by.slice(pack.id.length + 1)))
    used.add(o.paper ?? pack.defaultPaper)
    for (const code of used) if (pack.papers.some((p) => p.code === code)) w = syncPaper(w, newId, w.records[o.id] as ObjectiveRec, pack, code)
  }
  return w
}

export function newObjective(world: World, newId: NewId, fields: { words: string; kind: string; day?: string; line?: string }): { world: World; objective: string } {
  let id = ''
  const w = change(world, newId, (d) => { id = d.add<ObjectiveRec>({ t: 'objective', ...fields }).id })
  return { world: w, objective: id }
}

/** The first subject of an objective, from the person's words. */
export function startSubject(world: World, newId: NewId, objective: string, name: string): { world: World; subject: string } {
  let id = ''
  const w = change(world, newId, (d) => {
    id = subjectFor(d, name)
    const has = indexOf(d.world()).from(id).some((c) => c.type === 'part' && c.to === objective)
    if (!has) {
      d.add<ConnectionRec>({ t: 'connection', type: 'part', from: id, to: objective, by: 'person' })
    }
  })
  return { world: w, subject: id }
}
