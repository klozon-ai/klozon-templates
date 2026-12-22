import type { APIRoute } from 'astro';
import { getLocale } from '../../../lib/i18n';
import { fetchSiteConfig, getCapabilities } from '../../../lib/klozon';
import { check } from '../../../server/payments/channels';
import { providers } from '../../../server/payments/config';
import { exchangeCode } from '../../../server/payments/session';

export const POST: APIRoute = async ({ request, locals }) => {
  const headers = { 'Cache-Control': 'private, no-store' };
  try {
    check(request.headers.get('content-type')?.split(';')[0] === 'application/json');
    const { mode, provider, code } = await request.json();
    const caps = getCapabilities(await fetchSiteConfig(getLocale(locals)));
    check(caps.auth && providers(caps, mode).includes(provider));
    return Response.json({ ok: true, ...(await exchangeCode(provider, mode, code)) }, { headers });
  } catch {
    return Response.json({ ok: false }, { status: 401, headers });
  }
};
