import { mapLookup } from './apply'
import { indexOf } from './index'
import { readMapText, type ReadConnection, type ReadJoin, type ReadResult, type ReadSubject } from './maptext'
import { nameKey } from './names'
import type { ConnectionType, World } from './types'

// Reading an AI's answer: the map text reader, with the lines tidied first. Line numbers count from the first line pasted.

export interface AnswerRow {
  key: string; name: string; why?: string
  /** Where it goes: the names it's part of, or nothing for the one being broken down. */
  under: string[]
  /** existing: already on the map. mentioned: only named beside another one. */
  is: 'new' | 'existing' | 'mentioned'
}
export interface Answer { rows: AnswerRow[]; notes: string[]; problems: { line: number; text: string }[]; joins: ReadJoin[]; read: ReadResult }

const KNOWN = /^(?:SUBJECT|PART OF|NEEDED BEFORE THIS|RELATED TO|SAME AS|WHY|ASK|TRY|FROM|PARTS FROM)\s*:/i
const keyOf = (line: string, key: string): string | undefined => new RegExp(`^\\s*${key}\\s*:(.*)$`, 'i').exec(line)?.[1].trim()
const quiet = (name: string) => nameKey(name.replace(/^["\u201c\u2018']+|["\u201d\u2019']+$/g, ''))

/** Takes off bullets, numbering, bold, headings, quote marks and code fences. How far in the line starts stays. */
export function tidyLine(raw: string): string {
  if (/^\s*(?:```|~~~)/.test(raw)) return ''
  const [, space, rest] = /^(\s*)(.*)$/.exec(raw) as unknown as [string, string, string]
  let text = rest
  for (let was = ''; was !== text;) {
    was = text
    text = text.replace(/^(?:>+|#{1,6}(?=\s)|[-*+\u2022\u25e6\u25aa\u2013](?=\s)|\d{1,3}[.)](?=\s)|["\u201c\u201d](?=\S))\s*/u, '')
  }
  text = text.replace(/\*\*|__|`/g, '').replace(/^\*(\S.*?)\*(?=\s|$|:)/, '$1').replace(/^_(\S.*?)_(?=\s|$|:)/, '$1')
  return text.trim() ? space + text.trimEnd() : ''
}

interface Prepared { text: string; notes: string[]; problems: { line: number; text: string }[]; loose: Map<number, string> }

/** Puts the answer into the form that the reader knows, with each line where it was. */
function prepare(answer: string, isTarget: (name: string) => boolean): Prepared {
  const notes: string[] = []
  const problems: Prepared['problems'] = []
  const loose = new Map<number, string>()
  let lines = answer.split(/\r\n|\r|\n/).map(tidyLine)
  const start = lines.findIndex((l) => /^\s*MAP START\b/i.test(l))
  const end = lines.findIndex((l, i) => i > start && /^\s*MAP END\b/i.test(l))
  if (start < 0) notes.push("There's no MAP START in this answer, so all of it was read.")
  else if (end < 0) notes.push("There's no MAP END in this answer, so it was read to its last line.")
  lines = lines.map((l, i) => (i <= start || (end >= 0 && i >= end) ? '' : l))
  if (!lines.some((l) => keyOf(l, 'SUBJECT') !== undefined)) {
    return { text: lines.map((l) => (/^\s*MAP (?:START|END)\b/i.test(l) ? '' : l)).join('\n'), notes, problems, loose }
  }
  const text = lines.map((line, i) => {
    const words = line.trim()
    if (!words) return ''
    if (!KNOWN.test(words)) {
      const key = /^([A-Za-z][A-Za-z ]{0,30}?)\s*:/.exec(words)?.[1]
      problems.push({ line: i + 1, text: `${key ? `"${key}"` : 'This line'} wasn't understood, so it was left out.` })
      return ''
    }
    const subject = keyOf(words, 'SUBJECT')
    if (subject !== undefined) {
      if (!subject) problems.push({ line: i + 1, text: 'This SUBJECT has no name, so it was left out.' })
      return subject
    }
    const place = keyOf(words, 'PART OF')
    if (place === undefined) return `  ${words}`
    // The one being broken down is where everything goes anyway.
    const places = place.split(';').map((p) => p.trim()).filter(Boolean)
    const others = places.filter((p) => !isTarget(p))
    loose.set(i + 1, places.length ? 'said' : 'empty')
    return others.length ? `  PART OF: ${others.join('; ')}${others.length < places.length ? '; \u0000' : ''}` : ''
  })
  return { text: text.join('\n'), notes, problems, loose }
}

/** Reads an answer that breaks down target, a subject or an objective. Saves nothing and never throws. */
export function readAnswer(world: World, answer: string, target: string): Answer {
  const ix = indexOf(world)
  const o = ix.objective(target)
  const label = o ? o.words : ix.name(target)
  const isTarget = (name: string) => (o ? quiet(name) === quiet(o.words) : ix.find(name) === target || quiet(name) === quiet(label))
  const { text, notes, problems, loose } = prepare(answer, isTarget)
  // A subject that names the one being broken down among others goes under both.
  const both = new Set<number>()
  const clean = text.split('\n').map((l, i) => { if (!l.includes('\u0000')) return l; both.add(i + 1); return l.replace('; \u0000', '') }).join('\n')
  const read = readMapText(clean, { map: mapLookup(world), target: o ? undefined : target, mentions: true })
  const nameAt = (line: number) => [...read.subjects].filter((s) => s.line <= line).sort((a, b) => b.line - a.line)[0]?.name ?? ''
  for (const p of read.problems) {
    const lost = /^"(.*)" isn't in the text or on the map/.exec(p.text)?.[1]
    problems.push(lost ? { line: p.line, text: `"${lost}" isn't on your map, so ${nameAt(p.line)} goes under ${label}.` } : p)
  }
  const withSubjects = loose.size > 0 || /^\s*SUBJECT\s*:/im.test(answer.split(/\r\n|\r|\n/).map(tidyLine).join('\n'))
  if (withSubjects) {
    const said = [...loose].filter(([, how]) => how === 'said').map(([line]) => line)
    read.subjects.forEach((s) => {
      const next = Math.min(...read.subjects.filter((x) => x.line > s.line).map((x) => x.line), Infinity)
      if (!said.some((line) => line > s.line && line < next)) notes.push(`${s.name} has no PART OF, so it goes under ${label}.`)
    })
  }
  for (const line of both) {
    const s = read.subjects.find((x) => x.name === nameAt(line))
    if (s && !read.connections.some((c) => c.type === 'part' && c.from === s.ref && c.to === null)) read.connections.push({ type: 'part', from: s.ref, to: null, line })
  }
  problems.sort((a, b) => a.line - b.line)
  const refName = (ref: string) => read.subjects.find((s) => s.ref === ref)?.name ?? (ref.startsWith('@') ? ix.name(ref.slice(1)) : ref)
  const top = o ? null : `@${target}`
  const rows: AnswerRow[] = read.subjects.filter((s) => s.existing !== target).map((s) => ({
    key: s.ref, name: s.name, why: s.why, is: s.existing ? 'existing' : 'new',
    under: read.connections.filter((c) => c.type === 'part' && c.from === s.ref && c.to !== null && c.to !== top).map((c) => refName(c.to as string)),
  }))
  const names = new Set<string>()
  for (const m of read.mentions) {
    if (names.has(nameKey(m.name))) continue
    names.add(nameKey(m.name))
    rows.push({ key: `m:${nameKey(m.name)}`, name: m.name, is: 'mentioned', under: [] })
  }
  return { rows, notes, problems, joins: read.joins, read }
}

/** The first seven are ticked. More than that, and what's only mentioned, waits for the person. */
export function firstTicks(rows: AnswerRow[]): Set<string> {
  return new Set(rows.filter((r) => r.is !== 'mentioned').slice(0, 7).map((r) => r.key))
}

const LEFT: Record<ConnectionType, (a: string, b: string) => string> = {
  part: (a, b) => `${a} goes in ${b}, which isn't ticked.`,
  before: (a, b) => `${a} needs ${b}, which isn't on your map yet.`,
  related: (a, b) => `${a} is related to ${b}, which isn't on your map yet.`,
}

export interface Chosen { subjects: ReadSubject[]; connections: ReadConnection[]; /** One line for each connection that's left out. */ left: string[] }

/** What the ticks would add. A connection to a name that isn't ticked is left out, and said. */
export function chosen(a: Answer, ticks: ReadonlySet<string>, target: string, isObjective: boolean): Chosen {
  const { read } = a
  const left = new Set<string>()
  const byRef = new Map(read.subjects.map((s) => [s.ref, s]))
  const top = isObjective ? null : `@${target}`
  const isHere = (ref: string | null) => ref === null || ref === top || ticks.has(ref) || (ref.startsWith('@') && !byRef.has(ref))
  const nameOf = (ref: string) => byRef.get(ref)?.name ?? ref
  // One that was on the map already is only connected. It keeps everything else as it is.
  const subjects: ReadSubject[] = read.subjects.filter((s) => ticks.has(s.ref)).map((s) => (s.existing ? { ...s, why: undefined, ask: undefined, try: undefined, otherNames: [] } : s))
  const connections: ReadConnection[] = []
  for (const c of read.connections) {
    const own = c.type === 'before' ? c.to as string : c.from
    const other = c.type === 'before' ? c.from : c.to
    if (!isHere(own) || own === top) continue
    if (isHere(other)) connections.push(c)
    else left.add(LEFT[c.type](nameOf(own), nameOf(other as string)))
  }
  for (const m of read.mentions) {
    if (!isHere(m.by)) continue
    const ref = `m:${nameKey(m.name)}`
    if (!ticks.has(ref)) left.add(LEFT[m.type](nameOf(m.by), m.name))
    else {
      if (!subjects.some((s) => s.ref === ref)) subjects.push({ ref, name: m.name, otherNames: [], line: m.line })
      connections.push(m.type === 'before' ? { type: 'before', from: ref, to: m.by, line: m.line } : { type: 'related', from: m.by, to: ref, line: m.line })
    }
  }
  // One whose place isn't ticked goes under the one being broken down.
  for (const s of subjects) {
    if (s.ref.startsWith('m:') || s.existing || connections.some((c) => c.type === 'part' && c.from === s.ref)) continue
    connections.push({ type: 'part', from: s.ref, to: null, line: s.line })
  }
  return { subjects, connections, left: [...left] }
}
