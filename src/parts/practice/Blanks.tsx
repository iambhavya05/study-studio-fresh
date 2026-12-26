import { cost, losesMarks } from '../../rules/practice/score'
import type { Marking } from '../../rules/practice/types'
import { Button } from '../ui'

/** Said when the person moves on without an answer, where a blank loses marks. */
export function blankLine(m: Marking): string {
  return cost(m.blank) === cost(m.wrong)
    ? `Not answered yet. A blank costs ${cost(m.blank)}, the same as a wrong answer, so choose your best one.`
    : `Not answered yet. A blank costs ${cost(m.blank)} and a wrong answer costs ${cost(m.wrong)}.`
}

/** Before a set ends with something not answered, and when two minutes are left. */
export function Blanks({ count, marking, onFirst, onEnd }: { count: number; marking?: Marking; onFirst: () => void; onEnd: () => void }) {
  const loses = marking && losesMarks(marking.blank)
  return (
    <div className="confirm" role="alert">
      <p>{`${count} not answered.${loses ? ` Each will cost ${cost(marking.blank)}.` : ''}`}</p>
      <div className="row">
        <Button main={loses} onClick={onFirst}>Go to the first one</Button>
        <Button main={!loses} small={loses} onClick={onEnd}>End the set</Button>
      </div>
    </div>
  )
}
