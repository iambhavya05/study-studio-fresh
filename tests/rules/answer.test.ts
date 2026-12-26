import { readFileSync } from 'node:fs'
import { join as at } from 'node:path'
import { describe, expect, it } from 'vitest'
import { setNotes, toggleDone } from '../../src/rules/actions'
import { addFromText, addSuggested, newObjective, startSubject } from '../../src/rules/apply'
import { chosen, firstTicks, readAnswer, tidyLine, type Answer } from '../../src/rules/answer'
import { breakdownText, wayDown } from '../../src/rules/breakdown'
import { accept, suggestions } from '../../src/rules/connect'
import { indexOf } from '../../src/rules/index'
import { countsFor } from '../../src/rules/progress'
import { offer } from '../../src/rules/today'
import { emptyWorld, type World } from '../../src/rules/types'
import { ctxFor, cuet, mark, MON, nameOf, newId, objective, packs, sid, withExams } from '../helpers/world'

const file = (name: string) => readFileSync(at(process.cwd(), name), 'utf8')
const ANSWER = file('tests/ai-answer.txt')
const FORM = file('src/data/breakdown.txt').trimEnd()

function accounts(): { world: World; objective: string; subject: string } {
  const o = newObjective(emptyWorld(), newId, { words: "run a school's accounts myself", kind: 'do' })
  const s = startSubject(o.world, newId, o.objective, 'Accounts')
  return { world: s.world, objective: o.objective, subject: s.subject }
}
const ticked = (a: Answer, ticks = firstTicks(a.rows)) => a.rows.filter((r) => ticks.has(r.key)).map((r) => r.name)
const nine = (key: string) => `MAP START\n${Array.from({ length: 9 }, (_, i) => `SUBJECT: Thing ${i + 1}\nPART OF: ${key}\nWHY: x`).join('\n')}\nMAP END`

describe('the question for any AI', () => {
  it('matches the saved copy word for word, and holds no notes, answers or marks', () => {
    const { world, subject } = accounts()
    const w = mark(setNotes(world, newId, subject, 'My secret note', MON), subject, MON)
    const text = breakdownText(FORM, w, ctxFor(MON), subject)
    expect(`${text}\n`).toBe(file('tests/ai-question.txt'))
    expect(text).not.toContain('secret')
  })

  it('says where the person is, what is there already, and an exam\'s own facts', () => {
    const a = accounts()
    const w = addFromText(a.world, newId, 'Cash book\n  Receipts\nLedger', a.subject)
    expect(wayDown(w, sid(w, 'Receipts'), objective(w, a.objective))).toEqual(['Accounts', 'Cash book', 'Receipts'])
    expect(breakdownText(FORM, w, ctxFor(MON), a.subject)).toContain('Already on my map inside it: Cash book, Ledger')
    const top = breakdownText(FORM, w, ctxFor(MON), a.objective)
    expect(top).toContain("PART OF: run a school's accounts myself")
    const { world, objectives } = withExams(cuet)
    const text = breakdownText(FORM, world, ctxFor(MON), sid(world, 'Fundamental Rights'))
    expect(text).toContain("Why I'm learning: CUET PG 2027")
    expect(text).toContain('By when: Tue 2 Mar 2027')
    expect(text).toContain("How I'll know I've got there: 90 minutes, ")
    expect(text).toContain('> Constitution of India > Fundamental Rights')
    expect(text).not.toContain('TRY:')
    expect(breakdownText(FORM, world, ctxFor(MON), objectives[cuet.id].id)).toContain('Break "CUET PG 2027" into')
  })
})

