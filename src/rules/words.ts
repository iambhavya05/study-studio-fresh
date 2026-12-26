import { indexOf } from './index'
import { MAX_NAME, nameKey, subjectNameFrom } from './names'
import type { World } from './types'

// Opening any word of a text as a subject.

export interface Token { text: string; start: number; end: number }
export const MOST_WORDS = 6

/** The paragraphs of a text, apart by an empty line. */
export const paragraphsOf = (text: string): string[] => text.split(/\n[ \t]*\n/).map((p) => p.replace(/^\n+|\s+$/g, '')).filter((p) => p.trim())

/** The words of a paragraph, with where each one is. */
export const tokensOf = (paragraph: string): Token[] => [...paragraph.matchAll(/\S+/g)].map((m) => ({ text: m[0], start: m.index, end: m.index + m[0].length }))

/** The word at a place in a paragraph, if there's one there that has letters or figures. */
export function wordAt(paragraph: string, offset: number): number | undefined {
  const tokens = tokensOf(paragraph)
  const i = tokens.findIndex((t) => offset >= t.start && offset <= t.end)
  return i >= 0 && subjectNameFrom(tokens[i].text) ? i : undefined
}

/** A run of words as a name: no punctuation at its ends, and a capital first letter. */
export const nameOfRun = (paragraph: string, from: number, to: number): string => subjectNameFrom(tokensOf(paragraph).slice(from, to + 1).map((t) => t.text).join(' '))

/** Can one more word be taken in on this side? */
export function canTake(paragraph: string, from: number, to: number): { before: boolean; after: boolean } {
  const fits = (a: number, b: number) => b - a < MOST_WORDS && nameOfRun(paragraph, a, b).length <= MAX_NAME
  return { before: from > 0 && fits(from - 1, to), after: to < tokensOf(paragraph).length - 1 && fits(from, to + 1) }
}

/** Finds typed words in some paragraphs: where, and from which word to which. */
export function findRun(paragraphs: string[], typed: string): { at: number; from: number; to: number } | undefined {
  const want = nameKey(subjectNameFrom(typed))
  if (!want) return undefined
  const long = want.split(' ').length
  if (long > MOST_WORDS) return undefined
  for (const [at, p] of paragraphs.entries()) {
    const last = tokensOf(p).length - long
    for (let from = 0; from <= last; from++) if (nameKey(nameOfRun(p, from, from + long - 1)) === want) return { at, from, to: from + long - 1 }
  }
  return undefined
}

/** A subject's connections, in words: "Part of Gravity. Needed before Orbits." */
export function linksLine(world: World, subject: string): string {
  const ix = indexOf(world)
  const name = (id: string) => ix.objective(id)?.words ?? ix.name(id)
  const say = (start: string, ids: string[]) => { const all = [...new Set(ids)].map(name).filter(Boolean); return all.length ? [`${start} ${all.join(', ')}.`] : [] }
  const [up, down] = [ix.from(subject), ix.to(subject)]
  const of = (list: typeof up, type: string, end: 'from' | 'to') => list.filter((c) => c.type === type).map((c) => c[end])
  return [
    ...say('Part of', of(up, 'part', 'to')), ...say('Its parts:', of(down, 'part', 'from')), ...say('It needs', of(down, 'before', 'from')),
    ...say('Needed before', of(up, 'before', 'to')), ...say('Related to', [...of(up, 'related', 'to'), ...of(down, 'related', 'from')]),
  ].join(' ')
}
