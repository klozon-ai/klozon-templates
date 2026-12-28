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
  const [siteConfig, stories, highlights] = await Promise.all([
    fetchSiteConfig(locale),
    allPages((page) => klz.list("story", { fields: ["slug", "title", "summary", "i18n"], page, pageSize: 100 })),
    allPages((page) => klz.list("highlight", { fields: ["slug", "title", "summary", "i18n"], page, pageSize: 100 })),
  ]);

  const localizedStories = localizeList(stories.data, locale);
  const localizedHighlights = localizeList(highlights.data, locale);

  const text = buildLlmsTxt({
    siteUrl,
    siteConfig,
    sections: [
      {
        heading: t.footerStories,
        items: localizedStories.map((item) => ({
          title: item.title,
          url: localizePath(`/stories/${item.slug}.html`, locale),
          summary: item.summary,
        })),
      },
      {
        heading: t.footerHighlights,
        items: localizedHighlights.map((item) => ({
          title: item.title,
          url: localizePath("/highlights", locale),
          summary: item.summary,
        })),
      },
    ],
  });

  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
};
