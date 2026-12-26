import { describe, expect, it } from 'vitest'
import { markSession, openSession } from '../../src/rules/actions'
import { addFromText, syncPacks } from '../../src/rules/apply'
import { followAll, partsOf } from '../../src/rules/graph'
import { indexOf } from '../../src/rules/index'
import { countsFor, theoryLine, tickable, viewOf } from '../../src/rules/progress'
import { tickAll, setNotes, toggleDone } from '../../src/rules/actions'
import { changePaper } from '../../src/rules/apply'
import { questionFor } from '../../src/rules/serve'
import { offer } from '../../src/rules/today'
import type { Pack, World } from '../../src/rules/types'
import { ctxFor, cuet, lighthouse, mark, MON, nameOf, newId, nlsat, objective, packs, sid, withExams } from '../helpers/world'

const edited = (pack: Pack, change: (line: string) => string[]): Pack => ({ ...pack, papers: [{ ...pack.papers[0], syllabus: pack.papers[0].syllabus.flatMap(change) }, ...pack.papers.slice(1)] })
const asks = (w: World, name: string) => indexOf(w).details(sid(w, name)).filter((d) => d.key === 'ask').map((d) => d.text)

describe('bringing a picked exam up to date with its pack file', () => {
  it('a question the pack no longer has goes with it', () => {
    const { world } = withExams(cuet)
    expect(asks(world, 'Environment').length).toBe(1)
    const next = syncPacks(world, newId, [edited(cuet, (l) => (l.includes('Draw one food chain') ? [] : [l]))])
    expect(asks(next, 'Environment')).toEqual([])
    expect(questionFor(next, ctxFor(MON), sid(next, 'Environment')).text).toBe('Explain Environment without notes.')
  })

  it('a subject the pack drops loses only its place: its question stays with it', () => {
    const { world } = withExams(cuet)
    const before = asks(world, 'Latin legal terms')
    const next = syncPacks(world, newId, [edited(cuet, (l) => (/Latin legal terms/.test(l) ? [] : [l]))])
    expect(countsFor(next, packs, indexOf(next).all('objective')[0]).all).toBe(40)
    expect(asks(next, 'Latin legal terms')).toEqual(before)
  })

  it('a pack that turns two subjects round is right at once', () => {
    const { world } = withExams(lighthouse)
    const turned: Pack = { ...lighthouse, papers: [{ ...lighthouse.papers[0], syllabus: ['Lenses', '  Lamps', '    Wicks', 'Weather', '  Fog', '  Tides', 'Statistics'] }] }
    const next = syncPacks(world, newId, [turned])
    const o = indexOf(next).all('objective')[0]
    const names = (id: string) => partsOf(indexOf(next), id, followAll).map((x) => nameOf(next, x))
    expect(names(o.id).sort()).toEqual(['Lenses', 'Statistics', 'Weather'])
    expect(names(sid(next, 'Lenses'))).toEqual(['Lamps'])
    expect(names(sid(next, 'Lamps'))).toEqual(['Wicks'])
  })

  it('changes nothing when the pack file is the same', () => {
    const { world } = withExams(cuet, nlsat)
    expect(syncPacks(world, newId, packs).records).toEqual(world.records)
  })
})

describe('news keeps coming back', () => {
  const YES: [string, string][] = [['2026-12-28', '29 Dec'], ['2026-12-29', '3 Jan'], ['2027-01-03', '17 Jan'], ['2027-01-17', '31 Jan']]

  it('on News: national itself, after each mark in turn', () => {
    let { world } = withExams(cuet, nlsat)
    const news = sid(world, 'News: national')
    for (const [day] of YES) {
      const s = openSession(world, newId, ctxFor(day), news)
      world = markSession(s.world, newId, ctxFor(day), s.session, day === MON ? 'partly' : 'yes')
    }
    expect(offer(world, ctxFor('2027-01-31'))).toMatchObject({ rule: 2, subject: news, reason: 'Back today. Last time you said Yes.' })
  })

  it('on what the person adds under it too, which can still be Done', () => {
    let { world, objectives } = withExams(cuet)
    world = addFromText(world, newId, 'Union Budget', sid(world, 'News: national'))
    const budget = sid(world, 'Union Budget')
    for (const [day] of YES) world = mark(world, budget, day)
    expect(offer(world, ctxFor('2027-01-31'))).toMatchObject({ rule: 2, subject: budget, reason: 'Back today. Last time you said Yes.' })
    const v = viewOf(world, packs, objective(world, objectives[cuet.id].id))
    expect(v.canBeDone(budget)).toBe(true)
    expect(v.canBeDone(sid(world, 'News: national'))).toBe(false)
  })
})

describe('theory counts', () => {
  it('are the same after changing the paper and back', () => {
    let { world, objectives } = withExams(cuet, nlsat)
    const id = objectives[cuet.id].id
    const line = () => theoryLine(countsFor(world, packs, objective(world, id)))
    world = toggleDone(world, newId, sid(world, 'Fundamental Rights'), MON)
    world = tickAll(world, newId, tickable(viewOf(world, packs, objective(world, id)), sid(world, 'Constitution of India')), MON)
    world = setNotes(world, newId, sid(world, 'News: legal'), 'A note', MON)
    world = addFromText(world, newId, 'Right to equality\nRight to freedom\nRight to constitutional remedies', sid(world, 'Fundamental Rights'))
    expect(line()).toBe('Theory: 3 of 41 done, 1 being read, and 0 of 3 you added')
    world = changePaper(world, newId, id, cuet, 'COQP11')
    world = changePaper(world, newId, id, cuet, 'COQP23')
    expect(line()).toBe('Theory: 3 of 41 done, 1 being read, and 0 of 3 you added')
  })
})
