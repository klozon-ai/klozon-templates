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
    klz.list("story", { fields: ["slug", "title", "summary", "i18n"], pageSize: 100, fallback: [] }),
    klz.list("highlight", { fields: ["slug", "title", "summary", "i18n"], pageSize: 50, fallback: [] }),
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
