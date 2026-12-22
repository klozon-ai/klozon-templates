// A short-lived checkout identity only. Never create a site membership or expose a provider access token.
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { alipayClient, check, env, type Provider } from './channels.ts';
import { configured } from './config.ts';

type Mobile = 'mini' | 'app';
type Claims = { mode: Mobile; provider: Provider; payer: string; appId: string; expires: number };

function sessionKey() {
  const value = env('PAY_SESSION_KEY');
  check(/^[a-f0-9]{64}$/.test(value));
  return Buffer.from(value, 'hex');
}
function prefix(provider: Provider, mode: Mobile) {
  check((provider === 'wechat' || provider === 'alipay') && (mode === 'mini' || mode === 'app'));
  check(process.env.PAY_MOBILE_AUTH === 'platform' && configured(provider, mode));
  return (provider === 'wechat' ? 'WECHAT_' : 'ALIPAY_') + (mode === 'mini' ? 'MINI_' : 'NATIVE_');
}
function scope() {
  return Buffer.from('klozon:checkout:v1:' + env('KLOZON_SITE'));
}
export async function exchangeCode(provider: Provider, mode: Mobile, code: string) {
  const base = prefix(provider, mode);
  check(typeof code === 'string' && code.length > 0 && code.length <= 512);
  const appId = env(base + 'APP_ID');
  const key = sessionKey();
  let payer: string;
  if (provider === 'wechat') {
    const mini = mode === 'mini';
    const url = new URL(
      mini
        ? 'https://api.weixin.qq.com/sns/jscode2session'
        : 'https://api.weixin.qq.com/sns/oauth2/access_token',
    );
    url.search = new URLSearchParams({
      appid: appId,
      secret: env(base + 'APP_SECRET'),
      [mini ? 'js_code' : 'code']: code,
      grant_type: 'authorization_code',
    }).toString();
    const response = await fetch(url, {
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    check(response.ok);
    const data = await response.json();
    check(!data.errcode && (mini ? data.session_key : data.access_token));
    payer = data.openid;
  } else {
    const { sdk } = alipayClient(mode);
    const data = await sdk.exec(
      'alipay.system.oauth.token',
      { grant_type: 'authorization_code', code },
      { validateSign: true },
    );
    check(data.access_token);
    payer = data.open_id;
  }
  check(typeof payer === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(payer));
  const expires = Date.now() + 15 * 60 * 1000;
  const nonce = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, nonce);
  cipher.setAAD(scope());
  const bytes = cipher.update(JSON.stringify({ provider, mode, appId, payer, expires }));
  const token = Buffer.concat([nonce, bytes, cipher.final(), cipher.getAuthTag()]).toString('base64url');
  return { token, expires };
}

export function verifiedSession(header: string) {
  check(/^Bearer [\w-]{50,2048}$/.test(header));
  const bytes = Buffer.from(header.slice(7), 'base64url');
  const decipher = createDecipheriv('aes-256-gcm', sessionKey(), bytes.subarray(0, 12));
  decipher.setAAD(scope());
  decipher.setAuthTag(bytes.subarray(-16));
  const claims: Claims = JSON.parse(
    Buffer.concat([decipher.update(bytes.subarray(12, -16)), decipher.final()]).toString(),
  );
  const { provider, mode, appId, payer, expires } = claims;
  check(expires > Date.now() && env(prefix(provider, mode) + 'APP_ID') === appId);
  const subject =
    'checkout:' +
    createHash('sha256')
      .update(JSON.stringify([env('KLOZON_SITE'), mode, provider, appId, payer]))
      .digest('hex');
  return { subject, client: { mode, provider, payerOpenId: payer } };
}
