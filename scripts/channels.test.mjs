import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash, generateKeyPairSync, createCipheriv, sign, verify } from 'node:crypto';
import { registerHooks } from 'node:module';
import { Socket } from 'node:net';

// No sockets, even if a later SDK changes transports.
Socket.prototype.connect = () => {
  throw Error('Network disabled in payment tests');
};
registerHooks({
  resolve(name, context, next) {
    if (name === 'urllib')
      return {
        url:
          'data:text/javascript,' +
          encodeURIComponent(
            'export class ProxyAgent {} export class Agent {} export default {request:(...args)=>globalThis.alipayTransport(...args)}',
          ),
        shortCircuit: true,
      };
    return next(name, context);
  },
});
const { channel, minor } =
  await import('../web/ecommerce-store/template/astro/src/server/payments/channels.ts');
const { providers } = await import('../web/ecommerce-store/template/astro/src/server/payments/config.ts');
const { reconcile } = await import('../web/ecommerce-store/template/astro/src/server/payments/commerce.ts');
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' });
const publicPem = publicKey.export({ type: 'spki', format: 'pem' });
Object.assign(process.env, {
  PAY_PUBLIC_ORIGIN: 'https://shop.example',
  PAY_CHANNELS: 'wechat,alipay',
  WECHAT_APP_ID: 'wx-test',
  WECHAT_MCH_ID: '123',
  WECHAT_MERCHANT_SERIAL: 'ABC',
  WECHAT_PAY_PUBLIC_KEY_ID: 'test',
  WECHAT_API_V3_KEY: '1'.repeat(32),
  WECHAT_PRIVATE_KEY: privatePem,
  WECHAT_PAY_PUBLIC_KEY: publicPem,
  ALIPAY_APP_ID: '456',
  ALIPAY_SELLER_ID: '789',
  ALIPAY_PRIVATE_KEY: privatePem,
  ALIPAY_PUBLIC_KEY: publicPem,
});
const p = { payment_id: '1'.repeat(32), amount_minor: 3250, provider_trade_no: 'trade1' };
const rsa = (text) => sign('RSA-SHA256', Buffer.from(text), privateKey).toString('base64');
const wxHeaders = (body, ts = Math.floor(Date.now() / 1000)) =>
  new Headers({
    'Wechatpay-Timestamp': String(ts),
    'Wechatpay-Serial': 'test',
    'Wechatpay-Nonce': 'nonce',
    'Wechatpay-Signature': rsa([ts, 'nonce', body, ''].join('\n')),
  });
