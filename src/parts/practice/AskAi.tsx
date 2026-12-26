import { useState } from 'react'
import { indexOf } from '../../rules/index'
import { packOf } from '../../rules/objectives'
import { askable, requestText, type Ask } from '../../rules/practice/request'
import type { ObjectiveRec } from '../../rules/types'
import { useApp } from '../context'
import { Select } from '../Select'
import { Button } from '../ui'

/** "Copy a request for any AI": a subject, then how many questions. The answer goes into the box below. */
export function AskAi({ objective }: { objective: ObjectiveRec }) {
  const app = useApp()
  const { world, ctx } = app
  const [open, setOpen] = useState(false)
  const [subject, setSubject] = useState('')
  const [said, setSaid] = useState<{ copied: boolean; text: string } | null>(null)
  const list = askable(world, ctx, objective, packOf(ctx.packs, objective))
  if (!list.length) return null
  if (!open) return <Button onClick={() => setOpen(true)}>Copy a request for any AI</Button>
  const a = list.find((x) => x.subject === subject)
  const copy = async (ask: Ask) => {
    if (!a) return
    const text = requestText(world, ctx.today, objective, a, ask)
    try {
      if (!navigator.clipboard?.writeText) throw new Error('No clipboard')
      await navigator.clipboard.writeText(text)
      setSaid({ copied: true, text })
    } catch {
      setSaid({ copied: false, text })
    }
  }
  return (
    <div className="confirm" role="group" aria-label="Copy a request for any AI">
      <Select label="Questions on which subject?" value={subject} onChange={(v) => { setSubject(v); setSaid(null) }}
        options={[{ value: '', label: 'Choose a subject' }, ...list.map((x) => ({ value: x.subject, label: indexOf(world).name(x.subject) }))]} />
      {a ? (
        <div className="row">
          <Button onClick={() => copy(5)}>5 questions</Button>
          <Button onClick={() => copy(10)}>10 questions</Button>
          {a.part?.groupBy === 'passage' ? <Button onClick={() => copy('passage')}>One passage with 8 questions</Button> : null}
        </div>
      ) : null}
      {said?.copied ? <p role="status">Copied. Paste it into any AI chat, then paste its answer here.</p> : null}
      {said && !said.copied ? (
        <>
          <p>This device won't let the app copy. Copy this text by hand, paste it into any AI chat, then paste its answer here.</p>
          <textarea readOnly value={said.text} rows={8} aria-label="The request for any AI" />
        </>
      ) : null}
    </div>
  )
}
