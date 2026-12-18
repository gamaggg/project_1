#!/bin/bash
# Волна 7: только prep (зоны) для городов, у которых есть граница/круг и выгрузка. Параллельно 4.
cd "$(dirname "$0")/.."
export PATH="/Users/mag/Workspace/Project 1/.tools/node/bin:$PATH"
node -e "
import('./wave7/w7.mjs').then(({W7,REGION7})=>{const fs=require('fs');const R=require('./wave7/rels.json');
for (const id of Object.keys(W7)) { const s=W7[id]; if(!R[id]||!(s.rels.length||s.circle)) continue;
 if(!fs.existsSync('pbf/'+REGION7[id]+'.osm.pbf')) continue; if(fs.existsSync('wave4/logs/'+id+'.prep.ok')) continue; console.log(id) }})" |
xargs -P 4 -I{} bash -c 'node --max-old-space-size=8192 wave4/prep.mjs {} > wave4/logs/{}.log 2>&1 && date > wave4/logs/{}.prep.ok && echo "{} ok" || echo "{} FAIL"'
