import { useState } from 'react'
import { useApp, useTyped } from '../../parts/context'
import { Blanks } from '../../parts/practice/Blanks'
import { Clock, isLow, useLeft } from '../../parts/practice/Clock'
import { Letters } from '../../parts/practice/Letters'
import { Box, Button, Tick } from '../../parts/ui'
import { dropTyped } from '../../rules/actions'
import { changeAnswer, changeSet, choose, endSet } from '../../rules/practice/act'
import { markPaper, readKey, setKey } from '../../rules/practice/paper'
import { losesMarks } from '../../rules/practice/score'
import { stockOf } from '../../rules/practice/stock'
import type { AnswerRec, SetRec } from '../../rules/practice/types'

/** A paper being answered: the clock, and the letters of every number. */
export function PaperAnswers({ set }: { set: SetRec }) {
  const app = useApp()
  const { world, ctx } = app
  const [ending, setEnding] = useState(false)
  const [told, setTold] = useState(false)
  const left = useLeft(set)
  const rows = stockOf(world).answers(set.id)
  const loses = losesMarks(set.marking?.blank)
  const blanks = rows.filter((r) => r.choice === undefined)
  const low = isLow(set, left) && loses && !told
  const asking = (low || ending) && blanks.length > 0
  const end = () => {
    app.update((w, id) => endSet(w, id, set.id, { iso: app.now().toISOString(), day: ctx.today }))
    window.scrollTo?.(0, 0)
  }
  const first = () => {
    setTold(low || told)
    setEnding(false)
    const row = document.getElementById(`number-${blanks[0].no}`)
    row?.scrollIntoView?.({ block: 'center' })
    row?.focus({ preventScroll: true })
  }
  // Tapping a letter again takes it back, but only where a blank costs nothing.
  const pick = (a: AnswerRec, c: number) => app.update((w, id) =>
    a.choice === c && !loses ? changeAnswer(w, id, a.id, () => ({ choice: undefined })) : choose(w, id, a.id, c, ctx.today))
  return (
    <section aria-label="A paper you have">
      <Clock left={left} />
      <h1>{set.paper?.name}</h1>
      <p>Keep the paper beside you. Only your answers are kept here.</p>
      {rows.map((a) => <Letters key={a.id} no={a.no} options={set.paper?.options ?? 4} value={a.choice} what="Question" onPick={(c) => pick(a, c)} />)}
      {asking ? <div className="stay"><Blanks count={blanks.length} marking={set.marking} onFirst={first} onEnd={end} /></div> : null}
      <Button main={!asking} onClick={() => (blanks.length ? setEnding(true) : end())}>End the set</Button>
    </section>
  )
}

/** Then the key: tap the letters, or paste one. */
export function PaperKey({ set }: { set: SetRec }) {
  const app = useApp()
  const stock = stockOf(app.world)
  const box = `key/${set.id}`
  const [text, setText] = useTyped(box)
  const [problems, setProblems] = useState<string[]>([])
  const options = set.paper?.options ?? 4
  const rows = stock.answers(set.id)
  const missing = rows.filter((a) => stock.key(set.id, a.no) === undefined).length
  const fill = () => {
    const read = readKey(text, rows.length, options)
    setProblems(read.problems)
    if (!read.letters.size) return
    app.update((w, id) => { const next = setKey(w, id, set.id, read.letters); return read.problems.length ? next : dropTyped(next, box) })
  }
  const mark = () => {
    app.update((w, id) => dropTyped(markPaper(w, id, set.id, app.ctx.today), box))
    window.scrollTo?.(0, 0)
  }
  return (
    <section aria-label="The key">
      <h1>{set.paper?.name}</h1>
      {set.until && set.ended === set.until ? <p>The time ran out. Your answers are kept.</p> : null}
      <h2>The key</h2>
      <p>Tap the right letters, or paste the key.</p>
      <Box label="Paste the key" hint={'Like "1 C 2 A 3 D" or "CADBB".'} value={text} onChange={(v) => { setText(v); setProblems([]) }} lines={3} />
      <Button onClick={fill}>Fill in the letters</Button>
      {problems.length ? <ul className="problems" role="alert">{problems.map((p, i) => <li key={i}>{p}</li>)}</ul> : null}
      <Tick label="The key came with the paper" checked={Boolean(set.paper?.keyCame)}
        onChange={() => app.update((w, id) => (set.paper ? changeSet(w, id, set.id, { paper: { ...set.paper, keyCame: !set.paper.keyCame } }) : w))} />
      <p className="hint">Then your answers count as checked.</p>
      {rows.map((a) => <Letters key={a.id} no={a.no} options={options} value={stock.key(set.id, a.no)} what="Key" onPick={(c) => app.update((w, id) => setKey(w, id, set.id, new Map([[a.no, c]])))} />)}
      {missing && missing < rows.length ? <p>{missing === 1 ? '1 number has no letter yet. It will be left out.' : `${missing} numbers have no letter yet. They will be left out.`}</p> : null}
      <Button main disabled={missing === rows.length} onClick={mark}>Mark it</Button>
    </section>
  )
}
