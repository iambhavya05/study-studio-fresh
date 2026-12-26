import { useState } from 'react'
import { AddText } from '../parts/AddText'
import { Pages } from '../parts/books/Pages'
import { Reader } from '../parts/books/Reader'
import { useApp, useIsTyped, useTyped } from '../parts/context'
import { NotesPanel } from '../parts/Notes'
import { TickAll } from '../parts/Outline'
import { Box, Button } from '../parts/ui'
import { dropTyped, openSession, setQuestion, setTheory } from '../rules/actions'
import { underKeepReturning } from '../rules/graph'
import { indexOf } from '../rules/index'
import { objectiveLabel, openOrder } from '../rules/objectives'
import { returnsOf } from '../rules/practice/returns'
import { rowCounts, THEORY_WORDS, viewOf, type Theory } from '../rules/progress'
import { returnState, stateLabel } from '../rules/returns'
import { questionFor, serveLine, serves, whyOf } from '../rules/serve'
import { Session, SessionTime } from './Session'

export function SubjectScreen({ id, read }: { id: string; read?: string }) {
  const app = useApp()
  const { world, ctx } = app
  const ix = indexOf(world)
  const [shown, setShown] = useState<string | null>(() => ix.session(id)?.id ?? null)
  const [breaking, setBreaking] = useState(useIsTyped(`add/${id}`))
  const [asking, setAsking] = useState(useIsTyped(`question/${id}`))
  const q = questionFor(world, ctx, id)
  const own = q.uses === 'OWN QUESTION'
  const [question, setQuestionText] = useTyped(`question/${id}`, own ? ix.ownQuestion(id)?.text ?? '' : ix.question(id)?.text ?? q.text)
  const o = q.objective
  const view = viewOf(world, ctx.packs, o)
  const kr = underKeepReturning(world, ctx.packs)
  const order = openOrder(world, ctx.today)
  const serving = order.filter((x) => serves(world, id, x))
  const open = ix.session(id)
  const active = shown && world.records[shown] ? shown : open?.id ?? null
  const parts = view.parts(id)
  const doneDay = Boolean(ix.theory(id).done)
  const theory = view.theory(id)
  const state = stateLabel(returnState(returnsOf(world, id), kr.has(id)))
  const others = ix.otherNames(id)
  const why = whyOf(world, id)
  const start = () => {
    let sid = ''
    app.update((w, nid) => {
      const r = openSession(w, nid, ctx, id)
      sid = r.session
      return r.world
    })
    setShown(sid)
  }
  const changeQuestion = (save: boolean) => {
    app.update((w, nid) => dropTyped(save && question.trim() ? setQuestion(w, nid, id, question.trim(), own) : w, `question/${id}`))
    setAsking(false)
  }
  const setT = (to: Theory) => app.update((w, nid) => setTheory(w, nid, id, to, ctx.today))
  const step = active ? (world.records[active] as { step?: string }).step : undefined

  const rows = (title: string, ids: string[]) => ids.length ? (
    <div className="conn">
      <h3>{title}</h3>
      <ul>
        {ids.map((x) => {
          const ob = ix.objective(x)
          return (
            <li key={x}>
              <button type="button" className="name" onClick={() => app.go(ob ? { screen: 'map', objective: x } : { screen: 'subject', subject: x })}>
                {ob ? objectiveLabel(ob) : ix.name(x)}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  ) : null
  const uniq = (list: string[]) => [...new Set(list)]
  const by = (type: string, dir: 'up' | 'down') => uniq((dir === 'up' ? ix.from(id) : ix.to(id)).filter((c) => c.type === type).map((c) => (dir === 'up' ? c.to : c.from)))

  // A session that's over doesn't go on while a piece is being read.
  const time = active && !(read && step === 'after') ? <SessionTime key="time" id={active} /> : null
  if (read) return <>{time}<Reader piece={read} back={`Back to ${ix.name(id)}`} onBack={() => app.go({ screen: 'subject', subject: id })} /></>

  return (
    <>
      {time}
      <Button small onClick={() => app.go(o ? { screen: 'map', objective: o.id } : { screen: 'today' })}>Back to my objective</Button>
      <h1>{ix.name(id)}</h1>
      {others.length ? <p>{`Also called: ${others.join(', ')}`}</p> : null}
      {why ? <p className="why">{why}</p> : null}
      {serving.length ? serving.map((x) => <p key={x.id} className="serve">{serveLine(world, id, x)}</p>) : (order[0] ? <p className="serve">{serveLine(world, id, order[0])}</p> : null)}

      {active ? <Session id={active} /> : <Button main onClick={start}>{open ? 'Carry on' : 'Start'}</Button>}

      <section aria-label="Theory">
        <h2>Theory</h2>
        {parts.length ? <p>{rowCounts(view, id).split('. ')[0]}.</p> : null}
        {parts.length ? <TickAll view={view} id={id} /> : null}
        {!parts.length || doneDay ? (
          <div className="row" role="group" aria-label="Theory">
            <Button pressed={theory === 'none'} onClick={() => setT('none')}>Not started</Button>
            <Button pressed={theory === 'reading'} onClick={() => setT('reading')}>Reading</Button>
            {view.canBeDone(id) ? <Button pressed={theory === 'done' && (doneDay || !parts.length)} onClick={() => setT('done')}>Done</Button> : null}
          </div>
        ) : null}
        <p className="status">{`${THEORY_WORDS[theory]}${state ? `, ${state}` : ''}`}</p>
      </section>

      {step === 'read' || step === 'try' || step === 'look' ? null : (
        <>
          <Pages subject={id} />
          <section aria-label="Notes and links">
            <h2>Notes and links</h2>
            <NotesPanel subject={id} addLinks />
          </section>
        </>
      )}

      <section aria-label="Connections">
        <h2>Connections</h2>
        {rows('Part of', by('part', 'up'))}
        {rows('Parts', by('part', 'down'))}
        {rows('Needed before this', by('before', 'down'))}
        {rows('Needed for', by('before', 'up'))}
        {rows('Related to', uniq([...by('related', 'up'), ...by('related', 'down')]))}
        {breaking ? <AddText target={id} label="Break this down" onDone={() => setBreaking(false)} /> : <Button onClick={() => setBreaking(true)}>Break this down</Button>}
      </section>

      <section aria-label="Its question">
        <h2>Its question</h2>
        <p className="question">{q.text}</p>
        {!asking ? <Button small onClick={() => setAsking(true)}>Change</Button> : (
          <div role="group" aria-label="Change the question">
            <Box label="The question" value={question} onChange={setQuestionText} lines={3} />
            <div className="row">
              <Button onClick={() => changeQuestion(true)}>Save</Button>
              <Button small onClick={() => changeQuestion(false)}>Go back</Button>
            </div>
          </div>
        )}
      </section>
    </>
  )
}
