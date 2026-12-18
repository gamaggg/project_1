#!/bin/bash
# Волна 7: скачивает выгрузки Geofabrik (wave7/regions.txt) в 3 потока с докачкой, потом склеивает пары/тройки
# из wave7/regions.json (merge). Регион «us/new-york» сохраняется как pbf/us-new-york.osm.pbf.
cd "$(dirname "$0")/../pbf"
one() {
  id="$1"; f="${id//\//-}"
  [ -f "$f.osm.pbf" ] && { echo "$f есть"; return; }
  url=$(python3 -c "import json,sys;d=json.load(open('geofabrik-index-geom.json'));print([x['properties']['urls']['pbf'] for x in d['features'] if x['properties']['id']==sys.argv[1]][0])" "$id")
  echo "$(date +%H:%M) $f <- $url"
  for try in 1 2 3 4 5; do
    curl -sS -L -A "range-sector-builder" -C - -o "$f.osm.pbf.part" "$url" && mv "$f.osm.pbf.part" "$f.osm.pbf" && { echo "$(date +%H:%M) $f ok $(du -h $f.osm.pbf | cut -f1)"; return; }
    sleep 20
  done
  echo "$(date +%H:%M) $f ОШИБКА"
}
export -f one
grep -v '^$' ../wave7/regions.txt | xargs -P 3 -I{} bash -c 'one {}'
python3 - <<'PY'
import json, os, subprocess
m = json.load(open('../wave7/regions.json'))['merge']
for name, parts in m.items():
    if os.path.exists(name + '.osm.pbf'): continue
    files = [p.replace('/', '-') + '.osm.pbf' for p in parts]
    if all(os.path.exists(f) for f in files):
        subprocess.run(['/opt/homebrew/bin/osmium', 'merge', '--overwrite', '-o', name + '.osm.pbf', *files], check=True)
        print('склеено', name)
    else:
        print('нет частей для', name)
PY
echo ВСЁ
