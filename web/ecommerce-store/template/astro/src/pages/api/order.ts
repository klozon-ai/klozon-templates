import type { APIRoute } from "astro";
import { getLocale, getMessages, normalizeLocale } from "../../lib/i18n";
import { fetchSiteConfig, getCapabilities, getKlozonClient } from "../../lib/klozon";

const requiredFields = ["customerName", "email", "phone", "shippingAddress"] as const;

export const POST: APIRoute = async ({ request, locals }) => {
  const body = await request.json().catch(() => null);
  const locale = normalizeLocale(typeof body?.locale === "string" ? body.locale : "") ?? getLocale(locals);
  const t = getMessages(locale);

  if(process.env.PAY_CHANNELS !== undefined) return new Response(null,{status:403});
  const caps = getCapabilities(await fetchSiteConfig(locale));
  if (!caps.commerce || (caps.auth && caps.wechatPay)) {
    return Response.json({ ok: false, error: { code: "FEATURE_DISABLED", message: t.apiFeatureDisabled } }, { status: 403 });
  }

  if (!body || typeof body !== "object") {
    return Response.json({ ok: false, error: { message: t.apiMissingFields } }, { status: 400 });
  }

  for (const field of requiredFields) {
    if (typeof body[field] !== "string" || body[field].trim() === "") {
      return Response.json({ ok: false, error: { message: t.apiMissingFields } }, { status: 400 });
    }
  }

  const items = Array.isArray(body.items) ? body.items : [];
  if (items.length === 0) {
    return Response.json({ ok: false, error: { message: t.apiMissingFields } }, { status: 400 });
  }

  const normalizedItems = items.map((item: Record<string, unknown>) => ({
    sku: String(item.sku || item.slug || ""),
    title: String(item.title || ""),
    variant: String(item.variant || ""),
    quantity: Math.max(1, Number(item.quantity || 1)),
    unitPrice: Number(item.price || 0),
  }));

  const totalAmount = normalizedItems.reduce((sum: number, item: { quantity: number; unitPrice: number }) => sum + item.quantity * item.unitPrice, 0);

  try {
    await getKlozonClient().intake("order_inquiry", {
      customerName: String(body.customerName).trim(),
      email: String(body.email).trim(),
      phone: String(body.phone).trim(),
      shippingAddress: String(body.shippingAddress).trim(),
      items: normalizedItems,
      totalAmount,
      currency: typeof body.currency === "string" && body.currency ? body.currency : "CNY",
      ...(typeof body.notes === "string" && body.notes.trim() ? { notes: body.notes.trim() } : {}),
    });
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false, error: { message: t.apiSubmitFailed } }, { status: 502 });
  }
};
