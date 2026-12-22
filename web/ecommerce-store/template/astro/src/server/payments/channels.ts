import {
  createHash,
  createDecipheriv,
  createPrivateKey,
  createPublicKey,
  randomBytes,
  sign,
  verify,
} from 'node:crypto';
import { AlipaySdk } from 'alipay-sdk';

export type Provider = 'wechat' | 'alipay';
export type Mode = 'qr' | 'mini' | 'app';
export type Refund = { id: string; amount: number };
export type Launch = Record<string, string>;
export type Intent = { payment_id: string; amount_minor: number; provider_trade_no: string };
export type Notice = { id: string; refund: boolean; refundId?: string; trade?: string; amount?: number };
export interface Channel {
  create(p: Intent, payer?: string): Promise<string>;
  launch(p: Intent, ref: string, expires: number): Launch;
  bill(day: string): Promise<Uint8Array>;
  query(p: Intent): Promise<string | null>;
  refund(p: Intent, part?: Refund): Promise<void>;
  refundStatus(p: Intent, part?: Refund): Promise<string | null>;
  notice(headers: Headers, body: string): Notice;
}
export function check(condition: unknown): asserts condition {
  if (!condition) throw Error('Payment validation failed');
}
export function env(name: string) {
  const value = process.env[name]?.trim();
  check(value);
  return value;
}
export function origin() {
  const url = new URL(env('PAY_PUBLIC_ORIGIN'));
  check(url.protocol === 'https:' && url.href === url.origin + '/');
  return url.origin;
}
export function minor(value: string) {
  check(typeof value === 'string' && /^\d{1,12}(\.\d{1,2})?$/.test(value));
  const [units, cents = ''] = value.split('.');
  const amount = Number(units) * 100 + Number(cents.padEnd(2, '0'));
  check(amount > 0);
  return amount;
}
function money(amount: number) {
  check(Number.isSafeInteger(amount) && amount > 0);
  return Math.floor(amount / 100) + '.' + String(amount % 100).padStart(2, '0');
}
function key(name: string) {
  return env(name).replaceAll('\\n', '\n');
}
function validTrade(value: unknown): string {
  check(typeof value === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(value));
  return value;
}
function notifyPath(provider: Provider, mode: Mode) {
  return origin() + '/api/payments/' + provider + (mode === 'qr' ? '' : '?mode=' + mode);
}
export function alipayClient(mode: Mode) {
  const prefix = { qr: 'ALIPAY_', mini: 'ALIPAY_MINI_', app: 'ALIPAY_NATIVE_' }[mode];
  const appId = env(prefix + 'APP_ID');
  const seller = env('ALIPAY_SELLER_ID');
  const signingKey = key(prefix + 'PRIVATE_KEY');
  const verificationKey = key(prefix + 'PUBLIC_KEY');
  check(
    createPrivateKey(signingKey).asymmetricKeyType === 'rsa' &&
      createPublicKey(verificationKey).asymmetricKeyType === 'rsa',
  );
  const sdk = new AlipaySdk({
    appId,
    privateKey: signingKey,
    alipayPublicKey: verificationKey,
    keyType: 'PKCS8',
    signType: 'RSA2',
    timeout: 10000,
    camelcase: false,
  });
  return { sdk, seller, appId };
}
function alipay(mode: Mode): Channel {
  const notify_url = notifyPath('alipay', mode);
  const { sdk, seller, appId } = alipayClient(mode);
  async function call(method: string, p: Intent, fields = {}, notify = false) {
    const data = await sdk.exec(
      'alipay.trade.' + method,
      {
        bizContent: { out_trade_no: p.payment_id, ...fields },
        ...(notify ? { notify_url } : {}),
      },
      { validateSign: true },
    );
    check(data.code === '10000' && data.out_trade_no === p.payment_id);
    return data;
  }
  return {
    async bill(day) {
      const data = await sdk.exec(
        'alipay.data.dataservice.bill.downloadurl.query',
        { bizContent: { bill_type: 'trade', bill_date: day } },
        { validateSign: true },
      );
      check(data.code === '10000');
      const url = new URL(data.bill_download_url);
      check(
        url.protocol === 'https:' &&
          !url.username &&
          !url.password &&
          !url.port &&
          url.hostname.endsWith('.alipay.com'),
      );
      return download(await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(30000) }));
    },
    launch(p, ref, expires): Launch {
      if (mode === 'mini') return { tradeNO: validTrade(ref) };
      check(mode === 'app' && ref === 'alipay-app');
      const expiry = new Date((expires + 8 * 3600) * 1000).toISOString().slice(0, 19).replace('T', ' ');
      return {
        orderString: sdk.sdkExecute('alipay.trade.app.pay', {
          notify_url,
          bizContent: {
            out_trade_no: p.payment_id,
            subject: 'Order ' + p.payment_id,
            total_amount: money(p.amount_minor),
            product_code: 'QUICK_MSECURITY_PAY',
            seller_id: seller,
            time_expire: expiry,
          },
        }),
      };
    },
    async create(p, payer) {
      if (mode === 'app') return 'alipay-app';
      if (mode === 'mini') {
        check(payer);
        const r = await call(
          'create',
          p,
          {
            subject: 'Order ' + p.payment_id,
            total_amount: money(p.amount_minor),
            seller_id: seller,
            buyer_open_id: payer,
            timeout_express: '10m',
          },
          true,
        );
        return validTrade(r.trade_no);
      }
      const result = await call(
        'precreate',
        p,
        {
          subject: 'Order ' + p.payment_id,
          total_amount: money(p.amount_minor),
          seller_id: seller,
          timeout_express: '10m',
        },
        true,
      );
      check(typeof result.qr_code === 'string' && result.qr_code.startsWith('https://qr.alipay.com/'));
      return result.qr_code;
    },
    async query(p) {
      const r = await call('query', p);
      if (r.trade_status === 'WAIT_BUYER_PAY' || r.trade_status === 'TRADE_CLOSED') return null;
      check(
        ['TRADE_SUCCESS', 'TRADE_FINISHED'].includes(r.trade_status) &&
          minor(r.total_amount) === p.amount_minor,
      );
      return validTrade(r.trade_no);
    },
    async refund(p, part) {
      const r = await call('refund', p, {
        refund_amount: money(part?.amount ?? p.amount_minor),
        out_request_no: part?.id ?? p.payment_id,
      });
      check(r.trade_no === p.provider_trade_no);
    },
    async refundStatus(p, part) {
      const r = await call('fastpay.refund.query', p, { out_request_no: part?.id ?? p.payment_id });
      if (r.refund_status !== 'REFUND_SUCCESS') return null;
      check(
        r.trade_no === p.provider_trade_no &&
          r.out_request_no === (part?.id ?? p.payment_id) &&
          minor(r.refund_amount) === (part?.amount ?? p.amount_minor),
      );
      return part?.id ?? p.payment_id;
    },
    notice(headers, body) {
      check(headers.get('content-type')?.split(';')[0] === 'application/x-www-form-urlencoded');
      const params = new URLSearchParams(body);
      const data = Object.fromEntries(params);
      check(params.size === Object.keys(data).length && data.sign_type === 'RSA2' && data.sign);
      check(sdk.checkNotifySignV2(data) && data.app_id === appId && data.seller_id === seller);
      check(['TRADE_SUCCESS', 'TRADE_FINISHED', 'TRADE_CLOSED'].includes(data.trade_status));
      return {
        id: data.out_trade_no,
        trade: validTrade(data.trade_no),
        amount: minor(data.total_amount),
        refund: !!data.refund_fee || data.trade_status === 'TRADE_CLOSED',
        refundId: data.out_biz_no || data.out_request_no,
      };
    },
  };
}

