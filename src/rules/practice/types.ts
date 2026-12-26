import type { Base, Day } from '../types'

// The shapes of practice. A record holds what stays as it is. What can change by itself later, such as
// whether a question is checked or the reason for a wrong answer, is a small record of its own.

export interface Marking { right: number; wrong: number; blank: number }
export interface ChoicePart {
  id: string; name: string; kind: 'choice'; subjects: 'all' | string[]; questions: number; options: number
  minutes: number; minutesFrom: string; maxMarks: number; marking: Marking; groupBy: 'passage' | 'question'
}
export interface WrittenPart { id: string; name: string; kind: 'written'; subjects: 'all' | string[]; minutes: number; minutesFrom: string; maxMarks: number }
export type PackPart = ChoicePart | WrittenPart
export interface DayNumbers { unit: string; choices: number[]; from: string }

export type Write = 'short' | 'essay'
export type Reason = 'unknown' | 'misread' | 'guessed' | 'time'

export interface PassageRec extends Base { t: 'passage'; title: string; text: string }
/** A practice question. answer is a place in options. write: to write out, with points and no options. */
export interface ItemRec extends Base {
  t: 'item'; text: string; options: string[]; answer?: number; why?: string; source: string; checked: boolean; sample: boolean
  /** The subject, if it was on the map when the question was added, and the name it was given. */
  subject?: string; subjectName?: string
  passage?: string; write?: Write; points?: string
}
/** value: the subject's id, or the day it was checked or set aside. */
export interface ItemFactRec extends Base { t: 'itemfact'; item: string; what: 'subject' | 'checked' | 'aside'; value: string }

/** A paper the person has. Only its numbers and letters are kept here, never its questions. */
export interface PaperInfo { name: string; options: number; passages: number; keyCame: boolean }
/** open: being answered. key: a paper waiting for its key. done: marked. */
export interface SetRec extends Base {
  t: 'set'; objective: string; part?: string; way: 'timed' | 'slowly'; stage: 'open' | 'key' | 'done'
  /** The number of the question on the screen. */
  at: number
  started: string; ended?: string
  /** The moment the clock reaches zero, and how many seconds it started from. */
  until?: string; limit?: number
  marking?: Marking; session?: string; paper?: PaperInfo
}
/** One question of a set. day and seq are there once it's known whether the answer is right. seq is its place among the marks. */
export interface AnswerRec extends Base {
  t: 'answer'; set: string; no: number; item?: string; choice?: number; out: number[]; open: boolean; seconds: number; day?: Day; seq?: number
}
/** The right letter of one number of a paper. */
export interface KeyRec extends Base { t: 'key'; set: string; no: number; choice: number }
/** What the person says of an answer: its reason, a subject, one line, or the day they could do it. */
export interface AboutRec extends Base { t: 'about'; set: string; no: number; what: 'reason' | 'subject' | 'line' | 'done'; value: string }

export type PracticeRec = PassageRec | ItemRec | ItemFactRec | SetRec | AnswerRec | KeyRec | AboutRec
export const PRACTICE_TYPES: PracticeRec['t'][] = ['passage', 'item', 'itemfact', 'set', 'answer', 'key', 'about']

export const REASONS: { id: Reason; label: string }[] = [
  { id: 'unknown', label: "Didn't know" }, { id: 'misread', label: 'Misread' },
  { id: 'guessed', label: 'Guessed' }, { id: 'time', label: 'Ran out of time' },
]
export const letter = (choice: number): string => 'ABCDEF'.charAt(choice)
