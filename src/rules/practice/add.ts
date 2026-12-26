import type { NewId } from '../apply'
import { change } from '../draft'
import { indexOf } from '../index'
import { nameKey } from '../names'
import type { World } from '../types'
import type { QuestionsRead, ReadQuestion } from './read'
import { stockOf } from './stock'
import type { ItemRec, PassageRec } from './types'

const squeeze = (text: string) => nameKey(text)
const keyOf = (q: { text: string; options: string[]; write?: string }, passage?: { text: string }) =>
  [q.text, ...q.options, q.write ?? '', passage?.text ?? ''].map(squeeze).join('\n|')

export interface Fresh { questions: ReadQuestion[]; already: number; notOnMap: string[] }

/** Which of the questions read are new here. One that's already here, or twice in the text, is counted and left out. */
export function freshOf(world: World, read: QuestionsRead): Fresh {
  const stock = stockOf(world)
  const ix = indexOf(world)
  const have = new Set(stock.items.map((i) => keyOf(i, stock.passage(i.passage))))
  const questions = read.questions.filter((q) => {
    const key = keyOf(q, q.passage === undefined ? undefined : read.passages[q.passage])
    if (have.has(key)) return false
    have.add(key)
    return true
  })
  const notOnMap = [...new Set(questions.map((q) => q.subject).filter((s): s is string => Boolean(s) && !ix.find(s as string)))]
  return { questions, already: read.questions.length - questions.length, notOnMap }
}

/** Adds what's new. A passage that's already here is used again. */
export function addQuestions(world: World, newId: NewId, read: QuestionsRead): World {
  const ix = indexOf(world)
  const { questions } = freshOf(world, read)
  return change(world, newId, (d) => {
    const passages = new Map(ix.all('passage').map((p) => [squeeze(p.text), p.id]))
    const passageFor = (at: number): string => {
      const p = read.passages[at]
      const have = passages.get(squeeze(p.text))
      if (have) return have
      const made = d.add<PassageRec>({ t: 'passage', title: p.title, text: p.text })
      passages.set(squeeze(p.text), made.id)
      return made.id
    }
    for (const q of questions) {
      d.add<ItemRec>({
        t: 'item', text: q.text, options: q.options, answer: q.answer, why: q.why, source: q.source, checked: q.checked, sample: q.sample,
        subject: q.subject ? ix.find(q.subject) : undefined, subjectName: q.subject,
        passage: q.passage === undefined ? undefined : passageFor(q.passage), write: q.write, points: q.points,
      })
    }
  })
}

/** Takes questions out for good, with their answers, as if they had never been asked. */
export function removeItems(world: World, newId: NewId, ids: string[]): World {
  const gone = new Set(ids)
  const ix = indexOf(world)
  return change(world, newId, (d) => {
    const emptied = new Set<string>()
    const asked = new Set<string>()
    for (const a of ix.all('answer')) {
      if (!a.item || !gone.has(a.item)) continue
      asked.add(`${a.set}/${a.no}`)
      emptied.add(a.set)
      d.remove(a.id)
    }
    for (const r of ix.all('about')) if (asked.has(`${r.set}/${r.no}`)) d.remove(r.id)
    for (const f of ix.all('itemfact')) if (gone.has(f.item)) d.remove(f.id)
    for (const id of gone) d.remove(id)
    const left = indexOf(d.world())
    const read = new Set(left.all('item').map((i) => i.passage))
    for (const p of left.all('passage')) if (!read.has(p.id)) d.remove(p.id)
    const used = new Set(left.all('answer').map((a) => a.set))
    for (const id of emptied) if (!used.has(id)) d.remove(id)
  })
}
