import { daysBetween, showDay } from './days'
import { indexOf } from './index'
import type { Day, World } from './types'

/** "Last backup: never", or its day. */
export function lastBackupLine(world: World): string {
  const b = world.settings.lastBackup
  return `Last backup: ${b ? showDay(b.day) : 'never'}`
}

/** Marks or theory days not in a backup, the oldest of them seven days old. */
export function backUpToday(world: World, today: Day): boolean {
  const since = world.settings.lastBackup?.n ?? 0
  const ix = indexOf(world)
  const days = [...ix.all('mark'), ...ix.all('theory')].filter((r) => r.n > since).map((r) => r.day).sort()
  return days.length > 0 && daysBetween(days[0], today) >= 7
}
