import type { APIRoute } from 'astro';
import QRCode from 'qrcode';
import { fetchSiteConfig, getCapabilities } from '../../../lib/klozon';
import { getLocale } from '../../../lib/i18n';
import { checkout, readOrder, reconcile } from '../../../server/payments/commerce';
import { check, origin } from '../../../server/payments/channels';
import { verifiedSession } from '../../../server/payments/session';
import { providers } from '../../../server/payments/config';

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } });
export const POST: APIRoute = async ({ request, locals, cookies }) => {
  try {
    const bearer = request.headers.get('authorization');
    const verified =
      !locals.paymentClient && bearer && process.env.PAY_MOBILE_AUTH === 'platform'
        ? verifiedSession(bearer)
        : undefined;
    const client = verified?.client ?? locals.paymentClient;
    const member = verified?.subject ?? locals.verifiedMemberId;
    const mode = client?.mode ?? 'qr';
    if (client)
      check(
        (mode === 'mini' || mode === 'app') &&
          member &&
          request.headers.get('authorization')?.startsWith('Bearer '),
      );
    check(
      (client || request.headers.get('origin') === origin()) &&
        request.headers.get('content-type')?.split(';')[0] === 'application/json',
    );
    const caps = getCapabilities(await fetchSiteConfig(getLocale(locals)));
    const available = providers(caps, mode);
    check(available.length > 0);
    let subject = caps.auth ? member : undefined;
    if (!client && !subject && process.env.PAY_GUEST_CHECKOUT === '1') {
      let session = cookies.get('__Host-klozon-cart')?.value;
      if (!session || !/^[a-f0-9]{64}$/.test(session)) {
        session = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '');
        cookies.set('__Host-klozon-cart', session, {
          httpOnly: true,
          secure: true,
          sameSite: 'strict',
          path: '/',
          maxAge: 86400,
        });
      }
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(session));
      subject = 'guest:' + Buffer.from(digest).toString('hex');
    }
    if (!subject) return json({ ok: false }, 401);
    const body = await request.json();
    if (body.action === 'status') {
      const owned = await readOrder(body.id, subject);
      check(owned?.order_no === body.id);
      let order = owned;
      if (owned.status === 'pending' && body.recheck === true) {
        await reconcile(owned.order_no);
        order = await readOrder(owned.order_no, subject);
      }
      return json({ ok: true, order: { status: order.status } });
    }
    check(body.action === 'checkout' && available.includes(body.provider));
    if (client) check(client.provider === body.provider);
    const { order, qr, launch } = await checkout(subject, body.provider, body, mode, client?.payerOpenId);
    return json({
      ok: true,
      order: {
        id: order.order_no,
        orderNo: order.order_no,
        totalAmount: order.total_minor / 100,
        status: order.status,
      },
      launch,
      mode,
      provider: body.provider,
      qrCode: qr ? await QRCode.toDataURL(qr, { width: 288, margin: 4 }) : undefined,
    });
  } catch {
    return json({ ok: false }, 409);
  }
};
