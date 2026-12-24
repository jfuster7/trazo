// Marca la versión en sw.js según el contenido: si algo cambia, los dispositivos descargan la versión nueva entera
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const s = readFileSync('sw.js', 'utf8'), files = JSON.parse(s.match(/FILES = (\[.*?\])/s)[1]), h = createHash('sha256');
files.filter(f => f !== './').forEach(f => h.update(f).update(readFileSync(f)));
const v = 'trazo-' + h.update(s.replace(/'trazo-[^']*'/, '')).digest('hex').slice(0, 10), out = s.replace(/'trazo-[^']*'/, `'${v}'`);
if (process.argv.includes('--check')) { if (out !== s) { console.error('Falta «node stamp.mjs»'); process.exit(1); } } else writeFileSync('sw.js', out);
console.log(v);
