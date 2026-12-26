import { describe, expect, it } from 'vitest'
import { addFromText, newObjective, startSubject } from '../../src/rules/apply'
import { indexOf } from '../../src/rules/index'
import { offer } from '../../src/rules/today'
import { emptyWorld, type World } from '../../src/rules/types'
import { ctxFor, MON, nameOf, newId, sid } from '../helpers/world'

function accounts(): { world: World; objective: string; subject: string } {
  const o = newObjective(emptyWorld(), newId, { words: "run a school's accounts myself", kind: 'do' })
  const s = startSubject(o.world, newId, o.objective, 'Accounts')
  return { world: s.world, objective: o.objective, subject: s.subject }
}

function ends(world: World): [string, string, string][] {
  return indexOf(world).all('connection').map((c) => [c.type, c.from, c.to])
}

describe('fixes', () => {
  it('a connection to a subject on the map but not in the text keeps both ends', () => {
    const a = accounts()
    for (const key of ['NEEDED BEFORE THIS', 'PART OF', 'RELATED TO']) {
      const w = addFromText(a.world, newId, `Odd\n  ${key}: Accounts`, a.subject)
      for (const [, from, to] of ends(w)) {
        expect(from).toBeTruthy()
        expect(to).toBeTruthy()
        expect(w.records[from] ?? w.records[to]).toBeTruthy()
        expect(Boolean(w.records[from]) && Boolean(w.records[to])).toBe(true)
      }
    }
    const w = addFromText(a.world, newId, 'Odd\n  NEEDED BEFORE THIS: Accounts', a.subject)
    const odd = sid(w, 'Odd')
    expect(ends(w)).toContainEqual(['before', a.subject, odd])
    const r = addFromText(a.world, newId, 'Odd\n  RELATED TO: Accounts', a.subject)
    expect(ends(r)).toContainEqual(['related', sid(r, 'Odd'), a.subject])
  })

  it("a subject whose own parent is named as needed before it gets its ordinary reason", () => {
    const o = newObjective(emptyWorld(), newId, { words: 'understand tides', kind: 'understand' })
    const p = startSubject(o.world, newId, o.objective, 'Parent')
    const w = addFromText(p.world, newId, 'Child\n  NEEDED BEFORE THIS: Parent', p.subject)
    const got = offer(w, ctxFor(MON))
    if (got.rule === 6) throw new Error('Nothing offered')
    expect(nameOf(w, got.subject)).toBe('Child')
    expect(got.reason).toBe('New. Part of Parent: 0 of 1 tried.')
  })
})
