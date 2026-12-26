import { indexOf } from '../rules/index'
import { joinProblem, ONE } from '../rules/join'
import type { ReadJoin } from '../rules/maptext'
import { useApp } from './context'
import { Tick } from './ui'

export const joinKey = (j: ReadJoin): string => `${j.name}|${j.other}`

/** SAME AS with the name of a different subject. Joining them waits for a tick. */
export function JoinTicks({ joins, ticks, onTick }: { joins: ReadJoin[]; ticks: ReadonlySet<string>; onTick: (key: string) => void }) {
  const { world } = useApp()
  const ix = indexOf(world)
  if (!joins.length) return null
  return (
    <ul className="plainlist">
      {joins.map((j) => {
        const [a, b] = [ix.find(j.name), ix.find(j.other)]
        const why = a && b ? joinProblem(world, a, b) : undefined
        const both = `${j.name} and ${j.other}`
        return <li key={joinKey(j)}>{why ? <p>{`Line ${j.line}: ${why}`}</p> : <Tick label={`Make ${both} one`} checked={ticks.has(joinKey(j))} onChange={() => onTick(joinKey(j))}>{`${both}: ${ONE}`}</Tick>}</li>
      })}
    </ul>
  )
}
