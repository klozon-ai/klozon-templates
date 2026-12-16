import type { APIRoute } from "astro";
import { getLocale, getMessages, localizePath, normalizeLocale, type Locale } from "../../lib/i18n";
import { fetchSiteConfig, getCapabilities, getKlozonClient } from "../../lib/klozon";

const requiredFields = ["name", "email", "message"];
const allowedFields = new Set([...requiredFields, "company", "phone", "product"]);

function redirect(query: string, locale: Locale, status = 303) {
  return new Response(null, { status, headers: { Location: `${localizePath("/contact", locale)}?${query}#lead-form-title` } });
}

export const POST: APIRoute = async ({ request, locals }) => {
  const form = await request.formData();
  const locale = normalizeLocale(String(form.get("locale") ?? "")) ?? getLocale(locals);
  const t = getMessages(locale);
  const wantsJson = request.headers.get("accept")?.includes("application/json");
  if (!getCapabilities(await fetchSiteConfig(locale)).leadForm) {
    if (wantsJson) return Response.json({ ok: false, error: { code: "FEATURE_DISABLED", message: t.apiFeatureDisabled } }, { status: 403 });
    return new Response("Not Found", { status: 404 });
  }
  if (form.get("website")) return wantsJson ? Response.json({ ok: true }) : redirect("submitted=1", locale);
  const payload = Object.fromEntries(
    [...form.entries()]
      .filter(([key, value]) => allowedFields.has(key) && typeof value === "string" && value.trim() !== "")
      .map(([key, value]) => [key, String(value).trim()]),
  );
  if (requiredFields.some((field) => !payload[field])) {
    if (wantsJson) return Response.json({ ok: false, error: { message: t.apiMissingFields } }, { status: 400 });
    return redirect("error=1", locale);
  }
  try {
    await getKlozonClient().intake("lead", payload);
    if (wantsJson) return Response.json({ ok: true });
    return redirect("submitted=1", locale);
  } catch {
    if (wantsJson) return Response.json({ ok: false, error: { message: t.apiSubmitFailed } }, { status: 502 });
    return redirect("error=1", locale);
  }
};
