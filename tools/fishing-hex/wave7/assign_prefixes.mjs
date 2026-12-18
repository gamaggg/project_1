// Волна 7: выдаёт городам коды секторов (wave7/prefixes.json, выданный не меняется).
// Сначала всем — DX + две буквы (DXAA…). После сборки wave7/shorten.mjs переводит города до 999 секторов
// на короткие DO./DQ./DS. с номером из 3 цифр (DOA001). Правила кодов — wave4/prefixes.mjs.
import fs from 'fs';
import { ROWS } from './list.mjs';
import { knownPrefixes, nextPrefixes, checkPrefixes } from '../wave4/prefixes.mjs';
const OUT = new URL('./prefixes.json', import.meta.url);
const have = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
const taken = [...knownPrefixes().map((x) => x.prefix), ...Object.values(have)];
const need = ROWS.filter((r) => !have[r[0]]);
const fresh = need.length ? nextPrefixes(need.length, taken) : [];
need.forEach((r, i) => { have[r[0]] = fresh[i]; });
fs.writeFileSync(OUT, JSON.stringify(have, null, 1));
const errs = checkPrefixes([...knownPrefixes().filter((x) => !have[x.id]), ...Object.entries(have).map(([id, prefix]) => ({ id, prefix }))]);
console.log(Object.keys(have).length, 'кодов', errs.length ? errs : 'пересечений нет');
