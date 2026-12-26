import type { Problem } from '../maptext'
import type { Write } from './types'

// Reads questions from text, the person's own or an AI's answer. It never throws and saves nothing.

export interface ReadQuestion {
  line: number; text: string; options: string[]; answer?: number; why?: string; subject?: string
  source: string; checked: boolean; sample: boolean; write?: Write; points?: string
  /** A place in passages. */
  passage?: number
}
export interface ReadPassage { title: string; text: string; line: number }
export interface QuestionsRead { questions: ReadQuestion[]; passages: ReadPassage[]; problems: Problem[] }

const KEYS = ['SOURCE', 'CHECKED', 'SAMPLE', 'PASSAGE', 'Q', 'ANSWER', 'WHY', 'SUBJECT', 'TYPE', 'POINTS'] as const
type Key = (typeof KEYS)[number]
type Line = { key: Key; value: string } | { letter: string; value: string } | { text: string }

interface Cover { source?: string; checked?: string; sample?: string }
interface Draft extends Cover {
  line: number; passage?: number; text: string; options: string[]; wrong?: { line: number; says: string }
  answer?: string; answerLine?: number; why?: string; subject?: string; type?: string; points?: string
}

const BOLD = '(?:\\*\\*|__)?'
const KEY_LINE = new RegExp(`^${BOLD}(${KEYS.join('|')})${BOLD}:${BOLD}(.*)$`)
const OPTION_LINE = new RegExp(`^${BOLD}([A-Z])${BOLD}\\)${BOLD}(.*)$`)
const plain = (line: string) => line.replace(/\*\*|__/g, '').trim()

/** If the bold marks went around the whole line, the pair that closed them goes too. */
function rest(line: string, value: string): string {
  const v = value.trim()
  const opened = /^(\*\*|__)/.exec(line)?.[1]
  return opened && v.endsWith(opened) && v.split(opened).length % 2 === 0 ? v.slice(0, -2).trim() : v
}

function readLine(line: string): Line {
  const k = KEY_LINE.exec(line)
  if (k) return { key: k[1] as Key, value: rest(line, k[2]) }
  const o = OPTION_LINE.exec(line)
  return o ? { letter: o[1], value: rest(line, o[2]) } : { text: line.trim() }
}

/** Only what's between QUESTIONS START and QUESTIONS END, if both are there. Lines keep their numbers. */
function between(lines: string[]): (string | null)[] {
  const start = lines.findIndex((l) => plain(l) === 'QUESTIONS START')
  const both = start !== -1 && lines.slice(start).some((l) => plain(l) === 'QUESTIONS END')
  let inside = !both
  return lines.map((l) => {
    const says = plain(l)
    if (says === 'QUESTIONS START' || says === 'QUESTIONS END') {
      if (both) inside = says === 'QUESTIONS START'
      return null
    }
    return inside ? l : null
  })
}

