import { beforeEach, describe, expect, it } from 'vitest'
import { backTo } from '../helpers/phone'
import { clock, mount, type Screen } from '../helpers/screen'
import { packs } from '../helpers/world'

// Nothing the person types is lost: when the app is closed in the middle of a word, or when Back is pressed.

let n = 0
const db = () => `screens-typed-${++n}`
const WHY = 'Why do you want to learn this?'
const HOW = "How will you know you've got there?"

/** Closes the app and opens it again, as a phone does: from its first screen. */
async function reopen(s: Screen, name: string, hash = ''): Promise<Screen> {
  await s.unmount()
  return mount(name, packs, hash)
}

describe('closing the app in the middle of a word', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('keeps a new objective: its words, its day and how the person will know', async () => {
    const name = db()
    let s = await mount(name, packs)
    await s.type(WHY, 'run my mother\u2019s sho')
    await s.type('By when? (optional)', '2027-03-01')
    s = await reopen(s, name)
    expect([s.value(WHY), s.value('By when? (optional)')]).toEqual(['run my mother\u2019s sho', '2027-03-01'])
    await s.type(WHY, 'run my mother\u2019s shop')
    await s.tap('Next')
    await s.type(HOW, 'She leaves me alo')
    s = await reopen(s, name)
    await s.tap('Next')
    expect(s.value(HOW)).toBe('She leaves me alo')
    await s.tap('Next')
    await s.tap('Or type it')
    await s.type('Your first subject', 'Daily acc')
    s = await reopen(s, name, '#/today/new/3')
    expect(s.value('Your first subject')).toBe('Daily acc')
    await s.tap('Start')
    expect(s.el.querySelector('h1')?.textContent).toBe('Daily acc')
    await s.tap('Today')
    await s.tap('Another objective')
    expect([s.value(WHY), s.value('By when? (optional)')]).toEqual(['', ''])
    await s.unmount()
  })

  it('keeps a list of subjects, an answer from an AI, a link and a changed question', async () => {
    const name = db()
    let s = await mount(name, packs)
    await s.tapStarting('NLSAT-LLB 2027')
    await s.tap('Map')
    await s.tap('Add subjects')
    await s.type('Add subjects', 'Speed reading\n  Skimm')
    s = await reopen(s, name, '#/map')
    expect(s.value('Add subjects')).toBe('Speed reading\n  Skimm')
    await s.tap('Check')
    await s.tap('Add')
    await s.tap('Add subjects')
    expect(s.value('Add subjects')).toBe('')

    await s.tap('Applying a rule to facts')
    const here = window.location.hash
    await s.type('Link address', 'https://example.or')
    await s.type('Link name', 'A pag')
    await s.tap('Break this down')
    await s.type('Break this down', 'Fac')
    await s.tap('Change')
    await s.type('The question', 'Which facts mat')
    s = await reopen(s, name, here)
    expect(['Link address', 'Link name', 'Break this down', 'The question'].map((l) => s.value(l))).toEqual(['https://example.or', 'A pag', 'Fac', 'Which facts mat'])
    await s.tap('Start')
    await s.tap('Read first')
    await s.tap('Copy a question for any AI')
    await s.type("The AI's answer", 'A rule has par')
    s = await reopen(s, name, here)
    expect(s.value("The AI's answer")).toBe('A rule has par')
    await s.tap('Add to my notes')
    expect(s.text()).toContain('From an AI. Not checked.')
    expect(() => s.value("The AI's answer")).toThrow()
    await s.unmount()
  })

  it('keeps an edit, and "Go back" gives it up', async () => {
    const name = db()
    let s = await mount(name, packs)
    await s.tapStarting('CUET PG 2027')
    await s.tap('Map')
    await s.tap('Edit')
    await s.type("How you'll know you've got there", 'A seat at a univers')
    s = await reopen(s, name, '#/map')
    expect(s.value("How you'll know you've got there")).toBe('A seat at a univers')
    await s.tap('Go back')
    await s.tap('Edit')
    expect(s.value("How you'll know you've got there")).toBe('')
    await s.unmount()
  })
})

