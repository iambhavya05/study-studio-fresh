import { nameKey } from './names'
import type {
  AiNoteRec, ConnectionRec, DetailRec, LinkRec, MarkRec, NoteRec, ObjectiveRec, OwnQuestionRec,
  PutOffRec, QuestionRec, Rec, RecType, SessionRec, TheoryRec, World,
} from './types'

type OfType<T extends RecType> = Extract<Rec, { t: T }>

export interface Index {
  all<T extends RecType>(t: T): OfType<T>[]
  get(id: string): Rec | undefined
  objective(id: string): ObjectiveRec | undefined
  name(subject: string): string
  otherNames(subject: string): string[]
  find(name: string): string | undefined
  isSubject(id: string): boolean
  to(id: string): ConnectionRec[]
  from(id: string): ConnectionRec[]
  /** The same, with those of suggested subjects too. to and from leave them out, so they count in nothing. */
  everyTo(id: string): ConnectionRec[]
  everyFrom(id: string): ConnectionRec[]
  isSuggested(subject: string): boolean
  marks(subject: string): MarkRec[]
  theory(subject: string): { start?: TheoryRec; done?: TheoryRec }
  details(subject: string): DetailRec[]
  note(subject: string): NoteRec | undefined
  aiNotes(subject: string): AiNoteRec[]
  links(subject: string): LinkRec[]
  ownQuestion(subject: string): OwnQuestionRec | undefined
  question(subject: string): QuestionRec | undefined
  putOff(subject: string): PutOffRec | undefined
  session(subject: string): SessionRec | undefined
}

const cache = new WeakMap<object, Index>()
const byN = (a: Rec, b: Rec) => a.n - b.n

function group<R extends { subject: string }>(list: R[]): Map<string, R[]> {
  const m = new Map<string, R[]>()
  for (const r of list) {
    const l = m.get(r.subject)
    if (l) l.push(r)
    else m.set(r.subject, [r])
  }
  return m
}

/** Lookups over one world. Built once per world and kept. */
export function indexOf(world: World): Index {
  const hit = cache.get(world.records)
  if (hit) return hit
  const types = new Map<RecType, Rec[]>()
  for (const r of Object.values(world.records).sort(byN)) {
    const l = types.get(r.t)
    if (l) l.push(r)
    else types.set(r.t, [r])
  }
  const all = <T extends RecType>(t: T) => (types.get(t) ?? []) as OfType<T>[]
  const main = new Map<string, string>()
  const others = new Map<string, string[]>()
  const keys = new Map<string, string>()
  for (const nm of all('name')) {
    if (nm.main && !main.has(nm.subject)) main.set(nm.subject, nm.text)
    else others.set(nm.subject, [...(others.get(nm.subject) ?? []), nm.text])
    if (!keys.has(nameKey(nm.text))) keys.set(nameKey(nm.text), nm.subject)
  }
  const suggested = new Set(all('suggested').map((s) => s.subject))
  const [to, from, everyTo, everyFrom] = Array.from({ length: 4 }, () => new Map<string, ConnectionRec[]>())
  const put = (m: Map<string, ConnectionRec[]>, key: string, c: ConnectionRec) => {
    const l = m.get(key)
    if (l) l.push(c)
    else m.set(key, [c])
  }
  for (const c of all('connection')) {
    put(everyTo, c.to, c)
    put(everyFrom, c.from, c)
    if (suggested.has(c.from) || suggested.has(c.to)) continue
    put(to, c.to, c)
    put(from, c.from, c)
  }
  const marks = group(all('mark'))
  for (const l of marks.values()) l.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.n - b.n))
  const theory = new Map<string, { start?: TheoryRec; done?: TheoryRec }>()
  for (const r of all('theory')) theory.set(r.subject, { ...theory.get(r.subject), [r.what]: r })
  const first = <R extends { subject: string }>(list: R[]) => {
    const m = new Map<string, R>()
    for (const r of list) if (!m.has(r.subject)) m.set(r.subject, r)
    return m
  }
  const details = group(all('detail'))
  const notes = first(all('note'))
  const aiNotes = group(all('ainote'))
  const links = group(all('link'))
  const ownQ = first(all('ownquestion'))
  const question = first(all('question'))
  const putOff = first(all('putoff'))
  const session = first(all('session').filter((s) => s.open))
  const subjects = new Set(all('subject').map((s) => s.id))
  const index: Index = {
    all,
    get: (id) => world.records[id],
    objective: (id) => {
      const r = world.records[id]
      return r?.t === 'objective' ? r : undefined
    },
    name: (s) => main.get(s) ?? '',
    otherNames: (s) => others.get(s) ?? [],
    find: (name) => keys.get(nameKey(name)),
    isSubject: (id) => subjects.has(id),
    to: (id) => to.get(id) ?? [],
    from: (id) => from.get(id) ?? [],
    everyTo: (id) => everyTo.get(id) ?? [],
    everyFrom: (id) => everyFrom.get(id) ?? [],
    isSuggested: (id) => suggested.has(id),
    marks: (s) => marks.get(s) ?? [],
    theory: (s) => theory.get(s) ?? {},
    details: (s) => details.get(s) ?? [],
    note: (s) => notes.get(s),
    aiNotes: (s) => aiNotes.get(s) ?? [],
    links: (s) => links.get(s) ?? [],
    ownQuestion: (s) => ownQ.get(s),
    question: (s) => question.get(s),
    putOff: (s) => putOff.get(s),
    session: (s) => session.get(s),
  }
  cache.set(world.records, index)
  return index
}
