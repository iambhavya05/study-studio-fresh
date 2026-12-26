import { useState } from 'react'
import { QUESTION_FORM } from '../../data/form'
import { useApp, useTyped } from '../../parts/context'
import { AskAi } from '../../parts/practice/AskAi'
import { Box, Button } from '../../parts/ui'
import { dropTyped } from '../../rules/actions'
import { addQuestions, freshOf } from '../../rules/practice/add'
import { readQuestions, type QuestionsRead } from '../../rules/practice/read'
import type { ObjectiveRec } from '../../rules/types'

const BOX = 'questions/text'
const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`

/** Paste, check, add. Nothing is saved before "Add", except what's in the box. */
export function AddQuestions({ objective }: { objective: ObjectiveRec }) {
  const app = useApp()
  const { world } = app
  const [text, setText] = useTyped(BOX)
  const [read, setRead] = useState<QuestionsRead | null>(null)
  const [added, setAdded] = useState('')
  const f = read ? freshOf(world, read) : null
  const write = f?.questions.filter((q) => q.write).length ?? 0
  const sources = f ? [...new Set(f.questions.map((q) => `${q.source}. ${q.sample ? 'Sample' : q.checked ? 'Checked' : 'Not checked'}.`))] : []
  const add = () => {
    if (!read || !f) return
    app.update((w, id) => dropTyped(addQuestions(w, id, read), BOX))
    setAdded(`Added ${many(f.questions.length, 'question', 'questions')}.`)
    setRead(null)
  }
  return (
    <section aria-label="Add questions">
      <Button small onClick={() => app.go({ screen: 'practice', objective: objective.id })}>Back to Practice</Button>
      <h1>Add questions</h1>
      {added ? <p role="status">{added}</p> : null}
      <AskAi objective={objective} />
      <Box label="Paste questions here" value={text} lines={10} onChange={(v) => { setText(v); setRead(null); setAdded('') }} />
      <details className="about">
        <summary>How to write them</summary>
        <p className="form">{QUESTION_FORM}</p>
        <p>For a question to write out, put TYPE: short or TYPE: essay and POINTS in place of the options and ANSWER.</p>
      </details>
      {!read || !f ? <Button main onClick={() => { setRead(readQuestions(text)); setAdded('') }}>Check</Button> : (
        <div className="preview">
          <p>{f.questions.length ? `New: ${many(f.questions.length - write, 'question', 'questions')} with options, and ${write} to write out.` : 'Nothing new to add.'}</p>
          {f.already ? <p>{many(f.already, 'is already here, so it will be skipped.', 'are already here, so they will be skipped.')}</p> : null}
          {sources.map((s) => <p key={s} className="source">{`Source: ${s}`}</p>)}
          {f.notOnMap.length ? <p>{`Not on your map: ${f.notOnMap.join(', ')}. These questions will say "No subject yet", and you can choose one on Practice.`}</p> : null}
          {read.problems.length ? <ul className="problems">{read.problems.map((p, i) => <li key={i}>{`Line ${p.line}: ${p.text}`}</li>)}</ul> : null}
          <div className="row">
            {f.questions.length ? <Button main onClick={add}>Add</Button> : null}
            <Button onClick={() => setRead(null)}>Go back</Button>
          </div>
        </div>
      )}
    </section>
  )
}
