import { createHmac } from 'node:crypto';
import { channel, check, env, origin, type Mode, type Provider } from './channels.ts';
import { configured } from './config.ts';

export const combinations = [
  'wechat-qr',
  'wechat-mini',
  'wechat-app',
  'alipay-qr',
  'alipay-mini',
  'alipay-app',
];
export function splitMode(pair: string): [Provider, Mode] {
  check(combinations.includes(pair));
  return pair.split('-') as [Provider, Mode];
}
export function required(pair: string, platform: boolean) {
  const [provider, mode] = splitMode(pair);
  if (provider === 'wechat') {
    const name = { qr: 'WECHAT_APP_ID', mini: 'WECHAT_MINI_APP_ID', app: 'WECHAT_NATIVE_APP_ID' }[mode];
    return [
      name,
      'WECHAT_MCH_ID',
      'WECHAT_MERCHANT_SERIAL',
      'WECHAT_PRIVATE_KEY',
      'WECHAT_PAY_PUBLIC_KEY_ID',
      'WECHAT_PAY_PUBLIC_KEY',
      'WECHAT_API_V3_KEY',
      ...(platform && mode !== 'qr' ? [name.replace('_ID', '_SECRET')] : []),
    ];
  }
  const prefix = { qr: 'ALIPAY_', app: 'ALIPAY_NATIVE_', mini: 'ALIPAY_MINI_' }[mode];
  return ['ALIPAY_SELLER_ID', prefix + 'APP_ID', prefix + 'PRIVATE_KEY', prefix + 'PUBLIC_KEY'];
}
export function callback(pair: string) {
  const [provider, mode] = splitMode(pair);
  return origin() + '/api/payments/' + provider + (mode === 'qr' ? '' : '?mode=' + mode);
}
export function verifyLocal(pair: string) {
  const [provider, mode] = splitMode(pair);
  check(configured(provider, mode));
  channel(provider, mode);
  if (mode !== 'qr' && process.env.PAY_MOBILE_AUTH === 'platform') {
    check(/^[a-f0-9]{64}$/.test(env('PAY_SESSION_KEY')));
    for (const name of required(pair, true)) env(name);
  }
}
export function proof(pair: string, nonce: string, kind: 'request' | 'response' = 'response') {
  check(/^[a-f0-9]{48}$/.test(nonce));
  const names = required(pair, process.env.PAY_MOBILE_AUTH === 'platform');
  const inputs = [kind, env('KLOZON_SITE'), callback(pair), pair, nonce];
  if (kind === 'response')
    inputs.push(...names.map(env), env('PAY_CHECKOUT_TOKEN'), env('PAY_SETTLEMENT_TOKEN'));
  return createHmac('sha256', env('PAY_PROBE_KEY')).update(JSON.stringify(inputs)).digest('hex');
}
