import { describe, expect, it } from 'vitest'
import {
  addAiNote, addLink, changeMark, chooseFront, editObjective, markSession, openSession, putOff, setNotes, setQuestion,
  setTheory, setTyped, dropTyped, toggleDone, updateSession,
} from '../src/rules/actions'
import { addFromText, changePaper, newObjective, pickExam, startSubject, syncPacks } from '../src/rules/apply'
import { addDays } from '../src/rules/days'
import { addQuestions, removeItems } from '../src/rules/practice/add'
import { choose, endSet, say, setFact, startSet } from '../src/rules/practice/act'
import { choiceParts, choicesFor } from '../src/rules/practice/choose'
import { readQuestions } from '../src/rules/practice/read'
import { stockOf } from '../src/rules/practice/stock'
import { SAMPLES } from './helpers/practice'
import { indexOf } from '../src/rules/index'
import { offer } from '../src/rules/today'
import type { MarkWord, World } from '../src/rules/types'
import { parseBackup, type Backup } from '../src/storage/backupfile'
import { Store } from '../src/storage/store'
import { withBook } from './helpers/bookrecords'
import { ctxFor, cuet, kinds, MON, nlsat, packs, sid } from './helpers/world'

let count = 0
const fresh = () => Store.open(() => new Date('2026-12-28T10:00:00Z'), `backupfile-${++count}`)
const MISSING = 'Something is missing from this file, so nothing was changed.'

const now = { iso: '2026-12-28T10:00:00.000Z', day: MON }

/** The samples, and a set of ten with one answer and its reason. */
function practise(world: World, id: () => string): World {
  const o = indexOf(world).all('objective')[0]
  const w = addQuestions(world, id, readQuestions(SAMPLES))
  const part = choiceParts(cuet)[0]
  const s = startSet(w, id, { objective: o.id, part, way: 'slowly', items: choicesFor(w, o, part)[0].items, now })
  const done = endSet(choose(s.world, id, stockOf(s.world).answers(s.set)[0].id, 0, MON), id, s.set, now)
  return say(setFact(done, id, stockOf(done).items[3].id, 'aside', MON), id, s.set, 1, 'reason', 'guessed')
}

/** A backup with a session, a mark, theory, a note, a link and the few settings in it. */
async function whole(): Promise<Backup> {
  const s = await fresh()
  const id = s.newId
  let w = pickExam(s.world, id, cuet, kinds).world
  const algebra = sid(w, 'Algebra')
  w = addLink(setNotes(toggleDone(w, id, algebra, MON), id, algebra, 'Brackets first', MON), id, algebra, 'https://example.org/', '')
  const o = openSession(w, id, ctxFor(MON), algebra)
  w = markSession(updateSession(o.world, id, o.session, { written: 'x', seconds: 3 }), id, ctxFor(MON), o.session, 'yes')
  w = withBook(practise(w, id), id)
  w = setTyped(chooseFront(putOff(w, id, algebra, MON), indexOf(w).all('objective')[0].id, MON), 'new/words', 'learn to')
  await s.save({ ...w, settings: { ...w.settings, lastBackup: { at: '2026-12-28T10:00:00.000Z', day: MON, n: 3 } } })
  return JSON.parse(JSON.stringify(await s.backup())) as Backup
}

type Loose = Record<string, unknown>
const first = (b: Backup, t: string) => b.records.find((r) => r.t === t) as unknown as Loose
const asked = (b: Backup) => b.records.find((r) => r.t === 'item' && !r.write) as unknown as Loose
const setting = (b: Backup, key: string) => b.settings.find((r) => r.key === key) as { key: string; value: Loose }

