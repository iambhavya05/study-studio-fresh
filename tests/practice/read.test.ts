import { describe, expect, it } from 'vitest'
import { freshOf } from '../../src/rules/practice/add'
import { poolFor, subjectsFor } from '../../src/rules/practice/choose'
import { readQuestions } from '../../src/rules/practice/read'
import { labelOf, stockOf } from '../../src/rules/practice/stock'
import { cuet, nlsat, objective, withExams } from '../helpers/world'
import { load, part, SAMPLES } from '../helpers/practice'

const FORM = [
  'SOURCE: My own notes', 'CHECKED: no', '', 'PASSAGE: A short title', 'The first line.', 'Q: this looks like a question, and is still the passage', '',
  'Its second paragraph.', 'END PASSAGE', '', 'Q: The question', 'A) First option', 'B) Second option', 'C) Third option', 'D) Fourth option',
  'ANSWER: B', 'WHY: Why B is right', 'SUBJECT: Inference',
].join('\n')
const says = (text: string) => readQuestions(text).problems.map((p) => `${p.line}: ${p.text}`)
const good = 'Q: One?\nA) x\nB) y\nANSWER: A\nSUBJECT: Fog'
const LEFT = 'This question was left out.'

describe('reading questions', () => {
  it('reads the form, with everything between PASSAGE and END PASSAGE as the passage', () => {
    const r = readQuestions(FORM)
    expect(r.problems).toEqual([])
    expect(r.passages).toEqual([{ title: 'A short title', text: 'The first line.\nQ: this looks like a question, and is still the passage\n\nIts second paragraph.', line: 4 }])
    expect(r.questions).toEqual([{
      line: 11, text: 'The question', options: ['First option', 'Second option', 'Third option', 'Fourth option'], answer: 1, why: 'Why B is right',
      subject: 'Inference', source: 'My own notes', checked: false, sample: false, passage: 0,
    }])
  })

  it('SOURCE, CHECKED and SAMPLE cover everything below at the top, and one question inside it', () => {
    const r = readQuestions(`SOURCE: Top\nCHECKED: yes\n${good}\nSOURCE: Its own\nCHECKED: no\nQ: Two?\nA) x\nB) y\nANSWER: B\nSAMPLE: yes\nQ: Three?\nA) x\nB) y\nANSWER: B`)
    expect(r.questions.map((q) => [q.source, q.checked, q.sample])).toEqual([['Its own', false, false], ['Top', false, true], ['Top', true, false]])
  })

  it('a line with no key carries on the one above it', () => {
    const r = readQuestions('SOURCE: S\nQ: Which are true?\n1. It is wet.\n2. It is dry.\nA) Only\nthe first\nB) both\nANSWER: A\nWHY: Because.\nA) is right.\nB) is not.\nQ: Decide.\nTYPE: short\nPOINTS: Issue: what?\nRule: a rule.\nSUBJECT: Fog')
    expect(r.problems).toEqual([])
    expect(r.questions[0]).toMatchObject({ text: 'Which are true?\n1. It is wet.\n2. It is dry.', options: ['Only\nthe first', 'both'], why: 'Because.\nA) is right.\nB) is not.' })
    expect(r.questions[1]).toMatchObject({ write: 'short', points: 'Issue: what?\nRule: a rule.', subject: 'Fog', options: [] })
  })

  it('a passage belongs to every question after it, until the next one or NO PASSAGE', () => {
    const q = (n: number) => `Q: ${n}?\nA) x\nB) y\nANSWER: A`
    const r = readQuestions(['SOURCE: S', q(1), 'PASSAGE: One\ntext\nEND PASSAGE', q(2), q(3), 'PASSAGE: Two\nmore\nEND PASSAGE', q(4), 'NO PASSAGE', q(5)].join('\n'))
    expect(r.questions.map((x) => x.passage)).toEqual([undefined, 0, 0, 1, undefined])
  })

  it('says what is wrong with its line number, leaves that question out and keeps the rest', () => {
    expect(says(good)).toEqual([`1: This question has no SOURCE. ${LEFT}`])
    expect(says(`SOURCE: S\nQ: One?\nA) x\nANSWER: A\n${good}`)).toEqual([`2: This question has fewer than two options. ${LEFT}`])
    expect(says('SOURCE: S\n\nQ: One?\nA) x\nB) y')).toEqual([`3: This question has no ANSWER. ${LEFT}`])
    expect(says('SOURCE: S\nQ: One?\nA) x\nB) y\nANSWER: C')).toEqual([`5: This ANSWER isn't one of the options. ${LEFT}`])
    expect(says(`SOURCE: S\n${good}\nPASSAGE: Lost\n${good}`)).toEqual(['7: This passage never ends. Put END PASSAGE on a line of its own after it. Everything from here on was left out.'])
    expect(readQuestions(`SOURCE: S\nQ: One?\nA) x\nANSWER: A\n${good}`).questions.length).toBe(1)
    expect(says('SOURCE: S\nQ: One?\nA) 1\nB) 2\nC) 3\nD) 4\nE) 5\nF) 6\nG) 7\nANSWER: A')).toEqual([`9: A question has at most six options, A to F. ${LEFT}`])
    expect(says('SOURCE: S\nQ: One?\nA) 1\nC) 3\nANSWER: A')).toEqual([`4: Option C isn't the next one here. Options run from A, in order. ${LEFT}`])
    expect(says('Hello\nWHY: x')).toEqual(["1: This line isn't part of a question, so it was left out.", "2: There's no question above this WHY, so it was left out."])
    expect(says('SOURCE: S\nQ: Write.\nTYPE: long\nPOINTS: x')).toEqual([`2: TYPE is short or essay. ${LEFT}`])
  })

  it("reads an AI's answer in a code fence, with bold keys and words around it, with no problems", () => {
    const fence = '`'.repeat(3)
    const r = readQuestions([
      'Here you are! Q: not this one.', `${fence}text`, '**QUESTIONS START**', '**SOURCE:** Written by an AI, Mon 28 Dec 2026', '**CHECKED**: no', '',
      '**Q: What is fog?**', '**A)** A **low** cloud', '**B**) Smoke', '**C) Rain**', '**ANSWER:** A', '**WHY**: It is a cloud at the ground.', '**SUBJECT: Fog**',
      'QUESTIONS END', fence, 'Shall I write more?',
    ].join('\n'))
    expect(r.problems).toEqual([])
    expect(r.questions).toEqual([{
      line: 7, text: 'What is fog?', options: ['A **low** cloud', 'Smoke', 'Rain'], answer: 0, why: 'It is a cloud at the ground.', subject: 'Fog',
      source: 'Written by an AI, Mon 28 Dec 2026', checked: false, sample: false, passage: undefined,
    }])
    expect(says('Hi\nQUESTIONS START\nSOURCE: S\nQ: One?\nA) x\nB) y\nQUESTIONS END\nBye')).toEqual([`4: This question has no ANSWER. ${LEFT}`])
  })
})

