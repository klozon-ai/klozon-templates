import { check, env } from './channels.ts';
import { configured } from './config.ts';
import { callback, combinations, splitMode, verifyLocal } from './readiness.ts';
const enabled = combinations.filter((pair) => configured(...splitMode(pair)));
check(enabled.length && env('PAY_CHECKOUT_TOKEN') !== env('PAY_SETTLEMENT_TOKEN'));
check(env('KLOZON_SITE') && env('KLOZON_BASE_URL'));
for (const pair of enabled) {
  verifyLocal(pair);
  console.log(pair, callback(pair));
}
console.log(
  'Local keys parsed. No provider requests made. Verify live grants and merchant configuration separately.',
);
