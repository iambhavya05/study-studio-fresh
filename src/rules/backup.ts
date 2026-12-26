import { dayOf, daysBetween, showDay } from './days'
import { indexOf } from './index'
import type { Day, World } from './types'

/** "Last backup: never", or its day. */
export function lastBackupLine(world: World): string {
  const b = world.settings.lastBackup
  return `Last backup: ${b ? showDay(b.day) : 'never'}`
}

/** The days of what practice has made since the last backup: questions added, and sets finished. */
function practised(world: World): Day[] {
  const ix = indexOf(world)
  const last = world.settings.lastBackup
  const items = ix.all('item').filter((r) => r.n > (last?.n ?? 0)).map((r) => r.created)
  // A set can be started before a backup and finished after it, so its end decides.
  const sets = ix.all('set').filter((s) => s.stage === 'done' && s.ended && !(last && Date.parse(s.ended) <= Date.parse(last.at))).map((s) => s.ended)
  return [...items, ...sets].filter((at): at is string => at !== undefined).map((at) => dayOf(new Date(at)))
}

/** Marks, theory days or practice not in a backup, the oldest of them seven days old. */
export function backUpToday(world: World, today: Day): boolean {
  const since = world.settings.lastBackup?.n ?? 0
  const ix = indexOf(world)
  const days = [...[...ix.all('mark'), ...ix.all('theory')].filter((r) => r.n > since).map((r) => r.day), ...practised(world)].sort()
  return days.length > 0 && daysBetween(days[0], today) >= 7
}
