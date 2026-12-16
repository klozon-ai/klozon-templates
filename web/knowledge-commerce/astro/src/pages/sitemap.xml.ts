import type { APIRoute } from "astro";
import { getKlozonClient, getSiteUrl } from "../lib/klozon";
import { SUPPORTED_LOCALES, localizePath } from "../lib/i18n";

export const GET: APIRoute = async ({ url }) => {
  const klz = getKlozonClient();
  const siteUrl = getSiteUrl(url);
  const [pagesRes, coursesRes, articlesRes] = await Promise.all([
    klz.list("page", { fields: "@card", pageSize: 50, fallback: [] }),
    klz.list("course", { fields: "@card", pageSize: 100, fallback: [] }),
    klz.list("article", { fields: "@card", pageSize: 100, fallback: [] }),
  ]);

  const basePaths = new Set<string>(["/", "/courses", "/membership", "/articles", "/contact"]);
  for (const p of pagesRes.data) {
    if (p.slug && p.slug !== "home") basePaths.add(`/${p.slug}`);
  }
  for (const c of coursesRes.data) {
    if (c.slug) basePaths.add(`/courses/${c.slug}.html`);
  }
  for (const a of articlesRes.data) {
    if (a.slug) basePaths.add(`/articles/${a.slug}.html`);
  }

  const urls: string[] = [];
  for (const path of basePaths) {
    for (const loc of SUPPORTED_LOCALES) {
      urls.push(`<url><loc>${siteUrl}${localizePath(path, loc)}</loc></url>`);
    }
  }

  const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join("\n")}\n</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
};