const fact = {
  mchid: '123',
  appid: 'wx-test',
  out_trade_no: p.payment_id,
  trade_state: 'SUCCESS',
  transaction_id: 'trade1',
  amount: { currency: 'CNY', total: 3250 },
};
test('exact amounts and opt-in', () => {
  assert.equal(minor('0.29'), 29);
  for (const v of ['0', '1e2', '-1', '0.001', null]) assert.throws(() => minor(v));
  assert.deepEqual(providers({ commerce: true, alipay: true }), ['alipay']);
  assert.deepEqual(providers({ commerce: false, wechatPay: true }), []);
  assert.throws(() => channel('mock'));
});
test('WeChat signed and encrypted callback', () => {
  const nonce = '123456789012',
    aad = 'transaction';
  const cipher = createCipheriv(
    'aes-256-gcm',
    Buffer.from(process.env.WECHAT_API_V3_KEY),
    Buffer.from(nonce),
  );
  cipher.setAAD(Buffer.from(aad));
  const ciphertext = Buffer.concat([
    cipher.update(JSON.stringify(fact)),
    cipher.final(),
    cipher.getAuthTag(),
  ]).toString('base64');
  const raw = JSON.stringify({
    event_type: 'TRANSACTION.SUCCESS',
    resource: { algorithm: 'AEAD_AES_256_GCM', nonce, associated_data: aad, ciphertext },
  });
  const wx = channel('wechat');
  assert.deepEqual(wx.notice(wxHeaders(raw), raw), {
    id: p.payment_id,
    trade: 'trade1',
    refund: false,
    amount: 3250,
  });
  assert.throws(() => wx.notice(wxHeaders(raw), raw + ' '));
  assert.throws(() => wx.notice(wxHeaders(raw, 1), raw));
  const changed = raw.replace(aad, 'wrong');
  assert.throws(() => wx.notice(wxHeaders(changed), changed));
});
test('WeChat Native verifies both directions and checks the order amount', async (t) => {
  let response = { code_url: 'weixin://wxpay/demo' };
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const fields = Object.fromEntries(
      [...init.headers.Authorization.matchAll(/(\w+)="([^"]+)"/g)].map(([, k, v]) => [k, v]),
    );
    const u = new URL(url);
    assert.equal(u.origin, 'https://api.mch.weixin.qq.com');
    const signed = [
      init.method,
      u.pathname + u.search,
      fields.timestamp,
      fields.nonce_str,
      init.body || '',
      '',
    ].join('\n');
    assert.ok(verify('RSA-SHA256', Buffer.from(signed), publicKey, Buffer.from(fields.signature, 'base64')));
    const raw = JSON.stringify(response);
    return new Response(raw, { headers: wxHeaders(raw) });
  });
  const wx = channel('wechat');
  assert.equal(await wx.create(p), response.code_url);
  response = fact;
  assert.equal(await wx.query(p), 'trade1');
  await assert.rejects(wx.query({ ...p, amount_minor: 1 }));
  response = {
    ...fact,
    out_refund_no: p.payment_id,
    refund_id: 'refund1',
    status: 'SUCCESS',
    amount: { ...fact.amount, refund: 3250 },
  };
  await wx.refund(p);
  assert.equal(await wx.refundStatus(p), 'refund1');
});
test('Alipay RSA2 callback binds the merchant and rejects tampering and duplicate fields', () => {
  const sdk = channel('alipay'),
    headers = new Headers({ 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' });
  const data = {
    app_id: '456',
    out_trade_no: p.payment_id,
    seller_id: '789',
    total_amount: '32.50',
    trade_no: 'trade1',
    trade_status: 'TRADE_SUCCESS',
  };
  const signed = () =>
    new URLSearchParams({
      ...data,
      sign_type: 'RSA2',
      sign: rsa(
        Object.keys(data)
          .sort()
          .map((k) => k + '=' + data[k])
          .join('&'),
      ),
    }).toString();
  const raw = signed();
  assert.equal(sdk.notice(headers, raw).amount, 3250);
  assert.throws(() => sdk.notice(headers, raw.replace('32.50', '32.51')));
  assert.throws(() => sdk.notice(headers, raw + '&seller_id=789'));
  data.seller_id = 'wrong';
  assert.throws(() => sdk.notice(headers, signed()));
});
test('Alipay precreate, query, full refund and refund query', async (t) => {
  const calls = [];
  globalThis.alipayTransport = async (url, init) => {
    const target = new URL(url);
    assert.equal(target.hostname, 'openapi.alipay.com');
    const method = target.searchParams.get('method');
    calls.push(method);
    const params = JSON.parse(init.data.biz_content);
    assert.equal(params.out_trade_no, p.payment_id);
    if (method.endsWith('.refund')) assert.equal(params.refund_amount, '32.50');
    const response = {
      code: '10000',
      out_trade_no: p.payment_id,
      trade_no: 'trade1',
      trade_status: 'TRADE_SUCCESS',
      total_amount: '32.50',
      qr_code: 'https://qr.alipay.com/test',
      refund_status: 'REFUND_SUCCESS',
      out_request_no: p.payment_id,
      refund_amount: '32.50',
    };
    return {
      status: 200,
      headers: {},
      data: JSON.stringify({
        [method.replaceAll('.', '_') + '_response']: response,
        sign: rsa(JSON.stringify(response)),
      }),
    };
  };
  t.after(() => delete globalThis.alipayTransport);
  const pay = channel('alipay');
  assert.equal(await pay.create(p), 'https://qr.alipay.com/test');
  assert.equal(await pay.query(p), 'trade1');
  await pay.refund(p);
  assert.equal(await pay.refundStatus(p), p.payment_id);
  assert.deepEqual(calls, [
    'alipay.trade.precreate',
    'alipay.trade.query',
    'alipay.trade.refund',
    'alipay.trade.fastpay.refund.query',
  ]);
});
test('only authorized refunding records can request a refund', async (t) => {
  Object.assign(process.env, {
    KLOZON_SITE: 'demo',
    KLOZON_BASE_URL: 'https://example.test',
    PAY_SETTLEMENT_TOKEN: 'fixture',
  });
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url.hostname, 'example.test');
    assert.equal(init.method, 'GET');
    const data = url.pathname.endsWith('Context') ? p : { total_minor: 3250 };
    return Response.json({
      ok: true,
      data: { ...data, provider: 'wechat', currency: 'CNY', order_no: p.payment_id, status: 'paid' },
    });
  });
  await assert.rejects(reconcile(p.payment_id, undefined, true));
  await assert.rejects(
    reconcile(p.payment_id, {
      provider: 'wechat',
      trade: 'trade1',
      amount: 1,
      id: p.payment_id,
      refund: false,
    }),
  );
  assert.equal(await reconcile(p.payment_id), 'paid');
});

