import { createHash } from 'node:crypto';
import { channel, check, env, type Intent, type Notice, type Mode, type Provider } from './channels.ts';

type Fields = Record<string, unknown>;
type Payment = Intent & {
  order_no: string;
  currency: string;
  provider: Provider;
  status: string;
  version: number;
  created_at: number;
};
type Order = { order_no: string; currency: string; total_minor: number; status: string; version: number };
type Session = {
  payment_id: string;
  order_no: string;
  provider: string;
  session_ref: string;
  expires_at: number;
};
type Cart = {
  requestKey: string;
  customerName: string;
  phone: string;
  shippingAddress: string;
  items: { slug: string; quantity: number }[];
};
const now = () => Math.floor(Date.now() / 1000);
const hash = (data: unknown) => createHash('sha256').update(JSON.stringify(data)).digest('hex').slice(0, 32);
export function modeFor(id: string): Mode {
  return id.startsWith('m') ? 'mini' : id.startsWith('p') ? 'app' : 'qr';
}
export function paymentId(id: string) {
  check(typeof id === 'string' && /^(?:[0-9a-f]|m|p)[0-9a-f]{31}$/.test(id));
  return id;
}

// Only fixed commerce actions are called. Browser-supplied headers never enter these requests.
async function route<T>(action: string, fields: Fields, subject?: string, key?: string): Promise<T> {
  const base = new URL(env('KLOZON_BASE_URL'));
  check(
    base.protocol === 'https:' ||
      (base.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(base.hostname)),
  );
  const endpoint = new URL('/api/v1/ext/commerce' + action, base);
  endpoint.searchParams.set('site', env('KLOZON_SITE'));
  const headers = new Headers({
    Authorization: 'Bearer ' + env(subject ? 'PAY_CHECKOUT_TOKEN' : 'PAY_SETTLEMENT_TOKEN'),
  });
  if (subject) headers.set('Klz-Subject', subject);
  const send = async () => {
    const res = await fetch(endpoint, {
      method: key ? 'POST' : 'GET',
      headers,
      body: key ? JSON.stringify(fields) : undefined,
      redirect: 'error',
      cache: 'no-store',
      signal: AbortSignal.timeout(8000),
    });
    const result = await res.json();
    check(res.ok && result.ok);
    if (result.meta?.truncated) throw new RangeError('Split ledger window');
    return result.data;
  };
  if (key) {
    headers.set('Content-Type', 'application/json');
    headers.set('Idempotency-Key', key);
    headers.set('Klz-Dry-Run', 'true');
    const preview = await send();
    check(
      preview.route === 'commerce' + action &&
        preview.site === env('KLOZON_SITE') &&
        preview.confirm &&
        !preview.approvalDigest,
    );
    headers.delete('Klz-Dry-Run');
    headers.set('Klz-Confirm', preview.confirm);
  } else {
    for (const [k, v] of Object.entries(fields)) endpoint.searchParams.set(k, String(v));
  }
  return send();
}

async function context(id: string) {
  const p = await route<Payment>('PaymentContext', { paymentId: paymentId(id) });
  check(
    p?.payment_id === id &&
      p.order_no === id &&
      p.currency === 'CNY' &&
      Number.isSafeInteger(p.amount_minor) &&
      p.amount_minor > 0,
  );
  const order = await route<Order>('SettlementOrder', { orderNo: id });
  check(order?.order_no === id && order.total_minor === p.amount_minor && order.currency === p.currency);
  return { p, order };
}

export function readOrder(id: string, subject: string) {
  check(subject);
  return route<Order>('OrderDetail', { orderNo: paymentId(id) }, subject);
}

export type LedgerEvent = {
  payment_id: string;
  order_no: string;
  provider_trade_no: string;
  event_kind: string;
  currency: string;
  amount_minor: number;
  created_at: number;
};
export async function ledger(provider: Provider, startAt: number, endAt: number): Promise<LedgerEvent[]> {
  try {
    return await route<LedgerEvent[]>('LedgerEvents', { provider, startAt, endAt });
  } catch (e) {
    if (!(e instanceof RangeError) || endAt - startAt <= 1) throw e;
    const mid = Math.floor((startAt + endAt) / 2);
    return [...(await ledger(provider, startAt, mid)), ...(await ledger(provider, mid, endAt))];
  }
}
export async function checkout(
  subject: string,
  provider: Provider,
  cart: Cart,
  mode: Mode = 'qr',
  payer?: string,
) {
  check(subject && typeof cart.requestKey === 'string' && /^[\da-f-]{36}$/.test(cart.requestKey));
  check(Array.isArray(cart.items) && cart.items.length > 0 && cart.items.length <= 100);
  const items = cart.items.map(({ slug, quantity }) => {
    check(
      typeof slug === 'string' && slug && Number.isSafeInteger(quantity) && quantity > 0 && quantity <= 10000,
    );
    return { productSlug: slug, quantity };
  });
  if (mode === 'mini') check(typeof payer === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(payer));
  const gateway = channel(provider, mode);
  const digest = hash([
    env('KLOZON_SITE'),
    subject,
    cart.requestKey,
    items,
    cart.customerName,
    cart.phone,
    cart.shippingAddress,
    ...(mode === 'qr' ? [] : [mode, payer]),
  ]);
  const orderNo = mode === 'qr' ? digest : (mode === 'mini' ? 'm' : 'p') + digest.slice(1);
  const sessions = () => route<Session[]>('PaymentSession', { sessionId: orderNo });
  let [session] = await sessions();
  const createdAt = now();
  // An already committed write cannot be replayed with a fresh review proof.
  // Recover only the exact order owned by the authenticated subject.
  const order = session
    ? await readOrder(orderNo, subject)
    : await route<Order>(
        'Checkout',
        {
          orderNo,
          currency: 'CNY',
          recipient: cart.customerName,
          address: cart.shippingAddress,
          phone: cart.phone,
          items,
          createdAt,
        },
        subject,
        orderNo,
      ).catch(() => readOrder(orderNo, subject));
  check(
    order?.order_no === orderNo &&
      order.currency === 'CNY' &&
      order.total_minor > 0 &&
      Number.isSafeInteger(order.total_minor),
  );
  if (order.status !== 'pending') return { order };
  if (!session)
    await route(
      'PaymentRequest',
      { paymentId: orderNo, orderNo, provider, createdAt },
      subject,
      orderNo,
    ).catch(async () => {
      const { p } = await context(orderNo);
      check(p.provider === provider);
    });
  const { p, order: current } = await context(orderNo);
  check(p.provider === provider && current.status === 'pending' && p.status === 'pending');
  if (!session) {
    const ref = await gateway.create(p, payer);
    check(ref.length <= 256);
    await route(
      'PaymentSessionRecord',
      { sessionId: orderNo, paymentId: orderNo, orderNo, provider, sessionRef: ref, expiresAt: now() + 570 },
      undefined,
      orderNo,
    ).catch(async () => {
      check((await sessions()).length === 1);
    });
    [session] = await sessions();
  }
  check(
    session?.payment_id === orderNo &&
      session.order_no === orderNo &&
      session.provider === provider &&
      session.expires_at > now(),
  );
  if (mode !== 'qr')
    return { order: current, launch: gateway.launch(p, session.session_ref, session.expires_at) };
  check(session.session_ref.startsWith(provider === 'wechat' ? 'weixin://wxpay/' : 'https://qr.alipay.com/'));
  return { order: current, qr: session.session_ref };
}

