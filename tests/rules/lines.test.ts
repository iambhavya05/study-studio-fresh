import { describe, expect, it } from 'vitest'
import { chooseFront, editObjective, markSession, openSession, putOff, updateSession } from '../../src/rules/actions'
import { addFromText, newObjective, startSubject } from '../../src/rules/apply'
import { indexOf } from '../../src/rules/index'
import { openOrder } from '../../src/rules/objectives'
import { aiText, questionFor, serveLine } from '../../src/rules/serve'
import { offer } from '../../src/rules/today'
import { emptyWorld, type SessionRec, type World } from '../../src/rules/types'
import { ctxFor, cuet, lighthouse, mark, MON, nameOf, newId, nlsat, objective, sid, withExams } from '../helpers/world'

const TUE = '2026-12-29'
const books = (text: string): { world: World; o: string } => {
  const o = newObjective(emptyWorld(), newId, { words: 'keep the books', kind: 'do' })
  return { world: addFromText(o.world, newId, text, o.objective), o: o.objective }
}
const line = (b: { world: World; o: string }, name: string) => serveLine(b.world, sid(b.world, name), objective(b.world, b.o))
const offered = (w: World, day: string) => {
  const o = offer(w, ctxFor(day))
  return o.rule === 6 ? 'nothing' : `${o.rule} ${nameOf(w, o.subject)}`
}

describe('how a subject serves an objective', () => {
  it('goes up the shortest way, by part of and needed before', () => {
    expect(line(books('Cash book'), 'Cash book')).toBe('Part of \u201ckeep the books\u201d.')
    const b = books('Cash book\n  NEEDED BEFORE THIS: Sums\nTools\n  Box\n    Sums')
    expect(line(b, 'Sums')).toBe('Needed before Cash book, for \u201ckeep the books\u201d.')
    expect(line(b, 'Box')).toBe('Part of Tools, for \u201ckeep the books\u201d.')
  })

  it('takes the way added first when two are equal', () => {
    expect(line(books('Tax\n  Sums\nWages\n  Sums'), 'Sums')).toBe('Part of Tax, for \u201ckeep the books\u201d.')
  })

  it('is a side trip when there is no way up', () => {
    const b = books('Cash book')
    const shelf = newObjective(b.world, newId, { words: 'other', kind: 'do' })
    const world = addFromText(shelf.world, newId, 'Chess\n  RELATED TO: Cash book\nGo', shelf.objective)
    expect(line({ world, o: b.o }, 'Chess')).toBe('Side trip from Cash book.')
    expect(line({ world, o: b.o }, 'Go')).toBe('Side trip.')
  })
})

describe('open objectives', () => {
  it('stand in order: the one chosen today, then by day, then the rest, newest first', () => {
    let { world, objectives } = withExams(nlsat, cuet)
    const plain = newObjective(world, newId, { words: 'plain', kind: 'do' })
    const past = newObjective(plain.world, newId, { words: 'past', kind: 'do', day: '2026-12-01' })
    world = past.world
    const order = (day: string) => openOrder(world, day).map((o) => o.words)
    expect(order(MON)).toEqual(['CUET PG 2027', 'NLSAT-LLB 2027', 'past', 'plain'])
    world = chooseFront(world, plain.objective, MON)
    expect(order(MON)).toEqual(['plain', 'CUET PG 2027', 'NLSAT-LLB 2027', 'past'])
    expect(order(TUE)).toEqual(['CUET PG 2027', 'NLSAT-LLB 2027', 'past', 'plain'])
    world = editObjective(world, newId, objectives[cuet.id].id, { closed: true })
    expect(order(TUE)[0]).toBe('NLSAT-LLB 2027')
  })

  it('a closed one stops its subjects being offered, and a side trip still comes back', () => {
    let { world, objectives } = withExams(lighthouse)
    const id = objectives[lighthouse.id].id
    world = mark(world, sid(world, 'Fog'), MON)
    expect(offered(world, TUE)).toBe('2 Fog')
    const closed = editObjective(world, newId, id, { closed: true })
    expect(offered(closed, TUE)).toBe('nothing')
    expect(offered(editObjective(closed, newId, id, { closed: false }), TUE)).toBe('2 Fog')
    const cut = Object.fromEntries(Object.entries(world.records).filter(([, r]) => !(r.t === 'connection' && r.from === sid(world, 'Fog'))))
    expect(offered({ ...world, records: cut }, TUE)).toBe('2 Fog')
  })
})

