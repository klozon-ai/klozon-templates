import type { Provider, Mode } from './channels.ts';
export const nativeMode = () => process.env.PAY_CHANNELS !== undefined;
const split = (s?: string) =>
  (s ?? '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);
export const configured = (provider: Provider, mode: Mode) =>
  split(process.env.PAY_CHANNELS).includes(provider) &&
  (mode === 'qr'
    ? !process.env.PAY_WEB || split(process.env.PAY_WEB).includes(provider)
    : split(process.env.PAY_MOBILE).includes(provider + '-' + mode));

export function providers(caps: Record<string, boolean>, mode: Mode = 'qr'): Provider[] {
  if (!nativeMode() || !caps.commerce) return [];
  return (['wechat', 'alipay'] as const).filter(
    (p) => configured(p, mode) && caps[p === 'wechat' ? 'wechatPay' : 'alipay'],
  );
}
