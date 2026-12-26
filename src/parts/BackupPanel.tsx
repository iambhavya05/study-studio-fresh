import { useId, useState } from 'react'
import { backUpToday, lastBackupLine } from '../rules/backup'
import { listKept } from '../rules/books/files'
import { dayOf, showDay } from '../rules/days'
import { parseBackup, summarise, type Backup, type Summary } from '../storage/backupfile'
import { afterRestore, downloadBackup } from '../storage/keep'
import { useApp } from './context'
import { Button } from './ui'

const two = (n: number) => String(n).padStart(2, '0')
function when(iso?: string): string {
  if (!iso) return 'none'
  const d = new Date(iso)
  return `${showDay(dayOf(d))}, ${two(d.getHours())}:${two(d.getMinutes())}`
}
const describe = (s: Summary) =>
  `Subjects: ${s.subjects}. Theory done: ${s.theoryDone}. Marks: ${s.marks}. Last change: ${when(s.lastChange)}.`

/** "Restore a backup": choose a file, compare, then replace or keep. */
export function RestorePanel() {
  const app = useApp()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [why, setWhy] = useState('')
  const [file, setFile] = useState<{ backup: Backup; here: Summary } | null>(null)
  const [done, setDone] = useState('')
  const [busy, setBusy] = useState(false)

  const choose = async (f: File | undefined) => {
    setWhy('')
    setDone('')
    if (!f) return
    try {
      const parsed = parseBackup(await f.text())
      if (!parsed.ok) return setWhy(parsed.why)
      setFile({ backup: parsed.backup, here: summarise(await app.store.backup()) })
    } catch {
      setWhy("This file couldn't be read, so nothing was changed.")
    }
  }
  /** Replaces everything, or says why nothing was changed. */
  const swap = async (work: () => Promise<unknown>, says: string) => {
    setBusy(true)
    setWhy('')
    try {
      await work()
      app.update((w, id) => listKept(afterRestore(w), id, [...app.store.kept.values()]))
      setFile(null)
      setOpen(false)
      setDone(says)
    } catch {
      setWhy("This couldn't be put in place, so nothing was changed. The device may be full.")
    } finally {
      setBusy(false)
    }
  }
  const replace = (backup: Backup) => swap(() => app.store.restore(backup), 'Restored. "Undo the restore" is on Today until your next backup.')
  const undo = () => swap(() => app.store.undoRestore(), '')

  return (
    <div className="restore">
      {app.store.undoReady ? <Button small onClick={undo} disabled={busy}>Undo the restore</Button> : null}
      {!open ? <Button small onClick={() => setOpen(true)}>Restore a backup</Button> : null}
      {open && !file ? (
        <div className="box">
          <label htmlFor={id}>Choose a backup file</label>
          {/* Any file can be chosen: some phones don't know a backup by its kind, and would grey it out. */}
          <input id={id} type="file" onChange={(e) => choose(e.target.files?.[0])} />
        </div>
      ) : null}
      {why ? <p role="alert">{why}</p> : null}
      {done ? <p role="status">{done}</p> : null}
      {file ? (
        <div className="compare" role="group" aria-label="Restore a backup">
          <h3>On this device</h3>
          <p>{describe(file.here)}</p>
          <h3>In the file</h3>
          <p>{describe(summarise(file.backup))}</p>
          <div className="row">
            <Button onClick={() => replace(file.backup)} disabled={busy}>Replace what's here</Button>
            <Button onClick={() => { setFile(null); setOpen(false) }} disabled={busy}>Keep what's here</Button>
          </div>
        </div>
      ) : null}
    </div>
  )
}

/** Backup on Today: the last backup, "Back up", "Restore a backup" and "Undo the restore". */
export function BackupPanel() {
  const app = useApp()
  const { world, ctx } = app
  const [busy, setBusy] = useState(false)
  const [failed, setFailed] = useState(false)
  const backUp = async () => {
    setBusy(true)
    setFailed(false)
    try {
      const last = await downloadBackup(app.store, app.now())
      app.update((w) => ({ ...w, settings: { ...w.settings, lastBackup: last } }))
      await app.store.forgetUndo().catch(() => undefined)
    } catch {
      setFailed(true)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="backup" aria-label="Backup">
      <p>{lastBackupLine(world)}</p>
      {backUpToday(world, ctx.today) ? <p className="nudge">Back up today.</p> : null}
      <div className="row">
        <Button small onClick={backUp} disabled={busy}>Back up</Button>
      </div>
      {failed ? <p role="alert">The backup couldn't be made. Try again.</p> : null}
      <RestorePanel />
    </section>
  )
}
