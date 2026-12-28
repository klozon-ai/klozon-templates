import type { MiddlewareHandler } from "astro";
import { ContentUnavailable } from "./lib/content";
import { defineMiddleware } from "astro:middleware";
import {
  SINGLE_LOCALE,
  getDefaultLocale,
  localizePath,
  normalizeLocale,
  stripLocalePrefix,
} from "./lib/i18n";

const route = ((context, next) => {
  const { url } = context;
  const defaultLocale = getDefaultLocale();

  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/_astro/")) {
    context.locals.locale ??= defaultLocale;
    context.locals.basePath ??= url.pathname;
    return next();
  }

  const { locale: pathLocale, path: strippedPath } = stripLocalePrefix(url.pathname);
  if (SINGLE_LOCALE && pathLocale && pathLocale !== SINGLE_LOCALE) {
    return new Response("Not found", { status: 404 });
  }
  if (strippedPath.startsWith("//")) return new Response("Not found", { status: 404 });
  const queryLocale = normalizeLocale(url.searchParams.get("lang"));

  // Redirect ?lang= to canonical path-prefixed URL for clean SEO.
  if (queryLocale) {
    const params = new URLSearchParams(url.searchParams);
    params.delete("lang");
    const target = localizePath(strippedPath, queryLocale);
    const query = params.toString();
    return context.redirect(query ? `${target}?${query}` : target, 302);
  }

  // Redirect explicit default-locale prefix (e.g. /zh -> / when default is zh-CN) to avoid duplicate URLs.
  if (pathLocale === defaultLocale) {
    return context.redirect(url.search ? `${strippedPath}${url.search}` : strippedPath, 301);
  }

  if (pathLocale) {
    context.locals.locale = pathLocale;
    context.locals.basePath = strippedPath;
    return context.rewrite(`${strippedPath}${url.search}`);
  }

  // Preserve locale/basePath set prior to an internal context.rewrite() pass.
  context.locals.locale ??= defaultLocale;
  context.locals.basePath ??= url.pathname;
  return next();
}) satisfies MiddlewareHandler;

export const onRequest = defineMiddleware(async (context, next) => {
  try {
    return await route(context, next);
  } catch (error) {
    if (!(error instanceof ContentUnavailable)) throw error;
    return new Response("Service Unavailable", {
      status: 503,
      headers: { "Cache-Control": "no-store" },
    });
  }
});
