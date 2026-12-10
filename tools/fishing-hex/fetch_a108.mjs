// Москва до А-108 (09.12.2026): тянет дороги Большого кольца А-108 -> osm_a108_ways.json
// (дальше make_ckad_ring.mjs osm_a108_ways.json a108_ring.geojson 1.5).
import fs from 'fs';
import { overpass } from './overpass.mjs';
const q = `[out:json][timeout:240];way["highway"]["ref"~"(А|A)-?108"](54.7,35.5,56.8,39.8);out geom;`;
const data = await overpass(q);
fs.writeFileSync('osm_a108_ways.json', JSON.stringify(data));
console.log('ways:', data.elements.length);