const { parseBill, compareBill } =
  await import('../web/ecommerce-store/template/astro/src/server/payments/bills.ts');
const { payMobile, launchPayment } =
  await import('../web/ecommerce-store/template/astro/src/lib/mobile-payment.ts');
test('WeChat mini program and app use distinct app IDs, signatures and payer bindings', async (t) => {
  Object.assign(process.env, { WECHAT_NATIVE_APP_ID: 'wx-app', WECHAT_MINI_APP_ID: 'wx-mini' });
  const requests = [];
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    const data = JSON.parse(init.body);
    requests.push({ url, data });
    const raw = JSON.stringify({ prepay_id: 'wx-prepay' });
    return new Response(raw, { headers: wxHeaders(raw) });
  });
  await assert.rejects(channel('wechat', 'mini').create(p));
  for (const mode of ['mini', 'app']) {
    const pay = channel('wechat', mode);
    const ref = await pay.create(p, 'test_openid');
    const launch = pay.launch(p, ref, 123);
    const { url, data } = requests.at(-1);
    assert.equal(data.appid, 'wx-' + mode);
    assert.equal(data.payer?.openid, mode === 'mini' ? 'test_openid' : undefined);
    assert.equal(url.split('/').pop(), mode === 'mini' ? 'jsapi' : 'app');
    assert.equal(data.notify_url, 'https://shop.example/api/payments/wechat?mode=' + mode);
    const target = mode === 'mini' ? 'prepay_id=wx-prepay' : 'wx-prepay';
    const signed = [data.appid, launch.timeStamp, launch.nonceStr, target, ''].join('\n');
    assert.ok(
      verify(
        'RSA-SHA256',
        Buffer.from(signed),
        publicKey,
        Buffer.from(launch.sign || launch.paySign, 'base64'),
      ),
    );
    assert.equal(launch.package, mode === 'mini' ? target : 'Sign=WXPay');
    await launchPayment(
      {
        requestPayment(opts) {
          assert.equal(mode === 'mini' ? opts.package : opts.orderInfo.prepayid, target);
          opts.success();
        },
      },
      mode,
      'wechat',
      launch,
    );
  }
});
test('Alipay mini trade number, signed app order string, independent partial refund ID', async (t) => {
  for (const mode of ['MINI', 'NATIVE']) {
    const prefix = 'ALIPAY_' + mode + '_';
    process.env[prefix + 'APP_ID'] = '456';
    process.env[prefix + 'PRIVATE_KEY'] = privatePem;
    process.env[prefix + 'PUBLIC_KEY'] = publicPem;
  }
  const part = { id: 'r' + 'a'.repeat(31), amount: 70 };
  globalThis.alipayTransport = async (url, init) => {
    const method = new URL(url).searchParams.get('method');
    const biz = JSON.parse(init.data.biz_content);
    if (method === 'alipay.trade.create') assert.equal(biz.buyer_open_id, 'verified-payer');
    else assert.equal(biz.out_request_no, part.id);
    if (method === 'alipay.trade.refund') assert.equal(biz.refund_amount, '0.70');
    const data = {
      code: '10000',
      out_trade_no: p.payment_id,
      trade_no: 'trade1',
      out_request_no: part.id,
      refund_status: 'REFUND_SUCCESS',
      refund_amount: '0.70',
    };
    return {
      status: 200,
      headers: {},
      data: JSON.stringify({
        [method.replaceAll('.', '_') + '_response']: data,
        sign: rsa(JSON.stringify(data)),
      }),
    };
  };
  t.after(() => delete globalThis.alipayTransport);
  const mini = channel('alipay', 'mini');
  await assert.rejects(mini.create(p));
  const launch = mini.launch(p, await mini.create(p, 'verified-payer'), 0);
  await launchPayment(
    {
      tradePay(o) {
        assert.equal(o.tradeNO, 'trade1');
        o.success();
      },
    },
    'mini',
    'alipay',
    launch,
  );
  const app = channel('alipay', 'app');
  const data = app.launch(p, await app.create(p), Math.floor(Date.now() / 1000) + 600);
  const params = new URLSearchParams(data.orderString);
  assert.equal(params.get('method'), 'alipay.trade.app.pay');
  assert.equal(params.get('notify_url'), 'https://shop.example/api/payments/alipay?mode=app');
  assert.equal(JSON.parse(params.get('biz_content')).product_code, 'QUICK_MSECURITY_PAY');
  assert.ok(params.get('sign'));
  await launchPayment(
    {
      requestPayment(opts) {
        assert.equal(opts.orderInfo, data.orderString);
        opts.success();
      },
    },
    'app',
    'alipay',
    data,
  );
  await app.refund(p, part);
  assert.equal(await app.refundStatus(p, part), part.id);
});
test('device success alone never confirms a charge', async () => {
  const post = async (data) =>
    data.action === 'status'
      ? { ok: true, order: { status: 'cancelled' } }
      : {
          ok: true,
          mode: 'mini',
          provider: 'alipay',
          launch: { tradeNO: 'trade1' },
          order: { id: '1', status: 'pending' },
        };
  const result = await payMobile(
    {
      tradePay(o) {
        o.success();
      },
    },
    post,
    'mini',
    'alipay',
    {},
  );
  assert.equal(result.status, 'cancelled');
});
test('bill matching compares exact gross and refund amounts and flags discrepancies', async () => {
  const wx = Buffer.from(
    '商户号,微信订单号,商户订单号,交易状态,货币种类,订单金额,微信退款单号,退款状态,申请退款金额\n123,t1,p1,SUCCESS,CNY,25.00,,,\n123,t1,p1,REFUND,CNY,25.00,r1,SUCCESS,7.00\n总交易单数,2',
  );
  const a = await parseBill('wechat', wx, '123');
  await assert.rejects(parseBill('wechat', wx, '456'));
  const b = await parseBill(
    'alipay',
    Buffer.from(
      '# header\n支付宝交易号,商户订单号,业务类型,订单金额（元）,商户退款单号\nt1,p1,交易,25.00,\nt1,p1,退款,-7.00,r1\n# footer',
    ),
    '789',
  );
  assert.deepEqual(a, b);
  assert.equal(compareBill(a, b).matched, 2);
  assert.equal(compareBill(a, b).localTotals.net, '1800');
  assert.equal(compareBill(a, [a[0]]).differences[0].reason, 'provider_only');
  assert.equal(compareBill([], b).differences[0].reason, 'local_only');
  assert.equal(compareBill(a, [...b, b[0]]).differences[0].reason, 'duplicate');
  assert.equal(compareBill(a, [{ ...b[0], amount_minor: 2499 }]).differences[0].reason, 'amount_mismatch');
  assert.equal(compareBill(a, [{ ...b[0], payment_id: 'other' }]).differences[0].reason, 'order_mismatch');
});

