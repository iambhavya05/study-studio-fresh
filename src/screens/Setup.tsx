import { useState } from 'react'
import { useApp, useTyped } from '../parts/context'
import { BackupPanel, RestorePanel } from '../parts/BackupPanel'
import type { SetupStep } from '../parts/route'
import { Box, Button } from '../parts/ui'
import { dropTyped, openSession, setTyped } from '../rules/actions'
import { newObjective, pickExam, startSubject } from '../rules/apply'
import { isDay, showDay } from '../rules/days'
import { indexOf } from '../rules/index'
import { MAX_NAME, subjectNameFrom, wordsOf } from '../rules/names'
import { detectKind, kindOf, packNamed } from '../rules/objectives'
import type { Pack } from '../rules/types'

/** Today, with no objective: why, how you'll know, and where to start. Or pick an exam. What's typed is kept until it's used. */
export function Setup({ step, onCancel }: { step: SetupStep; onCancel?: () => void }) {
  const app = useApp()
  const { world, ctx } = app
  const [words] = useTyped('new/words')
  const [day, setDay] = useTyped('new/day')
  const [chosenKind, setKind] = useTyped('new/kind')
  const kind = kindOf(ctx.kinds, chosenKind || detectKind(words, ctx.kinds).id)
  const [line, setLine] = useTyped('new/line', kind.done)
  const [typed, setTypedName] = useTyped('new/first')
  const [ownWords, setOwnWords] = useState(false)
  const [changing, setChanging] = useState(false)
  const [chosen, setChosen] = useState<[number, number] | null>(null)
  const [typing, setTyping] = useState(typed !== '')
  const [long, setLong] = useState(false)

  const objectives = indexOf(world).all('objective')
  const picked = new Set(objectives.map((o) => o.pack))
  const packs = ctx.packs.filter((p) => !picked.has(p.id)).sort((a, b) => (a.examDay < b.examDay ? -1 : 1))
  const pick = (pack: Pack) => {
    app.update((w, id) => dropTyped(pickExam(w, id, pack, ctx.kinds).world, 'new/'))
    app.go({ screen: 'today' }, true)
  }
  // Other words may be another kind, so a kind chosen for the old ones goes.
  const setWords = (text: string) => app.update((w) => dropTyped(setTyped(w, 'new/words', text), 'new/kind'))
  const next = () => {
    if (!words.trim()) return
    setOwnWords(false)
    setChosen(null)
    app.go({ screen: 'today', setup: 2 })
  }
  const list = wordsOf(words)
  const start = () => {
    const name = subjectNameFrom(typing ? typed : chosen ? list.slice(chosen[0], chosen[1] + 1).join(' ') : '')
    if (!name) return
    if (name.length > MAX_NAME) return setLong(true)
    let subject = ''
    app.update((w, id) => {
      const o = newObjective(w, id, { words: words.trim(), kind: kind.id, day: isDay(day) ? day : undefined, line: line.trim() })
      const s = startSubject(o.world, id, o.objective, name)
      subject = s.subject
      return dropTyped(openSession(s.world, id, ctx, s.subject).world, 'new/')
    })
    app.go({ screen: 'subject', subject }, true)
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
        {objectives.length && !onCancel ? <BackupPanel /> : <RestorePanel />}
        <p className="quiet">Everything stays on this device.</p>
        {onCancel ? <Button small onClick={onCancel}>Go back</Button> : null}
      </section>
    )
  }

  if (step === 2) {
    const named = ownWords ? undefined : packNamed(words, ctx.packs, world)
    if (named) {
      return (
        <section aria-label="A new objective">
          <p>{`Use ${named.name}? Its date, marking and syllabus are ready.`}</p>
          <div className="row">
            <Button main onClick={() => pick(named)}>Use it</Button>
            <Button onClick={() => setOwnWords(true)}>Keep my own words</Button>
          </div>
        </section>
      )
    }
    return (
      <section aria-label="A new objective">
        <p>{`This looks like: ${kind.name}.`}</p>
        <Button small onClick={() => setChanging(!changing)}>Change</Button>
        {changing ? (
          <div className="choices" role="group" aria-label="What kind of objective">
            {ctx.kinds.kinds.map((k) => (
              <Button key={k.id} pressed={k.id === kind.id} onClick={() => { setKind(k.id); setChanging(false) }}>{k.name}</Button>
            ))}
          </div>
        ) : null}
        <Box label="How will you know you've got there?" value={line} onChange={setLine} lines={2} />
        <Button main onClick={() => app.go({ screen: 'today', setup: 3 })}>Next</Button>
      </section>
    )
  }

  const nextWord = chosen && chosen[1] + 1 < list.length ? list[chosen[1] + 1] : null
  const choose = (from: number, to: number) => { setChosen([from, to]); setTyping(false); setLong(false) }
  return (
    <section aria-label="A new objective">
      <h2>Where do you want to start?</h2>
      <div className="choices words" role="group" aria-label="Your words">
        {list.map((w, i) => (
          <Button key={`${w}-${i}`} pressed={Boolean(chosen && i >= chosen[0] && i <= chosen[1])} onClick={() => choose(i, i)}>{w}</Button>
        ))}
        {chosen && nextWord && !typing ? <Button onClick={() => choose(chosen[0], chosen[1] + 1)}>{`+ ${nextWord}`}</Button> : null}
      </div>
      {typing
        ? <Box label="Your first subject" value={typed} onChange={(v) => { setTypedName(v); setLong(false) }} />
        : <Button small onClick={() => setTyping(true)}>Or type it</Button>}
      {long ? <p role="alert">{`That name is over ${MAX_NAME} characters. Make it shorter.`}</p> : null}
      <Button main onClick={start}>Start</Button>
    </section>
  )
}
