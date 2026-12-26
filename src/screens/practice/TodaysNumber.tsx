import { useState } from 'react'
import { useApp } from '../../parts/context'
import { Select } from '../../parts/Select'
import { Button } from '../../parts/ui'
import { indexOf } from '../../rules/index'
import { packOf } from '../../rules/objectives'
import { subjectsWithQuestions } from '../../rules/practice/choose'
import { missesOf } from '../../rules/practice/mistakes'
import { dayNumberOf, dayNumbersOf, doneToday, onlyToday, setDayNumber, setOnlyToday } from '../../rules/practice/today'
import type { ObjectiveRec, Pack, World } from '../../rules/types'

/** The number is reached and there are mistakes to study: then that's the main thing to do. */
export function reached(world: World, o: ObjectiveRec, pack: Pack | undefined, today: string): { count: number; mistakes: number } | undefined {
  const n = dayNumberOf(world, o, pack)
  if (!n || doneToday(world, o.id, n.unit, today) < n.count) return undefined
  return { count: n.count, mistakes: missesOf(world).filter((m) => m.outcome === 'wrong').length }
}

/** "Today's number", from the pack, and beside it "Only this subject today". */
export function TodaysNumber({ objective, main }: { objective: ObjectiveRec; main: boolean }) {
  const app = useApp()
  const { world, ctx } = app
  const pack = packOf(ctx.packs, objective)
  const ix = indexOf(world)
  const [changing, setChanging] = useState(false)
  const numbers = dayNumbersOf(pack)
  const n = dayNumberOf(world, objective, pack)
  const done = reached(world, objective, pack, ctx.today)
  const only = onlyToday(world, objective, ctx.today)
  const subjects = subjectsWithQuestions(world, objective)
  const choose = (next: { unit: string; count: number } | undefined) => {
    app.update((w) => setDayNumber(w, objective.id, next))
    setChanging(false)
  }
  const list = only && !subjects.some((s) => s.id === only) ? [{ id: only, count: 0 }, ...subjects] : subjects
  if (!numbers.length && !list.length) return null
  return (
    <section aria-label="Today">
      {numbers.length ? (
        <>
          <h2>Today's number</h2>
          {n ? <p>{`${doneToday(world, objective.id, n.unit, ctx.today)} of ${n.count} ${n.unit}`}</p> : null}
          {done ? (
            <>
              <p role="status">{done.mistakes ? `That's your ${done.count}. Now study the ${done.mistakes} ${done.mistakes === 1 ? 'mistake' : 'mistakes'}.` : `That's your ${done.count}.`}</p>
              {done.mistakes ? <Button main={main} onClick={() => app.go({ screen: 'mistakes' })}>Study the mistakes</Button> : null}
            </>
          ) : null}
          {n && !changing ? <Button small label="Change today's number" onClick={() => setChanging(true)}>Change</Button> : (
            <div className="choices" role="group" aria-label="Today's number">
              {numbers.map((d) => (
                <span key={d.unit} className="choices">
                  {d.choices.map((count) => (
                    <Button key={count} pressed={n?.unit === d.unit && n.count === count} onClick={() => choose({ unit: d.unit, count })}>{`${count} ${d.unit}`}</Button>
                  ))}
                  {pack?.sources[d.from] ? <span className="label">{pack.sources[d.from].label}</span> : null}
                </span>
              ))}
              {n ? <Button onClick={() => choose(undefined)}>None</Button> : null}
            </div>
          )}
        </>
      ) : null}
      {list.length ? (
        <Select label="Only this subject today" value={only ?? ''} onChange={(v) => app.update((w) => setOnlyToday(w, objective.id, v || undefined, ctx.today))}
          options={[{ value: '', label: 'Any subject' }, ...list.map((s) => ({ value: s.id, label: `${ix.name(s.id)} (${s.count})` }))]} />
      ) : null}
    </section>
  )
}
