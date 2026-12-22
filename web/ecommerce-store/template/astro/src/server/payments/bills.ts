import { parse } from 'csv-parse/sync';
import { fromBuffer } from 'yauzl';
import { channel, check, env, minor, type Provider, type Mode } from './channels.ts';
import { ledger, type LedgerEvent } from './commerce.ts';

const limit = 32 * 1024 * 1024;

// Read the transaction detail CSV in memory. No extraction to disk.
async function detail(bytes: Uint8Array): Promise<Uint8Array> {
  check(bytes.length <= limit);
  if (bytes[0] !== 80 || bytes[1] !== 75) return bytes;
  return new Promise((resolve, reject) => {
    fromBuffer(Buffer.from(bytes), { lazyEntries: true, decodeStrings: false }, (error, zip) => {
      if (error || !zip) return reject(Error('Invalid bill archive'));
      let found: Buffer | undefined;
      let count = 0;
      zip.on('error', reject);
      zip.on('end', () => (found ? resolve(found) : reject(Error('Missing transaction details'))));
      zip.on('entry', (entry) => {
        if (++count > 32) return reject(Error('Too many archive members'));
        const file = Buffer.from(entry.fileName);
        const names = ['utf8', 'gb18030'].map((enc) => new TextDecoder(enc).decode(file));
        if (!names.some((n) => /业务明细\.csv$/i.test(n))) return zip.readEntry();
        if (found || entry.uncompressedSize > limit || entry.isEncrypted())
          return reject(Error('Invalid detail file'));
        zip.openReadStream(entry, (err, stream) => {
          if (err || !stream) return reject(Error('Cannot read bill'));
          const parts: Buffer[] = [];
          let total = 0;
          stream.on('error', reject);
          stream.on('data', (chunk) => {
            total += chunk.length;
            if (total > limit) stream.destroy(Error('Oversize bill'));
            else parts.push(chunk);
          });
          stream.on('end', () => {
            found = Buffer.concat(parts);
            zip.readEntry();
          });
        });
      });
      zip.readEntry();
    });
  });
}

type Line = Pick<
  LedgerEvent,
  'payment_id' | 'provider_trade_no' | 'event_kind' | 'amount_minor' | 'currency'
>;
const clean = (value: string) => value.trim().replace(/^`/, '').trim();
export async function parseBill(provider: Provider, bytes: Uint8Array, merchant: string): Promise<Line[]> {
  const file = await detail(bytes);
  let text: string;
  try {
    text = new TextDecoder('utf8', { fatal: true }).decode(file);
  } catch {
    text = new TextDecoder('gb18030', { fatal: true }).decode(file);
  }
  const rows: string[][] = parse(text, {
    bom: true,
    skip_empty_lines: true,
    relax_column_count: true,
    relax_quotes: true,
    max_record_size: 65536,
  });
  const wx = provider === 'wechat';
  const first = rows.findIndex((row) => row.map(clean).includes('商户订单号'));
  check(first >= 0);
  const header = rows[first].map(clean);
  check(header.includes(wx ? '微信订单号' : '支付宝交易号'));
  const result: Line[] = [];
  for (const row of rows.slice(first + 1)) {
    if (clean(row[0]).startsWith('#') || !row.some((v) => v.trim())) continue;
    if (wx && clean(row[0]) === '总交易单数') break;
    const get = (...keys: string[]) =>
      keys.map((k) => clean(row[header.indexOf(k)] ?? '')).find(Boolean) ?? '';
    if (wx) check(get('商户号') === merchant);
    else if (get('商户PID', '商户号')) check(get('商户PID', '商户号') === merchant);
    const kind = get(wx ? '交易状态' : '业务类型');
    const aliAmount = get('订单金额（元）', '订单金额(元)', '订单金额');
    const refund = wx ? kind === 'REFUND' : kind === '退款' || (!kind && aliAmount.startsWith('-'));
    check(refund || (wx ? kind === 'SUCCESS' : kind === '交易' || (!kind && aliAmount !== '')));
    if (wx && refund) check(get('退款状态') === 'SUCCESS');
    const currency = get('货币种类', '币种') || 'CNY';
    const payment_id = get('商户订单号');
    const provider_trade_no = refund
      ? get(wx ? '微信退款单号' : '商户退款单号', '商户退款请求号', '退款批次号')
      : get(wx ? '微信订单号' : '支付宝交易号');
    check(payment_id && provider_trade_no && currency === 'CNY');
    const raw = wx
      ? get(refund ? '申请退款金额' : '订单金额', refund ? '退款金额' : '应结订单金额')
      : aliAmount;
    result.push({
      payment_id,
      provider_trade_no,
      event_kind: refund ? 'refunded' : 'paid',
      currency,
      amount_minor: minor(refund ? raw.replace(/^-/, '') : raw),
    });
  }
  return result;
}

export function compareBill(external: Line[], local: Line[]) {
  const index = (rows: Line[]) => {
    const map = new Map<string, Line[]>();
    for (const row of rows) {
      check(Number.isSafeInteger(row.amount_minor) && row.amount_minor > 0 && row.currency === 'CNY');
      const key = JSON.stringify([row.event_kind, row.provider_trade_no]);
      const group = map.get(key) ?? [];
      group.push(row);
      map.set(key, group);
    }
    return map;
  };
  const left = index(external),
    right = index(local);
  const differences = [];
  let matched = 0;
  for (const key of new Set([...left.keys(), ...right.keys()])) {
    const a = left.get(key) ?? [],
      b = right.get(key) ?? [];
    const reason =
      a.length > 1 || b.length > 1
        ? 'duplicate'
        : !a.length
          ? 'local_only'
          : !b.length
            ? 'provider_only'
            : a[0].payment_id !== b[0].payment_id
              ? 'order_mismatch'
              : a[0].amount_minor !== b[0].amount_minor
                ? 'amount_mismatch'
                : null;
    if (reason) differences.push({ reason, external: a, local: b });
    else matched++;
  }
  const totals = (rows: Line[]) => {
    const sum = (kind: string) =>
      rows.filter((r) => r.event_kind === kind).reduce((n, r) => n + BigInt(r.amount_minor), 0n);
    const paid = sum('paid'),
      refunded = sum('refunded');
    return {
      rows: rows.length,
      paid: String(paid),
      refunded: String(refunded),
      net: String(paid - refunded),
    };
  };
  return { matched, differences, providerTotals: totals(external), localTotals: totals(local) };
}

export async function reconcileDay(provider: Provider, day: string, mode: Mode, source?: Uint8Array) {
  check(['wechat', 'alipay'].includes(provider) && ['qr', 'mini', 'app'].includes(mode));
  check(/^\d{4}-\d{2}-\d{2}$/.test(day) && new Date(day).toISOString().slice(0, 10) === day);
  const start = Date.parse(day + 'T00:00:00+08:00') / 1000;
  const merchant = env(provider === 'wechat' ? 'WECHAT_MCH_ID' : 'ALIPAY_SELLER_ID');
  const rows = await parseBill(provider, source ?? (await channel(provider, mode).bill(day)), merchant);
  const events = await ledger(provider, start, start + 86400);

  return {
    provider,
    day,
    mode: provider === 'wechat' ? 'all' : mode,
    unit: 'CNY fen',
    ...compareBill(rows, events),
  };
}
