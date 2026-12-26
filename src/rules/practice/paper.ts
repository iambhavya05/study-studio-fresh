import type { NewId } from '../apply'
import { change } from '../draft'
import type { Day, World } from '../types'
import { stockOf } from './stock'
import type { ChoicePart, KeyRec } from './types'

// A paper the person has. The app keeps its numbers and letters, and never its questions.

export const MAX_LINE = 140
export const MAX_QUESTIONS = 300

/** The minutes for so many questions, as the pack gives them for the whole part. */
export const minutesFor = (part: ChoicePart, questions: number): number => Math.round((questions * part.minutes * 10) / part.questions) / 10

export interface KeyRead { letters: Map<number, number>; problems: string[] }

/** Reads a key such as "1 C 2 A 3 D" or "CADBB". */
export function readKey(text: string, questions: number, options: number): KeyRead {
  const letters = new Map<number, number>()
  const problems: string[] = []
  const last = 'ABCDEF'.charAt(options - 1)
  const put = (no: number, l: string) => {
    const at = 'ABCDEF'.indexOf(l.toUpperCase())
    if (no < 1 || no > questions) problems.push(`There is no number ${no} here, so it was left out.`)
    else if (at < 0 || at >= options) problems.push(`Number ${no} says ${l.toUpperCase()}. The letters here are A to ${last}, so it was left out.`)
    else letters.set(no, at)
  }
  if (/\d/.test(text)) {
    const rest = text.replace(/(\d+)[\s.):\-\u2013]*\(?([A-Za-z])\)?(?![A-Za-z])/g, (_, no: string, l: string) => { put(Number(no), l); return ' ' })
    if (/[A-Za-z0-9]/.test(rest)) problems.push("Some of this couldn't be read. Look through the letters below.")
  } else {
    const run = text.replace(/[\s,;.]+/g, '')
    if (!/^[A-Fa-f]+$/.test(run)) return { letters, problems: ['Write the key like "1 C 2 A 3 D" or "CADBB".'] }
    if (run.length > questions) problems.push(`This key has ${run.length} letters, for ${questions} questions. The ones after ${questions} were left out.`)
    run.slice(0, questions).split('').forEach((l, i) => put(i + 1, l))
  }
  return { letters, problems }
}

/** Keeps the right letter of these numbers. */
export function setKey(world: World, newId: NewId, set: string, letters: Map<number, number>): World {
  const have = new Map((Object.values(world.records).filter((r) => r.t === 'key' && r.set === set) as KeyRec[]).map((k) => [k.no, k]))
  return change(world, newId, (d) => {
    for (const [no, choice] of letters) {
      const k = have.get(no)
      if (!k) d.add<KeyRec>({ t: 'key', set, no, choice })
      else if (k.choice !== choice) d.set({ ...k, choice })
    }
  })
}

/** Marks a paper with its key. A number with no letter in the key is left out. */
export function markPaper(world: World, newId: NewId, set: string, day: Day): World {
  const stock = stockOf(world)
  const s = stock.set(set)
  if (!s || s.stage !== 'key') return world
  return change(world, newId, (d) => {
    d.set({ ...s, stage: 'done' })
    for (const a of stock.answers(set)) if (!a.day && stock.key(set, a.no) !== undefined) d.set({ ...a, day, seq: d.settings.nextN++ })
  })
}
