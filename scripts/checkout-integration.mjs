import { checkout, reconcile } from '../web/ecommerce-store/template/astro/src/server/payments/commerce.ts';
import { generateKeyPairSync, sign } from 'node:crypto';
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
Object.assign(process.env, {
  PAY_CHANNELS: 'wechat',
  WECHAT_APP_ID: 'wx-demo',
  WECHAT_MCH_ID: '123',
  WECHAT_MERCHANT_SERIAL: 'ABCD',
  WECHAT_PAY_PUBLIC_KEY_ID: 'test',
  WECHAT_API_V3_KEY: '1'.repeat(32),
  WECHAT_PRIVATE_KEY: privateKey.export({ type: 'pkcs8', format: 'pem' }),
  WECHAT_PAY_PUBLIC_KEY: publicKey.export({ type: 'spki', format: 'pem' }),
  PAY_PUBLIC_ORIGIN: 'https://example.test',
});
const refunds = new Map();
const original = global.fetch;
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.KLOZON_BASE_URL))
  throw Error('Only run via checkout-integration.py');
global.fetch = async (url, init) => {
  const u = new URL(url);
  if (u.origin === process.env.KLOZON_BASE_URL) {
    const r = await original(url, init);
    if (!r.ok) console.log(u.pathname, r.status, (await r.clone().json()).error?.code);
    return r;
  }
  if (u.hostname !== 'api.mch.weixin.qq.com') throw Error('unexpected host');
  const input = init.body ? JSON.parse(init.body) : null;
  const ref = input?.out_refund_no ?? u.pathname.split('/').pop();
  if (input?.out_refund_no) refunds.set(ref, input);
  const submitted = refunds.get(ref);
  const body = JSON.stringify(
    u.pathname.startsWith('/v3/refund/')
      ? {
          ...submitted,
          status: 'SUCCESS',
          refund_id: 'wx' + ref,
          transaction_id: 'tx' + submitted.out_trade_no,
        }
      : init.method === 'POST'
        ? { code_url: 'weixin://wxpay/test' }
        : {
            mchid: '123',
            appid: 'wx-demo',
            amount: { total: 2500, currency: 'CNY' },
            out_trade_no: ref,
            transaction_id: 'tx' + ref,
            trade_state: 'SUCCESS',
          },
  );
  const ts = Math.floor(Date.now() / 1000);
  return new Response(body, {
    headers: {
      'Wechatpay-Timestamp': String(ts),
      'Wechatpay-Serial': 'test',
      'Wechatpay-Nonce': 'nonce',
      'Wechatpay-Signature': sign(
        'RSA-SHA256',
        Buffer.from(ts + '\nnonce\n' + body + '\n'),
        privateKey,
      ).toString('base64'),
    },
  });
};
const data = {
  customerName: 'Test',
  phone: '12345',
  shippingAddress: 'Test',
  requestKey: crypto.randomUUID(),
  items: [{ slug: 'latte', quantity: 2 }],
};
const r = await checkout('customer', 'wechat', data);
assert.equal(r.order.total_minor, 2500);
assert.equal(r.order.status, 'pending');
assert.equal((await checkout('customer', 'wechat', data)).qr, r.qr);
assert.equal(await reconcile(r.order.order_no), 'paid');
assert.equal(await reconcile(r.order.order_no), 'paid');
import assert from 'node:assert/strict';
const id = r.order.order_no;
await assert.rejects(reconcile(id, undefined, true));
async function refund(
  token,
  extra,
  body = { paymentId: id, orderNo: id, order_version: 3, payment_version: 2 },
) {
  const action = body.refundId ? 'commerceRequestPartialRefund' : 'commerceRefundRequest';
  const res = await original(process.env.KLOZON_BASE_URL + '/api/v1/ext/' + action + '?site=site', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + token,
      'Content-Type': 'application/json',
      'Idempotency-Key': body.refundId ?? 'refund1',
      ...extra,
    },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error.code);
  return data.data;
}
const preview = await refund(process.env.REQUESTER, { 'Klz-Dry-Run': 'true' });
const confirmation = { 'Klz-Confirm': preview.confirm };
await assert.rejects(refund(process.env.REQUESTER, confirmation));
await refund(process.env.REVIEWER, { ...confirmation, 'Klz-Approve-Digest': preview.approvalDigest });
await refund(process.env.REQUESTER, confirmation);
assert.equal(await reconcile(id, undefined, true), 'refunded');
assert.equal(await reconcile(id), 'refunded');
console.log('refund approved / settled / replay verified');

