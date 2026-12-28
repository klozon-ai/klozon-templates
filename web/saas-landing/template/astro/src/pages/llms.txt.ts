import { allPages } from "../lib/content";
import { buildLlmsTxt } from "@klozon-ai/core";
import type { APIRoute } from "astro";
import { getLocale, getMessages, localizeList, localizePath } from "../lib/i18n";
import { fetchSiteConfig, getKlozonClient, getSiteUrl } from "../lib/klozon";

export const GET: APIRoute = async ({ url, locals }) => {
  const klz = getKlozonClient();
  const locale = getLocale(locals);
  const t = getMessages(locale);
  const siteUrl = getSiteUrl(url);
  const [siteConfig, features, plans, changelog] = await Promise.all([
    fetchSiteConfig(locale),
    allPages((page) => klz.list("feature", { fields: ["slug", "title", "summary", "i18n"], page, pageSize: 100 })),
    allPages((page) => klz.list("pricing_plan", { fields: ["slug", "title", "summary", "i18n"], page, pageSize: 100 })),
    allPages((page) => klz.list("changelog", { fields: ["slug", "title", "summary", "i18n"], page, pageSize: 100 })),
  ]);
  const localizedFeatures = localizeList(features.data, locale);
  const localizedPlans = localizeList(plans.data, locale);
  const localizedChangelog = localizeList(changelog.data, locale);
  const text = buildLlmsTxt({ siteUrl, siteConfig, sections: [
    { heading: t.footerFeatures, items: localizedFeatures.map((item) => ({ title: item.title, url: localizePath("/features", locale), summary: item.summary })) },
    { heading: t.footerPricing, items: localizedPlans.map((item) => ({ title: item.title, url: localizePath("/pricing", locale), summary: item.summary })) },
    { heading: t.footerChangelog, items: localizedChangelog.map((item) => ({ title: item.title, url: localizePath(`/changelog/${item.slug}.html`, locale), summary: item.summary })) },
  ] });
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
