import { describe, expect, it } from 'vitest'
import { setNotes, tickAll, toggleDone } from '../../src/rules/actions'
import { addFromText, changePaper, newObjective, startSubject } from '../../src/rules/apply'
import { backUpToday } from '../../src/rules/backup'
import { leavesOf, paperOnly, underOf } from '../../src/rules/graph'
import { indexOf } from '../../src/rules/index'
import { countsFor, recallLine, theoryLine, tickable, viewOf } from '../../src/rules/progress'
import { serveLine } from '../../src/rules/serve'
import { addQuestions } from '../../src/rules/practice/add'
import { endSet, startSet } from '../../src/rules/practice/act'
import { readQuestions } from '../../src/rules/practice/read'
import { stockOf } from '../../src/rules/practice/stock'
import { emptyWorld, type World } from '../../src/rules/types'
import { madeUp } from '../helpers/practice'
import { cuet, lighthouse, mark, MON, newId, nlsat, objective, packs, sid, withExams } from '../helpers/world'

const leaves = (world: World, id: string) => leavesOf(indexOf(world), id, paperOnly(objective(world, id)))

describe('counts', () => {
  it('counts the smallest subjects in each paper', () => {
    const { world, objectives } = withExams(cuet, nlsat)
    const a = leaves(world, objectives[nlsat.id].id)
    const b = leaves(world, objectives[cuet.id].id)
    expect(a.length).toBe(32)
    expect(b.length).toBe(41)
    expect(a.filter((x) => b.includes(x)).length).toBe(23)
    expect(new Set([...a, ...b]).size).toBe(50)
    const l = withExams(lighthouse)
    expect(leaves(l.world, l.objectives[lighthouse.id].id).length).toBe(5)
  })

  it('Fundamental Rights serves each exam its own way, and counts once', () => {
    let { world, objectives } = withExams(cuet, nlsat)
    const fr = sid(world, 'Fundamental Rights')
    const c = () => objective(world, objectives[cuet.id].id)
    const n = () => objective(world, objectives[nlsat.id].id)
    expect(serveLine(world, fr, c())).toBe('Part of Constitution of India, for CUET PG 2027.')
    expect(serveLine(world, fr, n())).toBe('Part of General awareness, for NLSAT-LLB 2027.')
    world = mark(world, fr, MON)
    expect(recallLine(countsFor(world, packs, c()))).toBe('1 of 41 tried')
    expect(recallLine(countsFor(world, packs, n()))).toBe('1 of 32 tried')
    world = addFromText(world, newId, 'Right to equality\nRight to freedom\nRight to constitutional remedies', fr)
    expect(recallLine(countsFor(world, packs, c()))).toBe('1 of 41 tried, and 0 of 3 you added')
  })

  it("an exam follows only its own paper's connections", () => {
    const { world, objectives } = withExams(cuet, nlsat)
    const ix = indexOf(world)
    const formal = sid(world, 'Formal, shorter writing')
    const c = objective(world, objectives[cuet.id].id)
    expect(underOf(ix, c.id, viewOf(world, packs, c).follow)).not.toContain(formal)
    expect(underOf(ix, objectives[nlsat.id].id, viewOf(world, packs, objective(world, objectives[nlsat.id].id)).follow)).toContain(formal)
  })

  it('changing the paper counts its subjects, and changing back keeps every mark', () => {
    let { world, objectives } = withExams(cuet, nlsat)
    const id = objectives[cuet.id].id
    world = mark(world, sid(world, 'Fundamental Rights'), MON)
    world = mark(world, sid(world, 'Algebra'), MON)
    world = changePaper(world, newId, id, cuet, 'COQP11')
    expect(recallLine(countsFor(world, packs, objective(world, id)))).toBe('0 of 18 tried')
    world = changePaper(world, newId, id, cuet, 'COQP23')
    expect(recallLine(countsFor(world, packs, objective(world, id)))).toBe('2 of 41 tried')
    expect(indexOf(world).all('mark').length).toBe(2)
  })
})

