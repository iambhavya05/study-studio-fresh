import { useRef, useState } from 'react'
import type { FileKind } from '../../rules/books/types'
import { Button } from '../ui'

export const STAYS = 'Stays on this device. Never uploaded, and not in the backup, so keep the original.'
const ACCEPT: Record<FileKind, string> = { pdf: 'application/pdf,.pdf', picture: 'image/jpeg,image/png,image/webp' }

/** A button that opens the phone's own way to choose a file. stays: says where the file goes. */
export function PickFile({ label, kind, onFile, stays = true, name }: { label: string; kind: FileKind; onFile: (file: File) => Promise<void> | void; stays?: boolean; name?: string }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const chosen = async (file: File | undefined) => {
    if (!file) return
    setBusy(true)
    try {
      await onFile(file)
    } finally {
      setBusy(false)
      // So that the same file can be chosen again.
      if (input.current) input.current.value = ''
    }
  }
  return (
    <div className="pick">
      <Button small label={name} disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Adding it.' : label}</Button>
      <input ref={input} hidden type="file" accept={ACCEPT[kind]} aria-label={name ?? label} onChange={(e) => { void chosen(e.target.files?.[0]) }} />
      {stays ? <p className="quiet">{STAYS}</p> : null}
    </div>
  )
}
