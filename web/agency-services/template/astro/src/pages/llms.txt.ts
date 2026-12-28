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
  const [siteConfig, services, cases, team] = await Promise.all([
    fetchSiteConfig(locale),
    allPages((page) => klz.list("service", { fields: ["slug", "title", "summary", "i18n"], page, pageSize: 100 })),
    allPages((page) => klz.list("case_study", { fields: ["slug", "title", "summary", "i18n"], page, pageSize: 100 })),
    allPages((page) => klz.list("team_member", { fields: ["slug", "title", "role", "i18n"], page, pageSize: 100 })),
  ]);
  const localizedServices = localizeList(services.data, locale);
  const localizedCases = localizeList(cases.data, locale);
  const localizedTeam = localizeList(team.data, locale);
  const text = buildLlmsTxt({ siteUrl, siteConfig, sections: [
    { heading: t.footerServices, items: localizedServices.map((item) => ({ title: item.title, url: localizePath(`/services/${item.slug}.html`, locale), summary: item.summary })) },
    { heading: t.footerCases, items: localizedCases.map((item) => ({ title: item.title, url: localizePath(`/cases/${item.slug}.html`, locale), summary: item.summary })) },
    { heading: t.footerTeam, items: localizedTeam.map((item) => ({ title: item.title, url: localizePath("/team", locale), summary: item.role })) },
  ] });
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
