// The shapes the rules work on. Every record has an id and an order number n
// ("added first" means the smaller n). src/storage adds the times.

import type { BookRec } from './books/types'
import { BOOK_TYPES } from './books/types'
import type { DayNumbers, PackPart, PracticeRec } from './practice/types'
import { PRACTICE_TYPES } from './practice/types'

export type Day = string // YYYY-MM-DD, the person's local calendar day
export type MarkWord = 'yes' | 'partly' | 'notyet'
export type Uses = 'ASK' | 'TRY' | 'OWN QUESTION'
export type ConnectionType = 'part' | 'before' | 'related'
export type Step = 'read' | 'try' | 'look' | 'after'

export interface Base { id: string; n: number; created?: string; changed?: string }

export interface ObjectiveRec extends Base {
  t: 'objective'
  words: string
  kind: string
  day?: Day
  dayOwn?: boolean
  line?: string
  pack?: string
  paper?: string
  closed?: boolean
}
export interface SubjectRec extends Base { t: 'subject' }
export interface NameRec extends Base { t: 'name'; subject: string; text: string; main: boolean }
/** A WHY, ASK or TRY from map text. by is "person" or "pack/paper". */
export interface DetailRec extends Base { t: 'detail'; subject: string; key: 'why' | 'ask' | 'try'; text: string; by: string }
/** part: from is part of to. before: from is needed before to. related: from is related to to. */
export interface ConnectionRec extends Base { t: 'connection'; type: ConnectionType; from: string; to: string; by: string; source?: string }
export interface MarkRec extends Base { t: 'mark'; subject: string; day: Day; mark: MarkWord; uses: Uses; question: string; written: string; objective?: string }
export interface TheoryRec extends Base { t: 'theory'; subject: string; what: 'start' | 'done'; day: Day }
export interface NoteRec extends Base { t: 'note'; subject: string; text: string }
export interface AiNoteRec extends Base { t: 'ainote'; subject: string; text: string; checked: boolean }
export interface LinkRec extends Base { t: 'link'; subject: string; url: string; title: string }
export interface SessionRec extends Base {
  t: 'session'; subject: string; objective?: string; step: Step; open: boolean
  written: string; line: string; nextQuestion: string; question: string; uses: Uses; seconds: number; mark?: string
}
export interface OwnQuestionRec extends Base { t: 'ownquestion'; subject: string; text: string }
export interface QuestionRec extends Base { t: 'question'; subject: string; text: string }
export interface PutOffRec extends Base { t: 'putoff'; subject: string; day: Day }

/** A subject from an AI's answer that the person hasn't accepted yet. Until then it counts in nothing. */
export interface SuggestedRec extends Base { t: 'suggested'; subject: string }
/** A word kept for later. It isn't on the map yet. from: the subject it was found in. */
export interface LaterRec extends Base { t: 'later'; text: string; from?: string }

export type Rec =
  | ObjectiveRec | SubjectRec | NameRec | DetailRec | ConnectionRec | MarkRec | TheoryRec | NoteRec
  | AiNoteRec | LinkRec | SessionRec | OwnQuestionRec | QuestionRec | PutOffRec | SuggestedRec | LaterRec | PracticeRec | BookRec
export type RecType = Rec['t']
export const RECORD_TYPES: RecType[] = [
  'objective', 'subject', 'name', 'detail', 'connection', 'mark', 'theory', 'note',
  'ainote', 'link', 'session', 'ownquestion', 'question', 'putoff', 'suggested', 'later', ...PRACTICE_TYPES, ...BOOK_TYPES,
]

export interface Settings {
  nextN: number
  front?: { objective: string; day: Day }
  lastBackup?: { at: string; day: Day; n: number }
  persistAsked?: boolean
  /** Today's number for an objective, such as 6 passages. It stays until it's changed. */
  dayNumber?: Record<string, { unit: string; count: number }>
  /** "Only this subject today", until midnight. */
  onlyToday?: { objective: string; subject: string; day: Day }
  /** The subjects opened last, the latest first. */
  opened?: string[]
  /** What's typed in a box and not used yet, by box. It's kept as it's typed, so closing the app loses none of it. */
  typed?: Record<string, string>
}

/** joined: for a subject that has just gone because it was joined to another one, the id of that one. The store keeps it. */
export interface World { records: Readonly<Record<string, Rec>>; settings: Settings; joined?: Record<string, string> }

export const emptyWorld = (): World => ({ records: {}, settings: { nextN: 1 } })

// Packs and kinds, as read from their JSON files.
export interface Source { title: string; url?: string; label: string }
export interface Paper { code: string; name: string; from: string; syllabus: string[] }
export interface Pack {
  id: string; name: string; otherNames: string[]; examDay: Day; examDayNote?: string
  minutes: number; maxMarks: number; mode: string; checkedOn: Day
  sources: Record<string, Source>
  facts: { name: string; value: string; from: string }[]
  keepReturning?: string[]
  webLinks?: { subject: string; title: string; url: string }[]
  parts?: PackPart[]
  dayNumbers?: DayNumbers[]
  passageSteps?: { from: string; steps: string[] }
  defaultPaper: string
  papers: Paper[]
}
export interface Kind {
  id: string; name: string; words: string[]; forPacks?: boolean; done: string; uses: Uses; try: string
  readFirst: boolean; afterRead: string; afterTry: string; line: string; mark: string
}
export interface Kinds { fallback: string; kinds: Kind[] }

/** What the rules are given besides the world: the packs, the kinds and the day. */
export interface Ctx { packs: Pack[]; kinds: Kinds; today: Day }