async function download(response: Response) {
  check(response.ok && response.body);
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > 32 * 1024 * 1024) {
      await reader.cancel();
      throw Error('Oversize bill');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
function wechat(mode: Mode): Channel {
  const appid = env(
      mode === 'qr' ? 'WECHAT_APP_ID' : mode === 'mini' ? 'WECHAT_MINI_APP_ID' : 'WECHAT_NATIVE_APP_ID',
    ),
    mchid = env('WECHAT_MCH_ID');
  const serial = env('WECHAT_MERCHANT_SERIAL'),
    publicId = env('WECHAT_PAY_PUBLIC_KEY_ID');
  const privateKey = createPrivateKey(key('WECHAT_PRIVATE_KEY'));
  const publicKey = createPublicKey(key('WECHAT_PAY_PUBLIC_KEY'));
  const secret = Buffer.from(env('WECHAT_API_V3_KEY'));
  check(privateKey.asymmetricKeyType === 'rsa' && publicKey.asymmetricKeyType === 'rsa');
  check(secret.length === 32 && /^\d+$/.test(mchid) && /^[a-fA-F0-9]+$/.test(serial));
  const notify_url = notifyPath('wechat', mode);
  function authenticate(headers: Headers, raw: string) {
    const time = headers.get('Wechatpay-Timestamp'),
      nonce = headers.get('Wechatpay-Nonce');
    const signature = headers.get('Wechatpay-Signature');
    check(signature && nonce && time && headers.get('Wechatpay-Serial') === publicId);
    check(/^\d+$/.test(time) && Math.abs(Date.now() / 1000 - Number(time)) <= 300);
    check(
      verify(
        'RSA-SHA256',
        Buffer.from([time, nonce, raw, ''].join('\n')),
        publicKey,
        Buffer.from(signature, 'base64'),
      ),
    );
  }
  async function request(path: string, data?: object, file = false) {
    const method = data ? 'POST' : 'GET',
      body = data ? JSON.stringify(data) : '';
    const timestamp = Math.floor(Date.now() / 1000),
      nonce = randomBytes(16).toString('hex');
    const message = [method, path, timestamp, nonce, body, ''].join('\n');
    const signature = sign('RSA-SHA256', Buffer.from(message), privateKey).toString('base64');
    const authorization = `WECHATPAY2-SHA256-RSA2048 mchid="${mchid}",nonce_str="${nonce}",timestamp="${timestamp}",serial_no="${serial}",signature="${signature}"`;
    const response = await fetch('https://api.mch.weixin.qq.com' + path, {
      method,
      body: data ? body : undefined,
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
      headers: {
        Authorization: authorization,
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'Wechatpay-Serial': publicId,
        'User-Agent': 'Klozon-Commerce/1.1',
      },
    });
    check(response.ok);
    if (file) return download(response);
    const raw = await response.text();
    authenticate(response.headers, raw);
    return JSON.parse(raw);
  }
  return {
    async bill(day) {
      const r = await request('/v3/bill/tradebill?bill_date=' + encodeURIComponent(day) + '&bill_type=ALL');
      const u = new URL(r.download_url);
      check(u.origin === 'https://api.mch.weixin.qq.com' && u.pathname === '/v3/billdownload/file');
      const bytes = await request(u.pathname + u.search, undefined, true);
      check(
        ['SHA1', 'SHA256'].includes(r.hash_type) &&
          createHash(r.hash_type.toLowerCase()).update(bytes).digest('hex') === r.hash_value.toLowerCase(),
      );
      return bytes;
    },
    launch(_p, ref): Launch {
      check(mode !== 'qr');
      const timeStamp = String(Math.floor(Date.now() / 1000)),
        nonceStr = randomBytes(16).toString('hex');
      const value = mode === 'mini' ? 'prepay_id=' + ref : ref;
      const signature = sign(
        'RSA-SHA256',
        Buffer.from([appid, timeStamp, nonceStr, value, ''].join('\n')),
        privateKey,
      ).toString('base64');
      if (mode === 'mini')
        return { timeStamp, nonceStr, package: value, signType: 'RSA', paySign: signature } as Launch;
      return {
        appId: appid,
        partnerId: mchid,
        prepayId: ref,
        package: 'Sign=WXPay',
        nonceStr,
        timeStamp,
        sign: signature,
      } as Launch;
    },
    async create(p, payer) {
      if (mode === 'mini') check(payer);
      const time_expire = new Date(Date.now() + 600000).toISOString().replace(/\.\d+Z$/, '+00:00');
      const r = await request(
        '/v3/pay/transactions/' + (mode === 'qr' ? 'native' : mode === 'mini' ? 'jsapi' : 'app'),
        {
          ...(mode === 'mini' ? { payer: { openid: payer } } : {}),
          appid,
          mchid,
          description: 'Order ' + p.payment_id,
          out_trade_no: p.payment_id,
          notify_url,
          time_expire,
          amount: { total: p.amount_minor, currency: 'CNY' },
        },
      );
      if (mode !== 'qr') {
        check(typeof r.prepay_id === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(r.prepay_id));
        return r.prepay_id;
      }
      check(typeof r.code_url === 'string' && r.code_url.startsWith('weixin://wxpay/'));
      return r.code_url;
    },
    async query(p) {
      const r = await request('/v3/pay/transactions/out-trade-no/' + p.payment_id + '?mchid=' + mchid);
      check(r.appid === appid && r.mchid === mchid && r.out_trade_no === p.payment_id);
      if (r.trade_state !== 'SUCCESS') return null;
      check(r.amount.total === p.amount_minor && r.amount.currency === 'CNY');
      return validTrade(r.transaction_id);
    },
    async refund(p, part) {
      const r = await request('/v3/refund/domestic/refunds', {
        out_trade_no: p.payment_id,
        out_refund_no: part?.id ?? p.payment_id,
        notify_url,
        amount: { refund: part?.amount ?? p.amount_minor, total: p.amount_minor, currency: 'CNY' },
      });
      check(r.out_refund_no === (part?.id ?? p.payment_id) && r.transaction_id === p.provider_trade_no);
    },
    async refundStatus(p, part) {
      const r = await request('/v3/refund/domestic/refunds/' + (part?.id ?? p.payment_id));
      if (r.status !== 'SUCCESS') return null;
      check(
        r.out_trade_no === p.payment_id &&
          r.out_refund_no === (part?.id ?? p.payment_id) &&
          r.transaction_id === p.provider_trade_no,
      );
      check(
        r.amount.refund === (part?.amount ?? p.amount_minor) &&
          r.amount.total === p.amount_minor &&
          r.amount.currency === 'CNY',
      );
      return validTrade(r.refund_id);
    },
    notice(headers, raw) {
      authenticate(headers, raw);
      const { event_type, resource } = JSON.parse(raw);
      check(
        resource.algorithm === 'AEAD_AES_256_GCM' &&
          ['TRANSACTION.SUCCESS', 'REFUND.SUCCESS'].includes(event_type),
      );
      const bytes = Buffer.from(resource.ciphertext, 'base64');
      check(bytes.length > 16);
      const cipher = createDecipheriv('aes-256-gcm', secret, Buffer.from(resource.nonce));
      cipher.setAuthTag(bytes.subarray(-16));
      cipher.setAAD(Buffer.from(resource.associated_data ?? ''));
      const data = JSON.parse(
        Buffer.concat([cipher.update(bytes.subarray(0, -16)), cipher.final()]).toString('utf8'),
      );
      const refund = event_type === 'REFUND.SUCCESS';
      check(
        data.mchid === mchid &&
          (refund
            ? data.refund_status === 'SUCCESS' && typeof data.out_refund_no === 'string'
            : data.appid === appid && data.trade_state === 'SUCCESS' && data.amount.currency === 'CNY'),
      );
      return {
        id: data.out_trade_no,
        refund,
        trade: validTrade(data.transaction_id),
        amount: refund ? data.amount.refund : data.amount.total,
        ...(refund ? { refundId: data.out_refund_no } : {}),
      };
    },
  };
}

export function channel(provider: Provider, mode: Mode = 'qr'): Channel {
  check(['qr', 'mini', 'app'].includes(mode));
  if (provider === 'wechat') return wechat(mode);
  check(provider === 'alipay');
  return alipay(mode);
}
