import { allPages } from "../lib/content";
import { buildSitemapXml } from "@klozon-ai/core";
import type { APIRoute } from "astro";
import { getKlozonClient, getSiteUrl } from "../lib/klozon";
import { SUPPORTED_LOCALES, localizePath } from "../lib/i18n";

export const GET: APIRoute = async ({ url }) => {
  const klz = getKlozonClient();
  const siteUrl = getSiteUrl(url);
  async function list(type: "page" | "course" | "article") {
    const { data } = await allPages((page) => klz.list(type, {
      fields: ["slug", "updated_at"], page, pageSize: 100,
    }));
    return data;
  }

  const [pages, courses, articles] = await Promise.all([
    list("page"),
    list("course"),
    list("article"),
  ]);

  const basePaths = new Set<string>(["/", "/courses", "/membership", "/articles", "/contact"]);
  for (const p of pages) {
    if (p.slug && p.slug !== "home") basePaths.add(`/${p.slug}`);
  }
  for (const c of courses) {
    if (c.slug) basePaths.add(`/courses/${c.slug}.html`);
  }
  for (const a of articles) {
    if (a.slug) basePaths.add(`/articles/${a.slug}.html`);
  }

  const entries = [...basePaths].flatMap((path) =>
    SUPPORTED_LOCALES.map((locale) => ({ loc: localizePath(path, locale) })),
  );
  return new Response(buildSitemapXml(entries, siteUrl), {
    headers: { "Content-Type": "application/xml; charset=utf-8" },
  });
};
