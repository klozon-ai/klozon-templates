import { defineMiddleware } from "astro:middleware";
import {
  getDefaultLocale,
  localizePath,
  normalizeLocale,
  stripLocalePrefix,
} from "./lib/i18n";

export const onRequest = defineMiddleware((context, next) => {
  const { url } = context;
  const defaultLocale = getDefaultLocale();

  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/_astro/")) {
    context.locals.locale ??= defaultLocale;
    context.locals.basePath ??= url.pathname;
    return next();
  }

  const { locale: pathLocale, path: strippedPath } = stripLocalePrefix(url.pathname);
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
});
