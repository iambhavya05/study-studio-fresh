import { useState } from 'react'
import { AddText } from '../parts/AddText'
import { BooksList } from '../parts/books/BooksList'
import { useApp, useIsTyped, useTyped } from '../parts/context'
import { Outline } from '../parts/Outline'
import { ForLater, SideTrips, SuggestedList } from '../parts/subject/MapLists'
import { Box, Button } from '../parts/ui'
import { changePaper } from '../rules/apply'
import { dropTyped, editObjective } from '../rules/actions'
import { daysLeft, isDay, showDay } from '../rules/days'
import { indexOf } from '../rules/index'
import { examLine, openOrder, packOf } from '../rules/objectives'
import { accuracyLine, accuracyOf } from '../rules/practice/result'
import { countsFor, recallLine, theoryLine } from '../rules/progress'
import type { ObjectiveRec, Pack } from '../rules/types'

function Objective({ o, summary }: { o: ObjectiveRec; summary: boolean }) {
  const app = useApp()
  const { world, ctx } = app
  const pack = packOf(ctx.packs, o)
  const box = `edit/${o.id}/`
  const [editing, setEditing] = useState(useIsTyped(box))
  const [words, setWords] = useTyped(`${box}words`, o.words)
  const [day, setDay] = useTyped(`${box}day`, o.day ?? '')
  const [line, setLine] = useTyped(`${box}line`, o.line ?? '')
  const counts = countsFor(world, ctx.packs, o)
  const left = daysLeft(ctx.today, o.day)
  const how = o.line || (pack ? examLine(pack, o.day) : '')
  const save = () => {
    const newDay = isDay(day) ? day : undefined
    app.update((w, id) => dropTyped(editObjective(w, id, o.id, {
      words: words.trim() || o.words, day: newDay, line: line.trim() || undefined,
      dayOwn: o.dayOwn || (Boolean(o.pack) && newDay !== o.day),
    }), box))
    setEditing(false)
  }
  const goBack = () => {
    app.update((w) => dropTyped(w, box))
    setEditing(false)
  }
  return (
    <section className="objective" aria-label={o.words}>
      {summary ? <button type="button" className="name big" onClick={() => app.go({ screen: 'map', objective: o.id })}>{o.words}</button> : <h1>{o.words}</h1>}
      {o.closed ? <p className="label">Closed</p> : null}
      {o.day ? <p>{`By ${showDay(o.day, true)}`}</p> : null}
      {how ? <p>{`How you'll know: ${how}`}</p> : null}
      <p>{theoryLine(counts)}</p>
      <p>{`Recall: ${recallLine(counts)}`}</p>
      {left ? <p>{left}</p> : null}
      <p>{accuracyLine(accuracyOf(world, o.id))}</p>
      {editing ? (
        <div className="edit" role="group" aria-label="Edit">
          <Box label="Why you're learning" value={words} onChange={setWords} lines={2} />
          <Box label="By when?" type="date" value={day} onChange={setDay} />
          <Box label="How you'll know you've got there" value={line} onChange={setLine} lines={2} hint={!o.line && pack ? examLine(pack, o.day) : undefined} />
          <div className="row">
            <Button onClick={save}>Save</Button>
            <Button onClick={goBack}>Go back</Button>
          </div>
        </div>
      ) : (
        <div className="row">
          <Button small onClick={() => setEditing(true)}>Edit</Button>
          {o.closed
            ? <Button small onClick={() => app.update((w, id) => editObjective(w, id, o.id, { closed: false }))}>Reopen</Button>
            : <Button small onClick={() => app.update((w, id) => editObjective(w, id, o.id, { closed: true }))}>Close this objective</Button>}
        </div>
      )}
    </section>
  )
}

function About({ o, pack }: { o: ObjectiveRec; pack: Pack }) {
  const app = useApp()
  const [changing, setChanging] = useState(false)
  const paper = pack.papers.find((p) => p.code === o.paper) ?? pack.papers[0]
  const src = (key: string) => pack.sources[key]
  const source = (key: string) => {
    const s = src(key)
    if (!s) return null
    return (
      <span className="source">
        {`${s.label}. `}{s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a> : s.title}
        <br />{`Checked on ${showDay(pack.checkedOn, true)}.`}
      </span>
    )
  }
  return (
    <details className="about">
      <summary>About this exam</summary>
      <ul className="facts">
        {pack.facts.map((f) => <li key={f.name}><strong>{`${f.name}: `}</strong>{f.value}<br />{source(f.from)}</li>)}
        {pack.examDayNote ? <li>{pack.examDayNote}</li> : null}
      </ul>
      {pack.papers.length > 1 ? (
        <div className="paper">
          <p><strong>{`Paper: ${paper.name}`}</strong><br />{source(paper.from)}</p>
          {!changing ? <Button small onClick={() => setChanging(true)}>Change</Button> : (
            <div className="choices" role="group" aria-label="Change the paper">
              {pack.papers.filter((p) => p.code !== paper.code).map((p) => (
                <Button key={p.code} onClick={() => { app.update((w, id) => changePaper(w, id, o.id, pack, p.code)); setChanging(false) }}>{p.name}</Button>
              ))}
              <Button small onClick={() => setChanging(false)}>Go back</Button>
            </div>
          )}
        </div>
      ) : null}
    </details>
  )
}

/** "Add subjects", open at once if there's a list half typed. */
function Adding({ target }: { target: string }) {
  const [adding, setAdding] = useState(useIsTyped(`add/${target}`))
  return adding ? <AddText target={target} label="Add subjects" onDone={() => setAdding(false)} /> : <Button onClick={() => setAdding(true)}>Add subjects</Button>
}

/** What's on the map beside the objectives. */
function MapLists({ front }: { front?: ObjectiveRec }) {
  return (
    <>
      <BooksList />
      <SideTrips objective={front} />
      <ForLater />
    </>
  )
}

export function MapScreen({ objective }: { objective?: string }) {
  const app = useApp()
  const { world, ctx } = app
  const order = openOrder(world, ctx.today)
  const closed = indexOf(world).all('objective').filter((o) => o.closed)
  const chosen = objective ? indexOf(world).objective(objective) : order.length === 1 && !closed.length ? order[0] : undefined

  if (!chosen) {
    if (!order.length && !closed.length) {
      return (
        <section>
          <h1>Map</h1>
          <p>There's no objective yet.</p>
          <Button main onClick={() => app.go({ screen: 'today' })}>Today</Button>
        </section>
      )
    }
    return (
      <>
        <h1>Map</h1>
        <SuggestedList />
        {order.map((o) => <Objective key={o.id} o={o} summary />)}
        {closed.map((o) => <Objective key={o.id} o={o} summary />)}
        <MapLists front={order[0]} />
      </>
    )
  }
  const pack = packOf(ctx.packs, chosen)
  return (
    <>
      <Objective key={chosen.id} o={chosen} summary={false} />
      {pack ? <About o={chosen} pack={pack} /> : null}
      <SuggestedList />
      <p>Tick the theory you've read, here or anywhere else.</p>
      <Outline objective={chosen} />
      <Adding key={`add ${chosen.id}`} target={chosen.id} />
      <MapLists front={chosen} />
    </>
  )
}
