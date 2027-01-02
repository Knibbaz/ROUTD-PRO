// Writes server/data/airports.json from TREK's own airport list, so the plugin and the app
// agree on codes, coordinates and time zones.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const source = new URL('../../../server/assets/airports.json', import.meta.url);
const target = new URL('../server/data/airports.json', import.meta.url);

const rows = JSON.parse(readFileSync(source, 'utf8'))
  .filter((a) => a.iata && a.tz)
  .map((a) => [a.iata, a.icao, a.name, a.city, a.country, a.lat, a.lng, a.tz]);

mkdirSync(new URL('.', target), { recursive: true });
writeFileSync(target, JSON.stringify(rows));
console.log(`airports.json: ${rows.length} airports`);
