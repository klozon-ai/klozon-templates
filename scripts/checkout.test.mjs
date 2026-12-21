import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

// Load the actual Astro handler without starting a server or contacting a store.
test("legacy checkout keeps the member token server-side and reuses it for lookup", async t => {
  process.env.SHOP_API_URL = "https://shop.example";
  process.env.KLOZON_SITE = "demo";
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (specifier === "../../lib/i18n" || specifier === "../../lib/klozon") {
        const stub = `export const getLocale = () => "en", fetchSiteConfig = () => ({}),
          getCapabilities = () => ({auth:true, commerce:true, wechatPay:true})`;
        return {url: "data:text/javascript," + encodeURIComponent(stub), shortCircuit: true};
      }
      return next(specifier, context);
    },
  });
  t.after(() => hooks.deregister());
  const { POST, GET } = await import("../web/ecommerce-store/template/astro/src/pages/api/checkout.ts");
  const id = "11111111-1111-1111-1111-111111111111";
  const replies = [{provider:"wechat"}, {token:"member"}, {id,status:"pending"},
    {provider:"wechat",qrCode:"qr"}, {id,status:"paid"}];
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push(new Request(url, init));
    return Response.json({ok:true, data:replies.shift()});
  });
  let cookie;
  const cookies = {
    set(name, value, options) { cookie = {name, value, options}; },
    get(name) { return name === cookie?.name ? cookie : undefined; },
  };
  const url = new URL("https://site.example/api/checkout?id=" + id);
  const request = new Request(url, {method:"POST", headers:{
    "content-type":"application/json", "Authorization":"Bearer forged",
    "Klz-Approve-Digest":"forged", "Klz-Subject":"forged", "Klz-Confirm":"forged", "Klz-Dry-Run":"true", "Idempotency-Key":"forged"
  },
    body:JSON.stringify({password:"fixture", email:"a@example.test", requestKey:"retry-1",
      items:[{slug:"x",quantity:2,price:0}]})});
  const context = {url, cookies, request, locals:{}};
  assert.equal((await GET(context)).status, 401);
  const result = await POST(context);
  assert.equal(result.headers.get("cache-control"), "private, no-store");
  assert.deepEqual(await result.json(), {ok:true, order:{id,status:"pending"}, qrCode:"qr"});
  assert.deepEqual(cookie, {name:"shop_session", value:"member",
    options:{httpOnly:true, sameSite:"strict", secure:true, path:"/api/checkout"}});
  assert.equal((await (await GET(context)).json()).order.status, "paid");
  assert.deepEqual(calls.map(r => r.url), ["payments/status","auth/login","orders","payments","orders/"+id]
    .map(path => "https://shop.example/api/v1/" + path + "?site=demo"));
  for (const [i, call] of calls.entries()) {
    assert.equal(call.headers.get("authorization"), i < 2 ? null : "Bearer member");
    for (const header of ["Klz-Approve-Digest","Klz-Subject","Klz-Confirm","Klz-Dry-Run","Idempotency-Key"]) {
      assert.equal(call.headers.get(header), null);
    }
    assert.equal(call.cache, "no-store");
    assert.equal(call.redirect, "error");
  }
  assert.deepEqual(await calls[2].json(), {requestKey:"retry-1", items:[{productSlug:"x",quantity:2}]});
});
