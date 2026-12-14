#!/bin/bash
# Волна 6: скачивает выгрузки Geofabrik в 3 потока (с докачкой). Список — wave6/regions.txt.
cd "$(dirname "$0")/../pbf"
one() {
  id="$1"
  [ -f "$id.osm.pbf" ] && { echo "$id есть"; return; }
  url=$(python3 -c "import json,sys;d=json.load(open('geofabrik-index.json'));print([f['properties']['urls']['pbf'] for f in d['features'] if f['properties']['id']==sys.argv[1]][0])" "$id")
  echo "$(date +%H:%M) $id <- $url"
  for try in 1 2 3; do
    curl -sS -L -A "range-sector-builder" -C - -o "$id.osm.pbf.part" "$url" && mv "$id.osm.pbf.part" "$id.osm.pbf" && { echo "$(date +%H:%M) $id ok $(du -h $id.osm.pbf | cut -f1)"; return; }
    sleep 10
  done
  echo "$(date +%H:%M) $id ОШИБКА"
}
export -f one
grep -v '^$' ../wave6/regions.txt | xargs -P 3 -I{} bash -c 'one {}'
echo ВСЁ
