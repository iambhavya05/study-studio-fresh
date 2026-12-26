import { describe, expect, it } from 'vitest'
import { readPaper } from '../../src/rules/apply'
import { readMapText } from '../../src/rules/maptext'
import { emptyWorld } from '../../src/rules/types'
import { cuet, lighthouse, nlsat } from '../helpers/world'

const problems = (text: string, pack?: string[]) =>
  readMapText(text, pack ? { pack: { sources: pack } } : {}).problems.map((p) => [p.line, p.text])

describe('map text reader', () => {
  it('reads lines, indents, keys and names', () => {
    const r = readMapText(['Lamps', '  Wicks', '\tLenses', '    needed before this: Wicks', '', 'lamps', '  ask: Explain {subject}.', '  WHY: Light'].join('\n'))
    expect(r.problems).toEqual([])
    expect(r.subjects.map((s) => s.name)).toEqual(['Lamps', 'Wicks', 'Lenses'])
    const lamps = r.subjects[0]
    expect(lamps.ask).toBe('Explain {subject}.')
    expect(lamps.why).toBe('Light')
    expect(r.connections.map((c) => [c.type, c.from, c.to])).toEqual([
      ['part', 'k:lamps', null], ['part', 'k:wicks', 'k:lamps'], ['part', 'k:lenses', 'k:lamps'], ['before', 'k:wicks', 'k:lenses'],
    ])
  })

  it('treats names that differ in capitals, spaces or apostrophes as one', () => {
    const r = readMapText("The writer's view\n  Tone\nthe  WRITER\u2019S view\n  Mood")
    expect(r.subjects.map((s) => s.name)).toEqual(["The writer's view", 'Tone', 'Mood'])
  })

  it('keeps a WHY, ASK or TRY a subject already has', () => {
    const r = readMapText('Alpha\n  ASK: first\nBeta\n  Alpha\n    ASK: second')
    expect(r.subjects[0].ask).toBe('first')
  })

  it('an indent that is not a whole step is rounded down', () => {
    expect(problems('Alpha\n   Beta')).toEqual([[2, "This indent isn't a whole step, so it was rounded down."]])
    const r = readMapText('Alpha\n   Beta')
    expect(r.connections.find((c) => c.from === 'k:beta')?.to).toBe('k:alpha')
  })

  it('an indent that goes in more than one step is one step', () => {
    expect(problems('Alpha\n      Beta')).toEqual([[2, 'This line goes in more than one step, so it was taken as one step in.']])
    expect(readMapText('Alpha\n      Beta').connections.find((c) => c.from === 'k:beta')?.to).toBe('k:alpha')
  })

  it('a name over 80 characters leaves out that line and everything inside it', () => {
    const r = readMapText(`Alpha\n  ${'x'.repeat(81)}\n    Inside\n      ASK: hidden\n  Beta`)
    expect(r.problems.map((p) => [p.line, p.text])).toEqual([[2, 'This name is over 80 characters, so this line and everything inside it were left out.']])
    expect(r.subjects.map((s) => s.name)).toEqual(['Alpha', 'Beta'])
  })

  it('a key with no subject above it is left out', () => {
    expect(problems('ASK: what?\nAlpha')).toEqual([[1, "There's no subject above this ASK, so it was left out."]])
  })

  it('a connection to a name that is neither in the text nor on the map is left out', () => {
    expect(problems('Alpha\n  PART OF: Nowhere')).toEqual([[2, '"Nowhere" isn\'t in the text or on the map, so that connection was left out.']])
    expect(problems('Alpha\n  NEEDED BEFORE THIS: Nowhere\n  RELATED TO: Beta\nBeta')).toEqual([[2, '"Nowhere" isn\'t in the text or on the map, so that connection was left out.']])
    const r = readMapText('Alpha\n  PART OF: Beta\nBeta')
    expect(r.connections.map((c) => [c.from, c.to])).toEqual([['k:alpha', 'k:beta'], ['k:beta', null]])
    const onMap = readMapText('Alpha\n  RELATED TO: Gamma', { map: { find: (n) => (n === 'Gamma' ? 'g1' : undefined), name: () => 'Gamma', parts: () => [] } })
    expect(onMap.problems).toEqual([])
    expect(onMap.connections[1]).toMatchObject({ type: 'related', from: 'k:alpha', to: '@g1' })
  })

  it('SAME AS with the name of a different subject is left out of a pack, and offered as a join in anyone else\'s text', () => {
    expect(readMapText('Alpha\nBeta\n  SAME AS: Alpha', { pack: { sources: [] } }).problems).toEqual([{ line: 3, text: '"Alpha" is the name of a different subject, so it was left out.' }])
    expect(readMapText('Alpha\nBeta\n  SAME AS: Alpha')).toMatchObject({ problems: [], joins: [{ name: 'Beta', other: 'Alpha', line: 3 }] })
    const r = readMapText('Boldface\n  SAME AS: Role of a statement\nRole of a statement\n  ASK: x')
    expect(r.subjects.map((s) => [s.name, s.otherNames])).toEqual([['Boldface', ['Role of a statement']]])
  })

  it('FROM and PARTS FROM only in a pack, and only with its sources', () => {
    expect(problems('Alpha\n  FROM: page')).toEqual([[2, "FROM is only for a pack's text, so it was left out."]])
    expect(problems('Alpha\n  PARTS FROM: nope', ['page'])).toEqual([[2, 'This pack has no source called "nope", so it was left out.']])
    const r = readMapText('Alpha\n  FROM: page\n  PARTS FROM: advice\n  Beta\n  Gamma\n    FROM: ours\n    Delta', { pack: { sources: ['page', 'advice', 'ours'] } })
    expect(r.connections.map((c) => [c.from, c.source])).toEqual([['k:alpha', 'page'], ['k:beta', 'advice'], ['k:gamma', 'ours'], ['k:delta', 'ours']])
  })

  it('a line that would put a subject inside itself: that place left out, lines inside still go under it', () => {
    const text = 'Alpha\n  Beta\n    Alpha\n      Gamma'
    expect(problems(text)).toEqual([[3, 'This would put "Alpha" inside itself, so this place was left out. Lines inside it still go under it.']])
    const r = readMapText(text)
    expect(r.connections.map((c) => [c.from, c.to])).toEqual([['k:alpha', null], ['k:beta', 'k:alpha'], ['k:gamma', 'k:alpha']])
    expect(problems('Alpha\n  Alpha')).toEqual([[2, 'This would put "Alpha" inside itself, so this place was left out. Lines inside it still go under it.']])
  })

  it('reads the three packs with no problems', () => {
    for (const pack of [nlsat, cuet, lighthouse]) {
      for (const paper of pack.papers) expect(readPaper(emptyWorld(), pack, paper.code).problems).toEqual([])
    }
  })
})
