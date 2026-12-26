import type { Marking } from './types'

// Marks are worked out in whole hundredths, so that no fraction ever drifts.

export interface Tallied { right: number; wrong: number; blank: number }

const hundredths = (mark: number) => Math.round(mark * 100)

export function score(c: Tallied, m: Marking): { right: number; wrong: number; blank: number; total: number; of: number } {
  const right = c.right * hundredths(m.right)
  const wrong = c.wrong * hundredths(m.wrong)
  const blank = c.blank * hundredths(m.blank)
  return { right, wrong, blank, total: right + wrong + blank, of: (c.right + c.wrong + c.blank) * hundredths(m.right) }
}

/** Hundredths as a mark: a whole number, or two figures after the point. */
export function showMark(h: number): string {
  const size = Math.abs(h)
  const text = size % 100 === 0 ? String(size / 100) : `${Math.floor(size / 100)}.${String(size % 100).padStart(2, '0')}`
  return h < 0 ? `-${text}` : text
}

/** What a blank or a wrong answer costs, as people say it: 1, or 0.5. */
export const cost = (mark: number): string => String(hundredths(-mark) / 100)
export const losesMarks = (mark: number | undefined): boolean => mark !== undefined && hundredths(mark) < 0

export const tallyLine = (c: Tallied): string => `${c.right} right, ${c.wrong} wrong, ${c.blank} blank`

/** The working, such as "6 right, 2 wrong, 1 blank: 24 - 2 - 0 = 22 of 36". */
export function working(c: Tallied, m: Marking): string {
  const s = score(c, m)
  const term = (h: number) => (h > 0 ? `+ ${showMark(h)}` : `- ${showMark(Math.abs(h))}`)
  return `${tallyLine(c)}: ${showMark(s.right)} ${term(s.wrong)} ${term(s.blank)} = ${showMark(s.total)} of ${showMark(s.of)}`
}

/** "7 min 12 s", "12 min" or "48 s". */
export function showTime(seconds: number): string {
  const min = Math.floor(seconds / 60)
  const s = seconds % 60
  return [min ? `${min} min` : '', s || !min ? `${s} s` : ''].filter(Boolean).join(' ')
}
