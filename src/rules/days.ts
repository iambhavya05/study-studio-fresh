import type { Day } from './types'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const two = (n: number) => String(n).padStart(2, '0')

/** The person's local calendar day for a moment. Never from toISOString. */
export function dayOf(moment: Date): Day {
  return `${moment.getFullYear()}-${two(moment.getMonth() + 1)}-${two(moment.getDate())}`
}

function parts(day: Day): [number, number, number] {
  const [y, m, d] = day.split('-').map(Number)
  return [y, m, d]
}

export function isDay(text: unknown): text is Day {
  if (typeof text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(text)) return false
  const [y, m, d] = parts(text)
  const u = new Date(Date.UTC(y, m - 1, d))
  return u.getUTCFullYear() === y && u.getUTCMonth() === m - 1 && u.getUTCDate() === d
}

export function addDays(day: Day, count: number): Day {
  const [y, m, d] = parts(day)
  const u = new Date(Date.UTC(y, m - 1, d + count))
  return `${u.getUTCFullYear()}-${two(u.getUTCMonth() + 1)}-${two(u.getUTCDate())}`
}

/** How many days from a to b. */
export function daysBetween(a: Day, b: Day): number {
  const [y1, m1, d1] = parts(a)
  const [y2, m2, d2] = parts(b)
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000)
}

/** "118 days left". Nothing once the day has gone. */
export function daysLeft(today: Day, day: Day | undefined): string | null {
  if (!day) return null
  const n = daysBetween(today, day)
  if (n < 0) return null
  return n === 0 ? 'It is today.' : n === 1 ? '1 day left' : `${n} days left`
}

/** "Sun 3 Jan", with the year added after it when asked. */
export function showDay(day: Day, withYear = false): string {
  const [y, m, d] = parts(day)
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return `${WEEKDAYS[w]} ${d} ${MONTHS[m - 1]}${withYear ? ` ${y}` : ''}`
}