export function readQuestions(text: string): QuestionsRead {
  const passages: ReadPassage[] = []
  const questions: ReadQuestion[] = []
  const problems: Problem[] = []
  const problem = (line: number, says: string) => problems.push({ line, text: says })
  const top: Cover = {}
  let q: Draft | null = null
  let passage: number | undefined
  let reading: { title: string; line: number; lines: string[] } | null = null
  /** Adds a line to whatever the line above it was. */
  let carry: ((more: string) => void) | null = null

  const finish = () => {
    if (!q) return
    const d = q
    q = null
    carry = null
    const left = (says: string, line = d.line) => problem(line, `${says} This question was left out.`)
    const source = d.source ?? top.source
    if (d.wrong) return left(d.wrong.says, d.wrong.line)
    if (!source) return left('This question has no SOURCE.')
    if (!d.text) return left('There are no words after this Q.')
    const sample = (d.sample ?? top.sample)?.toLowerCase() === 'yes'
    const made: ReadQuestion = {
      line: d.line, text: d.text, options: d.options, why: d.why || undefined, subject: d.subject || undefined, source, sample,
      checked: !sample && (d.checked ?? top.checked)?.toLowerCase() === 'yes', passage: d.passage,
    }
    if (d.type !== undefined) {
      const type = d.type.toLowerCase()
      if (type !== 'short' && type !== 'essay') return left('TYPE is short or essay.')
      if (d.options.length || d.answer !== undefined) return left('A question to write out has no options and no ANSWER.')
      return void questions.push({ ...made, write: type, points: d.points || undefined })
    }
    if (d.options.length < 2) return left('This question has fewer than two options.')
    if (d.answer === undefined) return left('This question has no ANSWER.')
    const at = /^\(?([A-F])(?:[).:].*)?$/i.exec(plain(d.answer))?.[1].toUpperCase()
    const answer = at ? 'ABCDEF'.indexOf(at) : -1
    if (answer < 0 || answer >= d.options.length) return left("This ANSWER isn't one of the options.", d.answerLine)
    questions.push({ ...made, answer })
  }

  between(text.split(/\r\n|\r|\n/)).forEach((raw, i) => {
    const line = i + 1
    if (raw === null) return
    if (reading) {
      if (plain(raw) !== 'END PASSAGE') return void reading.lines.push(raw)
      passages.push({ title: reading.title, text: reading.lines.join('\n').trim(), line: reading.line })
      passage = passages.length - 1
      reading = null
      return
    }
    if (raw.trim() === '' || /^\s*(```|~~~)/.test(raw)) return
    if (plain(raw) === 'NO PASSAGE') {
      finish()
      passage = undefined
      return
    }
    if (plain(raw) === 'END PASSAGE') return void problem(line, "There's no passage above this to end, so it was left out.")
    const l = readLine(raw)
    if ('letter' in l) {
      const now: Draft | null = q
      // Once the answer or the reasons have begun, a line such as "A) is too wide" belongs to them.
      if (now && now.answer === undefined && now.why === undefined && now.points === undefined && now.subject === undefined) {
        const d: Draft = now
        const at = d.options.length
        if ('ABCDEF'.charAt(at) === l.letter) {
          d.options.push(l.value)
          carry = (more) => { d.options[at] = join(d.options[at], more) }
          return
        }
        d.wrong ??= { line, says: at === 6 ? 'A question has at most six options, A to F.' : `Option ${l.letter} isn't the next one here. Options run from A, in order.` }
        return
      }
    }
    if ('key' in l) {
      if (l.key === 'PASSAGE') {
        finish()
        reading = { title: l.value, line, lines: [] }
        return
      }
      if (l.key === 'Q') {
        finish()
        const d: Draft = { line, passage, text: l.value, options: [] }
        q = d
        carry = (more) => { d.text = join(d.text, more) }
        return
      }
      const field = l.key.toLowerCase() as 'source' | 'checked' | 'sample' | 'answer' | 'why' | 'subject' | 'type' | 'points'
      const d = q as Draft | null
      if (field === 'source' || field === 'checked' || field === 'sample') {
        const cover: Cover = d ?? top
        cover[field] = l.value
        carry = (more) => { cover[field] = join(cover[field] ?? '', more) }
        return
      }
      if (!d) return void problem(line, `There's no question above this ${l.key}, so it was left out.`)
      if (field === 'answer' && d.answer !== undefined) d.wrong ??= { line, says: 'This question has more than one ANSWER.' }
      if (field === 'answer') d.answerLine = line
      d[field] = d[field] === undefined ? l.value : join(d[field] as string, l.value)
      carry = (more) => { d[field] = join(d[field] as string, more) }
      return
    }
    if (carry) carry(raw.trim())
    else problem(line, "This line isn't part of a question, so it was left out.")
  })
  finish()
  const never = reading as { line: number } | null
  if (never) problem(never.line, 'This passage never ends. Put END PASSAGE on a line of its own after it. Everything from here on was left out.')
  problems.sort((a, b) => a.line - b.line)
  return { questions, passages, problems }
}

const join = (a: string, b: string) => (a ? `${a}\n${b}` : b)
