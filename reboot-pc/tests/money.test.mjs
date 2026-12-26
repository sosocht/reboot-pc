import test from 'node:test'; import assert from 'node:assert/strict'; import { mille } from '../js/data/money.js'; import * as O from '../js/shop/orders.js'; import { newState } from '../js/core/state.js';
test('sommes : une virgule après les milliers', () => { assert.deepEqual([0,950,1500,13126,20000,1234567,-1000].map(mille),['0','950','1,500','13,126','20,000','1,234,567','-1,000']); });
test('sommes : « il te manque » suit la même écriture', () => { const s = newState(); s.money = 0; assert.match(O.buyPart(s,'nvidor_59',2).reason,/^Il te manque \d,\d{3} €\.$/); });