type Part = { payment_id: string; order_no: string; refund_id: string; amount_minor: number; status: string };
export async function reconcile(
  id: string,
  notice?: Notice & { provider: Provider },
  submitRefund = false,
  requestedId?: string,
) {
  const { p, order } = await context(id);
  const partial = p.status === 'partial_pending';
  const refund = partial || p.status === 'refunding';
  if (notice) {
    check(notice.id === id && notice.provider === p.provider);
    if (p.status !== 'pending') check(notice.trade === p.provider_trade_no);
    if (p.provider === 'alipay') check(notice.amount === p.amount_minor);
    if (notice.refund && notice.refundId && notice.refundId !== id) {
      const previous = await route<Part>('RefundDetail', { refundId: notice.refundId });
      check(previous?.payment_id === id && previous.order_no === id);
      if (p.provider === 'wechat') check(previous.amount_minor === notice.amount);
      if (previous.status === 'settled') return 'settled';
    } else check(notice.amount === p.amount_minor);
    if (notice.refund) check(refund || p.status === 'refunded');
  }
  if (submitRefund) check(refund && order.status === 'refunding');
  if (['refunded', 'paid', 'partial'].includes(p.status)) return p.status;
  check(
    env('PAY_CHANNELS')
      .split(',')
      .map((v) => v.trim())
      .includes(p.provider),
  );
  const adapter = channel(p.provider, modeFor(id));
  let part;
  let final = false;
  if (partial) {
    const [row] = await route<Part[]>('PendingRefund', { paymentId: id });
    check(row?.order_no === id && row.payment_id === id && /^r[0-9a-f]{31}$/.test(row.refund_id));
    check(
      Number.isSafeInteger(row.amount_minor) && row.amount_minor > 0 && row.amount_minor <= p.amount_minor,
    );
    part = { id: row.refund_id, amount: row.amount_minor };
    if (submitRefund) check(requestedId === part.id);
    if (notice?.refundId) check(notice.refundId === part.id);
    const balance = await route<{ remaining: number }>('RefundBalance', { paymentId: id });
    check(Number.isSafeInteger(balance.remaining) && balance.remaining >= 0);
    final = balance.remaining === 0;
  } else check(!requestedId);
  if (refund) {
    check(order.status === 'refunding');
    if (submitRefund) await adapter.refund(p, part);
  } else check(p.status === 'pending');
  const trade = refund ? await adapter.refundStatus(p, part) : await adapter.query(p);
  if (!trade) return p.status;
  if (!refund && notice) check(notice.trade === trade);
  if (!refund && !['pending', 'closing'].includes(order.status)) {
    await route(
      'PaymentAnomalyRecord',
      { anomalyId: id, orderNo: id, paymentId: id, reason: 'paid_after_close', createdAt: now() },
      undefined,
      id,
    );
    return 'anomaly';
  }
  const action = part
    ? final
      ? 'RecordFinalRefund'
      : 'RecordPartialRefund'
    : refund
      ? 'RefundRecord'
      : 'PaymentRecord';
  const status = part && !final ? 'partial' : refund ? 'refunded' : 'paid';
  try {
    await route(
      action,
      {
        paymentId: id,
        orderNo: id,
        provider: p.provider,
        providerTradeNo: trade,
        amountMinor: part?.amount ?? p.amount_minor,
        currency: 'CNY',
        payment_version: p.version,
        order_version: order.version,
        createdAt: now(),
        ...(part ? { refundId: part.id } : {}),
        ...(!refund ? { expectedOrderStatus: order.status } : {}),
      },
      undefined,
      part?.id ?? id,
    );
  } catch {
    if (part) {
      const row = await route<Part>('RefundDetail', { refundId: part.id });
      check(row?.payment_id === id && row.status === 'settled');
    } else {
      const { p: after } = await context(id);
      check(after.status === status && (refund || after.provider_trade_no === trade));
    }
  }
  return status;
}