describe('what Today offers, in turn', () => {
  it('three that are due, then a new one, then the others that are due, then an extra', () => {
    let world = books('One\nTwo\nThree\nFour\nFive\nSix').world
    for (const name of ['One', 'Two', 'Three', 'Four']) world = mark(world, sid(world, name), MON)
    const seen: string[] = []
    for (let i = 0; i < 6; i++) {
      const o = offer(world, ctxFor(TUE))
      if (o.rule === 6) break
      seen.push(`${o.rule} ${nameOf(world, o.subject)}${o.extra ? ' extra' : ''}`)
      world = mark(world, o.subject, TUE)
    }
    expect(seen).toEqual(['2 One', '2 Two', '2 Three', '3 Five', '4 Four', '5 Six extra'])
  })

  it('the earliest day first, then the one added first', () => {
    let world = books('One\nTwo\nThree').world
    world = mark(world, sid(world, 'Three'), '2026-12-27')
    for (const name of ['Two', 'One']) world = mark(world, sid(world, name), MON)
    expect(offered(world, TUE)).toBe('2 Three')
    expect(offered(mark(world, sid(world, 'Three'), TUE), TUE)).toBe('2 One')
  })

  it('the session left open most recently, even if it was opened first', () => {
    let world = books('One\nTwo').world
    const at: Record<string, string> = {}
    for (const name of ['One', 'Two']) {
      const s = openSession(world, newId, ctxFor(MON), sid(world, name))
      world = s.world
      at[name] = s.session
    }
    expect(offered(world, MON)).toBe('1 Two')
    const visit = (name: string, changed: string) => { world = { ...world, records: { ...world.records, [at[name]]: { ...(world.records[at[name]] as SessionRec), changed } } } }
    visit('Two', '2026-12-28T05:00:00.000Z')
    visit('One', '2026-12-28T06:00:00.000Z')
    expect(offered(world, MON)).toBe('1 One')
  })

  it('"Offer another" puts an open session off until tomorrow', () => {
    const b = books('One\nTwo')
    const one = sid(b.world, 'One')
    const world = putOff(openSession(b.world, newId, ctxFor(MON), one).world, newId, one, MON)
    expect(offered(world, MON)).toBe('3 Two')
    expect(offered(world, TUE)).toBe('1 One')
  })

  it('the extra comes from the next open objective that still has a new subject', () => {
    const { world: first } = books('One\nTwo')
    const other = newObjective(first, newId, { words: 'grow beans', kind: 'do', day: '2027-03-01' })
    const world = addFromText(other.world, newId, 'Soil\nWater', other.objective)
    const marked = mark(world, sid(world, 'Soil'), MON)
    expect(offered(marked, MON)).toBe('5 One')
  })
})

describe('a session keeps its own objective and words', () => {
  it('the text for an AI uses the objective that gave the session its question', () => {
    let { world } = withExams(cuet, nlsat)
    const fr = sid(world, 'Fundamental Rights')
    const s = openSession(world, newId, ctxFor(MON), fr)
    world = chooseFront(s.world, indexOf(world).all('objective').find((o) => o.pack === nlsat.id)?.id ?? '', MON)
    const own = objective(world, (world.records[s.session] as SessionRec).objective ?? '')
    expect(questionFor(world, ctxFor(MON), fr).objective?.words).toBe('NLSAT-LLB 2027')
    expect(aiText(world, ctxFor(MON), fr, own).startsWith("I'm learning Fundamental Rights. Part of Constitution of India, for CUET PG 2027. Why I'm learning: CUET PG 2027.")).toBe(true)
  })

  it('a mark still has its question and what was written in Try after the subject has come back', () => {
    const w0 = newObjective(emptyWorld(), newId, { words: 'curious about bees', kind: 'explore' })
    const s = startSubject(w0.world, newId, w0.objective, 'Bees')
    let world = s.world
    for (const [day, written, nextQuestion] of [[MON, 'How do they steer?', ''], [TUE, 'By the sun.', 'Do they sleep?']] as const) {
      const o = openSession(world, newId, ctxFor(day), s.subject)
      world = markSession(updateSession(o.world, newId, o.session, { written, nextQuestion }), newId, ctxFor(day), o.session, 'yes')
    }
    expect(indexOf(world).marks(s.subject).map((m) => [m.question, m.written, m.uses])).toEqual([
      ['Write one question you now have about Bees.', 'How do they steer?', 'OWN QUESTION'],
      ['Last time you asked: How do they steer? What can you say about it now?', 'By the sun.', 'OWN QUESTION'],
    ])
  })
})
