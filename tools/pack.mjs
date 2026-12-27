// Lists every file the app keeps on the phone, with a fingerprint of each, and writes sw.js from it. Run it before every upload: node tools/pack.mjs
import { createHash } from 'node:crypto'; import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname, list = {}, add = p => { list[p] = createHash('sha256').update(readFileSync(root + p)).digest('hex').slice(0, 16); };
for (const d of ['js', 'lib', 'car', 'fonts', 'tex', 'snd', 'icons']) for (const f of readdirSync(root + d).sort()) add(d + '/' + f); add('index.html'); add('pad.html'); add('app.webmanifest');
const size = Object.keys(list).reduce((n, p) => n + readFileSync(root + p).length, 0), first = Object.keys(list).filter(p => /^(js\/(?!track-|shape-)|lib|fonts|index|pad|app)/.test(p));
writeFileSync(root + 'sw.js', readFileSync(root + 'tools/sw.template.js', 'utf8').replace('/*FILES*/{}', JSON.stringify(list, null, 0)).replace('/*FIRST*/[]', JSON.stringify(first)));
console.log(Object.keys(list).length, 'files', (size / 1e6).toFixed(1), 'MB');
