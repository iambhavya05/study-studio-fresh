import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { App, type AppProps } from '../../src/App'
import type { Pack } from '../../src/rules/types'
import { kinds } from './world'

/** A small helper to use the real screens in tests: mount, tap, type, read. */
export interface Screen {
  el: HTMLElement
  taps: number
  text(): string
  tap(name: string): Promise<void>
  tapStarting(start: string): Promise<void>
  tapLabel(label: string): Promise<void>
  type(label: string, value: string): Promise<void>
  value(label: string): string
  box(label: string): HTMLElement
  has(name: string): boolean
  hasLabel(label: string): boolean
  unmount(): Promise<void>
}

export const clock = { now: new Date('2026-12-28T10:00:00+05:30') }
const tick = () => new Promise((r) => setTimeout(r, 5))

export async function settle(times = 6) {
  for (let i = 0; i < times; i++) await act(async () => { await tick() })
}

const buttons = (el: HTMLElement) => [...el.querySelectorAll('button')] as HTMLButtonElement[]

function field(el: HTMLElement, label: string): HTMLInputElement | HTMLTextAreaElement {
  const byLabel = [...el.querySelectorAll('label')].find((l) => l.textContent?.trim() === label)
  const target = byLabel?.htmlFor ? el.querySelector(`[id="${byLabel.htmlFor}"]`) : el.querySelector(`[aria-label="${label}"]`)
  if (!target) throw new Error(`No box called "${label}". Labels: ${[...el.querySelectorAll('label')].map((l) => l.textContent).join(' | ')}`)
  return target as HTMLInputElement | HTMLTextAreaElement
}

export async function mount(dbName: string, packs: Pack[], hash = '', extra: Partial<AppProps> = {}): Promise<Screen> {
  window.location.hash = hash
  const el = document.createElement('div')
  document.body.appendChild(el)
  let root: Root | null = createRoot(el)
  const now = () => clock.now
  await act(async () => { root?.render(<App packs={packs} kinds={kinds} clock={now} dbName={dbName} {...extra} />) })
  for (let i = 0; i < 100 && el.textContent?.includes('Opening your study map.'); i++) await settle(1)
  await settle()
  const click = async (b: Element) => {
    await act(async () => { (b as HTMLElement).click() })
    s.taps++
    await settle()
  }
  const s: Screen = {
    el, taps: 0,
    text: () => el.textContent ?? '',
    has: (name) => buttons(el).some((b) => b.textContent?.trim() === name),
    hasLabel: (label) => Boolean(el.querySelector(`[aria-label="${label}"]`)),
    async tap(name) {
      const b = buttons(el).find((x) => x.textContent?.trim() === name)
      if (!b) throw new Error(`No button "${name}". Buttons: ${buttons(el).map((x) => x.textContent?.trim()).join(' | ')}`)
      await click(b)
    },
    async tapStarting(start) {
      const b = buttons(el).find((x) => x.textContent?.trim().startsWith(start))
      if (!b) throw new Error(`No button starting "${start}". Buttons: ${buttons(el).map((x) => x.textContent?.trim()).join(' | ')}`)
      await click(b)
    },
    async tapLabel(label) {
      const b = el.querySelector(`[aria-label="${label}"]`)
      if (!b) throw new Error(`Nothing labelled "${label}"`)
      await click(b)
    },
    async type(label, value) {
      const f = field(el, label)
      const proto = f instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype
      await act(async () => {
        Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(f, value)
        f.dispatchEvent(new Event('input', { bubbles: true }))
      })
      await settle(2)
    },
    value: (label) => field(el, label).value,
    box: (label) => field(el, label),
    async unmount() {
      await act(async () => { root?.unmount() })
      root = null
      el.remove()
      await settle()
    },
  }
  return s
}
