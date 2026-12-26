import { useState } from 'react'
import { SAMPLES } from '../../data/samples'
import { useApp } from '../../parts/context'
import { ChooseSubject, QuestionInfo } from '../../parts/practice/QuestionInfo'
import { Button, Confirm } from '../../parts/ui'
import { setFact } from '../../rules/practice/act'
import { addQuestions, removeItems } from '../../rules/practice/add'
import { readQuestions } from '../../rules/practice/read'
import { NO_SUBJECT } from '../../rules/practice/result'
import { stockOf } from '../../rules/practice/stock'
import type { ItemRec } from '../../rules/practice/types'
import type { ObjectiveRec } from '../../rules/types'

/** One question that was set aside. It can come back, or go for good. */
function AsideRow({ item }: { item: ItemRec }) {
  const app = useApp()
  const [asking, setAsking] = useState(false)
  return (
    <li>
      <p className="text">{item.text}</p>
      <QuestionInfo item={item} />
      {asking ? (
        <Confirm question="Remove this question for good, with its answers?" yes="Remove it" no="Keep it"
          onYes={() => app.update((w, id) => removeItems(w, id, [item.id]))} onNo={() => setAsking(false)} />
      ) : (
        <div className="row">
          <Button small onClick={() => app.update((w, id) => setFact(w, id, item.id, 'aside', undefined))}>Put it back</Button>
          <Button small onClick={() => setAsking(true)}>Remove</Button>
        </div>
      )}
    </li>
  )
}

/** The questions that are here: how many, adding more, those with no subject, and those set aside. */
export function Questions({ objective }: { objective: ObjectiveRec }) {
  const app = useApp()
  const { world } = app
  const stock = stockOf(world)
  const [asking, setAsking] = useState(false)
  const here = stock.items.filter((i) => !stock.isAside(i.id))
  const aside = stock.items.filter((i) => stock.isAside(i.id))
  const samples = stock.items.filter((i) => i.sample).map((i) => i.id)
  const lost = here.filter((i) => !stock.subjectOf(i))
  const write = here.filter((i) => i.write).length
  return (
    <section aria-label="Your questions">
      <h2>Your questions</h2>
      <p>{`${here.length - write} with options, and ${write} to write out.`}</p>
      {write ? <p>The ones to write out are kept for later.</p> : null}
      <div className="row">
        <Button onClick={() => app.go({ screen: 'practice', objective: objective.id, view: 'add' })}>Add questions</Button>
        {!samples.length ? <Button small onClick={() => app.update((w, id) => addQuestions(w, id, readQuestions(SAMPLES)))}>Load 20 samples</Button> : null}
        {samples.length && !asking ? <Button small onClick={() => setAsking(true)}>Remove the samples</Button> : null}
      </div>
      {asking ? (
        <Confirm question="Take all the samples out again, with their answers?" yes="Remove them" no="Keep them"
          onYes={() => { app.update((w, id) => removeItems(w, id, samples)); setAsking(false) }} onNo={() => setAsking(false)} />
      ) : null}
      {lost.length ? (
        <details className="about">
          <summary>{`${NO_SUBJECT} (${lost.length})`}</summary>
          <p>A question needs a subject on your map before it can be in a set.</p>
          <ul className="plainlist">{lost.map((i) => <li key={i.id}><p className="text">{i.text}</p><QuestionInfo item={i} /><ChooseSubject item={i} /></li>)}</ul>
        </details>
      ) : null}
      {aside.length ? (
        <details className="about">
          <summary>{`Set aside (${aside.length})`}</summary>
          <ul className="plainlist">{aside.map((i) => <AsideRow key={i.id} item={i} />)}</ul>
        </details>
      ) : null}
    </section>
  )
}
