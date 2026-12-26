import { describe, expect, it } from 'vitest'
import { readRoute, routeHash } from '../src/parts/route'

describe('the screen comes from the address after #', () => {
  it('reads and writes each screen', () => {
    expect(readRoute('')).toEqual({ screen: 'today' })
    expect(readRoute('#/map')).toEqual({ screen: 'map' })
    expect(readRoute('#/map/abc')).toEqual({ screen: 'map', objective: 'abc' })
    expect(readRoute('#/subject/x%20y')).toEqual({ screen: 'subject', subject: 'x y' })
    expect(routeHash({ screen: 'subject', subject: 'x y' })).toBe('#/subject/x%20y')
    expect(readRoute(routeHash({ screen: 'map', objective: 'o1' }))).toEqual({ screen: 'map', objective: 'o1' })
  })
})
