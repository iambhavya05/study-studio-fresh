import { beforeEach, describe, expect, it } from 'vitest'
import { stockOf } from '../../src/rules/practice/stock'
import { Store } from '../../src/storage/store'
import { all, answer, examWith, later, mains, start, tapSet, wellMade } from '../helpers/practicescreen'
import { clock, mount, type Screen } from '../helpers/screen'
import { cuet, lighthouse, nlsat } from '../helpers/world'

let n = 0
const db = () => `screens-answering-${++n}`
const SUGGESTS = /skip|leave|left blank|pass over|don't answer|miss it out/i
const options = (s: Screen) => all(s, '.options .option')

/** Looks at one state of a set: nothing suggests leaving a blank, one main button, a name for everything. */
function look(s: Screen, state: string) {
  expect([state, SUGGESTS.exec(s.el.querySelector('main')?.textContent ?? '')?.[0], wellMade(s)]).toEqual([state, undefined, []])
}

/** Every state of a set in a part where a blank loses marks. */
async function everyState(s: Screen, part: string, set: string, blank: string, notYet: string) {
  look(s, 'choosing')
  await tapSet(s, part, set)
  look(s, 'chosen')
  await s.tap('Timed')
  look(s, 'first question')
  await s.tap('Next')
  expect(s.text()).toContain(notYet)
  look(s, 'moving on with no answer')
  await s.tap('Next')
  expect(all(s, '.answering h2')).toEqual(['Question 2 of 3'])
  await s.tapLabel('Rule out A')
  look(s, 'ruled out')
  await answer(s, 'B')
  look(s, 'answered')
  await s.tap('Next')
  await s.tap('End the set')
  expect(s.text()).toContain(`2 not answered. Each will cost ${blank}.`)
  expect(mains(s)).toEqual(['Go to the first one'])
  look(s, 'ending')
  await s.tap('Go to the first one')
  expect(all(s, '.answering h2')).toEqual(['Question 1 of 3'])
  await s.tapLabel('Question 3, not answered')
  await s.tapLabel('Question 3, not answered')
  look(s, 'last question')
  await answer(s, 'A')
  expect(mains(s)).toEqual(['End the set'])
  look(s, 'last question answered')
  await s.tap('End the set')
  expect(s.text()).toContain('1 not answered.')
}

describe('answering', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('NLSAT-LLB 2027: no "Skip" in any state, and a blank costs the same as a wrong answer', async () => {
    const s = await examWith(db(), nlsat, 3, 'Inference')
    await everyState(s, 'Part A', '10 single questions', '0.25', 'Not answered yet. A blank costs 0.25, the same as a wrong answer, so choose your best one.')
    await s.unmount()
  })

  it('Weather, in the made-up exam: 3 options, no "Skip" in any state, and both costs are said', async () => {
    const s = await examWith(db(), lighthouse, 3, 'Fog', 3)
    await everyState(s, 'Weather', 'The full part', '0.5', 'Not answered yet. A blank costs 0.5 and a wrong answer costs 1.')
    expect(options(s).length).toBe(3)
    await s.unmount()
  })

  it('CUET PG 2027 and Lamps have "Skip", because a blank costs nothing, and Lamps shows 5 options', async () => {
    for (const [pack, subject, count, part] of [[cuet, 'Algebra', 4, 'Whole paper'], [lighthouse, 'Wicks', 5, 'Lamps']] as const) {
      const s = await examWith(db(), pack, 2, subject, count)
      await tapSet(s, part, '10 questions')
      await s.tap('Timed')
      expect(options(s).length).toBe(count)
      await s.tap('Skip')
      expect(all(s, '.answering h2')).toEqual(['Question 2 of 2'])
      expect(s.text()).not.toContain('Not answered yet')
      await answer(s, 'B')
      await s.tap('End the set')
      expect(s.text()).toContain('1 not answered.')
      expect(s.text()).not.toContain('Each will cost')
      await s.unmount()
    }
  })

  it('shows a passage with the exam\'s own steps and their label, and folds it away', async () => {
    const s = await mount(db(), [nlsat])
    await s.tapStarting('NLSAT-LLB 2027')
    await s.tap('Practice')
    await s.tap('Load 20 samples')
    expect(s.text()).toContain('16 with options, and 4 to write out.')
    await s.tap('1 passage')
    expect(s.text()).toContain('9 questions, 7 min 12 s, reading included.')
    await s.tap('Timed')
    expect(all(s, '.steps li')).toEqual(['Skim the whole passage first.', 'Answer in your own words before you look at the options.', 'Rule options out, then choose.'])
    expect(all(s, '.steps .label')).toEqual(['advice'])
    expect(s.text()).toContain('Two years ago the city of Merapur')
    expect(all(s, '.clock')).toEqual(['7:12'])
    expect(s.text()).toContain('Source: Sample written for testing, 24 December 2026. Sample')
    await s.tap('Hide the passage')
    await answer(s, 'C')
    await s.tap('Next')
    expect(s.text()).not.toContain('Two years ago')
    expect(s.has('Show the passage')).toBe(true)
    await s.unmount()
  })

  it('rules an option out, brings it back, and still lets it be chosen. An answer can change', async () => {
    const s = await examWith(db(), nlsat, 1, 'Inference')
    await start(s, '10 single questions', 'Timed')
    await s.tapLabel('Rule out B')
    expect(all(s, '.option.out')).toEqual(['B) Option B'])
    await s.tapLabel('Bring back B')
    expect(all(s, '.option.out')).toEqual([])
    await s.tapLabel('Rule out B')
    await answer(s, 'B')
    await answer(s, 'C')
    expect(all(s, '.option[aria-pressed="true"]')).toEqual(['C) Option C'])
    await s.unmount()
  })

  it('slowly, the options wait for "Show the options", and the right answer and WHY show at once', async () => {
    const s = await examWith(db(), nlsat, 2, 'Inference')
    await start(s, '10 single questions', 'Slowly')
    expect(all(s, '.clock')).toEqual([])
    expect(options(s)).toEqual([])
    expect(mains(s)).toEqual(['Show the options'])
    look(s, 'slowly, before the options')
    await s.tap('Show the options')
    await answer(s, 'A')
    expect(s.text()).toContain('The right answer is B.')
    expect(s.text()).toContain('B is right.')
    expect([...s.el.querySelectorAll('.option')].every((b) => (b as HTMLButtonElement).disabled)).toBe(true)
    expect(mains(s)).toEqual(['Next'])
    look(s, 'slowly, answered')
    await s.unmount()
  })
})

