// Writes the fixed sets of bases for calibration: tools/calib/bases.json (fitted on) and
// holdout.json (checked on).
// Usage: node tools/calib/make-bases.mjs
import fs from 'node:fs';
import { generateOne } from '../../js/generate.js';

const SETS = {
  bases: [['fortress', 7], ['fortress', 21], ['ring', 11], ['ring', 33], ['offset', 5], ['offset', 44]],
  // never used for fitting: the check that a fit carries over to bases it has not seen
  holdout: [['fortress', 302], ['fortress', 77], ['ring', 250], ['ring', 68], ['offset', 131], ['offset', 9]],
};
for (const [file, set] of Object.entries(SETS)) {
  const out = set.map(([style, seed]) => {
    const l = generateOne(seed, style, {}, () => {});
    return { name: `${style}-${seed}`, items: l.items, walls: l.walls };
  });
  fs.writeFileSync(new URL(`./${file}.json`, import.meta.url), JSON.stringify(out));
  console.log(`${file}: ` + out.map((b) => `${b.name} (${b.items.length} items, ${b.walls.length} walls)`).join(', '));
}
