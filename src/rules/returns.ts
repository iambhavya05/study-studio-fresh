import { addDays } from './days'
import type { Day, MarkWord } from './types'

export const GAPS = [1, 5, 14]

export interface ReturnState {
  /** The next day it comes back. None when finished or never marked. */
  due?: Day
  gap: number
  finished: boolean
  canRecall: boolean
  marked: boolean
  last?: MarkWord
}

/** A mark, or a wrong answer in Practice. */
export type Returned = { day: Day; mark: MarkWord } | { day: Day; slip: true }

/**
 * Each state in turn, after each mark. keep: it comes back every 14 days instead of finishing.
 * A wrong answer brings a finished subject back the next day. Its state waits for the person's own mark.
 */
export function returnSteps(marks: Returned[], keep: boolean): ReturnState[] {
  const out: ReturnState[] = []
  let s: ReturnState = { gap: 0, finished: false, canRecall: false, marked: false }
  for (const m of marks) {
    if ('slip' in m) {
      if (s.finished) s = { ...s, finished: false, gap: 0, due: addDays(m.day, 1) }
      out.push(s)
      continue
    }
    const next = { ...s, marked: true, last: m.mark }
    if (!s.marked) {
      next.due = addDays(m.day, 1)
      next.gap = 0
      next.canRecall = false
    } else if (s.finished) {
      if (m.mark !== 'yes') {
        Object.assign(next, { finished: false, gap: 0, due: addDays(m.day, 1), canRecall: false })
      }
    } else if (s.due && m.day >= s.due) {
      next.canRecall = m.mark === 'yes'
      if (m.mark === 'yes') {
        if (s.gap === GAPS.length - 1) {
          if (keep) next.due = addDays(m.day, GAPS[s.gap])
          else Object.assign(next, { finished: true, due: undefined })
        } else {
          next.gap = s.gap + 1
          next.due = addDays(m.day, GAPS[next.gap])
        }
      } else if (m.mark === 'partly') next.due = addDays(m.day, GAPS[s.gap])
      else Object.assign(next, { gap: 0, due: addDays(m.day, 1) })
    } else if (m.mark === 'notyet') {
      Object.assign(next, { gap: 0, due: addDays(m.day, 1), canRecall: false })
    } else if (m.mark === 'partly') next.canRecall = false
    out.push(next)
    s = next
  }
  return out
}

export function returnState(marks: Returned[], keep: boolean): ReturnState {
  const steps = returnSteps(marks, keep)
  return steps[steps.length - 1] ?? { gap: 0, finished: false, canRecall: false, marked: false }
}

/** How many of these marks were given on a day, on or after the day the subject was due. */
export function dueMarksOn(marks: Returned[], keep: boolean, day: Day): number {
  const steps = returnSteps(marks, keep)
  let count = 0
  marks.forEach((m, i) => {
    const before = steps[i - 1]
    if (i > 0 && 'mark' in m && m.day === day && before && !before.finished && before.due && m.day >= before.due) count++
  })
  return count
}

export const stateLabel = (s: ReturnState): string | undefined =>
  !s.marked ? undefined : s.canRecall ? 'Can recall' : 'Practised'

export const MARK_WORDS: Record<MarkWord, string> = { yes: 'Yes', partly: 'Partly', notyet: 'Not yet' }
