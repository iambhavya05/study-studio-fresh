import { describe, expect, it } from 'vitest'
import { markSession, openSession, updateSession } from '../../src/rules/actions'
import { newObjective, startSubject } from '../../src/rules/apply'
import { aiText, questionFor } from '../../src/rules/serve'
import { emptyWorld } from '../../src/rules/types'
import { ctxFor, cuet, MON, newId, nlsat, sid, withExams } from '../helpers/world'

describe('the question', () => {
  it("uses a subject's own ASK, or the nearest one above that holds {subject}", () => {
    const { world } = withExams(cuet, nlsat)
    const ctx = ctxFor(MON)
    expect(questionFor(world, ctx, sid(world, 'Skimming a passage')).text).toBe('Skim one editorial in two minutes, then hide it. What is it about, and what does each paragraph do?')
    expect(questionFor(world, ctx, sid(world, 'News: national')).text).toBe('Write what you remember under News: national, one short line each. Then check what you missed.')
    expect(questionFor(world, ctx, sid(world, 'Assumption')).text).toBe('Assumption: what does this kind of question want from you? Say your first step, then make one small example.')
    expect(questionFor(world, ctx, sid(world, 'Inference')).text).toBe('Give two things that must be true if the last piece you read is true. Which words support each?')
    expect(questionFor(world, ctx, sid(world, 'Essay')).text).toBe('Explain Essay without notes.')
  })

  it("uses the kind's try, and an OWN QUESTION comes back", () => {
    const w0 = newObjective(emptyWorld(), newId, { words: "I'm just curious about black holes", kind: 'explore' })
    const s = startSubject(w0.world, newId, w0.objective, 'Black holes')
    const ctx = ctxFor(MON)
    expect(questionFor(s.world, ctx, s.subject).text).toBe('Write one question you now have about Black holes.')
    let o = openSession(s.world, newId, ctx, s.subject)
    let world = updateSession(o.world, newId, o.session, { written: 'Do they end?' })
    world = markSession(world, newId, ctx, o.session, 'yes')
    expect(questionFor(world, ctxFor('2026-12-29'), s.subject).text).toBe('Last time you asked: Do they end? What can you say about it now?')
    o = openSession(world, newId, ctxFor('2026-12-29'), s.subject)
    world = updateSession(o.world, newId, o.session, { written: 'Maybe.', nextQuestion: 'What is inside?' })
    world = markSession(world, newId, ctxFor('2026-12-29'), o.session, 'yes')
    expect(questionFor(world, ctxFor('2027-01-03'), s.subject).text).toBe('Last time you asked: What is inside? What can you say about it now?')
  })

  it('the text for any AI on Fundamental Rights, with both exams open', () => {
    const { world } = withExams(cuet, nlsat)
    const text = aiText(world, ctxFor(MON), sid(world, 'Fundamental Rights'))
    expect(text.startsWith("I'm learning Fundamental Rights. Part of Constitution of India, for CUET PG 2027. Why I'm learning: CUET PG 2027.")).toBe(true)
    expect(text).toContain("Don't quiz me.")
  })
})
