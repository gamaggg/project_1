#!/bin/bash
# Волна 7: пока качаются выгрузки, каждые 3 минуты: склейки → границы (find_rels) → зоны (prep_all) → сборка (run.mjs).
cd "$(dirname "$0")/.."
export PATH="/Users/mag/Workspace/Project 1/.tools/node/bin:$PATH"
[ -f wave7/rels.json ] || echo '{}' > wave7/rels.json
while true; do
  python3 - <<'PY'
import json, os, subprocess
m = json.load(open('wave7/regions.json'))['merge']
for name, parts in m.items():
    out = 'pbf/' + name + '.osm.pbf'
    if os.path.exists(out): continue
    files = ['pbf/' + p.replace('/', '-') + '.osm.pbf' for p in parts]
    if all(os.path.exists(f) for f in files):
        subprocess.run(['/opt/homebrew/bin/osmium', 'merge', '--overwrite', '-o', out + '.tmp.pbf', *files], check=True)
        os.rename(out + '.tmp.pbf', out); print('склеено', name, flush=True)
PY
  node wave7/find_rels.mjs 2>&1 | grep -v "выгрузки ещё нет"
  ./wave7/prep_all.sh | grep -v " ok$"
  todo=$(node -e "import('./wave7/w7.mjs').then(({W7})=>{const fs=require('fs');console.log(Object.keys(W7).filter(i=>fs.existsSync('wave4/logs/'+i+'.prep.ok')&&!fs.existsSync('wave4/logs/'+i+'.map.ok')).join(' '))})")
  [ -n "$todo" ] && { echo "$(date +%H:%M) сборка: $todo"; node wave4/run.mjs --workers=3 $todo | grep -i fail; }
  left=$(node -e "import('./wave7/w7.mjs').then(({W7})=>{const fs=require('fs');console.log(Object.keys(W7).filter(i=>!fs.existsSync('wave4/logs/'+i+'.map.ok')).length)})")
  echo "$(date +%H:%M) не собрано: $left"
  [ "$left" = 0 ] && break
  if ! pgrep -f wave7/download.sh >/dev/null && [ -z "$todo" ]; then echo "скачивание кончилось, осталось $left — нужен разбор"; break; fi
  sleep 180
done
