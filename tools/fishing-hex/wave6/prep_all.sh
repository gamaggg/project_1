#!/bin/bash
# Волна 6: только prep (зоны) для городов, у которых есть граница/круг и выгрузка. Параллельно 4.
cd "$(dirname "$0")/.."
export PATH="/Users/mag/Workspace/Project 1/.tools/node/bin:$PATH"
node -e "
import('./wave6/w6.mjs').then(({W6,REGION6})=>{const fs=require('fs');
for (const id of Object.keys(W6)) { const s=W6[id]; if(!(s.rels.length||s.circle)) continue;
 if(!fs.existsSync('pbf/'+REGION6[id]+'.osm.pbf')) continue; if(fs.existsSync('wave4/logs/'+id+'.prep.ok')) continue; console.log(id) }})" |
xargs -P 4 -I{} bash -c 'node --max-old-space-size=8192 wave4/prep.mjs {} > wave4/logs/{}.log 2>&1 && date > wave4/logs/{}.prep.ok && echo "{} ok" || echo "{} FAIL"'
