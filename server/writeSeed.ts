import { writeFileSync } from 'node:fs'
import { CURATED_SPOTS } from '../src/spots/curated.ts'
import { buildSeed } from './seed.ts'

writeFileSync(new URL('./seed.sql', import.meta.url), buildSeed(CURATED_SPOTS))
