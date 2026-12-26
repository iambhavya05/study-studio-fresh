import { useState } from 'react'
import { useApp } from '../parts/context'
import { RestorePanel } from '../parts/BackupPanel'
import { Box, Button } from '../parts/ui'
import { openSession } from '../rules/actions'
import { newObjective, pickExam, startSubject } from '../rules/apply'
import { isDay, showDay } from '../rules/days'
import { indexOf } from '../rules/index'
import { subjectNameFrom, wordsOf } from '../rules/names'
import { detectKind, kindOf, packNamed } from '../rules/objectives'
import type { Pack } from '../rules/types'

/** Today, with no objective: why, how you'll know, and where to start. Or pick an exam. */
export function Setup({ onCancel, onDone }: { onCancel?: () => void; onDone: () => void }) {
  const app = useApp()
  const { world, ctx } = app
  const [step, setStep] = useState(1)
  const [words, setWords] = useState('')
  const [day, setDay] = useState('')
  const [kind, setKind] = useState(ctx.kinds.fallback)
  const [line, setLine] = useState('')
  const [named, setNamed] = useState<Pack | undefined>()
  const [changing, setChanging] = useState(false)
  const [chosen, setChosen] = useState<[number, number] | null>(null)
  const [typing, setTyping] = useState(false)
  const [typed, setTyped] = useState('')

  const picked = new Set(indexOf(world).all('objective').map((o) => o.pack))
  const packs = ctx.packs.filter((p) => !picked.has(p.id)).sort((a, b) => (a.examDay < b.examDay ? -1 : 1))
  const pick = (pack: Pack) => {
    app.update((w, id) => pickExam(w, id, pack, ctx.kinds).world)
    onDone()
    app.go({ screen: 'today' })
  }
  const next = () => {
    if (!words.trim()) return
    const k = detectKind(words, ctx.kinds)
    setKind(k.id)
    setLine(k.done)
    setNamed(packNamed(words, ctx.packs, world))
    setStep(2)
  }
  const list = wordsOf(words)
  const start = () => {
    const name = subjectNameFrom(typing ? typed : chosen ? list.slice(chosen[0], chosen[1] + 1).join(' ') : '')
    if (!name) return
    let subject = ''
    app.update((w, id) => {
      const o = newObjective(w, id, { words: words.trim(), kind, day: isDay(day) ? day : undefined, line: line.trim() })
      const s = startSubject(o.world, id, o.objective, name)
      subject = s.subject
      return openSession(s.world, id, ctx, s.subject).world
    })
    onDone()
    app.go({ screen: 'subject', subject })
  }

  if (step === 1) {
    return (
      <section aria-label="A new objective">
        <Box label="Why do you want to learn this?" value={words} onChange={setWords} lines={2} />
        <Box label="By when? (optional)" type="date" value={day} onChange={setDay} />
        <Button main onClick={next}>Next</Button>
        {packs.length ? <h2>Or pick an exam</h2> : null}
        <div className="choices">
          {packs.map((p) => <Button key={p.id} onClick={() => pick(p)}>{`${p.name}, ${showDay(p.examDay, true)}`}</Button>)}
        </div>
        <RestorePanel />
        <p className="quiet">Everything stays on this device.</p>
        {onCancel ? <Button small onClick={onCancel}>Go back</Button> : null}
      </section>
    )
  }

  if (step === 2) {
    if (named) {
      return (
        <section aria-label="A new objective">
          <p>{`Use ${named.name}? Its date, marking and syllabus are ready.`}</p>
          <div className="row">
            <Button main onClick={() => pick(named)}>Use it</Button>
            <Button onClick={() => setNamed(undefined)}>Keep my own words</Button>
          </div>
        </section>
      )
    }
    return (
      <section aria-label="A new objective">
        <p>{`This looks like: ${kindOf(ctx.kinds, kind).name}.`}</p>
        <Button small onClick={() => setChanging(!changing)}>Change</Button>
        {changing ? (
          <div className="choices" role="group" aria-label="What kind of objective">
            {ctx.kinds.kinds.map((k) => (
              <Button key={k.id} pressed={k.id === kind} onClick={() => { setKind(k.id); setLine(k.done); setChanging(false) }}>{k.name}</Button>
            ))}
          </div>
        ) : null}
        <Box label="How will you know you've got there?" value={line} onChange={setLine} lines={2} />
        <Button main onClick={() => setStep(3)}>Next</Button>
      </section>
    )
  }

  const nextWord = chosen && chosen[1] + 1 < list.length ? list[chosen[1] + 1] : null
  return (
    <section aria-label="A new objective">
      <h2>Where do you want to start?</h2>
      <div className="choices words" role="group" aria-label="Your words">
        {list.map((w, i) => (
          <Button key={`${w}-${i}`} pressed={Boolean(chosen && i >= chosen[0] && i <= chosen[1])} onClick={() => { setChosen([i, i]); setTyping(false) }}>{w}</Button>
        ))}
        {nextWord && !typing ? <Button onClick={() => setChosen(chosen && [chosen[0], chosen[1] + 1])}>{`+ ${nextWord}`}</Button> : null}
      </div>
      {typing ? <Box label="Your first subject" value={typed} onChange={setTyped} /> : <Button small onClick={() => setTyping(true)}>Or type it</Button>}
      <Button main onClick={start}>Start</Button>
    </section>
  )
}
