// Конвейер волны 4: node wave4/run.mjs [--workers=3] <id> <id> …
// Для каждого города по очереди: prep (граница, зона) → fetch_osm_city (вода и закрытые зоны, с продолжением
// после обрыва) → build_hex_city → assemble_city (карта map_<id>.html). Готовый шаг помечается
// wave4/logs/<id>.<шаг>.ok и при повторном запуске пропускается. Лог: wave4/logs/<id>.log.
import { spawn } from 'child_process';
import fs from 'fs';

const args = process.argv.slice(2);
const workers = +((args.find((a) => a.startsWith('--workers=')) || '--workers=3').split('=')[1]);
const queue = args.filter((a) => !a.startsWith('--'));
const node = process.execPath;
const steps = (id) => [
  ['prep', ['wave4/prep.mjs', id]],
  ['fetch', ['wave4/fetch_pbf.mjs', id]],
  ['build', ['build_hex_city.mjs', id]],
  ['map', ['assemble_city.mjs', id]],
];
const run = (id, name, argv) =>
  new Promise((resolve) => {
    const log = fs.openSync(`wave4/logs/${id}.log`, 'a');
    fs.writeSync(log, `\n=== ${name} ${new Date().toISOString()}\n`);
    const p = spawn(node, ['--max-old-space-size=8192', ...argv], { stdio: ['ignore', log, log] });
    p.on('close', (code) => resolve(code));
  });
async function worker() {
  while (queue.length) {
    const id = queue.shift();
    for (const [name, argv] of steps(id)) {
      const mark = `wave4/logs/${id}.${name}.ok`;
      if (fs.existsSync(mark)) continue;
      const code = await run(id, name, argv);
      if (code !== 0) { console.log(`${id}: ${name} FAILED (${code})`); break; }
      fs.writeFileSync(mark, new Date().toISOString());
      console.log(`${id}: ${name} ok`);
    }
  }
}
await Promise.all(Array.from({ length: workers }, worker));
console.log('all done');
