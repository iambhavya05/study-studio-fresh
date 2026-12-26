import { describe, expect, it } from 'vitest'
import { askable, requestText, type Ask, type Askable } from '../../src/rules/practice/request'
import { readQuestions } from '../../src/rules/practice/read'
import { newObjective, startSubject } from '../../src/rules/apply'
import { emptyWorld, type Pack } from '../../src/rules/types'
import { ctxFor, cuet, lighthouse, MON, nameOf, newId, nlsat, objective, sid, withExams } from '../helpers/world'

const INFERENCE = `Write 5 new multiple-choice questions for me to practise with.

Subject: Inference
Why I'm learning: NLSAT-LLB 2027

Give each question 4 options, with exactly one right answer. Spread the right answers evenly over the letters. In WHY, say why the answer is right and why each of the others is wrong. Write every question yourself, and copy nothing from a real paper, book or website. Use only facts you're sure of.

Answer in one code block, in exactly this form, with nothing else inside it:

QUESTIONS START
SOURCE: Written by an AI, Mon 28 Dec 2026
CHECKED: no

Q: the question
A) the first option
B) the second option
C) the third option
D) the fourth option
ANSWER: the letter of the right one
WHY: why it's right, and why each of the others is wrong
SUBJECT: Inference
QUESTIONS END

Repeat the lines from Q to SUBJECT for each question.
`

function text(pack: Pack, subject: string, ask: Ask): string {
  const { world, objectives } = withExams(pack)
  const o = objectives[pack.id]
  const a = askable(world, ctxFor(MON), o, pack).find((x) => x.subject === sid(world, subject)) as Askable
  return requestText(world, MON, o, a, ask)
}

describe('the request for any AI', () => {
  it('is word for word the text in the task', () => {
    expect(text(nlsat, 'Inference', 5)).toBe(INFERENCE)
    const passage = text(nlsat, 'Inference', 'passage')
    expect(passage.split('\n')[0]).toBe('Write one new passage, long enough for 8 multiple-choice questions, and the 8 questions on it, for me to practise with.')
    expect(passage).toContain('CHECKED: no\n\nPASSAGE: a short title\nThe passage, over as many lines as it needs.\nEND PASSAGE\n\nQ: the question\n')
  })

  it('asks for 4 options for both real exams, 5 for Lamps and 3 for Weather, and 4 with no pack', () => {
    const options = (pack: Pack, subject: string) => {
      const t = text(pack, subject, 10)
      return [/Give each question (\d) options/.exec(t)?.[1], t.split('\n').filter((l) => /^[A-F]\) /.test(l)).length]
    }
    expect([options(nlsat, 'Inference'), options(cuet, 'Algebra'), options(lighthouse, 'Wicks'), options(lighthouse, 'Fog')]).toEqual([['4', 4], ['4', 4], ['5', 5], ['3', 3]])
    const o = newObjective(emptyWorld(), newId, { words: 'keep bees', kind: 'do' })
    const s = startSubject(o.world, newId, o.objective, 'Bees')
    const own = requestText(s.world, MON, objective(s.world, o.objective), { subject: s.subject }, 5)
    expect(own).toContain('Give each question 4 options')
    expect(own).toContain("Why I'm learning: \u201ckeep bees\u201d")
  })

  it('is not offered on news, or in an exam on what fits no part with options', () => {
    const { world, objectives } = withExams(nlsat)
    const names = askable(world, ctxFor(MON), objectives[nlsat.id], nlsat).map((a) => nameOf(world, a.subject))
    expect(names).toContain('Fundamental Rights')
    for (const n of ['Current affairs', 'News: legal', 'Legal reasoning', 'Taking a stance']) expect(names).not.toContain(n)
  })

  it('has a form that an answer in it reads back with no problems', () => {
    const r = readQuestions(text(lighthouse, 'Fog', 5).replace('the letter of the right one', 'C'))
    expect([r.problems, r.questions.length, r.questions[0].options.length]).toEqual([[], 1, 3])
  })
})
