// Disposable test merchant configuration, never real credentials.
import { generateKeyPairSync, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { parseEnv } from 'node:util';

const entry = fileURLToPath(
  new URL('../web/ecommerce-store/template/astro/src/server/payments/cli.mjs', import.meta.url),
);
const dir = process.cwd();
assert.ok(process.env.TEST_WORKSPACE === dir && !existsSync('.env.local'));
const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const priv = privateKey.export({ type: 'pkcs8', format: 'pem' }).replaceAll('\n', '\\n');
const pub = publicKey.export({ type: 'spki', format: 'pem' }).replaceAll('\n', '\\n');
const merchant = {
  PAY_PUBLIC_ORIGIN: 'https://shop.example',
  WECHAT_APP_ID: 'wx-qr',
  WECHAT_MINI_APP_ID: 'wx-mini',
  WECHAT_NATIVE_APP_ID: 'wx-app',
  WECHAT_NATIVE_APP_SECRET: 'app-secret',
  WECHAT_MINI_APP_SECRET: 'mini-secret',
  WECHAT_API_V3_KEY: randomBytes(16).toString('hex'),
  WECHAT_MCH_ID: '123',
  WECHAT_MERCHANT_SERIAL: '123',
  WECHAT_PAY_PUBLIC_KEY_ID: 'test',
  WECHAT_PAY_PUBLIC_KEY: pub,
  WECHAT_PRIVATE_KEY: priv,
  ALIPAY_SELLER_ID: '789',
};
for (const prefix of ['ALIPAY_', 'ALIPAY_MINI_', 'ALIPAY_NATIVE_'])
  Object.assign(merchant, {
    [prefix + 'APP_ID']: '456',
    [prefix + 'PRIVATE_KEY']: priv,
    [prefix + 'PUBLIC_KEY']: pub,
  });
const local =
  Object.entries(merchant)
    .map(([key, value]) => key + '=' + value)
    .join('\n') + '\n';
writeFileSync('.env.local', local, { mode: 0o600, flag: 'wx' });
const command = process.env.TEST_EXTENSION === '1' ? ['klz', 'payment'] : ['node', entry];
function invoke(expect, ...args) {
  const r = spawnSync(command[0], [command[1], ...args], {
    encoding: 'utf8',
    env: { ...process.env, KLZ_EXTENSION_PAYMENT: entry },
  });
  assert.equal(r.status === 0, expect, r.stdout.slice(0, 160));
  for (const value of [
    priv,
    merchant.WECHAT_API_V3_KEY,
    ...Object.entries(parseEnv(readFileSync('.env.local', 'utf8')))
      .filter(([name]) => name.startsWith('PAY_') && (name.endsWith('_KEY') || name.endsWith('_TOKEN')))
      .map(([, v]) => v)
      .filter((v) => v.length > 32),
  ]) {
    assert.ok(!(r.stdout + r.stderr).includes(value), 'unexpected secret in output');
  }
  return JSON.parse(r.stdout);
}
const preview = invoke(true, 'setup', '--guest');
assert.equal(preview.plan.pending.length, 3);
assert.equal(preview.plan.modes.length, 6);
assert.equal(preview.plan.addRoutes.length, 22);
assert.equal(readFileSync('.env.local', 'utf8'), local);
invoke(false, 'setup', '--guest', '--confirm', 'invalid');
invoke(false, 'setup', '--guest', '--confirm', preview.confirm, '-e', 'missing');
assert.ok(!existsSync('routes/payment.yaml'));
invoke(true, 'setup', '--guest', '--confirm', preview.confirm);
const generated = readFileSync('.env.local', 'utf8');
assert.equal(statSync('.env.local').mode & 0o777, 0o600);
assert.ok(generated.startsWith(local));
const repeat = invoke(true, 'setup');
assert.equal(repeat.updating, false);
assert.equal(invoke(true, 'setup', '--confirm', repeat.confirm).changed, false);
assert.equal(readFileSync('.env.local', 'utf8'), generated);
assert.equal(invoke(true, 'doctor').callbacks.length, 6);
const routes = readFileSync('routes/payment.yaml', 'utf8');
writeFileSync('routes/payment.yaml', routes + '\n');
assert.equal(invoke(false, 'setup').confirm, undefined);
assert.equal(readFileSync('routes/payment.yaml', 'utf8'), routes + '\n');
writeFileSync('routes/payment.yaml', routes);
console.log('preview, confirmation binding, secret handling, repeat setup and route drift verified');
