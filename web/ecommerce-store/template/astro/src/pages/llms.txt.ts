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
  const [siteConfig, categories, products, collections] = await Promise.all([
    fetchSiteConfig(locale),
    allPages((page) => klz.list("category", { fields: ["slug", "title", "summary", "i18n"], page, pageSize: 100 })),
    allPages((page) => klz.list("product", { fields: ["slug", "title", "summary", "i18n"], page, pageSize: 100 })),
    allPages((page) => klz.list("collection", { fields: ["slug", "title", "summary", "i18n"], page, pageSize: 100 })),
  ]);
  const localizedCategories = localizeList(categories.data, locale);
  const localizedProducts = localizeList(products.data, locale);
  const localizedCollections = localizeList(collections.data, locale);
  const text = buildLlmsTxt({
    siteUrl,
    siteConfig,
    sections: [
      {
        heading: t.featuredCategories,
        items: localizedCategories.map((item) => ({
          title: item.title,
          url: `${localizePath("/products", locale)}?category=${encodeURIComponent(item.slug)}`,
          summary: item.summary,
        })),
      },
      {
        heading: t.allProducts,
        items: localizedProducts.map((item) => ({
          title: item.title,
          url: localizePath(`/products/${item.slug}.html`, locale),
          summary: item.summary,
        })),
      },
      {
        heading: t.collectionsHeading,
        items: localizedCollections.map((item) => ({
          title: item.title,
          url: localizePath("/collections", locale),
          summary: item.summary,
        })),
      },
    ],
  });
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
