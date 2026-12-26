import { act } from 'react'
import { clock, mount, settle, type Screen } from './screen'
import type { Pack } from '../../src/rules/types'
import { madeUp } from './practice'

// Practice on the real screens.

/** Chooses from a list by the words of the choice. A choice may end with a number in brackets. */
export async function pick(s: Screen, label: string, choice: string): Promise<void> {
  const box = s.box(label) as unknown as HTMLSelectElement
  const option = [...box.querySelectorAll('option')].find((o) => o.textContent === choice || o.textContent?.startsWith(`${choice} (`))
  if (!option) throw new Error(`"${label}" has no "${choice}": ${[...box.querySelectorAll('option')].map((o) => o.textContent).join(' | ')}`)
  await act(async () => {
    box.value = option.value
    box.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await settle()
}

export const mains = (s: Screen) => [...s.el.querySelectorAll('button.main')].map((b) => b.textContent)
export const all = (s: Screen, what: string) => [...s.el.querySelectorAll(what)].map((e) => e.textContent)

/** The name a screen reader gives a control. */
function nameOf(el: Element): string {
  const label = el.id ? [...document.querySelectorAll('label')].find((l) => l.htmlFor === el.id) : el.closest('label')
  return (el.getAttribute('aria-label') ?? '') || label?.textContent?.trim() || (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) ? '' : el.textContent?.trim() ?? '')
}
/** At most one main button, and a name for everything. */
export function wellMade(s: Screen): string[] {
  const nameless = [...s.el.querySelectorAll('button, a, input, textarea, select, summary')].filter((e) => !nameOf(e)).map((e) => e.outerHTML)
  return [...nameless, ...(mains(s).length > 1 ? [`Main buttons: ${mains(s).join(', ')}`] : [])]
}

/** Moves the clock on, and gives the app a moment to see it. */
export async function later(seconds: number): Promise<void> {
  clock.now = new Date(clock.now.getTime() + seconds * 1000)
  await act(async () => { document.dispatchEvent(new Event('visibilitychange')) })
  await act(async () => { await new Promise((r) => setTimeout(r, 560)) })
  await settle()
}

export async function paste(s: Screen, text: string): Promise<void> {
  await s.tap('Practice')
  await s.tap('Add questions')
  await s.type('Paste questions here', text)
  await s.tap('Check')
}

/** An exam with made-up questions on one subject, ready on Practice. */
export async function examWith(db: string, pack: Pack, count: number, subject: string, options = 4, checked = 'yes'): Promise<Screen> {
  const s = await mount(db, [pack])
  await s.tapStarting(pack.name)
  await paste(s, madeUp(count, subject, options, checked))
  await s.tap('Add')
  await s.tap('Back to Practice')
  return s
}

/** Taps one element, found by the test itself. */
export async function press(b: Element | undefined | null): Promise<void> {
  if (!b) throw new Error('Nothing to tap')
  await act(async () => { (b as HTMLElement).click() })
  await settle()
}

/** Taps one set of one part, on Practice. */
export async function tapSet(s: Screen, part: string, set: string): Promise<void> {
  const b = [...s.el.querySelectorAll(`section[aria-label="${part}"] button`)].find((x) => x.textContent === set)
  if (!b) throw new Error(`No "${set}" under "${part}"`)
  await press(b)
}

/** Starts a set from Practice. */
export async function start(s: Screen, set: string, way: 'Timed' | 'Slowly'): Promise<void> {
  await s.tap(set)
  await s.tap(way)
}

/** Taps an option by its letter. */
export const answer = (s: Screen, letter: string) => s.tapStarting(`${letter})`)