describe('a backup file with something missing', () => {
  it('changes nothing and says why, whatever is missing', async () => {
    const good = await whole()
    expect(parseBackup(JSON.stringify(good)).ok).toBe(true)
    const broken: Record<string, (b: Backup) => void> = {
      'a mark with no day': (b) => { delete first(b, 'mark').day },
      'a mark with no word': (b) => { delete first(b, 'mark').mark },
      'a mark with no question': (b) => { delete first(b, 'mark').question },
      'theory with a day that is no day': (b) => { first(b, 'theory').day = '2026-02-30' },
      'an objective with no words': (b) => { delete first(b, 'objective').words },
      'an exam with no paper': (b) => { delete first(b, 'objective').paper },
      'a name with no text': (b) => { delete first(b, 'name').text },
      'a note with no text': (b) => { delete first(b, 'note').text },
      'a link with no address': (b) => { delete first(b, 'link').url },
      'a session with no step': (b) => { delete first(b, 'session').step },
      'a connection with one end': (b) => { delete first(b, 'connection').to },
      'a record with no time': (b) => { delete first(b, 'subject').changed },
      'a subject with no name': (b) => { b.records = b.records.filter((r) => r.t !== 'name' || r.text !== 'Algebra') },
      'a subject that marks point to': (b) => { const id = first(b, 'mark').subject; b.records = b.records.filter((r) => r.id !== id) },
      'an objective that subjects are part of': (b) => { b.records = b.records.filter((r) => r.t !== 'objective') },
      'a mark that a session points to': (b) => { b.records = b.records.filter((r) => r.t !== 'mark') },
      'a question with no answer': (b) => { delete asked(b).answer },
      'a question with one option': (b) => { asked(b).options = ['x'] },
      'the passage of a question': (b) => { b.records = b.records.filter((r) => r.t !== 'passage') },
      'a set with no way': (b) => { delete first(b, 'set').way },
      'the set of an answer': (b) => { b.records = b.records.filter((r) => r.t !== 'set') },
      'an answer with no number': (b) => { delete first(b, 'answer').no },
      'a reason with no words': (b) => { delete first(b, 'about').value },
      'a fact about no question': (b) => { first(b, 'itemfact').item = 'nothing' },
      'a file with no fingerprint': (b) => { delete first(b, 'file').print },
      'the name of a file': (b) => { b.records = b.records.filter((r) => r.t !== 'filename') },
      'the file of a piece': (b) => { b.records = b.records.filter((r) => r.t !== 'file') },
      'a piece with no last page': (b) => { delete first(b, 'piece').last },
      'a piece that ends before it starts': (b) => { first(b, 'piece').last = 3 },
      'the piece of a place': (b) => { b.records = b.records.filter((r) => r.t !== 'piece') },
      'a picture with half its box': (b) => { first(b, 'picture').box = [0.1, 0.2] },
      'a word for later with no words': (b) => { delete first(b, 'later').text },
      'the subject of a suggestion': (b) => { first(b, 'suggested').subject = 'nothing' },
      'the page of a picture': (b) => { delete first(b, 'picture').page },
      'the day of the last backup': (b) => { delete setting(b, 'lastBackup').value.day },
      'the objective put in front': (b) => { delete setting(b, 'front').value.day },
      'the words in a box': (b) => { setting(b, 'typed').value = { box: 3 } },
    }
    for (const [name, spoil] of Object.entries(broken)) {
      const b = JSON.parse(JSON.stringify(good)) as Backup
      spoil(b)
      expect([name, parseBackup(JSON.stringify(b))]).toEqual([name, { ok: false, why: MISSING }])
    }
  })

  it('a whole list missing is a damaged file', async () => {
    const good = await whole()
    for (const list of ['records', 'removed', 'settings'] as const) {
      const b = { ...good, [list]: undefined }
      expect(parseBackup(JSON.stringify(b))).toEqual({ ok: false, why: 'This file is damaged, so nothing was changed.' })
    }
  })
})

