import { allPages } from "../lib/content";
import { buildSitemapXml } from "@klozon-ai/core";
import type { APIRoute } from "astro";
import { localizePath, SUPPORTED_LOCALES } from "../lib/i18n";
import { getKlozonClient, getSiteUrl } from "../lib/klozon";

export const GET: APIRoute = async ({ url }) => {
  const klz = getKlozonClient();
  const siteUrl = getSiteUrl(url);
  async function list(type: "doc_page" | "article" | "page") {
    const { data } = await allPages((page) => klz.list(type, {
      fields: ["slug", "updated_at"], page, pageSize: 100,
    }));
    return data;
  }

  const [docs, articles, pages] = await Promise.all([
    list("doc_page"),
    list("article"),
    list("page"),
  ]);
  const basePaths = [
    { loc: "/", changefreq: "daily" as const, priority: 1.0 },
    { loc: "/docs", changefreq: "weekly" as const, priority: 0.9 },
    { loc: "/blog", changefreq: "daily" as const, priority: 0.9 },
    ...docs.map((item) => ({ loc: `/docs/${item.slug}.html`, lastmod: item.updated_at?.slice(0, 10), changefreq: "weekly" as const, priority: 0.8 })),
    ...articles.map((item) => ({ loc: `/blog/${item.slug}.html`, lastmod: item.updated_at?.slice(0, 10), changefreq: "monthly" as const, priority: 0.7 })),
    ...pages.filter((item) => item.slug !== "home").map((item) => ({ loc: `/${item.slug}`, lastmod: item.updated_at?.slice(0, 10), changefreq: "monthly" as const, priority: 0.6 })),
  ];
  const paths = SUPPORTED_LOCALES.flatMap((locale) =>
    basePaths.map((entry) => ({ ...entry, loc: localizePath(entry.loc, locale) })),
  );
  const uniquePaths = [...new Map(paths.map((entry) => [entry.loc, entry])).values()];
  return new Response(buildSitemapXml(uniquePaths, siteUrl), { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
