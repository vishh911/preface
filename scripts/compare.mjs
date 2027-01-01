// Compares captured boards with the approved design canvas. node scripts/compare.mjs <captured dir> [reference dir]
import { readFileSync, readdirSync, statSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { PNG } from 'pngjs';
import pixelmatch from 'pixelmatch';
const got = process.argv[2], ref = process.argv[3] || 'private/reference/canvas/Preface_Design_Canvas/boards';
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : f.endsWith('.png') && !f.endsWith('.diff.png') ? [join(d, f)] : []));
for (const f of walk(got)) {
  const name = relative(got, f).replace(/^.*?(?=\d-)/, ''), r = join(ref, name);
  if (!existsSync(r)) { console.log('no reference', name); continue; }
  const a = PNG.sync.read(readFileSync(f)), b = PNG.sync.read(readFileSync(r));
  if (a.width !== b.width || a.height !== b.height) { console.log(`SIZE ${name} ${a.width}x${a.height} vs ${b.width}x${b.height}`); continue; }
  const d = new PNG({ width: a.width, height: a.height }), n = pixelmatch(a.data, b.data, d.data, a.width, a.height, { threshold: 0.2 });
  const pc = ((100 * n) / (a.width * a.height)).toFixed(3);
  console.log(`${n ? 'diff ' + pc + '%' : 'identical'} ${name}`);
  if (n) { const o = f.replace('.png', '.diff.png'); mkdirSync(dirname(o), { recursive: true }); writeFileSync(o, PNG.sync.write(d)); }
}