describe('every backup the app makes', () => {
  it('is accepted, and comes back the same, after two busy months', async () => {
    let seed = 11
    const roll = (n: number) => { seed = (seed * 16807) % 2147483647; return seed % n }
    const s = await fresh()
    const id = s.newId
    let day = MON
    const any = (w: World) => { const all = indexOf(w).all('subject'); return all[roll(all.length)].id }
    const goal = (w: World) => { const all = indexOf(w).all('objective'); return all[roll(all.length)] }
    const MARKS: MarkWord[] = ['yes', 'partly', 'notyet']
    const acts: ((w: World) => World)[] = [
      (w) => { const o = newObjective(w, id, { words: `learn thing ${roll(9)}`, kind: kinds.kinds[roll(5)].id, day: roll(2) ? addDays(day, 30) : undefined, line: '' }); return startSubject(o.world, id, o.objective, `Thing ${roll(9)}`).world },
      (w) => addFromText(w, id, `New ${roll(30)}\n  RELATED TO: Algebra; Nowhere\n    Deep ${roll(30)}\n  SAME AS: Alias ${roll(30)}`, roll(2) ? any(w) : goal(w).id),
      (w) => { const o = offer(w, ctxFor(day, packs)); if (o.rule === 6) return w; const n = openSession(w, id, ctxFor(day, packs), o.subject); return roll(4) ? markSession(updateSession(n.world, id, n.session, { written: 'w', line: 'l', nextQuestion: 'q?', step: 'look' }), id, ctxFor(day, packs), n.session, MARKS[roll(3)]) : n.world },
      (w) => { const m = indexOf(w).all('mark'); return m.length ? changeMark(w, id, m[m.length - 1].id, MARKS[roll(3)]) : w },
      (w) => toggleDone(w, id, any(w), day), (w) => setTheory(w, id, any(w), (['none', 'reading', 'done'] as const)[roll(3)], day),
      (w) => setNotes(w, id, any(w), roll(3) ? 'Some notes' : '', day), (w) => addAiNote(w, id, any(w), 'An answer', day),
      (w) => putOff(w, id, any(w), day), (w) => setQuestion(w, id, any(w), 'Why?', Boolean(roll(2))),
      (w) => chooseFront(w, goal(w).id, day), (w) => editObjective(w, id, goal(w).id, { closed: !roll(3), day: roll(2) ? addDays(day, 9) : undefined, dayOwn: true, line: undefined }),
      (w) => { const o = goal(w); return o.pack === cuet.id ? changePaper(w, id, o.id, cuet, cuet.papers[roll(2)].code) : w },
      (w) => (stockOf(w).items.length ? w : addQuestions(w, id, readQuestions(SAMPLES))),
      (w) => { const o = goal(w); const part = choiceParts(packs.find((p) => p.id === o.pack))[0]; const c = choicesFor(w, o, part)[0]; return c.items.length ? startSet(w, id, { objective: o.id, part, way: roll(2) ? 'timed' : 'slowly', items: c.items, now: { ...now, day } }).world : w },
      (w) => { const a = indexOf(w).all('answer'); return a.length ? choose(w, id, a[roll(a.length)].id, roll(4), day) : w },
      (w) => { const a = indexOf(w).all('set'); return a.length ? endSet(w, id, a[roll(a.length)].id, { ...now, day }) : w },
      (w) => { const i = stockOf(w).items; return i.length ? setFact(w, id, i[roll(i.length)].id, 'aside', roll(2) ? day : undefined) : w },
      (w) => { const i = stockOf(w).items; return i.length > 15 ? removeItems(w, id, [i[roll(i.length)].id]) : w },
      (w) => syncPacks(w, id, packs), (w) => setTyped(w, `add/${any(w)}`, 'half a wo'), (w) => dropTyped(w, 'add/'),
    ]
    await s.save(pickExam(pickExam(s.world, id, cuet, kinds).world, id, nlsat, kinds).world)
    for (let i = 0; i < 480; i++) {
      await s.save(acts[roll(acts.length)](s.world))
      if (i % 8 === 7) day = addDays(day, 1)
      if (i % 60 !== 59) continue
      const text = JSON.stringify(await s.backup())
      const parsed = parseBackup(text)
      expect([i, parsed.ok ? '' : parsed.why]).toEqual([i, ''])
      if (!parsed.ok) return
      expect(parsed.backup.records.length).toBe(Object.keys(s.world.records).length)
      const other = await fresh()
      await other.restore(parsed.backup)
      const back = await other.backup()
      expect(JSON.stringify([back.records, back.removed, back.settings])).toBe(JSON.stringify([parsed.backup.records, parsed.backup.removed, parsed.backup.settings]))
      other.close()
    }
    expect(indexOf(s.world).all('mark').length).toBeGreaterThan(10)
    expect((await s.backup()).removed.length).toBeGreaterThan(0)
  })
})
