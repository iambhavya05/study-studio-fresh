import { indexOf } from '../index'
import type { World } from '../types'
import type { AboutRec, AnswerRec, ItemFactRec, ItemRec, PassageRec, Reason, SetRec } from './types'

export type Outcome = 'right' | 'wrong' | 'blank'
export interface Said { reason?: Reason; subject?: string; line?: string; done?: string }

/** Lookups over the questions, the sets and their answers. A question set aside is left out of every set. */
export interface Stock {
  items: ItemRec[]
  item(id: string | undefined): ItemRec | undefined
  passage(id: string | undefined): PassageRec | undefined
  isAside(item: string): boolean
  isChecked(item: ItemRec): boolean
  subjectOf(item: ItemRec): string | undefined
  sets: SetRec[]
  set(id: string): SetRec | undefined
  answers(set: string): AnswerRec[]
  said(set: string, no: number): Said
  key(set: string, no: number): number | undefined
  /** What came of an answer, once that's known. A number with no letter in the key has none. */
  outcome(a: AnswerRec): Outcome | undefined
  /** The subject of an answer: its question's, or the one the person gave a number of a paper. */
  subject(a: AnswerRec): string | undefined
  /** Every time a question was answered or left blank, in order. */
  history(item: string): AnswerRec[]
}

const cache = new WeakMap<object, Stock>()

export function stockOf(world: World): Stock {
  const hit = cache.get(world.records)
  if (hit) return hit
  const ix = indexOf(world)
  const facts = new Map<string, Partial<Record<ItemFactRec['what'], string>>>()
  for (const f of ix.all('itemfact')) facts.set(f.item, { ...facts.get(f.item), [f.what]: f.value })
  const isAside = (id: string) => facts.get(id)?.aside !== undefined
  const at = (set: string, no: number) => `${set}/${no}`
  const said = new Map<string, Said>()
  for (const r of ix.all('about') as AboutRec[]) said.set(at(r.set, r.no), { ...said.get(at(r.set, r.no)), [r.what]: r.value })
  const keys = new Map(ix.all('key').map((k) => [at(k.set, k.no), k.choice]))
  const answers = new Map<string, AnswerRec[]>()
  const history = new Map<string, AnswerRec[]>()
  for (const a of ix.all('answer')) {
    if (a.item && isAside(a.item)) continue
    answers.set(a.set, [...(answers.get(a.set) ?? []), a])
    if (a.item && a.day) history.set(a.item, [...(history.get(a.item) ?? []), a])
  }
  for (const list of answers.values()) list.sort((a, b) => a.no - b.no)
  for (const list of history.values()) list.sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0))
  const get = <T extends 'item' | 'passage' | 'set'>(t: T, id: string | undefined) => {
    const r = id ? world.records[id] : undefined
    return r?.t === t ? (r as Extract<typeof r, { t: T }>) : undefined
  }
  const subjectOf = (item: ItemRec) => facts.get(item.id)?.subject ?? item.subject ?? (item.subjectName ? ix.find(item.subjectName) : undefined)
  const stock: Stock = {
    items: ix.all('item'),
    item: (id) => get('item', id),
    passage: (id) => get('passage', id),
    isAside,
    isChecked: (item) => !item.sample && (item.checked || facts.get(item.id)?.checked !== undefined),
    subjectOf,
    sets: ix.all('set'),
    set: (id) => get('set', id),
    answers: (set) => answers.get(set) ?? [],
    said: (set, no) => said.get(at(set, no)) ?? {},
    key: (set, no) => keys.get(at(set, no)),
    outcome: (a) => {
      if (!a.day) return undefined
      const right = a.item ? get('item', a.item)?.answer : keys.get(at(a.set, a.no))
      if (right === undefined) return undefined
      return a.choice === undefined ? 'blank' : a.choice === right ? 'right' : 'wrong'
    },
    subject: (a) => {
      const item = get('item', a.item)
      return item ? subjectOf(item) : said.get(at(a.set, a.no))?.subject
    },
    history: (item) => history.get(item) ?? [],
  }
  cache.set(world.records, stock)
  return stock
}

/** Written on every question. */
export const labelOf = (stock: Stock, item: ItemRec): string => (item.sample ? 'Sample' : stock.isChecked(item) ? 'Checked' : 'Not checked')
