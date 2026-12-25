// Acts est copié sur Game : une fonction du même nom dans les deux fichiers en effacerait une sans prévenir.
import test from 'node:test'; import assert from 'node:assert'; import { readFileSync } from 'node:fs';
const names = f => new Set([...readFileSync(new URL(f,import.meta.url),'utf8').matchAll(/^  (?:async )?([a-zA-Z_]\w*)\(.*?\) *\{/gm)].map(m => m[1]));
test('aucun nom en double entre main.js et acts.js', () => { const a = names('../js/main.js'), b = names('../js/world/acts.js'); assert.ok(a.size > 30 && b.size > 15); assert.deepEqual([...a].filter(n => b.has(n)), []); });
