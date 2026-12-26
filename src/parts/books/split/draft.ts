import type { Mode } from '../../../rules/books/split'
import type { Row } from '../../../rules/books/rows'

/** A split while it's being changed. It's kept as it is, so closing the app loses none of it. Nothing of it is in use before it's saved. */
export interface SplitDraft {
  rows: Row[]
  /** How far into the PDF's contents list the rows go. */
  depth: number
  /** Something was changed here by hand since the rows were made. */
  dirty: boolean
  leftOut: number
  place?: string
  mode?: Mode
  printed?: number
  problems?: { line: number; text: string }[]
  /** The next number for the key of a new row. */
  next: number
}

export const draftBox = (file: string): string => `split/${file}`

export function readDraft(text: string | undefined): SplitDraft | undefined {
  if (!text) return undefined
  try {
    const d = JSON.parse(text) as SplitDraft
    return Array.isArray(d.rows) ? d : undefined
  } catch {
    return undefined
  }
}
