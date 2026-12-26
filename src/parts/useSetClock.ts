import { useEffect } from 'react'
import type { NewId } from '../rules/apply'
import { dayOf } from '../rules/days'
import { endTimed } from '../rules/practice/act'
import { stockOf } from '../rules/practice/stock'
import type { World } from '../rules/types'

/** Ends a timed set when its clock reaches zero, whatever is on the screen, and as soon as the app is open again. */
export function useSetClock(world: World | null, clock: () => Date, update: ((fn: (world: World, newId: NewId) => World) => void) | undefined): void {
  const ends = world ? stockOf(world).sets.filter((s) => s.stage === 'open' && s.until).map((s) => Date.parse(s.until as string)) : []
  const next = ends.length ? Math.min(...ends) : null
  useEffect(() => {
    if (next === null || !update) return
    const check = () => {
      const now = clock().getTime()
      if (now >= next) update((w, id) => endTimed(w, id, now, dayOf))
    }
    check()
    const timer = setInterval(check, 500)
    document.addEventListener('visibilitychange', check)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', check)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [next, clock, Boolean(update)])
}
