import { useId, useState } from 'react'
import { backUpToday, lastBackupLine } from '../rules/backup'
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
  `${s.subjects} subjects, theory done on ${s.theoryDone}, ${s.marks} marks. Last change: ${when(s.lastChange)}.`

/** "Restore a backup": choose a file, compare, then replace or keep. */
export function RestorePanel() {
  const app = useApp()
  const id = useId()
  const [open, setOpen] = useState(false)
  const [why, setWhy] = useState('')
  const [file, setFile] = useState<{ backup: Backup; here: Summary } | null>(null)
  const [done, setDone] = useState('')

  const choose = async (f: File | undefined) => {
    setWhy('')
    setDone('')
    if (!f) return
    const parsed = parseBackup(await f.text())
    if (!parsed.ok) return setWhy(parsed.why)
    setFile({ backup: parsed.backup, here: summarise(await app.store.backup()) })
  }
  const replace = async () => {
    if (!file) return
    const world = afterRestore(await app.store.restore(file.backup))
    await app.store.save(world)
    app.replace(world)
    setFile(null)
    setOpen(false)
    setDone('Restored. "Undo the restore" is on Today until your next backup.')
  }

  const undo = async () => {
    const back = await app.store.undoRestore()
    setDone('')
    if (!back) return
    const world = afterRestore(back)
    await app.store.save(world)
    app.replace(world)
  }

  return (
    <div className="restore">
      {app.store.undoReady ? <Button small onClick={undo}>Undo the restore</Button> : null}
      {!open ? <Button small onClick={() => setOpen(true)}>Restore a backup</Button> : null}
      {open && !file ? (
        <div className="box">
          <label htmlFor={id}>Choose a backup file</label>
          <input id={id} type="file" accept="application/json,.json" onChange={(e) => choose(e.target.files?.[0])} />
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
            <Button main onClick={replace}>Replace what's here</Button>
            <Button onClick={() => { setFile(null); setOpen(false) }}>Keep what's here</Button>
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
  const backUp = async () => {
    setBusy(true)
    try {
      app.replace(await downloadBackup(app.store, world, app.now()))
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
      <RestorePanel />
    </section>
  )
}
