import { showDay } from '../days'
import { follows, underKeepReturning, underOf } from '../graph'
import { indexOf } from '../index'
import { objectiveLabel } from '../objectives'
import type { Ctx, ObjectiveRec, Pack, World } from '../types'
import { choiceParts, subjectsFor } from './choose'
import { letter, type ChoicePart } from './types'

// A request for questions, to paste into any AI chat. It holds the subject and the objective, never answers or marks.

export type Ask = 5 | 10 | 'passage'
export interface Askable { subject: string; part?: ChoicePart }

/** The subjects a request can be about: not news, and in an exam only those that fit a part with options. */
export function askable(world: World, ctx: Ctx, o: ObjectiveRec, pack: Pack | undefined): Askable[] {
  const news = underKeepReturning(world, ctx.packs)
  const parts = choiceParts(pack).map((part) => ({ part, own: subjectsFor(world, o, part) }))
  return underOf(indexOf(world), o.id, follows(o)).filter((s) => !news.has(s)).flatMap((subject): Askable[] => {
    if (!o.pack) return [{ subject }]
    const fit = parts.find((p) => p.own.has(subject))
    return fit ? [{ subject, part: fit.part }] : []
  })
}

const PLACES = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth']

export function requestText(world: World, today: string, o: ObjectiveRec, a: Askable, ask: Ask): string {
  const subject = indexOf(world).name(a.subject)
  const options = a.part?.options ?? 4
  const first = ask === 'passage'
    ? 'Write one new passage, long enough for 8 multiple-choice questions, and the 8 questions on it, for me to practise with.'
    : `Write ${ask} new multiple-choice questions for me to practise with.`
  return [
    first, '', `Subject: ${subject}`, `Why I'm learning: ${objectiveLabel(o)}`, '',
    `Give each question ${options} options, with exactly one right answer. Spread the right answers evenly over the letters. In WHY, say why the answer is right and why each of the others is wrong. Write every question yourself, and copy nothing from a real paper, book or website. Use only facts you're sure of.`,
    '', 'Answer in one code block, in exactly this form, with nothing else inside it:', '',
    'QUESTIONS START', `SOURCE: Written by an AI, ${showDay(today, true)}`, 'CHECKED: no', '',
    ...(ask === 'passage' ? ['PASSAGE: a short title', 'The passage, over as many lines as it needs.', 'END PASSAGE', ''] : []),
    'Q: the question', ...PLACES.slice(0, options).map((p, i) => `${letter(i)}) the ${p} option`),
    'ANSWER: the letter of the right one', "WHY: why it's right, and why each of the others is wrong", `SUBJECT: ${subject}`,
    'QUESTIONS END', '', 'Repeat the lines from Q to SUBJECT for each question.', '',
  ].join('\n')
}
