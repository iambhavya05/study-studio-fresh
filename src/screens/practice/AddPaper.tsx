import { useState } from 'react'
import { useApp, useTyped } from '../../parts/context'
import { Select } from '../../parts/Select'
import { Box, Button } from '../../parts/ui'
import { dropTyped, setTyped } from '../../rules/actions'
import { packOf } from '../../rules/objectives'
import { startSet } from '../../rules/practice/act'
import { choiceParts } from '../../rules/practice/choose'
import { MAX_QUESTIONS, minutesFor } from '../../rules/practice/paper'
import type { ObjectiveRec } from '../../rules/types'

const whole = (text: string) => (/^\d+$/.test(text.trim()) ? Number(text) : NaN)

/** "A paper you have": its name and its numbers. The app never asks for the questions. */
export function AddPaper({ objective }: { objective: ObjectiveRec }) {
  const app = useApp()
  const { ctx } = app
  const pack = packOf(ctx.packs, objective)
  const parts = choiceParts(pack)
  const [name, setName] = useTyped('paper/name')
  const [partId] = useTyped('paper/part', parts[0]?.id)
  const part = parts.find((p) => p.id === partId) ?? parts[0]
  const [questions, setQuestions] = useTyped('paper/questions', String(part?.questions ?? ''))
  const count = whole(questions)
  const [passages, setPassages] = useTyped('paper/passages')
  const [minutes, setMinutes] = useTyped('paper/minutes', part && count > 0 ? String(minutesFor(part, count)) : '')
  const [wrong, setWrong] = useState('')
  if (!part) return null
  const label = pack?.sources[part.minutesFrom]?.label
  const start = () => {
    const min = Number(minutes)
    if (!name.trim()) return setWrong('Give the paper a name first.')
    if (!(count >= 1 && count <= MAX_QUESTIONS)) return setWrong(`The number of questions is a whole number from 1 to ${MAX_QUESTIONS}.`)
    if (!(min > 0 && min <= 600)) return setWrong('The minutes are a number from 1 to 600.')
    const seconds = Math.max(1, Math.round(min * 60))
    const now = app.now()
    let set = ''
    app.update((w, id) => {
      const s = startSet(w, id, {
        objective: objective.id, part, way: 'timed', items: count, now: { iso: now.toISOString(), day: ctx.today }, seconds,
        until: new Date(now.getTime() + seconds * 1000).toISOString(),
        paper: { name: name.trim(), options: part.options, passages: part.groupBy === 'passage' ? whole(passages) || 0 : 0, keyCame: false },
      })
      set = s.set
      return dropTyped(s.world, 'paper/')
    })
    app.go({ screen: 'set', set }, true)
  }
  return (
    <section aria-label="A paper you have">
      <Button small onClick={() => app.go({ screen: 'practice', objective: objective.id })}>Back to Practice</Button>
      <h1>A paper you have</h1>
      <p>Keep the paper beside you. Only your answers are kept here.</p>
      <Box label="Name of the paper" value={name} onChange={setName} />
      {parts.length > 1 ? <Select label="Part" value={part.id} options={parts.map((p) => ({ value: p.id, label: p.name }))} onChange={(v) => app.update((w) => setTyped(dropTyped(dropTyped(w, 'paper/questions'), 'paper/minutes'), 'paper/part', v))} /> : null}
      <Box label="Number of questions" type="number" value={questions} onChange={setQuestions} />
      {part.groupBy === 'passage' ? <Box label="Number of passages" type="number" value={passages} onChange={setPassages} hint="They count towards today's number." /> : null}
      <Box label="Minutes" type="number" value={minutes} onChange={setMinutes} hint={`From the exam's own time (${label ?? 'no label'}). You can change it.`} />
      {wrong ? <p role="alert">{wrong}</p> : null}
      <Button main onClick={start}>Start</Button>
    </section>
  )
}