describe('the samples', () => {
  it('are 20 questions, 16 with options and 4 to write, 9 of them on one passage', () => {
    const r = readQuestions(SAMPLES)
    expect(r.problems).toEqual([])
    expect([r.questions.length, r.questions.filter((q) => !q.write).length, r.questions.filter((q) => q.write).length]).toEqual([20, 16, 4])
    expect(r.questions.filter((q) => q.passage === 0).length).toBe(9)
    expect(r.questions.every((q) => q.sample && !q.checked)).toBe(true)
  })

  it('10 fit Part A of NLSAT-LLB 2027 and all 16 fit CUET PG 2027, alone or together', () => {
    const fit = (list: (typeof cuet)[], pack: typeof cuet, id: string) => {
      const { world, objectives } = withExams(...list)
      const w = load(world)
      return poolFor(w, subjectsFor(w, objective(w, objectives[pack.id].id), part(pack, id))).length
    }
    expect([fit([nlsat], nlsat, 'A'), fit([cuet], cuet, 'paper')]).toEqual([10, 16])
    expect([fit([cuet, nlsat], nlsat, 'A'), fit([cuet, nlsat], cuet, 'paper')]).toEqual([10, 16])
  })

  it('are skipped and counted when they are already here, and always say Sample', () => {
    const w = load(withExams(nlsat).world)
    const f = freshOf(w, readQuestions(SAMPLES))
    expect([f.questions.length, f.already]).toEqual([0, 20])
    const stock = stockOf(w)
    expect([...new Set(stock.items.map((i) => labelOf(stock, i)))]).toEqual(['Sample'])
  })

  it('a subject that is not on the map is named, and the question finds it once it is there', () => {
    const { world } = withExams(nlsat)
    expect(freshOf(world, readQuestions(SAMPLES)).notOnMap).toEqual(['Directive Principles', 'Latin legal terms', 'Arithmetic', 'General mental ability', 'Environment'])
    const alone = load(world)
    const unplaced = (w: typeof world) => stockOf(w).items.filter((i) => !stockOf(w).subjectOf(i)).length
    expect(unplaced(alone)).toBe(5)
    expect(unplaced({ ...alone, records: { ...alone.records, ...withExams(cuet).world.records } })).toBe(0)
  })
})
