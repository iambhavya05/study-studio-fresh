import type { Trouble as Kind } from '../storage/store'
import { Button } from './ui'

/** closed: what's kept on this device can't be opened. */
export type AppTrouble = Kind | 'closed'

const SAYS: Record<Exclude<AppTrouble, null>, string> = {
  closed: "Study Studio can't open what it keeps on this device. Check that this isn't a private window, that your browser lets this site keep data, and that the device isn't full. Then try again.",
  unsaved: "Your last change isn't saved yet. This device may be full. Keep the app open, make some room, then try again.",
  newer: 'A newer Study Studio is open in another window. Close this window and carry on in the other one.',
}

/** Says what's wrong with keeping the person's words, in the page. It stays in view, wherever they are typing. */
export function Trouble({ trouble, onTry }: { trouble: AppTrouble; onTry: () => void }) {
  if (!trouble) return null
  return (
    <div className="banner trouble" role="alert">
      <p>{SAYS[trouble]}</p>
      {trouble === 'newer' ? null : <Button small onClick={onTry}>Try again</Button>}
    </div>
  )
}
