import { useEffect, useState } from 'react'
import type { SetRec } from '../../rules/practice/types'
import { useApp } from '../context'

const two = (n: number) => String(n).padStart(2, '0')

/** How many seconds are left. The end is a moment, so closing the app doesn't stop it. */
export function useLeft(set: SetRec): number | null {
  const app = useApp()
  const [, tick] = useState(0)
  const until = set.stage === 'open' ? set.until : undefined
  useEffect(() => {
    if (!until) return
    const timer = setInterval(() => tick((n) => n + 1), 500)
    return () => clearInterval(timer)
  }, [until])
  return until ? Math.max(0, Math.ceil((Date.parse(until) - app.now().getTime()) / 1000)) : null
}

/** The clock. It stays in view, and isn't read out at every tick. */
export function Clock({ left }: { left: number | null }) {
  if (left === null) return null
  return <p className="clock" role="timer" aria-live="off" aria-label="Time left">{`${Math.floor(left / 60)}:${two(left % 60)}`}</p>
}

/** Two minutes are left, in a set that had more than that. */
export const isLow = (set: SetRec, left: number | null): boolean => left !== null && left <= 120 && (set.limit ?? 0) > 120
