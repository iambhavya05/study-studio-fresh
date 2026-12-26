import { describe, expect, it } from 'vitest'
import { addDays } from '../../src/rules/days'
import { indexOf } from '../../src/rules/index'
import { offer } from '../../src/rules/today'
import type { Pack, World } from '../../src/rules/types'
import { ctxFor, cuet, lighthouse, mark, MON, nameOf, nlsat, objective, withExams } from '../helpers/world'
import { leavesOf, underOf, followAll } from '../../src/rules/graph'

function firstFive(...list: Pack[]): { names: string[]; reasons: string[] } {
  let { world } = withExams(...list)
  const names: string[] = []
  const reasons: string[] = []
  for (let i = 0; i < 5; i++) {
    const o = offer(world, ctxFor(MON))
    if (o.rule === 6) throw new Error('Nothing offered')
    names.push(nameOf(world, o.subject))
    reasons.push(o.reason)
    world = mark(world, o.subject, MON)
  }
  return { names, reasons }
}

describe('what Today offers', () => {
  it('NLSAT-LLB 2027 alone', () => {
    const r = firstFive(nlsat)
    expect(r.names).toEqual(['Skimming a passage', 'News: national', 'Main point', 'Applying a rule to facts', 'Taking a stance'])
    expect(r.reasons[0]).toBe('New. Part of Reading and comprehension: 0 of 5 tried.')
  })

  it('CUET PG 2027 alone', () => {
    expect(firstFive(cuet).names).toEqual(['News: national', 'Applying a rule to facts', 'Indian history', 'General mental ability', 'Numerical ability'])
  })

  it('both exams', () => {
    const r = firstFive(cuet, nlsat)
    expect(r.names).toEqual(['News: national', 'Skimming a passage', 'Main point', 'Applying a rule to facts', 'Taking a stance'])
    expect(r.reasons[0]).toBe('New. It counts for CUET PG 2027 and NLSAT-LLB 2027.')
  })

  it('the made-up exam', () => {
    const r = firstFive(lighthouse)
    expect(r.names).toEqual(['Wicks', 'Fog', 'Statistics', 'Lenses', 'Tides'])
    expect(r.reasons[0]).toBe('New. Needed before Lenses.')
  })

  it('both exams, two new subjects a day: all 50 have a first mark by the end of 21 Jan', () => {
    let { world, objectives } = withExams(cuet, nlsat)
    const ix = indexOf(world)
    const all = new Set(Object.values(objectives).flatMap((o) => leavesOf(ix, o.id, followAll)))
    expect(all.size).toBe(50)
    for (let day = MON; day <= '2027-01-21'; day = addDays(day, 1)) {
      for (let guard = 0; guard < 100; guard++) {
        const o = offer(world, ctxFor(day))
        if (o.rule === 6) break
        world = mark(world, o.subject, day)
        if (o.rule === 5) break
      }
    }
    const marked = [...all].filter((s) => indexOf(world).marks(s).length > 0)
    expect(marked.length).toBe(50)
  })

  it('when every subject of CUET PG 2027 is marked, the next new one comes from NLSAT-LLB 2027', () => {
    let { world, objectives } = withExams(cuet, nlsat)
    const c = objective(world, objectives[cuet.id].id)
    for (const s of underOf(indexOf(world), c.id, (x) => x.by === 'person' || x.by === `${c.pack}/${c.paper}`)) world = mark(world, s, MON)
    const o = offer(world, ctxFor(MON))
    if (o.rule === 6) throw new Error('Nothing offered')
    expect(nameOf(world, o.subject)).toBe('Taking a stance')
    expect(o.reason).toBe('New. Part of Essay: 0 of 6 tried.')
    expect(o.extra).toBe(true)
  })

  it('offers what is due, with its reason, and nothing new on an empty map', () => {
    let { world } = withExams(lighthouse)
    const first = offer(world, ctxFor(MON))
    if (first.rule === 6) throw new Error('Nothing offered')
    world = mark(world, first.subject, MON, 'partly')
    const back = offer(world, ctxFor('2026-12-29'))
    expect(back).toMatchObject({ rule: 2, subject: first.subject, reason: 'Back today. Last time you said Partly.' })
    const late = offer(world, ctxFor('2027-01-03'))
    expect(late).toMatchObject({ rule: 2, reason: 'Due on Tue 29 Dec. Last time you said Partly.' })
    expect(offer({ records: {}, settings: { nextN: 1 } } as World, ctxFor(MON))).toEqual({ rule: 6 })
  })
})