describe('the answer', () => {
  it('reads the test answer as the task says', () => {
    const { world, subject } = accounts()
    const a = readAnswer(world, ANSWER, subject)
    expect(ticked(a)).toEqual(['Cash book', 'Receipts and vouchers', 'Bank reconciliation', 'Trial balance'])
    expect(a.rows.filter((r) => r.is === 'mentioned').map((r) => r.name)).toEqual(['Bank charges', 'Ledger'])
    expect(a.rows.map((r) => r.under)).toEqual([[], [], [], [], [], []])
    expect(a.rows[0].why).toBe('Every rupee in or out is written here first.')
    expect(a.problems).toEqual([
      { line: 24, text: '"Final accounts" isn\'t on your map, so Trial balance goes under Accounts.' },
      { line: 25, text: '"LEVEL" wasn\'t understood, so it was left out.' },
    ])
    expect(a.notes).toEqual([])
    const c = chosen(a, firstTicks(a.rows), subject, false)
    expect(c.left).toEqual(["Bank reconciliation is related to Bank charges, which isn't on your map yet.", "Trial balance needs Ledger, which isn't on your map yet."])
    const w = addSuggested(world, newId, c, subject)
    expect(suggestions(w).map((s) => nameOf(w, s))).toEqual(ticked(a))
    expect(indexOf(w).find('Bank matching')).toBe(sid(w, 'Bank reconciliation'))
    expect(indexOf(w).everyTo(subject).map((x) => nameOf(w, x.from))).toEqual(ticked(a))
  })

  it('counts in nothing and is not offered until it is accepted. Then Today offers Cash book', () => {
    const { world, subject, objective: o } = accounts()
    const done = mark(world, subject, '2026-12-20')
    const a = readAnswer(done, ANSWER, subject)
    const w = addSuggested(done, newId, chosen(a, firstTicks(a.rows), subject, false), subject)
    expect(countsFor(w, packs, objective(w, o))).toEqual(countsFor(done, packs, objective(done, o)))
    const said = (x: World) => { const f = offer(x, ctxFor(MON)); return f.rule === 6 ? 'nothing' : nameOf(x, f.subject) }
    for (const s of suggestions(w)) expect(offer(toggleDone(w, newId, s, MON), ctxFor(MON))).not.toMatchObject({ subject: s })
    expect(said(w)).toBe(said(done))
    const all = accept(w, newId, suggestions(w))
    expect(countsFor(all, packs, objective(all, o)).all).toBe(5)
    const fresh = mark(world, subject, MON)
    const b = readAnswer(fresh, ANSWER, subject)
    const added = addSuggested(fresh, newId, chosen(b, firstTicks(b.rows), subject, false), subject)
    expect(said(added)).toBe('nothing')
    expect(said(accept(added, newId, suggestions(added)))).toBe('Cash book')
  })

  it('ticks seven of nine, and reads an answer with no MAP START, with a note', () => {
    const { world, subject } = accounts()
    const a = readAnswer(world, nine('Accounts'), subject)
    expect([a.rows.length, ticked(a).length]).toEqual([9, 7])
    const b = readAnswer(world, 'SUBJECT: Ledger\nPART OF: Accounts\nWHY: y', subject)
    expect([b.rows.map((r) => r.name), b.notes]).toEqual([['Ledger'], ["There's no MAP START in this answer, so all of it was read."]])
    const c = readAnswer(world, '1. **Ledger**\n   - Sales ledger\n2. Payroll', subject)
    expect(c.rows.map((r) => [r.name, r.under])).toEqual([['Ledger', []], ['Sales ledger', ['Ledger']], ['Payroll', []]])
  })

  it('attaches a subject with no PART OF to the one being broken down, and says so', () => {
    const { world, subject, objective: o } = accounts()
    expect(readAnswer(world, 'MAP START\nSUBJECT: Ledger\nWHY: y\nMAP END', subject).notes).toEqual(['Ledger has no PART OF, so it goes under Accounts.'])
    const top = readAnswer(world, "MAP START\nSUBJECT: Payroll\nPART OF: run a school's accounts myself\nMAP END", o)
    expect([top.notes, top.problems]).toEqual([[], []])
    const w = addSuggested(world, newId, chosen(top, firstTicks(top.rows), o, true), o)
    expect(indexOf(w).everyFrom(sid(w, 'Payroll')).map((c) => c.to)).toEqual([o])
  })

  it('never makes a second copy, and only connects one that is on the map', () => {
    const { world, subject } = accounts()
    const w = addFromText(world, newId, 'Ledger\n  WHY: My own reason', subject)
    const a = readAnswer(w, 'MAP START\nSUBJECT: Cash book\nPART OF: Accounts\nSUBJECT: ledger\nPART OF: Cash book\nWHY: Its reason\nASK: Its question\nMAP END', subject)
    expect(a.rows.map((r) => [r.name, r.is, r.under])).toEqual([['Cash book', 'new', []], ['Ledger', 'existing', ['Cash book']]])
    const next = addSuggested(w, newId, chosen(a, firstTicks(a.rows), subject, false), subject)
    expect(indexOf(next).all('subject').length).toBe(3)
    expect(indexOf(next).details(sid(next, 'Ledger')).map((d) => d.text)).toEqual(['My own reason'])
    expect(suggestions(next).length).toBe(1)
  })

  it('a name that is mentioned and ticked is added with its connection, and a join is offered', () => {
    const { world, subject } = accounts()
    const a = readAnswer(world, ANSWER, subject)
    const w = addSuggested(world, newId, chosen(a, new Set(a.rows.map((r) => r.key)), subject, false), subject)
    expect(indexOf(w).everyFrom(sid(w, 'Ledger')).map((c) => [c.type, nameOf(w, c.to)])).toEqual([['before', 'Trial balance']])
    const m = addFromText(world, newId, 'Ledger', subject)
    expect(readAnswer(m, 'MAP START\nSUBJECT: Books of account\nPART OF: Accounts\nSAME AS: Ledger\nMAP END', subject).joins).toEqual([{ name: 'Books of account', other: 'Ledger', line: 4 }])
  })

  it('takes bullets, numbering, bold, headings, quote marks and fences off a line', () => {
    for (const line of ['- **SUBJECT:** Tax', '3. SUBJECT: Tax', '> SUBJECT: Tax', '## SUBJECT: Tax', '\u2022 *SUBJECT:* Tax', '"SUBJECT: Tax', '`SUBJECT:` Tax']) expect(tidyLine(line)).toBe('SUBJECT: Tax')
    expect([tidyLine('```text'), tidyLine('  - Tax'), tidyLine('1857 revolt'), tidyLine('C++')]).toEqual(['', '  Tax', '1857 revolt', 'C++'])
  })
})
