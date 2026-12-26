import { useApp } from '../../context'
import { indexOf } from '../../../rules/index'
import { openOrder } from '../../../rules/objectives'
import { placeLabel, type Mode } from '../../../rules/books/split'
import { subjectOptions } from '../../practice/QuestionInfo'
import { Select } from '../../Select'
import { Button } from '../../ui'

/** The one choice for the pieces that have no subject and aren't on the map: make subjects for them, or wait. */
export function WhereTo({ place, mode, onPlace, onMode }: { place: string; mode: Mode; onPlace: (place: string) => void; onMode: (mode: Mode) => void }) {
  const { world, ctx } = useApp()
  const open = openOrder(world, ctx.today)
  const all = [...open, ...indexOf(world).all('objective').filter((o) => !open.includes(o))].map((o) => ({ value: o.id, label: placeLabel(world, o.id) }))
  return (
    <div className="confirm" role="group" aria-label="Pieces that aren't on your map">
      <p>For the pieces that aren't on your map:</p>
      <div className="row">
        <Button pressed={mode === 'new'} onClick={() => onMode('new')}>{`Make new subjects under ${placeLabel(world, place)}`}</Button>
        <Button pressed={mode === 'none'} onClick={() => onMode('none')}>No subject yet</Button>
      </div>
      <Select label="Under which objective or subject?" value={place} options={[...all, ...subjectOptions(world, '').slice(1)]} onChange={onPlace} />
    </div>
  )
}
