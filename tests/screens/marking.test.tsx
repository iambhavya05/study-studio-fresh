import { beforeEach, describe, expect, it } from 'vitest'
import { all, answer, examWith, paste, pick, press, start, wellMade } from '../helpers/practicescreen'
import { SAMPLES } from '../helpers/practice'
import { clock } from '../helpers/screen'
import { cuet, nlsat } from '../helpers/world'

let n = 0
const db = () => `screens-marking-${++n}`

describe('marking a set', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('shows the working, the time, each subject and each question, and waits for every reason', async () => {
    const s = await examWith(db(), nlsat, 3, 'Inference', 4, 'no')
    await start(s, '10 single questions', 'Timed')
    await answer(s, 'B')
    await s.tap('Next')
    await answer(s, 'A')
    await s.tap('Next')
    await answer(s, 'C')
    clock.now = new Date('2026-12-28T10:01:05+05:30')
    await s.tap('End the set')
    expect(all(s, '.score')).toEqual(['1 right, 2 wrong, 0 blank: 1 - 0.50 - 0 = 0.50 of 3'])
    expect(s.text()).toContain('Time used: 1 min 5 s of 2 min 24 s.')
    expect(all(s, '.plainlist li')).toEqual(['Inference: 1 of 3'])
    expect(s.text()).toContain("3 questions here aren't checked, so they don't count in your accuracy.")
    expect(s.text()).toContain('2 still need a reason')
    const study = () => [...s.el.querySelectorAll('button')].find((b) => b.textContent === 'Study the mistakes') as HTMLButtonElement
    expect(study().disabled).toBe(true)
    const [first, second] = [...s.el.querySelectorAll('.answered.wrong')]
    expect(first.textContent).toContain('Your answer: A) Option A')
    expect(first.textContent).toContain('The right answer: B) Option B')
    expect(wellMade(s)).toEqual([])
    const tapIn = async (card: Element, name: string) => {
      const label = `Why number ${card === first ? 2 : 3} went wrong`
      await press([...card.querySelectorAll(`[aria-label="${label}"] button`)].find((x) => x.textContent === name))
    }
    await tapIn(first, 'Misread')
    expect(s.text()).toContain('1 still needs a reason')
    await s.tap('Practice')
    expect(s.text()).toContain('Part A: 3 of 3 answered. 1 still needs a reason.')
    await s.tap('Carry on')
    await tapIn([...s.el.querySelectorAll('.answered.wrong')][1] ?? second, 'Ran out of time')
    expect(s.text()).not.toContain('a reason')
    expect(study().disabled).toBe(false)
    await s.tap('Practice')
    expect(s.text()).not.toContain('Not finished')
    await s.unmount()
  })

  it('"This question is wrong" corrects the score, and Practice puts it back or removes it', async () => {
    const s = await examWith(db(), nlsat, 2, 'Inference')
    await start(s, '10 single questions', 'Slowly')
    await s.tap('Show the options')
    expect(s.has('This question is wrong')).toBe(false)
    await answer(s, 'A')
    await s.tap('Next')
    await s.tap('Show the options')
    await answer(s, 'B')
    await s.tap('End the set')
    const here = window.location.hash
    expect(all(s, '.score')).toEqual(['1 right, 1 wrong, 0 blank: 1 - 0.25 - 0 = 0.75 of 2'])
    await s.tap('This question is wrong')
    expect(all(s, '.score')).toEqual(['1 right, 0 wrong, 0 blank: 1 - 0 - 0 = 1 of 1'])
    await s.tap('Practice')
    expect(s.text()).toContain('Set aside (1)')
    await s.tap('10 single questions')
    expect(s.text()).toContain('There is only 1 single question for this, so the set uses that.')
    await s.tap('Remove')
    expect(s.text()).toContain('Remove this question for good, with its answers?')
    await s.tap('Keep it')
    await s.tap('Put it back')
    expect(s.text()).not.toContain('Set aside')
    await s.unmount()
    expect(here).toContain('#/practice/set/')
  })

  it('"I\'ve checked this against its source" changes the label, and a sample cannot be checked', async () => {
    const s = await examWith(db(), cuet, 1, 'Algebra', 4, 'no')
    await start(s, '10 questions', 'Slowly')
    await s.tap('Show the options')
    await answer(s, 'B')
    expect(all(s, '.qinfo .label')).toEqual(['Not checked'])
    await s.tap("I've checked this against its source")
    expect(all(s, '.qinfo .label')).toEqual(['Checked'])
    expect(s.has("I've checked this against its source")).toBe(false)
    await paste(s, SAMPLES)
    await s.tap('Add')
    await s.tap('Back to Practice')
    await pick(s, 'Only one subject', 'Environment')
    await s.tap('10 questions')
    await s.tap('Slowly')
    await s.tap('Show the options')
    await answer(s, 'A')
    expect(all(s, '.qinfo .label')).toEqual(['Sample'])
    expect(s.has("I've checked this against its source")).toBe(false)
    await s.unmount()
  })
})
