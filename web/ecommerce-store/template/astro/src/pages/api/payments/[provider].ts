import { timingSafeEqual } from 'node:crypto';
import { proof, verifyLocal } from '../../../server/payments/readiness';
import type { APIRoute } from 'astro';
import { channel, check } from '../../../server/payments/channels';
import { reconcile, modeFor } from '../../../server/payments/commerce';

export const POST: APIRoute = async ({ request, params }) => {
  const provider = params.provider;
  try {
    check(
      (provider === 'wechat' || provider === 'alipay') &&
        process.env.PAY_CHANNELS?.split(',')
          .map((v) => v.trim())
          .includes(provider),
    );
    const url = new URL(request.url);
    const mode = url.searchParams.get('mode') ?? 'qr';
    check(mode === 'qr' || mode === 'mini' || mode === 'app');
    // A probe never enters the transaction or notification code path.
    if (url.searchParams.has('probe')) {
      const nonce = url.searchParams.get('probe')!;
      const pair = provider + '-' + mode;
      const auth = request.headers.get('X-Klozon-Probe') ?? '';
      check(
        /^[0-9a-f]{64}$/.test(auth) &&
          timingSafeEqual(Buffer.from(auth), Buffer.from(proof(pair, nonce, 'request'))),
      );
      verifyLocal(pair);
      return Response.json({ proof: proof(pair, nonce) }, { headers: { 'Cache-Control': 'no-store' } });
    }
    const reader = request.body?.getReader();
    check(reader);
    let length = 0;
    const chunks: Uint8Array[] = [];
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 65536) {
        await reader.cancel();
        throw Error('Oversize notification');
      }
      chunks.push(value);
    }
    const notice = channel(provider, mode).notice(
      request.headers,
      new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)),
    );
    check(modeFor(notice.id) === mode);
    const result = await reconcile(notice.id, { ...notice, provider });
    check(result !== 'pending' && result !== 'refunding' && result !== 'partial_pending');
    return provider === 'wechat' ? new Response(null, { status: 204 }) : new Response('success');
  } catch {
    return new Response('failure', { status: 400 });
  }
};
