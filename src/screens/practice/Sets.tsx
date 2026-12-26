import { useState } from 'react'
import { useApp } from '../../parts/context'
import { Select } from '../../parts/Select'
import { Button } from '../../parts/ui'
import { indexOf } from '../../rules/index'
import { startSet } from '../../rules/practice/act'
import { choicesFor, secondsFor, shortLine, subjectsWithQuestions } from '../../rules/practice/choose'
import { showTime } from '../../rules/practice/score'
import type { ChoicePart } from '../../rules/practice/types'
import type { ObjectiveRec, Pack } from '../../rules/types'

type SetsProps = { objective: ObjectiveRec; pack?: Pack; part?: ChoicePart; chosen: string; day?: string; onChoose: (id: string) => void }

/** The sets of one part, then the time a set takes and the two ways to do it. chosen is one set of one part. */
export function Sets({ objective, pack, part, chosen, day, onChoose }: SetsProps) {
  const app = useApp()
  const { world, ctx } = app
  const ix = indexOf(world)
  const [own, setOnly] = useState('')
  // "Only this subject today" comes first.
  const only = day ?? own
  const key = (id: string) => `${part?.id ?? ''}/${id}`
  const subjects = subjectsWithQuestions(world, objective, part)
  const choices = choicesFor(world, objective, part, only || undefined)
  const c = choices.find((x) => key(x.id) === chosen)
  const start = (way: 'timed' | 'slowly') => {
    if (!c) return
    const now = app.now()
    const seconds = part && way === 'timed' ? secondsFor(part, c.items.length) : undefined
    let set = ''
    app.update((w, id) => {
      const s = startSet(w, id, {
        objective: objective.id, part, way, items: c.items, now: { iso: now.toISOString(), day: ctx.today }, seconds,
        until: seconds ? new Date(now.getTime() + seconds * 1000).toISOString() : undefined,
      })
      set = s.set
      return s.world
    })
    app.go({ screen: 'set', set })
  }
  const label = part ? pack?.sources[part.minutesFrom]?.label : undefined
  const many = c ? `${c.items.length} ${c.items.length === 1 ? 'question' : 'questions'}` : ''
  const title = part?.name ?? 'Questions'
  return (
    <section aria-label={title}>
      <h2>{title}</h2>
      {part ? <p>{`The full part is ${part.questions} questions in ${part.minutes} min. `}{label ? <span className="label">{label}</span> : null}</p> : null}
      {day ? <p>{`Only ${ix.name(day)} today.`}</p> : subjects.length > 1 ? (
        <Select label="Only one subject" value={only} onChange={setOnly}
          options={[{ value: '', label: 'Any subject' }, ...subjects.map((s) => ({ value: s.id, label: `${ix.name(s.id)} (${s.count})` }))]} />
      ) : null}
      <div className="choices" role="group" aria-label={`Sets for ${title}`}>
        {choices.map((x) => <Button key={x.id} pressed={key(x.id) === chosen} onClick={() => onChoose(key(x.id) === chosen ? '' : key(x.id))}>{x.label}</Button>)}
      </div>
      {c ? (
        <div className="confirm" role="group" aria-label="Start a set">
          {shortLine(c) ? <p>{shortLine(c)}</p> : null}
          {c.items.length ? (
            <>
              <p>{part ? `${many}, ${showTime(secondsFor(part, c.items.length))}, reading included.` : `${many}, with no clock.`}</p>
              <div className="row">
                {part ? <Button main onClick={() => start('timed')}>Timed</Button> : null}
                <Button main={!part} onClick={() => start('slowly')}>Slowly</Button>
              </div>
              {part ? <p className="hint">Slowly has no clock, and shows each answer at once.</p> : null}
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  )
}
