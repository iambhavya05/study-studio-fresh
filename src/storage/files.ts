import type { FileInfo, FileKind } from '../rules/books/types'

/** A file as it's kept on this device: whole, under its fingerprint, with its name. It never goes in the backup. */
export interface KeptFile extends FileInfo { blob: Blob }

const EDGE = 64 * 1024
const PICTURES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
export const PDF = 'application/pdf'

/** A file's fingerprint: the SHA-256 of its size and its first and last 64 KB. */
export async function fingerprint(file: Blob): Promise<string> {
  const size = new TextEncoder().encode(`${file.size}\n`)
  const first = new Uint8Array(await file.slice(0, EDGE).arrayBuffer())
  const last = new Uint8Array(await file.slice(Math.max(0, file.size - EDGE)).arrayBuffer())
  const all = new Uint8Array(size.length + first.length + last.length)
  all.set(size)
  all.set(first, size.length)
  all.set(last, size.length + first.length)
  const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', all))
  return [...sum].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/** What kind of file the person chose, by what the phone says it is or by the end of its name. */
export function kindOfFile(file: { name: string; type: string }): { kind: FileKind; type: string } | undefined {
  const end = /\.([a-z]+)$/i.exec(file.name)?.[1].toLowerCase() ?? ''
  if (file.type === PDF || (!file.type && end === 'pdf') || end === 'pdf') return { kind: 'pdf', type: PDF }
  const type = Object.values(PICTURES).includes(file.type) ? file.type : PICTURES[end]
  return type ? { kind: 'picture', type } : undefined
}

/** A file's name without its ending, as it's shown. */
export const plainName = (name: string): string => name.replace(/\.(pdf|jpe?g|png|webp)$/i, '').trim() || name
