import { useEffect } from 'react'
import { useApp } from './context'

/** How long something is on the screen, added up over every visit. Time in the background doesn't count. */
export function useSeconds(id: string, keep: (seconds: number) => void): void {
  const app = useApp()
  useEffect(() => {
    let since: number | null = document.visibilityState === 'hidden' ? null : app.now().getTime()
    const add = () => {
      if (since === null) return
      const now = app.now().getTime()
      const seconds = Math.round((now - since) / 1000)
      since = now
      if (seconds > 0) keep(seconds)
    }
    const onChange = () => {
      if (document.visibilityState === 'hidden') {
        add()
        since = null
      } else if (since === null) since = app.now().getTime()
    }
    document.addEventListener('visibilitychange', onChange)
    return () => {
      document.removeEventListener('visibilitychange', onChange)
      add()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])
}
