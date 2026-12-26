import { change } from './draft'
import { booksOf } from './books'
import { indexOf } from './index'
import { kindOf } from './objectives'
import { questionFor } from './serve'
import type { Ctx, Day, MarkRec, MarkWord, ObjectiveRec, SessionRec, TheoryRec, World } from './types'
import type { NewId } from './apply'

// Small changes the screens make. Each returns the next world. None reads the clock.

const setTheoryDay = (world: World, newId: NewId, subject: string, what: 'start' | 'done', day: Day | null) =>
  change(world, newId, (d) => {
    const have = indexOf(world).theory(subject)[what]
    if (day === null) {
      if (have) d.remove(have.id)
    } else if (!have) d.add<TheoryRec>({ t: 'theory', subject, what, day })
  })

/** A start day by itself: when notes are added, a link is opened, or a session is at Read. */
export function startTheory(world: World, newId: NewId, subject: string, day: Day): World {
  return indexOf(world).theory(subject).start ? world : setTheoryDay(world, newId, subject, 'start', day)
}

/** The three buttons: Not started removes both days, Reading takes back a done day, Done adds one. */
export function setTheory(world: World, newId: NewId, subject: string, to: 'none' | 'reading' | 'done', day: Day): World {
  if (to === 'none') return setTheoryDay(setTheoryDay(world, newId, subject, 'start', null), newId, subject, 'done', null)
  if (to === 'reading') return startTheory(setTheoryDay(world, newId, subject, 'done', null), newId, subject, day)
  return setTheoryDay(world, newId, subject, 'done', day)
}

/** A tick: one tap makes it Done, the next takes back the done day and nothing else. */
export function toggleDone(world: World, newId: NewId, subject: string, day: Day): World {
  const done = indexOf(world).theory(subject).done
  return setTheoryDay(world, newId, subject, 'done', done ? null : day)
}

export function tickAll(world: World, newId: NewId, subjects: string[], day: Day): World {
  return subjects.reduce((w, s) => setTheoryDay(w, newId, s, 'done', day), world)
}

export function setNotes(world: World, newId: NewId, subject: string, text: string, day: Day): World {
  const note = indexOf(world).note(subject)
  const next = change(world, newId, (d) => {
    if (note) d.set({ ...note, text })
    else d.add({ t: 'note', subject, text })
  })
  return text.trim() && text.length > (note?.text.length ?? 0) ? startTheory(next, newId, subject, day) : next
}

export function addAiNote(world: World, newId: NewId, subject: string, text: string, day: Day): World {
  const next = change(world, newId, (d) => { d.add({ t: 'ainote', subject, text, checked: false }) })
  return startTheory(next, newId, subject, day)
}

export function checkAiNote(world: World, newId: NewId, id: string): World {
  return change(world, newId, (d) => {
    const r = world.records[id]
    if (r?.t === 'ainote') d.set({ ...r, checked: true })
  })
}

export function addLink(world: World, newId: NewId, subject: string, url: string, title: string): World {
  return change(world, newId, (d) => { d.add({ t: 'link', subject, url, title }) })
}

/** "Offer another" puts a subject off until tomorrow. */
export function putOff(world: World, newId: NewId, subject: string, today: Day): World {
  return change(world, newId, (d) => {
    const have = indexOf(world).putOff(subject)
    if (have) d.set({ ...have, day: today })
    else d.add({ t: 'putoff', subject, day: today })
  })
}

export function chooseFront(world: World, objective: string, today: Day): World {
  return { ...world, settings: { ...world.settings, front: { objective, day: today } } }
}

export function editObjective(world: World, newId: NewId, id: string, fields: Partial<Pick<ObjectiveRec, 'words' | 'day' | 'line' | 'closed' | 'dayOwn'>>): World {
  return change(world, newId, (d) => { d.set({ ...(world.records[id] as ObjectiveRec), ...fields }) })
}

export function setQuestion(world: World, newId: NewId, subject: string, text: string, ownQuestion: boolean): World {
  const ix = indexOf(world)
  return change(world, newId, (d) => {
    const have = ownQuestion ? ix.ownQuestion(subject) : ix.question(subject)
    if (have) d.set({ ...have, text })
    else d.add(ownQuestion ? { t: 'ownquestion', subject, text } : { t: 'question', subject, text })
  })
}

/** Keeps what's typed in a box as it's typed. */
export function setTyped(world: World, box: string, text: string): World {
  return { ...world, settings: { ...world.settings, typed: { ...world.settings.typed, [box]: text } } }
}

/** Forgets every box whose name starts this way, because its words have been used or given up. */
export function dropTyped(world: World, boxes: string): World {
  if (!isTyped(world, boxes)) return world
  const typed = Object.fromEntries(Object.entries(world.settings.typed ?? {}).filter(([box]) => !box.startsWith(boxes)))
  return { ...world, settings: { ...world.settings, typed } }
}

export const isTyped = (world: World, boxes: string): boolean =>
  Object.keys(world.settings.typed ?? {}).some((box) => box.startsWith(boxes))

/** Opens a session, or finds the open one. It opens at Read if the subject has no mark and the kind reads first or there are notes, links, pages or pictures. */
export function openSession(world: World, newId: NewId, ctx: Ctx, subject: string, readFirst = false): { world: World; session: string } {
  const ix = indexOf(world)
  const open = ix.session(subject)
  if (open) return { world, session: open.id }
  const q = questionFor(world, ctx, subject)
  const kind = kindOf(ctx.kinds, q.objective?.kind)
  const notes = Boolean(ix.note(subject)?.text.trim()) || ix.aiNotes(subject).length > 0 || ix.links(subject).length > 0
    || booksOf(world).piecesOn(subject).length > 0 || booksOf(world).picturesOn(subject).length > 0
  const read = readFirst || (ix.marks(subject).length === 0 && (kind.readFirst || notes))
  let id = ''
  let next = change(world, newId, (d) => {
    id = d.add<SessionRec>({
      t: 'session', subject, objective: q.objective?.id, step: read ? 'read' : 'try', open: true,
      written: '', line: '', nextQuestion: '', question: q.text, uses: q.uses, seconds: 0,
    }).id
  })
  if (read) next = startTheory(next, newId, subject, ctx.today)
  return { world: next, session: id }
}

export function updateSession(world: World, newId: NewId, id: string, patch: Partial<SessionRec>, today?: Day): World {
  const s = { ...(world.records[id] as SessionRec), ...patch }
  const next = change(world, newId, (d) => { d.set(s) })
  return patch.step === 'read' && today ? startTheory(next, newId, s.subject, today) : next
}

/** The mark ends the session. It keeps the question asked and what was written in Try. */
export function markSession(world: World, newId: NewId, ctx: Ctx, id: string, mark: MarkWord): World {
  const s = world.records[id] as SessionRec
  const ix = indexOf(world)
  const firstTime = ix.marks(s.subject).length === 0
  let next = change(world, newId, (d) => {
    const m = d.add<MarkRec>({ t: 'mark', subject: s.subject, day: ctx.today, mark, uses: s.uses, question: s.question, written: s.written, objective: s.objective })
    d.set({ ...s, step: 'after', open: false, mark: m.id })
  })
  if (s.uses === 'OWN QUESTION') {
    const text = firstTime || !ix.ownQuestion(s.subject) ? s.written.trim() : s.nextQuestion.trim()
    if (text) next = setQuestion(next, newId, s.subject, text, true)
  }
  return next
}

export function changeMark(world: World, newId: NewId, markId: string, mark: MarkWord): World {
  return change(world, newId, (d) => { d.set({ ...(world.records[markId] as MarkRec), mark }) })
}