test('Alipay signed bill link and GB18030 ZIP import', async (t) => {
  const zip = Buffer.from(
    'UEsDBBQAAAgIAMuqll1f/SiUVgAAAGMAAAAVAAAAZGVtb1/kuJrliqHmmI7nu4YuY3N2u7Z8x7aNy/buvnR911Gdk2d2L9+2cutSIPPS1nMfDzy4cFYHxN/7Ydu7xSuurFq8Eqzk7On970CKuEoMdQoMdUCadYxM9QwMdKAiIAU6uuYgkSJDLgBQSwECFAMUAAAICADLqpZdX/0olFYAAABjAAAAFQAAAAAAAAAAAAAAgAEAAAAAZGVtb1/kuJrliqHmmI7nu4YuY3N2UEsFBgAAAAABAAEAQwAAAIkAAAAAAA==',
    'base64',
  );
  globalThis.alipayTransport = async (url, init) => {
    assert.equal(JSON.parse(init.data.biz_content).bill_date, '2026-01-01');
    const data = { code: '10000', bill_download_url: 'https://bill.alipay.com/example.zip' };
    return {
      status: 200,
      headers: {},
      data: JSON.stringify({
        alipay_data_dataservice_bill_downloadurl_query_response: data,
        sign: rsa(JSON.stringify(data)),
      }),
    };
  };
  t.after(() => delete globalThis.alipayTransport);
  t.mock.method(globalThis, 'fetch', async (url, opts) => {
    assert.equal(url.hostname, 'bill.alipay.com');
    assert.equal(opts.redirect, 'error');
    return new Response(zip);
  });
  const bill = await channel('alipay').bill('2026-01-01');
  const rows = await parseBill('alipay', bill, '789');
  assert.equal(rows.length, 2);
  assert.equal(rows[1].amount_minor, 700);
});
test('WeChat verifies the download digest before parsing', async (t) => {
  const bytes = Buffer.from('fixture');
  let corrupt = false;
  t.mock.method(globalThis, 'fetch', async (url) => {
    if (url.includes('/v3/billdownload/file')) return new Response(corrupt ? 'changed' : bytes);
    const raw = JSON.stringify({
      download_url: 'https://api.mch.weixin.qq.com/v3/billdownload/file?token=test',
      hash_type: 'SHA1',
      hash_value: createHash('sha1').update(bytes).digest('hex'),
    });
    return new Response(raw, { headers: wxHeaders(raw) });
  });
  const wx = channel('wechat');
  assert.deepEqual(await wx.bill('2026-01-01'), bytes);
  corrupt = true;
  await assert.rejects(wx.bill('2026-01-01'));
});

