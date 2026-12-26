import { describe, expect, it } from 'vitest'
import { addFromText, mapLookup } from '../../src/rules/apply'
import { indexOf } from '../../src/rules/index'
import { readMapText, type ReadResult } from '../../src/rules/maptext'
import { subjectNameFrom, wordsOf } from '../../src/rules/names'
import { cuet, newId, sid, withExams } from '../helpers/world'

const under = (r: ReadResult, parent: string | null) => r.connections.filter((c) => c.type === 'part' && c.to === parent).map((c) => c.from)
const lines = (r: ReadResult) => r.problems.map((p) => p.line)
const MORE = 'This line goes in more than one step, so it was taken as one step in.'

describe('an outline as people type it', () => {
  it('lines with the same indent stay side by side, however far in they are', () => {
    const r = readMapText('Accounts\n    Cash book\n    Bank statement\n    Ledger')
    expect(under(r, 'k:accounts')).toEqual(['k:cash book', 'k:bank statement', 'k:ledger'])
    expect(under(r, 'k:cash book')).toEqual([])
    expect(r.problems).toEqual([2, 3, 4].map((line) => ({ line, text: MORE })))
  })

  it('a line never goes inside one that is as far in or further', () => {
    const r = readMapText('Accounts\n      Cash book\n    Ledger\n  Tax')
    expect(under(r, 'k:accounts')).toEqual(['k:cash book', 'k:ledger', 'k:tax'])
    expect(lines(r)).toEqual([2, 3])
    const deep = readMapText('Accounts\n    Cash book\n      Receipts')
    expect(under(deep, 'k:cash book')).toEqual(['k:receipts'])
    expect(lines(deep)).toEqual([2])
  })

  it('a block that is indented as a whole keeps its lines side by side', () => {
    const r = readMapText('  Cash book\n  Bank statement\n    Charges')
    expect(under(r, null)).toEqual(['k:cash book', 'k:bank statement'])
    expect(under(r, 'k:bank statement')).toEqual(['k:charges'])
    expect(lines(r)).toEqual([1, 2])
  })

  it('leaves out only what is inside a line that is too long', () => {
    const r = readMapText(`Accounts\n    ${'x'.repeat(81)}\n      Inside\n    Ledger`)
    expect(r.subjects.map((s) => s.name)).toEqual(['Accounts', 'Ledger'])
    expect(under(r, 'k:accounts')).toEqual(['k:ledger'])
  })

  it('says so when a second WHY, ASK or TRY is left out, and saves the first', () => {
    const r = readMapText('Alpha\n  ASK: first\nBeta\n  Alpha\n    ASK: second\n    WHY: light')
    expect(r.problems).toEqual([{ line: 5, text: '"Alpha" already has an ASK, so this one was left out.' }])
    expect(r.subjects[0]).toMatchObject({ ask: 'first', why: 'light' })
    const { world, objectives } = withExams(cuet)
    const text = 'Algebra\n  WHY: For the shop\nEnvironment\n  ASK: My own question'
    expect(readMapText(text, { map: mapLookup(world) }).problems).toEqual([{ line: 4, text: '"Environment" already has an ASK, so this one was left out.' }])
    const once = addFromText(world, newId, text, objectives[cuet.id].id)
    const again = readMapText('Algebra\n  WHY: For the shop\n  TRY: Add up a bill', { map: mapLookup(once) })
    expect(again.problems).toEqual([])
    const twice = addFromText(once, newId, 'Algebra\n  WHY: Something else', objectives[cuet.id].id)
    expect(indexOf(twice).details(sid(twice, 'Algebra')).map((d) => d.text)).toEqual(['For the shop'])
  })

  it('names the line for every kind of key', () => {
    const one = (text: string, pack?: string[]) => readMapText(text, pack ? { pack: { sources: pack } } : {}).problems
    for (const key of ['PART OF', 'NEEDED BEFORE THIS', 'RELATED TO']) {
      expect(one(`Alpha\n  ${key}: Nowhere`)).toEqual([{ line: 2, text: '"Nowhere" isn\'t in the text or on the map, so that connection was left out.' }])
    }
    expect(one('Alpha\n\n  PARTS FROM: page')).toEqual([{ line: 3, text: "PARTS FROM is only for a pack's text, so it was left out." }])
    expect(one('Alpha\n  FROM: nope', ['page'])).toEqual([{ line: 2, text: 'This pack has no source called "nope", so it was left out.' }])
  })

  it('will not put a subject inside itself by way of the map', () => {
    const { world } = withExams(cuet)
    const target = sid(world, 'Constitution of India')
    const r = readMapText('Legal aptitude\n  Preamble', { map: mapLookup(world), target })
    expect(r.problems.map((p) => p.line)).toEqual([1])
    expect(under(r, `@${sid(world, 'Legal aptitude')}`)).toEqual(['k:preamble'])
  })
})

describe('names from the person\'s own words', () => {
  it('lose punctuation at their ends, and nothing else, in any script', () => {
    expect(subjectNameFrom('"accounts,"')).toBe('Accounts')
    expect(subjectNameFrom('C++')).toBe('C++')
    expect(subjectNameFrom('\u0939\u093f\u0902\u0926\u0940')).toBe('\u0939\u093f\u0902\u0926\u0940')
    expect(wordsOf('\u092e\u0941\u091d\u0947 \u0939\u093f\u0902\u0926\u0940 \u0938\u0940\u0916\u0928\u0940 \u0939\u0948\u0964')).toEqual([
      '\u092e\u0941\u091d\u0947', '\u0939\u093f\u0902\u0926\u0940', '\u0938\u0940\u0916\u0928\u0940', '\u0939\u0948',
    ])
    expect(wordsOf('learn "C++", (slowly) - today!')).toEqual(['learn', 'C++', 'slowly', 'today'])
  })
})
