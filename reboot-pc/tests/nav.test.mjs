import test from 'node:test'; import assert from 'node:assert/strict';
import { Nav } from '../js/world/nav.js';
// Faux obstacle au sol (même forme que THREE.Box3)
const box = (x0,z0,x1,z1,h=2,x={}) => ({ min:{ x:x0, y:0, z:z0 }, max:{ x:x1, y:h, z:z1 }, ...x });
const inside = (p,c,m=.2) => p[0] > c.min.x-m && p[0] < c.max.x+m && p[1] > c.min.z-m && p[1] < c.max.z+m;
// Vérifie toute la ligne brisée, pas seulement les sommets
const clear = (from, path, cols) => { let a = from; for (const b of path) { for (let k=0;k<=40;k++) { const p = [a[0]+(b[0]-a[0])*k/40, a[1]+(b[1]-a[1])*k/40]; for (const c of cols) assert.ok(!inside(p,c,.12), `traverse un obstacle en ${p}`); } a = b; } };

test('voie libre : un seul trait jusqu’au but', () => {
  const n = new Nav([]), p = n.path(-.6,2.9,1.4,1.3);
  assert.deepEqual(p.at(-1), [1.4,1.3]); assert.ok(p.length <= 2);
});

test('contourne un meuble sans le traverser', () => {
  const cols = [box(-1.5,-.3,1.5,.3)], n = new Nav(cols), p = n.path(0,2,0,-2);
  assert.ok(p.length > 1); assert.deepEqual(p.at(-1), [0,-2]); clear([0,2], p, cols);
});

test('mur complet : pas de passage', () => {
  const n = new Nav([box(-12,-.2,6,.2)]); assert.equal(n.path(0,2,0,-2), null);
});

test('extra bloque puis refresh libère', () => {
  const n = new Nav([box(-12,-.2,-.5,.2), box(.5,-.2,6,.2)]); assert.ok(n.path(0,2,0,-2));
  n.extra = [box(-.5,-.2,.5,.2)]; n.refresh(); assert.equal(n.path(0,2,0,-2), null);
  n.extra = []; n.refresh(); assert.ok(n.path(0,2,0,-2));
});

test('ignore les obstacles éteints, hauts et les portes', () => {
  const n = new Nav([box(-12,-.2,6,.2,2,{ off:true }), box(-12,.6,6,.8,2,{ gate:true }), { min:{ x:-12, y:1.5, z:-1 }, max:{ x:6, y:3, z:-.8 } }]);
  assert.ok(n.path(0,2,0,-2));
});

test('but dans un meuble : on s’arrête à côté', () => {
  const c = box(1,-.5,2,.5), n = new Nav([c]), p = n.path(-1,0,1.5,0), end = p.at(-1);
  assert.ok(!inside(end,c,.1)); assert.ok(Math.hypot(end[0]-1.5,end[1]) < 1.2);
});