describe('the clock', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('is right after the app is closed and opened, and each question keeps its own time', async () => {
    const name = db()
    let s = await examWith(name, nlsat, 9, 'Inference')
    await start(s, '10 single questions', 'Timed')
    await answer(s, 'B')
    clock.now = new Date('2026-12-28T10:01:00+05:30')
    const here = window.location.hash
    await s.unmount()
    clock.now = new Date('2026-12-28T10:03:00+05:30')
    s = await mount(name, [nlsat], here)
    expect(all(s, '.clock')).toEqual(['4:12'])
    expect(all(s, '.option[aria-pressed="true"]')).toEqual(['B) Option B'])
    clock.now = new Date('2026-12-28T10:03:10+05:30')
    await s.unmount()
    const store = await Store.open(() => new Date(), name)
    const stock = stockOf(store.world)
    expect(stock.answers(stock.sets[0].id)[0].seconds).toBe(70)
    store.close()
  })

  it('with two minutes left says what is not answered, once', async () => {
    const s = await examWith(db(), nlsat, 9, 'Inference')
    await start(s, '10 single questions', 'Timed')
    await answer(s, 'B')
    await later(5 * 60)
    expect(s.text()).not.toContain('not answered.')
    await later(13)
    expect(s.text()).toContain('8 not answered. Each will cost 0.25.')
    expect(mains(s)).toEqual(['Go to the first one'])
    look(s, 'two minutes left')
    await s.tap('Go to the first one')
    expect(all(s, '.answering h2')).toEqual(['Question 2 of 9'])
    expect(s.text()).not.toContain('Each will cost')
    await s.unmount()
  })

  it('at zero the set ends by itself and keeps the answers, with the app open or closed', async () => {
    const open = await examWith(db(), nlsat, 2, 'Inference')
    await start(open, '10 single questions', 'Timed')
    await answer(open, 'B')
    await later(97)
    expect(open.text()).toContain('The time ran out. Your answers are kept.')
    expect(open.text()).toContain('1 right, 0 wrong, 1 blank: 1 - 0 - 0.25 = 0.75 of 2')
    expect(open.text()).toContain('Time used: 1 min 36 s of 1 min 36 s.')
    await open.unmount()

    clock.now = new Date('2026-12-28T23:59:00+05:30')
    const name = db()
    let s = await examWith(name, nlsat, 2, 'Inference')
    await start(s, '10 single questions', 'Timed')
    await answer(s, 'A')
    const here = window.location.hash
    await s.unmount()
    clock.now = new Date('2026-12-30T09:00:00+05:30')
    s = await mount(name, [nlsat], here)
    expect(s.text()).toContain('0 right, 1 wrong, 1 blank: 0 - 0.25 - 0.25 = -0.50 of 2')
    await s.unmount()
    const store = await Store.open(() => new Date(), name)
    const stock = stockOf(store.world)
    expect(stock.answers(stock.sets[0].id).map((a) => a.day)).toEqual(['2026-12-29', '2026-12-29'])
    store.close()
  })
})
