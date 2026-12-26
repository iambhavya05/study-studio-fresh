import { useState } from 'react'
import { BREAKDOWN } from '../data/breakdown'
import { dropTyped } from '../rules/actions'
import { chosen, firstTicks, readAnswer, type Answer } from '../rules/answer'
import { addSuggested } from '../rules/apply'
import { breakdownText } from '../rules/breakdown'
import { indexOf } from '../rules/index'
import { joinNamed } from '../rules/join'
import { useApp, useTyped } from './context'
import { joinKey, JoinTicks } from './JoinTicks'
import { Box, Button, Tick } from './ui'

const flip = (set: ReadonlySet<string>, key: string): Set<string> => {
  const next = new Set(set)
  if (!next.delete(key)) next.add(key)
  return next
}

/** What an AI's answer would add, one row for each subject. Nothing is saved until "Add the ticked ones". */
function Rows({ answer, target, onAdd, onBack }: { answer: Answer; target: string; onAdd: (ticks: ReadonlySet<string>, joins: ReadonlySet<string>) => void; onBack: () => void }) {
  const ix = indexOf(useApp().world)
  const [ticks, setTicks] = useState<ReadonlySet<string>>(() => firstTicks(answer.rows))
  const [joins, setJoins] = useState<ReadonlySet<string>>(new Set())
  const o = ix.objective(target)
  const { left } = chosen(answer, ticks, target, Boolean(o))
  const main = answer.rows.filter((r) => r.is !== 'mentioned')
  const mentioned = answer.rows.filter((r) => r.is === 'mentioned')
  const label = o?.words ?? ix.name(target)
  return (
    <div className="preview">
      {answer.notes.map((n) => <p key={n}>{n}</p>)}
      {answer.problems.length ? <ul className="problems">{answer.problems.map((p, i) => <li key={i}>{`Line ${p.line}: ${p.text}`}</li>)}</ul> : null}
      {main.length ? (
        <ul className="plainlist">
          {main.map((r) => (
            <li key={r.key} className="answerrow">
              <Tick label={r.name} checked={ticks.has(r.key)} onChange={() => setTicks(flip(ticks, r.key))}><strong>{r.name}</strong></Tick>
              {r.is === 'existing' ? <p>Already on your map. It will be connected.</p> : null}
              {r.why ? <p>{r.why}</p> : null}
              <p className="status">{`Under ${r.under.join(', ') || label}.`}</p>
            </li>
          ))}
        </ul>
      ) : <p>There are no subjects in this answer.</p>}
      {mentioned.length ? (
        <div role="group" aria-label="Also mentioned">
          <h3>Also mentioned</h3>
          {mentioned.map((r) => <Tick key={r.key} label={r.name} checked={ticks.has(r.key)} onChange={() => setTicks(flip(ticks, r.key))} />)}
        </div>
      ) : null}
      <JoinTicks joins={answer.joins} ticks={joins} onTick={(key) => setJoins(flip(joins, key))} />
      {left.map((l) => <p key={l}>{l}</p>)}
      <div className="row">
        {ticks.size || joins.size ? <Button onClick={() => onAdd(ticks, joins)}>Add the ticked ones</Button> : null}
        <Button onClick={onBack}>Go back</Button>
      </div>
    </div>
  )
}

/** The second way to break something down: a question for any AI, then its answer. The answer stays in its box until it's used. */
export function AnswerPanel({ target, using, onUse, onDone }: { target: string; using: boolean; onUse: (using: boolean) => void; onDone: () => void }) {
  const app = useApp()
  const { world, ctx } = app
  const box = `add/${target}/ai`
  const [text, setText] = useTyped(box)
  const [shown, setShown] = useState<'no' | 'copied' | 'by hand'>('no')
  const [answer, setAnswer] = useState<Answer | null>(null)
  const question = breakdownText(BREAKDOWN, world, ctx, target)
  const copy = async () => {
    onUse(true)
    try {
      if (!navigator.clipboard?.writeText) throw new Error('No clipboard')
      await navigator.clipboard.writeText(question)
      setShown('copied')
    } catch {
      setShown('by hand')
    }
  }
  const add = (ticks: ReadonlySet<string>, joins: ReadonlySet<string>) => {
    if (!answer) return
    const isObjective = Boolean(indexOf(world).objective(target))
    app.update((w, id) => {
      const added = addSuggested(w, id, chosen(answer, ticks, target, isObjective), target)
      const joined = answer.joins.filter((j) => joins.has(joinKey(j))).reduce((x, j) => joinNamed(x, id, ctx.packs, w, j), added)
      return dropTyped(joined, `add/${target}`)
    })
    onDone()
  }
  return (
    <div className="ai" role="group" aria-label="Break it down with any AI">
      <Button small onClick={copy}>Copy a question for any AI</Button>
      {shown === 'copied' ? <p role="status">Copied. Paste it into any AI chat, then paste its answer here.</p> : null}
      {shown === 'by hand' ? (
        <>
          <p>This device won't let the app copy. Copy this text by hand, paste it into any AI chat, then paste its answer here.</p>
          <textarea readOnly value={question} rows={8} aria-label="The question for any AI" />
        </>
      ) : null}
      {!using ? null : (
        <>
          <Box label="The AI's answer" value={text} lines={8} onChange={(v) => { setText(v); setAnswer(null) }} />
          {answer ? <Rows answer={answer} target={target} onAdd={add} onBack={() => setAnswer(null)} />
            : (
              <div className="row">
                <Button onClick={() => { if (text.trim()) setAnswer(readAnswer(world, text, target)) }}>Check</Button>
                <Button small onClick={() => { setShown('no'); onUse(false) }}>Write them myself</Button>
              </div>
            )}
        </>
      )}
    </div>
  )
}