describe('theory', () => {
  it('follows the steps in the task, with both exams open', () => {
    let { world, objectives } = withExams(cuet, nlsat)
    const c = () => objective(world, objectives[cuet.id].id)
    const n = () => objective(world, objectives[nlsat.id].id)
    const lines = () => [theoryLine(countsFor(world, packs, c())), theoryLine(countsFor(world, packs, n()))]
    expect(lines()).toEqual(['Theory: 0 of 41 done', 'Theory: 0 of 32 done'])
    expect(recallLine(countsFor(world, packs, c()))).toBe('0 of 41 tried')
    const fr = sid(world, 'Fundamental Rights')
    world = toggleDone(world, newId, fr, MON)
    expect(lines()).toEqual(['Theory: 1 of 41 done', 'Theory: 1 of 32 done'])
    expect(recallLine(countsFor(world, packs, c()))).toBe('0 of 41 tried')
    const v = () => viewOf(world, packs, c())
    const constitution = sid(world, 'Constitution of India')
    expect(tickable(v(), constitution).length).toBe(2)
    world = tickAll(world, newId, tickable(v(), constitution), MON)
    expect(lines()).toEqual(['Theory: 3 of 41 done', 'Theory: 1 of 32 done'])
    const legal = sid(world, 'News: legal')
    world = setNotes(world, newId, legal, 'A note', MON)
    expect(lines()[0]).toBe('Theory: 3 of 41 done, 1 being read')
    expect(v().canBeDone(legal)).toBe(false)
    expect(tickable(v(), sid(world, 'Current affairs'))).toEqual([])
    expect(tickable(v(), sid(world, 'General studies and aptitude')).length).toBe(23)
    world = addFromText(world, newId, 'Right to equality\nRight to freedom\nRight to constitutional remedies', fr)
    expect(lines()[0]).toBe('Theory: 3 of 41 done, 1 being read, and 0 of 3 you added')
    expect(v().theory(fr)).toBe('done')
    expect(indexOf(world).theory(fr).done).toBeTruthy()
    world = toggleDone(world, newId, fr, MON)
    expect(lines()[0]).toBe('Theory: 2 of 41 done, 1 being read, and 0 of 3 you added')
  })

  it('everything ticked that can be, and a note on each news subject', () => {
    let { world, objectives } = withExams(cuet, nlsat)
    for (const o of Object.values(objectives)) world = tickAll(world, newId, tickable(viewOf(world, packs, objective(world, o.id)), o.id), MON)
    for (const s of indexOf(world).all('name').filter((x) => x.text.startsWith('News: '))) world = setNotes(world, newId, s.subject, 'Notes', MON)
    expect(theoryLine(countsFor(world, packs, objective(world, objectives[cuet.id].id)))).toBe('Theory: 31 of 41 done, 10 being read')
    expect(theoryLine(countsFor(world, packs, objective(world, objectives[nlsat.id].id)))).toBe('Theory: 22 of 32 done, 10 being read')
  })

  it('a tick taken back leaves Not started, or Reading on a subject with notes', () => {
    let { world, objectives } = withExams(cuet)
    const v = () => viewOf(world, packs, objective(world, objectives[cuet.id].id))
    const a = sid(world, 'Algebra')
    const g = sid(world, 'Geometry')
    world = setNotes(world, newId, g, 'Angles', MON)
    world = toggleDone(toggleDone(world, newId, a, MON), newId, a, MON)
    world = toggleDone(toggleDone(world, newId, g, MON), newId, g, MON)
    expect(v().theory(a)).toBe('none')
    expect(v().theory(g)).toBe('reading')
  })

  it('theory alone, with no marks, brings up "Back up today." after seven days', () => {
    let { world } = withExams(cuet)
    world = toggleDone(world, newId, sid(world, 'Algebra'), MON)
    expect(backUpToday(world, '2027-01-03')).toBe(false)
    expect(backUpToday(world, '2027-01-04')).toBe(true)
  })

  it('practice alone brings it up too: questions added, or a set finished, even one started before the last backup', () => {
    const { world, objectives } = withExams(cuet)
    const id = objectives[cuet.id].id
    const now = (day: string) => ({ iso: `${day}T10:00:00.000Z`, day })
    // The store gives each record its times.
    const kept = (w: World, day: string): World => ({ ...w, records: Object.fromEntries(Object.entries(w.records).map(([k, r]) => [k, { ...r, created: r.created ?? now(day).iso }])) })
    const added = kept(addQuestions(world, newId, readQuestions(madeUp(3, 'Algebra'))), MON)
    expect([backUpToday(world, '2027-01-04'), backUpToday(added, '2027-01-03'), backUpToday(added, '2027-01-04')]).toEqual([false, false, true])
    const s = startSet(added, newId, { objective: id, way: 'slowly', items: stockOf(added).items.map((i) => i.id), now: now(MON) })
    const backedUp = (w: World): World => ({ ...w, settings: { ...w.settings, lastBackup: { ...now('2026-12-29'), at: now('2026-12-29').iso, n: w.settings.nextN - 1 } } })
    const saved = backedUp(kept(s.world, MON))
    expect(backUpToday(saved, '2027-02-01')).toBe(false)
    const done = endSet(saved, newId, s.set, now('2026-12-30'))
    expect([backUpToday(done, '2027-01-05'), backUpToday(done, '2027-01-06')]).toEqual([false, true])
    expect(backUpToday({ ...done, settings: { ...done.settings, lastBackup: { ...now('2026-12-31'), at: now('2026-12-31').iso, n: done.settings.nextN - 1 } } }, '2027-02-01')).toBe(false)
  })

  it('Cash book Done under Accounts', () => {
    let { world, objective: o } = newObjective(emptyWorld(), newId, { words: "run a school's accounts myself", kind: 'do' })
    const s = startSubject(world, newId, o, 'Accounts')
    world = addFromText(s.world, newId, 'Cash book\nBank statement', s.subject)
    world = toggleDone(world, newId, sid(world, 'Cash book'), MON)
    expect(theoryLine(countsFor(world, packs, objective(world, o)))).toBe('Theory: 1 of 3 done so far, 1 being read')
  })
})
