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
  const [siteConfig, docs, articles] = await Promise.all([
    fetchSiteConfig(locale),
    allPages((page) => klz.list("doc_page", { fields: ["slug", "title", "summary", "i18n"], page, pageSize: 100 })),
    allPages((page) => klz.list("article", { fields: ["slug", "title", "summary", "i18n"], page, pageSize: 100 })),
  ]);
  const localizedDocs = localizeList(docs.data, locale);
  const localizedArticles = localizeList(articles.data, locale);
  const text = buildLlmsTxt({ siteUrl, siteConfig, sections: [
    { heading: t.footerDocs, items: localizedDocs.map((item) => ({ title: item.title, url: localizePath(`/docs/${item.slug}.html`, locale), summary: item.summary })) },
    { heading: t.footerBlog, items: localizedArticles.map((item) => ({ title: item.title, url: localizePath(`/blog/${item.slug}.html`, locale), summary: item.summary })) },
  ] });
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
