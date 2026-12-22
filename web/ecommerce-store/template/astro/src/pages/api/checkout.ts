import type { APIRoute } from "astro";
import { fetchSiteConfig, getCapabilities } from "../../lib/klozon";
import { getLocale } from "../../lib/i18n";

const json = (data: unknown, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

async function api(path: string, token?: string, body?: unknown) {
  const base = process.env.SHOP_API_URL;
  const site = process.env.KLOZON_SITE || import.meta.env.PUBLIC_KLOZON_SITE;
  if (!base || !site) throw new Error("Missing API configuration");
  const origin = new URL(base);
  if (origin.username || origin.password || origin.search || origin.hash ||
      (origin.protocol !== "https:" && !(origin.protocol === "http:" && ["127.0.0.1", "localhost", "[::1]"].includes(origin.hostname))))
    throw new Error("Unsafe storefront origin");
  const url = new URL(base.replace(/\/+$/, "") + "/api/v1/" + path);
  url.searchParams.set("site", site);
  const response = await fetch(url, {
    method: body === undefined ? "GET" : "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: "Bearer " + token } : {}) },
    cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000), body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok || !result.ok) throw new Error("Checkout request failed");
  return result.data;
}

export const POST: APIRoute = async ({ request, cookies, locals, url }) => {
  if (!request.headers.get("content-type")?.startsWith("application/json")) return json({ok:false}, 415);
  if(process.env.PAY_CHANNELS !== undefined) return new Response(null,{status:403});
  const caps = getCapabilities(await fetchSiteConfig(getLocale(locals)));
  if (!caps.auth || !caps.commerce || !caps.wechatPay) return json({ok:false}, 403);
  if (!process.env.SHOP_API_URL) return json({ok:false, error:"SHOP_UNAVAILABLE"},503);
  try {
    const status = await api("payments/status");
    if (status.provider !== "wechat") return json({ok:false}, 503);
    const body = await request.json();
    if (!Array.isArray(body.items) || !body.items.length || !body.password) return json({ok:false},400);
    const session = await api(body.register ? "auth/register" : "auth/login", undefined,
      {email:body.email, password:body.password, name:body.customerName});
    cookies.set("shop_session", session.token, { httpOnly:true, sameSite:"strict", secure:url.protocol==="https:", path:"/api/checkout" });
    const order = await api("orders", session.token, {
      requestKey:body.requestKey, customerName:body.customerName, phone:body.phone,
      shippingAddress:body.shippingAddress, notes:body.notes,
      items:body.items.map((item: {slug:string; quantity:number; variant:string}) =>
        ({productSlug:item.slug, quantity:item.quantity, variant:item.variant})),
    });
    if (order.status!=="pending") return json({ok:true,order});
    const payment = await api("payments",session.token,{orderId:order.id});
    if (payment.provider!=="wechat" || !payment.qrCode) return json({ok:false},503);
    return json({ok:true,order,qrCode:payment.qrCode});
  } catch {
    return json({ok:false}, 409);
  }
};

export const GET: APIRoute = async ({cookies,url,locals}) => {
  if(process.env.PAY_CHANNELS !== undefined) return new Response(null,{status:403});
  const caps = getCapabilities(await fetchSiteConfig(getLocale(locals)));
  if (!caps.auth || !caps.commerce || !caps.wechatPay) return json({ok:false}, 403);
  const token=cookies.get("shop_session")?.value;
  const id=url.searchParams.get("id");
  if (!token || !id || !/^[a-f0-9-]{36}$/.test(id)) return json({ok:false},401);
  try {
    const order=await api("orders/"+id,token);
    return json({ok:true,order});
  } catch {
    return json({ok:false},404);
  }
};
