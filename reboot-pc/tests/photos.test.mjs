// Chaque produit a sa photo, prise avec son modèle actuel
import test from 'node:test'; import assert from 'node:assert/strict'; import { createHash } from 'node:crypto'; import { readFileSync } from 'node:fs'; import { ids, signature } from '../js/data/photos.js'; import PHOTOS, { SIGNES, REVES } from '../assets/packs/photos.js';
const FAIRE = 'relance : python3 tools/essais/chrome.py node tools/photos.mjs';
test('le catalogue a toutes ses photos, à jour, et aucune en trop', () => { for (const id of ids()) { assert.ok(PHOTOS[id]?.length > 500,`${id} sans photo ; ${FAIRE}`); assert.equal(SIGNES[id],signature(id),`${id} a changé d'allure ; ${FAIRE}`); } assert.deepEqual(Object.keys(PHOTOS).filter(id => !ids().includes(id)),[]); });
test('les cinq PC de rêve du mur ont leur photo, à jour', () => { assert.equal(REVES.length,5); assert.equal(SIGNES.reves,createHash('sha1').update(readFileSync(new URL('../js/assembly/dreams.js',import.meta.url))).digest('hex').slice(0,10),FAIRE); });
