// Раздаёт двухбуквенные префиксы секторов городам волны 6 (wave6/prefixes.json, однажды выданный не меняется).
// Занятые: живая база (city_config, 14.12.2026) + пятая волна. Первая буква — только та, что не занята
// однобуквенным городом (A B E G K M N O P Q R S T U V Y), чтобы код сектора читался однозначно.
import fs from 'fs';
import { ROWS } from './list.mjs';
const OUT = new URL('./prefixes.json', import.meta.url);
const USED = new Set(('A B CA CC CD CM CN CR CS CT CU CV CW CY DB DC DE DK DP DT DU E FK G HI HK HN HO HU JA JK JN JP JS JT JU K LA LB LD LI LS LT M N O P Q R S T U V WB WC WD WG WK WL WM XK XN XR XT Y ZA ZB ZI ZL ZM ZP' +
  ' DL DG DV DY DI DW DR').split(' '));
const have = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : {};
Object.values(have).forEach((p) => USED.add(p));
const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const pool = [];
// Вторая буква не Z: диапазон города «id >= 'IZ' and id < 'I['» в базе пуст (en_US сортирует «[» раньше букв).
for (const f of 'IHFWXZCJLD') for (const s of A.slice(0, 25)) if (!USED.has(f + s)) pool.push(f + s);
for (const [k, v] of Object.entries(have)) if (v.endsWith('Z')) delete have[k];
for (const r of ROWS) if (!have[r[0]]) have[r[0]] = pool.shift();
fs.writeFileSync(OUT, JSON.stringify(have, null, 1));
console.log(Object.keys(have).length, 'префиксов, свободно ещё', pool.length);
