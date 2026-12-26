import type { Pack } from '../rules/types'

// The app finds every pack in src/packs by itself. Adding an exam means adding a file.
const files = import.meta.glob<Pack>('../packs/*.json', { eager: true, import: 'default' })

export const PACKS: Pack[] = Object.values(files)
