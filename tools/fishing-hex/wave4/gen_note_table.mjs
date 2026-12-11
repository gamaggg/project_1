// Таблица секторов волны 4 для заметки docs: node wave4/gen_note_table.mjs
import fs from 'fs';
import { META } from './meta.mjs';
import { W4 } from './spec.mjs';
const CN = { ru: 'Россия', ge: 'Грузия', ua: 'Украина', kz: 'Казахстан', kg: 'Киргизия', uz: 'Узбекистан', tj: 'Таджикистан', tm: 'Туркменистан', mn: 'Монголия', by: 'Беларусь', md: 'Молдова', lv: 'Латвия', lt: 'Литва', ee: 'Эстония', rs: 'Сербия', me: 'Черногория', tr: 'Турция', cy: 'Кипр' };
const FISH = { moscow: 'как Москва', krd: 'как Краснодар', spb: 'как Петербург', blacksea: 'как Батуми', tbilisi: 'как Тбилиси', caspian: 'как Баку' };
const RU = { 'военная территория': 'военные', 'заповедник': 'заповедники', 'порт': 'порты', 'аэродром': 'аэродромы' };
const out = ['| Город | id | Префикс | Страна | Пояс | Рыба | Всего | Море | Река | Озеро | Пруд | Снято |', '|---|---|---|---|---|---|---|---|---|---|---|---|'];
let total = 0;
for (const id of Object.keys(META)) {
  const log = fs.readFileSync(`wave4/logs/${id}.log`, 'utf8').split('\n').filter((l) => l.startsWith('{"city"')).pop();
  const r = JSON.parse(log);
  total += r.cells;
  const ex = Object.entries(r.excludedBy).map(([k, v]) => `${RU[k] || k} ${v}`).join(', ');
  const m = META[id];
  out.push(`| ${m.ru[0]} | \`${id}\` | ${W4[id].prefix} | ${CN[m.country]} | ${m.tz} | ${FISH[m.fish]} | ${r.cells} | ${r.sea} | ${r.river} | ${r.lake} | ${r.pond} | ${r.excluded}${ex ? ` (${ex})` : ''} |`);
}
out.push(`| **Всего** | | | | | | **${total}** | | | | | |`);
console.log(out.join('\n'));