describe('boxes keep what is in them', () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('the notes box in Look is still the same box after its first letter, so the keyboard stays', async () => {
    const s = await mount(db(), packs)
    await s.tapStarting('NLSAT-LLB 2027')
    await s.tap('Start')
    await s.tap('Show my notes')
    expect(s.text()).toContain('No notes yet.')
    const box = s.box('Notes')
    await s.type('Notes', 'S')
    expect(s.box('Notes') === box).toBe(true)
    await s.type('Notes', '')
    expect(s.box('Notes') === box).toBe(true)
    await s.unmount()
  })

  it('an answer waiting in its box stays when the first note is typed in Look', async () => {
    const s = await mount(db(), packs)
    await s.tapStarting('NLSAT-LLB 2027')
    await s.tap('Start')
    await s.tap('Show my notes')
    await s.tap('Copy a question for any AI')
    await s.type("The AI's answer", 'Skim the first lines.')
    await s.type('Notes', 'Mine')
    expect(s.has('Copy a question for any AI')).toBe(false)
    expect(s.value("The AI's answer")).toBe('Skim the first lines.')
    await s.tap('Add to my notes')
    expect(s.text()).toContain('Skim the first lines.')
    await s.unmount()
  })

  it('choosing another kind keeps the line the person typed, and changes one they left alone', async () => {
    const s = await mount(db(), packs)
    await s.type(WHY, 'run a small shop')
    await s.tap('Next')
    await s.tap('Change')
    await s.tap('Make something')
    expect(s.text()).toContain('This looks like: Make something.')
    expect(s.value(HOW)).toBe("I've made one, and it works.")
    await s.type(HOW, 'My mother trusts me with it')
    await s.tap('Change')
    await s.tap('Do something')
    expect(s.value(HOW)).toBe('My mother trusts me with it')
    await s.unmount()
  })
})

describe("the phone's Back button", () => {
  beforeEach(() => { clock.now = new Date('2026-12-28T10:00:00+05:30') })

  it('goes one step back in a new objective, with everything still there', async () => {
    const s = await mount(db(), packs)
    await s.type(WHY, 'undrstand tides')
    await s.tap('Next')
    expect(window.location.hash).toBe('#/today/new/2')
    await s.tap('Next')
    expect(window.location.hash).toBe('#/today/new/3')
    await backTo('#/today/new/2')
    expect(s.text()).toContain('This looks like: Understand something.')
    await backTo('')
    expect(s.value(WHY)).toBe('undrstand tides')
    await s.unmount()
  })

  it('closes "Another objective", and never returns to a step that is finished', async () => {
    const s = await mount(db(), packs)
    await s.tapStarting('CUET PG 2027')
    await s.tap('Another objective')
    expect(window.location.hash).toBe('#/today/new')
    await backTo('#/today')
    expect(s.has('Offer another')).toBe(true)
    await s.tap('Another objective')
    await s.type(WHY, 'grow beans')
    await s.tap('Next')
    await s.tap('Next')
    await s.tap('beans')
    await s.tap('Start')
    await backTo('#/today/new/2')
    expect(s.has('Offer another')).toBe(true)
    await s.unmount()
  })

  it('has nothing extra to go through when Today is tapped on Today', async () => {
    const s = await mount(db(), packs)
    await s.tap('Today')
    expect(window.location.hash).toBe('')
    await s.unmount()
  })
})

it("a first subject's name of more than 80 characters is not saved, and the screen says so", async () => {
  const s = await mount(db(), packs)
  await s.type(WHY, 'learn to weld')
  await s.tap('Next')
  await s.tap('Next')
  await s.tap('Or type it')
  await s.type('Your first subject', 'x'.repeat(81))
  await s.tap('Start')
  expect(s.text()).toContain('That name is over 80 characters. Make it shorter.')
  await s.type('Your first subject', 'x'.repeat(80))
  await s.tap('Start')
  expect(s.el.querySelector('h1')?.textContent).toBe(`X${'x'.repeat(79)}`)
  await s.unmount()
})
