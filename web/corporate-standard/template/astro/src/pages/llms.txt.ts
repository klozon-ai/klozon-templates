import { allPages } from "../lib/content";
import { buildLlmsTxt } from "@klozon-ai/core";
import type { APIRoute } from "astro";
import { getLocale, getMessages, localizeList, localizePath } from "../lib/i18n";
import { fetchSiteConfig, getCapabilities, getKlozonClient, getSiteUrl } from "../lib/klozon";

export const GET: APIRoute = async ({ url, locals }) => {
  const klz = getKlozonClient();
  const locale = getLocale(locals);
  const t = getMessages(locale);
  const siteUrl = getSiteUrl(url);
  const [siteConfig, products, news, pages] = await Promise.all([
    fetchSiteConfig(locale),
    allPages((page) => klz.list("product", { fields: ["slug", "title", "summary", "i18n"], page, pageSize: 100 })),
    allPages((page) => klz.list("news", { fields: ["slug", "title", "summary", "i18n"], page, pageSize: 100 })),
    allPages((page) => klz.list("page", { fields: ["slug", "title", "summary", "i18n"], page, pageSize: 100 })),
  ]);
  const localizedProducts = localizeList(products.data, locale);
  const localizedNews = localizeList(news.data, locale);
  const localizedPages = localizeList(pages.data, locale);
  const text = buildLlmsTxt({ siteUrl, siteConfig, sections: [
    { heading: t.llmsProducts, items: localizedProducts.map((item) => ({ title: item.title, url: localizePath(`/products/${item.slug}.html`, locale), summary: item.summary })) },
    { heading: t.llmsNews, items: localizedNews.map((item) => ({ title: item.title, url: localizePath(`/news/${item.slug}.html`, locale), summary: item.summary })) },
    { heading: t.llmsPages, items: localizedPages.filter((item) => item.slug !== "home").filter((item) => getCapabilities(siteConfig).leadForm || item.slug !== "contact").map((item) => ({ title: item.title, url: localizePath(`/${item.slug}`, locale), summary: item.summary })) },
  ] });
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
