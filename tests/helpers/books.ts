import { File as KeptFile } from 'node:buffer'
import { act } from 'react'
import { type Book, NeedsPassword, type OpenBook } from '../../src/parts/pdf/book'
import type { AppProps } from '../../src/App'
import { pdfOf, type Plan } from './pdf'
import { mount, settle, type Screen } from './screen'
import type { Pack } from '../../src/rules/types'

// Books on the real screens. Reading a real PDF is tested by itself, in tests/pdf. Here a book answers from its plan.

export interface ScreenPlan extends Plan { password?: string; broken?: boolean }
const plans = new Map<number, ScreenPlan>()

// A real file, which the stand-in for the browser's database can keep whole. The one of happy-dom can't be copied.
const File = KeptFile as unknown as typeof globalThis.File

/** What was drawn: the page, and the part of it if it was only a part. */
export const drawn: { page: number; part?: number[] }[] = []

/** A PDF as the phone's file picker gives it. */
export function pdfFile(plan: ScreenPlan, name = 'Test book.pdf'): globalThis.File {
  const made = pdfOf(plan)
  plans.set(made.length, plan)
  return new File([made], name, { type: 'application/pdf' })
}

/** A made-up picture. Only its first bytes and its length matter here. */
export const pictureFile = (name = 'Page.jpg', size = 500): globalThis.File =>
  new File([new Uint8Array(size).map((_, i) => (i === 0 ? 0xff : i === 1 ? 0xd8 : i % 251))], name, { type: 'image/jpeg' })

const roman = ['i', 'ii', 'iii', 'iv', 'v', 'vi', 'vii', 'viii']

function bookFrom(plan: ScreenPlan): Book {
  return {
    pages: plan.pages.length,
    labels: async () => (plan.labels ? plan.pages.map((_, i) => (i < 8 ? roman[i] : String(i - 7))) : undefined),
    contents: async () => {
      type Entries = NonNullable<Plan['contents']>
      const read = (list: Entries): Awaited<ReturnType<Book['contents']>> => list.map((e) => ({ title: e.title, page: e.page && e.page <= plan.pages.length ? e.page : undefined, inside: read(e.inside ?? []) }))
      return read(plan.contents ?? [])
    },
    words: async (page) => (plan.pages[page - 1].words ?? []).join('\n'),
    shape: async () => 1.4,
    draw: (page, _canvas, _width, part) => {
      drawn.push({ page, part })
      return { done: Promise.resolve(), stop: () => undefined }
    },
    take: async (first, last) => pdfOf({ pages: plan.pages.slice(first - 1, last) }),
    close: () => undefined,
  }
}

export const openPlan: OpenBook = async (file, password) => {
  const plan = plans.get(file.size)
  if (!plan || plan.broken) throw new Error('This is no PDF.')
  if (plan.password && plan.password !== password) throw new NeedsPassword(password !== undefined)
  return bookFrom(plan)
}

export const mountBooks = (db: string, packs: Pack[], hash = '', extra: Partial<AppProps> = {}): Promise<Screen> =>
  mount(db, packs, hash, { openPdf: openPlan, ...extra })

/** Gives the page a file by the button it belongs to. */
export async function choose(s: Screen, button: string, file: globalThis.File): Promise<void> {
  const input = s.el.querySelector(`input[type="file"][aria-label="${button}"]`) as HTMLInputElement | null
  if (!input) throw new Error(`Nothing to choose a file with, called "${button}"`)
  await act(async () => {
    Object.defineProperty(input, 'files', { value: [file], configurable: true })
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await settle(14)
}

/** The row of a file in "Books and files", or of anything else in a list, by its name. */
export const rowText = (s: Screen, name: string): string =>
  [...s.el.querySelectorAll('.file')].find((li) => li.querySelector('.name')?.textContent === name)?.textContent ?? ''
