import { describe, expect, it } from 'vitest'
import { dayOf, showDay } from '../../src/rules/days'
import { detectKind, packNamed } from '../../src/rules/objectives'
import { returnSteps, returnState, stateLabel } from '../../src/rules/returns'
import { emptyWorld, type MarkWord } from '../../src/rules/types'
import { kinds, packs, withExams, cuet } from '../helpers/world'

const W: Record<string, MarkWord> = { Y: 'yes', P: 'partly', N: 'notyet' }
const days = (list: [string, string][], keep = false) =>
  returnSteps(list.map(([day, m]) => ({ day, mark: W[m] })), keep).map((s) => (s.finished ? 'finished' : s.due))

describe('returns', () => {
  it('after each mark in turn', () => {
    expect(days([['2026-12-28', 'P'], ['2026-12-29', 'Y'], ['2027-01-03', 'Y'], ['2027-01-17', 'Y']]))
      .toEqual(['2026-12-29', '2027-01-03', '2027-01-17', 'finished'])
    expect(days([['2026-12-28', 'Y'], ['2026-12-29', 'Y'], ['2027-01-05', 'P'], ['2027-01-10', 'N'], ['2027-01-11', 'Y'], ['2027-01-16', 'Y'], ['2027-01-30', 'Y']]))
      .toEqual(['2026-12-29', '2027-01-03', '2027-01-10', '2027-01-11', '2027-01-16', '2027-01-30', 'finished'])
    expect(days([['2026-12-28', 'Y'], ['2026-12-29', 'Y'], ['2026-12-30', 'Y'], ['2026-12-31', 'N']]))
      .toEqual(['2026-12-29', '2027-01-03', '2027-01-03', '2027-01-01'])
    expect(days([['2026-12-28', 'P'], ['2026-12-29', 'Y'], ['2027-01-03', 'Y'], ['2027-01-17', 'Y']], true))
      .toEqual(['2026-12-29', '2027-01-03', '2027-01-17', '2027-01-31'])
  })

  it('a finished subject marked Partly is back the next day; Yes leaves it finished', () => {
    const base: [string, string][] = [['2026-12-28', 'Y'], ['2026-12-29', 'Y'], ['2027-01-03', 'Y'], ['2027-01-17', 'Y']]
    expect(days([...base, ['2027-02-01', 'Y']]).pop()).toBe('finished')
    expect(days([...base, ['2027-02-01', 'P']]).pop()).toBe('2027-02-02')
  })

  it('Can recall and Practised', () => {
    const st = (list: [string, string][]) => stateLabel(returnState(list.map(([day, m]) => ({ day, mark: W[m] })), false))
    expect(st([])).toBeUndefined()
    expect(st([['2026-12-28', 'Y']])).toBe('Practised')
    expect(st([['2026-12-28', 'Y'], ['2026-12-29', 'Y']])).toBe('Can recall')
    expect(st([['2026-12-28', 'Y'], ['2026-12-29', 'Y'], ['2026-12-30', 'P']])).toBe('Practised')
    expect(st([['2026-12-28', 'Y'], ['2026-12-29', 'Y'], ['2026-12-30', 'Y']])).toBe('Can recall')
  })
})

describe('kinds', () => {
  it('reads the words from left to right', () => {
    expect(detectKind("run a school's accounts myself", kinds).id).toBe('do')
    expect(detectKind('understand how to read lab test reports', kinds).id).toBe('understand')
    expect(detectKind("I'm just curious about black holes", kinds).id).toBe('explore')
    expect(detectKind('pass my driving test', kinds).id).toBe('exam')
    expect(detectKind('make a chair from scrap wood', kinds).id).toBe('make')
    expect(detectKind('birds of india', kinds).id).toBe(kinds.fallback)
  })

  it('offers the right pack, unless it is already an objective', () => {
    expect(packNamed('clear NLSAT on 25 April', packs, emptyWorld())?.id).toBe('nlsat-llb-2027')
    expect(packNamed('clear CUET PG for the three-year LL.B.', packs, emptyWorld())?.id).toBe('cuet-pg-2027')
    expect(packNamed('clear CUET PG for the three-year LL.B.', packs, withExams(cuet).world)).toBeUndefined()
    expect(packNamed('pass my driving test', packs, emptyWorld())).toBeUndefined()
  })
})

describe('days', () => {
  it('1:30 in the morning on 2 January 2027 in India is 2027-01-02', () => {
    expect(dayOf(new Date('2027-01-01T20:00:00Z'))).toBe('2027-01-02')
    expect(showDay('2027-01-03')).toBe('Sun 3 Jan')
    expect(showDay('2027-04-25', true)).toBe('Sun 25 Apr 2027')
  })
})