const { exchangeCode, verifiedSession } =
  await import('../web/ecommerce-store/template/astro/src/server/payments/session.ts');
const { createPaymentClient } =
  await import('../web/ecommerce-store/template/astro/src/lib/mobile-payment.ts');
const { proof, verifyLocal } =
  await import('../web/ecommerce-store/template/astro/src/server/payments/readiness.ts');
test('six channel modes and callback probes are independently bound', () => {
  Object.assign(process.env, {
    PAY_CHANNELS: 'wechat,alipay',
    PAY_MOBILE: 'wechat-mini,alipay-mini,wechat-app,alipay-app',
    PAY_WEB: 'wechat,alipay',
    PAY_MOBILE_AUTH: 'platform',
    PAY_SESSION_KEY: 'a'.repeat(64),
    PAY_PROBE_KEY: 'b'.repeat(64),
    WECHAT_MINI_APP_SECRET: 'fixture',
    WECHAT_NATIVE_APP_SECRET: 'fixture',
    WECHAT_NATIVE_APP_ID: 'native',
    WECHAT_MINI_APP_ID: 'mini',
    PAY_CHECKOUT_TOKEN: 'c',
    PAY_SETTLEMENT_TOKEN: 's',
    KLOZON_SITE: 'fixture',
  });
  for (const prefix of ['ALIPAY_NATIVE_', 'ALIPAY_MINI_']) {
    process.env[prefix + 'APP_ID'] = '456';
    process.env[prefix + 'PRIVATE_KEY'] = privatePem;
    process.env[prefix + 'PUBLIC_KEY'] = publicPem;
  }
  const proofs = new Set();
  for (const channel of ['wechat', 'alipay'])
    for (const mode of ['qr', 'mini', 'app']) {
      const pair = channel + '-' + mode;
      verifyLocal(pair);
      const nonce = '1'.repeat(48);
      const result = proof(pair, nonce);
      assert.notEqual(result, proof(pair, nonce, 'request'));
      proofs.add(result);
    }
  assert.equal(proofs.size, 6);
  process.env.PAY_WEB = 'off';
  assert.deepEqual(providers({ commerce: true, wechatPay: true }), []);
  assert.deepEqual(providers({ commerce: true, wechatPay: true }, 'mini'), ['wechat']);
  process.env.PAY_WEB = 'wechat,alipay';
});

