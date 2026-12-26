import { useEffect, useRef, useState } from 'react'
import { addWord, keepForLater } from '../../rules/connect'
import { indexOf } from '../../rules/index'
import { openOrder } from '../../rules/objectives'
import { questionObjective, serveLine } from '../../rules/serve'
import { canTake, linksLine, nameOfRun } from '../../rules/words'
import { useApp } from '../context'
import { Button } from '../ui'

/** A word that was tapped: what it is on the map, or how to add it. It opens in the page, and the text stays where it was. */
export function WordPanel({ reading, paragraph, from, to, onRun, onClose }: {
  reading: string; paragraph: string; from: number; to: number; onRun: (from: number, to: number) => void; onClose: () => void
}) {
  const app = useApp()
  const { world, ctx } = app
  const ix = indexOf(world)
  const [done, setDone] = useState<{ said: string; subject?: string } | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  // Someone who can't see the panel open is taken to it. The page doesn't scroll for it.
  useEffect(() => { panel.current?.focus({ preventScroll: true }) }, [])
  useEffect(() => setDone(null), [from, to, paragraph])
  const word = nameOfRun(paragraph, from, to)
  const here = ix.name(reading)
  const can = canTake(paragraph, from, to)
  const found = ix.find(word)
  const open = (subject: string) => app.go({ screen: 'subject', subject })
  const add = (as: 'part' | 'before' | 'related') => {
    let subject = ''
    app.update((w, id) => {
      const r = addWord(w, id, word, reading, as)
      subject = r.subject
      return r.world
    })
    setDone({ subject, said: `Added ${word}. ${as === 'part' ? `Part of ${here}.` : as === 'before' ? `Needed before ${here}.` : `Side trip from ${here}.`}` })
  }
  const later = () => {
    app.update((w, id) => keepForLater(w, id, word, reading))
    setDone({ said: `${word} is kept for later, on your Map.` })
  }
  const objective = found ? questionObjective(world, ctx, found) ?? openOrder(world, ctx.today)[0] : undefined
  return (
    <div className="confirm word" role="group" aria-label={`The word ${word}`} tabIndex={-1} ref={panel}>
      <p className="wordname">{found && !done ? ix.name(found) : word}</p>
      {done ? (
        <>
          <p role="status">{done.said}</p>
          <div className="row">
            {done.subject ? <Button onClick={() => open(done.subject as string)}>Open</Button> : null}
            <Button onClick={onClose}>Keep reading</Button>
          </div>
        </>
      ) : (
        <>
          {can.before || can.after ? (
            <div className="row">
              {can.before ? <Button small onClick={() => onRun(from - 1, to)}>Take in the word before</Button> : null}
              {can.after ? <Button small onClick={() => onRun(from, to + 1)}>Take in the word after</Button> : null}
            </div>
          ) : null}
          {found ? (
            <>
              {objective ? <p className="serve">{serveLine(world, found, objective)}</p> : null}
              {linksLine(world, found) ? <p>{linksLine(world, found)}</p> : null}
              <div className="row">
                {found === reading ? null : <Button onClick={() => open(found)}>Open</Button>}
                <Button onClick={onClose}>Keep reading</Button>
              </div>
            </>
          ) : (
            <div className="row">
              <Button onClick={() => add('part')}>{`Part of ${here}`}</Button>
              <Button onClick={() => add('before')}>{`Needed before ${here}`}</Button>
              <Button onClick={() => add('related')}>Just related</Button>
              <Button onClick={later}>For later</Button>
              <Button small onClick={onClose}>Keep reading</Button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
