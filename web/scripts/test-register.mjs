import { createRequire, register } from 'node:module'
import { existsSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

register('./test-hook.mjs', import.meta.url)

// lib/i18n/core.ts loads the en/ka dictionaries on the server with `require` (03.12.2026,
// lazy dictionaries); Next provides it there, but Node gives ES modules none, so every
// test and script reaching the i18n code failed with «require is not defined». This one
// understands the «@/…» alias and a path without its extension, like test-hook.mjs.
const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const nodeRequire = createRequire(join(root, 'package.json'))
const firstFile = (base) => [base, `${base}.ts`, `${base}.tsx`, join(base, 'index.ts')].find((c) => existsSync(c) && statSync(c).isFile())
globalThis.require ??= (specifier) => nodeRequire(specifier.startsWith('@/') ? (firstFile(join(root, specifier.slice(2))) ?? specifier) : specifier)
