import { useState } from 'react'
import { AddText } from '../parts/AddText'
import { Pages } from '../parts/books/Pages'
import { useApp } from '../parts/context'
import { AiHelp, hasNotes, NotesPanel } from '../parts/Notes'
import { SessionQuestions } from '../parts/practice/SessionQuestions'
import { Box, Button, Tick } from '../parts/ui'
import { useSeconds } from '../parts/useSeconds'
import { changeMark, markSession, toggleDone, updateSession } from '../rules/actions'
import { booksOf } from '../rules/books'
import { cameFrom } from '../rules/connect'
import { addDays, showDay } from '../rules/days'
import { underKeepReturning } from '../rules/graph'
import { indexOf } from '../rules/index'
import { kindOf } from '../rules/objectives'
import { returnsOf } from '../rules/practice/returns'
import { viewOf } from '../rules/progress'
import { MARK_WORDS, returnState } from '../rules/returns'
import type { MarkRec, MarkWord, SessionRec } from '../rules/types'

const MARKS: MarkWord[] = ['yes', 'partly', 'notyet']

/** Reading a piece is part of the session it was opened from, so its time counts there too. */
export function SessionTime({ id }: { id: string }) {
  const app = useApp()
  useSeconds(id, (seconds) => app.update((w, nid) => {
    const cur = w.records[id]
    return cur?.t === 'session' ? updateSession(w, nid, id, { seconds: cur.seconds + seconds }) : w
  }))
  return null
}

/** A session, one step at a time: Read, Try, Look, then the mark. Its time is kept by SessionTime, beside it. */
export function Session({ id }: { id: string }) {
  const app = useApp()
  const { world, ctx } = app
  const ix = indexOf(world)
  const s = world.records[id] as SessionRec
  const o = s.objective ? ix.objective(s.objective) : undefined
  const kind = kindOf(ctx.kinds, o?.kind)
  const view = viewOf(world, ctx.packs, o)
  const kr = underKeepReturning(world, ctx.packs)
  const [breaking, setBreaking] = useState(false)
  const [changing, setChanging] = useState(false)

  if (!s) return null
  const set = (patch: Partial<SessionRec>) => app.update((w, nid) => updateSession(w, nid, id, patch, ctx.today))
  const marks = ix.marks(s.subject)
  const returning = marks.length > (s.mark ? 1 : 0)
  const leaf = view.parts(s.subject).length === 0
  const theoryTick = leaf && view.canBeDone(s.subject) ? (
    <Tick label="Theory done" checked={Boolean(ix.theory(s.subject).done)} onChange={() => app.update((w, nid) => toggleDone(w, nid, s.subject, ctx.today))} />
  ) : null

  if (s.step === 'read') {
    return (
      <section className="session" aria-label="Read">
        <h2>Read</h2>
        <Pages subject={s.subject} />
        <NotesPanel subject={s.subject} />
        <AiHelp subject={s.subject} objective={o} />
        {theoryTick}
        <Button main onClick={() => set({ step: 'try' })}>{kind.afterRead}</Button>
      </section>
    )
  }

  if (s.step === 'try') {
    const lastLine = ix.all('session').filter((x) => x.subject === s.subject && x.id !== id && !x.open && x.line.trim()).pop()?.line
    return (
      <section className="session" aria-label="Try">
        <h2>Try</h2>
        {returning && lastLine ? <p>{`Last time: ${lastLine}`}</p> : null}
        <p className="question">{s.question}</p>
        <Box label="Write here, on paper, or say it aloud." value={s.written} onChange={(v) => set({ written: v })} lines={6} />
        <Button main onClick={() => set({ step: 'look' })}>{kind.afterTry}</Button>
        <SessionQuestions session={s} objective={o} />
        <Button small onClick={() => set({ step: 'read' })}>Read first</Button>
      </section>
    )
  }

  if (s.step === 'look') {
    const ownReturn = s.uses === 'OWN QUESTION' && Boolean(ix.ownQuestion(s.subject)) && returning
    const noted = hasNotes(world, s.subject) || booksOf(world).picturesOn(s.subject).length > 0
    return (
      <section className="session" aria-label="Look">
        <h2>Look</h2>
        <h3>What you wrote</h3>
        <p className="written">{s.written.trim() || 'Nothing written here.'}</p>
        {noted ? null : <p>No notes yet. Check it in your book or on a page you trust, and keep the main points here.</p>}
        <AiHelp subject={s.subject} objective={o} button={!noted} />
        <Pages subject={s.subject} />
        <NotesPanel subject={s.subject} />
        {kind.line ? <Box label={kind.line} value={s.line} onChange={(v) => set({ line: v })} lines={2} /> : null}
        {ownReturn ? <Box label="Your next question" value={s.nextQuestion} onChange={(v) => set({ nextQuestion: v })} lines={2} /> : null}
        {theoryTick}
        <p className="markq">{kind.mark}</p>
        <div className="marks" role="group" aria-label={kind.mark}>
          {MARKS.map((m) => <button key={m} type="button" className="mark" onClick={() => app.update((w, nid) => markSession(w, nid, ctx, id, m))}>{MARK_WORDS[m]}</button>)}
        </div>
      </section>
    )
  }

  const st = returnState(returnsOf(world, s.subject), kr.has(s.subject))
  const said = st.finished ? "Finished. It won't come back by itself."
    : st.due === addDays(ctx.today, 1) ? `Comes back tomorrow, ${showDay(st.due)}.` : `Comes back on ${showDay(st.due ?? ctx.today)}.`
  // A side trip leads back to where it left.
  const from = cameFrom(world, s.subject)
  const mark = s.mark ? (world.records[s.mark] as MarkRec | undefined) : undefined
  return (
    <section className="session" aria-label="Marked">
      <p role="status">{said}</p>
      {from ? <Button main onClick={() => app.go({ screen: 'subject', subject: from })}>{`Back to ${ix.name(from)}`}</Button> : null}
      <Button main={!from} onClick={() => app.go({ screen: 'today' })}>Back to Today</Button>
      {breaking ? <AddText target={s.subject} label="Break this down" onDone={() => setBreaking(false)} /> : <Button onClick={() => setBreaking(true)}>Break this down</Button>}
      {mark && !changing ? <Button onClick={() => setChanging(true)}>Change my mark</Button> : null}
      {mark && changing ? (
        <div className="marks" role="group" aria-label="Change my mark">
          {MARKS.map((m) => <button key={m} type="button" className="mark" aria-pressed={mark.mark === m} onClick={() => { app.update((w, nid) => changeMark(w, nid, mark.id, m)); setChanging(false) }}>{MARK_WORDS[m]}</button>)}
        </div>
      ) : null}
    </section>
  )
}
