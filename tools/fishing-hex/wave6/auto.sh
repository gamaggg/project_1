#!/bin/bash
# Волна 6: пока качаются выгрузки, каждые 3 минуты: границы (find_rels) → зоны (prep_all) → сборка (run.mjs).
# Нидерланды: провинции склеиваются в pbf/netherlands-w6.osm.pbf, когда все пять скачаны.
cd "$(dirname "$0")/.."
export PATH="/Users/mag/Workspace/Project 1/.tools/node/bin:$PATH"
NL="noord-holland zuid-holland utrecht flevoland noord-brabant"
while true; do
  if [ ! -f pbf/netherlands-w6.osm.pbf ]; then
    ok=1; for p in $NL; do [ -f pbf/$p.osm.pbf ] || ok=0; done
    [ $ok = 1 ] && /opt/homebrew/bin/osmium merge -o pbf/netherlands-w6.osm.pbf $(for p in $NL; do echo pbf/$p.osm.pbf; done) && echo "$(date +%H:%M) NL склеены"
  fi
  node wave6/find_rels.mjs 2>&1 | grep -v "выгрузки ещё нет"
  ./wave6/prep_all.sh | grep -v " ok$"
  todo=$(node -e "import('./wave6/w6.mjs').then(({W6})=>{const fs=require('fs');console.log(Object.keys(W6).filter(i=>fs.existsSync('wave4/logs/'+i+'.prep.ok')&&!fs.existsSync('wave4/logs/'+i+'.map.ok')).join(' '))})")
  [ -n "$todo" ] && { echo "$(date +%H:%M) сборка: $todo"; node wave4/run.mjs --workers=3 $todo | grep -i fail; }
  left=$(node -e "import('./wave6/w6.mjs').then(({W6})=>{const fs=require('fs');console.log(Object.keys(W6).filter(i=>!fs.existsSync('wave4/logs/'+i+'.map.ok')).length)})")
  echo "$(date +%H:%M) не собрано: $left"
  [ "$left" = 0 ] && break
  if grep -q ВСЁ wave6/logs/download.log && [ -z "$todo" ]; then echo "скачивание кончилось, осталось $left — нужен разбор"; break; fi
  sleep 180
done