test('platform exchange binds short-lived checkout sessions to a site, application and channel', async (t) => {
  const oldDate = Date.now();
  t.mock.method(Date, 'now', () => oldDate);
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url.hostname, 'api.weixin.qq.com');
    const mini = url.pathname.endsWith('/jscode2session');
    assert.equal(url.searchParams.get(mini ? 'js_code' : 'code'), 'one-time-code');
    return Response.json({
      openid: 'verified-payer',
      [mini ? 'session_key' : 'access_token']: 'never-return',
    });
  });
  globalThis.alipayTransport = async (url, init) => {
    assert.equal(new URL(url).searchParams.get('method'), 'alipay.system.oauth.token');
    assert.equal(init.data.code, 'one-time-code');
    const response = { open_id: 'verified-payer', access_token: 'never-return' };
    return {
      status: 200,
      headers: {},
      data: JSON.stringify({
        alipay_system_oauth_token_response: response,
        sign: rsa(JSON.stringify(response)),
      }),
    };
  };
  t.after(() => delete globalThis.alipayTransport);
  const ids = new Set();
  for (const mode of ['mini', 'app'])
    for (const provider of ['wechat', 'alipay']) {
      const { token } = await exchangeCode(provider, mode, 'one-time-code');
      const header = 'Bearer ' + token;
      const session = verifiedSession(header);
      assert.deepEqual(session.client, { mode, provider, payerOpenId: 'verified-payer' });
      assert.ok(!token.includes('never-return'));
      ids.add(session.subject);
      assert.throws(() => verifiedSession(header.slice(0, -7)));
      process.env.KLOZON_SITE = 'other';
      assert.throws(() => verifiedSession(header));
      process.env.KLOZON_SITE = 'fixture';
      Date.now.mock.mockImplementation(() => oldDate + 901000);
      assert.throws(() => verifiedSession(header));
      Date.now.mock.mockImplementation(() => oldDate);
    }
  assert.equal(ids.size, 4);
});
test('one-call client handles both mini programs and both app providers', async () => {
  for (const provider of ['wechat', 'alipay'])
    for (const mode of ['mini', 'app']) {
      let calls = 0;
      const runtime = {
        login: (o) => o.success({ code: 'one-time-code' }),
        getAuthCode: (o) => o.success({ authCode: 'one-time-code' }),
        tradePay: (o) => o.success(),
        requestPayment: (o) => o.success(),
        request(o) {
          calls++;
          if (o.url.endsWith('/session')) {
            assert.equal(o.data.code, 'one-time-code');
            return o.success({ data: { ok: true, token: 'fixture-session', expires: Date.now() + 360000 } });
          }
          assert.equal((o.headers ?? o.header).Authorization, 'Bearer fixture-session');
          o.success({
            data: {
              ok: true,
              mode,
              provider,
              order: { id: 'order', status: o.data.action === 'status' ? 'paid' : 'pending' },
              launch: { tradeNO: '1', orderString: 'signed' },
            },
          });
        },
      };
      const client = createPaymentClient(runtime, {
        origin: 'https://shop.example',
        mode,
        provider,
        ...(mode === 'app' ? { getCode: async () => 'one-time-code' } : {}),
      });
      assert.equal((await client.pay({ requestKey: 'key' })).status, 'paid');
      assert.equal(calls, 3);
    }
});
