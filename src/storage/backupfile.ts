import { RECORD_TYPES, type Rec, type RecType } from '../rules/types'
import { isWhole } from './check'

export const APP = 'study-studio-fresh'
/** 2: practice came in. 3: books and pictures, words for later and suggested subjects. A file of an earlier format still opens. An app from before it says the file is newer. */
export const FORMAT = 3

/** What's kept of a removed record: its id, kind, times and the time it went. */
export interface Removed {
  id: string; t: 'removed'; was: RecType; created?: string; changed?: string; removedAt: string
  names?: string[]; joinedTo?: string
}
export interface SettingRow { key: string; value: unknown }
export interface Backup { app: string; format: number; made: string; records: Rec[]; removed: Removed[]; settings: SettingRow[] }

export type Parsed = { ok: true; backup: Backup } | { ok: false; why: string }

const two = (n: number) => String(n).padStart(2, '0')

/** study-studio-backup-2026-12-28-1930.json, in the person's local time. */
export function backupName(at: Date): string {
  return `study-studio-backup-${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}-${two(at.getHours())}${two(at.getMinutes())}.json`
}

/** A damaged file, another kind of file or one from a newer version changes nothing and says why. */
export function parseBackup(text: string): Parsed {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    return { ok: false, why: "This file is damaged, so nothing was changed." }
  }
  const b = data as Partial<Backup> | null
  if (!b || typeof b !== 'object' || b.app !== APP) return { ok: false, why: "This isn't a Study Studio backup, so nothing was changed." }
  if (typeof b.format !== 'number') return { ok: false, why: 'This file is damaged, so nothing was changed.' }
  if (b.format > FORMAT) return { ok: false, why: 'This backup is from a newer version of the app. Update the app first. Nothing was changed.' }
  const fine = Array.isArray(b.records) && Array.isArray(b.removed) && Array.isArray(b.settings) &&
    b.records.every((r) => r && typeof r.id === 'string' && typeof r.n === 'number' && RECORD_TYPES.includes(r.t)) &&
    b.removed.every((r) => r && typeof r.id === 'string') &&
    b.settings.every((s) => s && typeof s.key === 'string')
  if (!fine) return { ok: false, why: 'This file is damaged, so nothing was changed.' }
  if (!isWhole(b as Backup)) return { ok: false, why: 'Something is missing from this file, so nothing was changed.' }
  return { ok: true, backup: b as Backup }
}

export interface Summary { subjects: number; theoryDone: number; marks: number; lastChange?: string }

export function summarise(b: Backup): Summary {
  const count = (t: RecType) => b.records.filter((r) => r.t === t).length
  const times = [...b.records.map((r) => r.changed ?? ''), ...b.removed.map((r) => r.removedAt)].filter(Boolean).sort()
  return {
    subjects: count('subject'),
    theoryDone: b.records.filter((r) => r.t === 'theory' && r.what === 'done').length,
    marks: count('mark'),
    lastChange: times[times.length - 1],
  }
}