async function stock() {
  const res = await original(
    process.env.KLOZON_BASE_URL + '/api/v1/ext/commerceStockGet?site=site&productSlug=latte',
    { headers: { Authorization: 'Bearer ' + process.env.INVENTORY } },
  );
  const result = await res.json();
  return [result.data.available, result.data.reserved];
}
assert.deepEqual(await stock(), [12, 0]);
const partialOrder = await checkout('customer', 'wechat', { ...data, requestKey: crypto.randomUUID() });
const second = partialOrder.order.order_no;
assert.equal(await reconcile(second), 'paid');
const firstRefund = 'r' + '1'.repeat(31),
  lastRefund = 'r' + '2'.repeat(31);
async function approvePart(refundId, amountMinor, round) {
  const body = {
    paymentId: second,
    orderNo: second,
    refundId,
    amountMinor,
    priorStatus: round ? 'partial' : 'paid',
    balance_version: 1 + round,
    order_version: 3 + 2 * round,
    payment_version: 2 + 2 * round,
  };
  const dry = await refund(process.env.REQUESTER, { 'Klz-Dry-Run': 'true' }, body);
  const proof = { 'Klz-Confirm': dry.confirm };
  await assert.rejects(refund(process.env.REQUESTER, proof, body));
  await refund(process.env.REVIEWER, { ...proof, 'Klz-Approve-Digest': dry.approvalDigest }, body);
  await refund(process.env.REQUESTER, proof, body);
}
await approvePart(firstRefund, 700, 0);
await assert.rejects(reconcile(second, undefined, true, lastRefund));
assert.equal(await reconcile(second, undefined, true, firstRefund), 'partial');
assert.deepEqual(await stock(), [10, 2]);
assert.equal(refunds.get(firstRefund).amount.refund, 700);
const replay = {
  provider: 'wechat',
  trade: 'tx' + second,
  id: second,
  amount: 700,
  refund: true,
  refundId: firstRefund,
};
assert.equal(await reconcile(second, replay), 'settled');
await assert.rejects(approvePart('r' + '3'.repeat(31), 1801, 1), /ROUTE_CONFLICT/);
await approvePart(lastRefund, 1800, 1);
assert.equal(await reconcile(second, replay), 'settled');
assert.equal(await reconcile(second, undefined, true, lastRefund), 'refunded');
assert.equal(refunds.get(lastRefund).amount.refund, 1800);
console.log('partial refund, stale callback, excessive amount and final refund verified');
assert.deepEqual(await stock(), [12, 0]);
const { reconcileDay } = await import('../web/ecommerce-store/template/astro/src/server/payments/bills.ts');
const day = new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
const header = '商户号,微信订单号,商户订单号,交易状态,货币种类,订单金额,微信退款单号,退款状态,申请退款金额';
const entries = [
  header,
  ...[id, second].map((k) => '123,tx' + k + ',' + k + ',SUCCESS,CNY,25.00,,,'),
  ...[...refunds.entries()].map(
    ([k, v]) =>
      '123,tx' +
      v.out_trade_no +
      ',' +
      v.out_trade_no +
      ',REFUND,CNY,25.00,wx' +
      k +
      ',SUCCESS,' +
      (v.amount.refund / 100).toFixed(2),
  ),
];
const batch = await reconcileDay('wechat', day, 'qr', Buffer.from(entries.join('\n')));
assert.equal(batch.matched, 5);
assert.deepEqual(batch.differences, []);
assert.equal(batch.localTotals.net, '0');
console.log('inventory and daily ledger matched', batch.matched, 'rows');
