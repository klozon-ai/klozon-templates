import { createAstroKlozonClient } from "@klozon-ai/astro";
import type { SiteConfig } from "../klozon-types";
import { getDefaultLocale, localizeRecord, type Locale } from "./i18n";

/**
 * Capability flags resolved for rendering. Names are declarative data, so any
 * capability declared by a newer starter or site is preserved instead of being
 * dropped by a fixed four-field shape.
 */
export interface SiteCapabilities {
  auth: boolean;
  commerce: boolean;
  leadForm: boolean;
  aiSupport: boolean;
  [name: string]: boolean;
}

/** Defaults for the capabilities this template renders, plus the fallback for unknown names. */
const CAPABILITY_DEFAULTS: Record<string, boolean> = {
  auth: false,
  commerce: false,
  leadForm: true,
  aiSupport: false,
};

export interface NavItem {
  id?: string;
  label: string;
  href: string;
}

export interface PageAction {
  label: string;
  href: string;
}

export interface PageSection {
  type: "hero" | "capabilities" | "story";
  eyebrow?: string;
  heading?: string;
  text?: string;
  image?: string;
  primaryAction?: PageAction;
  secondaryAction?: PageAction;
  items?: { title: string; text: string; href: string }[];
}

const DEFAULT_SITE_CONFIG_BY_LOCALE: Record<Locale, SiteConfig> = {
  "zh-CN": {
    slug: "site-config",
    title: "Klozon Site",
    brandName: "Klozon",
    siteType: "corporate-showcase",
    capabilities: {
      auth: CAPABILITY_DEFAULTS.auth,
      commerce: CAPABILITY_DEFAULTS.commerce,
      leadForm: CAPABILITY_DEFAULTS.leadForm,
      aiSupport: CAPABILITY_DEFAULTS.aiSupport,
    },
    headerNav: [
      { id: "nav_home", label: "首页", href: "/" },
      { id: "nav_products", label: "产品中心", href: "/products" },
      { id: "nav_news", label: "资讯动态", href: "/news" },
      { id: "nav_about", label: "关于我们", href: "/about" },
    ],
    footerNav: [],
    seoDefaultTitle: "Klozon Site",
    seoDefaultDescription: "由 Klozon 驱动的现代内容站点。",
  },
  en: {
    slug: "site-config",
    title: "Klozon Site",
    brandName: "Klozon",
    siteType: "corporate-showcase",
    capabilities: {
      auth: CAPABILITY_DEFAULTS.auth,
      commerce: CAPABILITY_DEFAULTS.commerce,
      leadForm: CAPABILITY_DEFAULTS.leadForm,
      aiSupport: CAPABILITY_DEFAULTS.aiSupport,
    },
    headerNav: [
      { id: "nav_home", label: "Home", href: "/" },
      { id: "nav_products", label: "Products", href: "/products" },
      { id: "nav_news", label: "News", href: "/news" },
      { id: "nav_about", label: "About", href: "/about" },
    ],
    footerNav: [],
    seoDefaultTitle: "Klozon Site",
    seoDefaultDescription: "Modern content website powered by Klozon.",
  },
};

export function getDefaultSiteConfig(locale: Locale = getDefaultLocale()): SiteConfig {
  return DEFAULT_SITE_CONFIG_BY_LOCALE[locale] ?? DEFAULT_SITE_CONFIG_BY_LOCALE["zh-CN"];
}

export function getMediaBaseUrl(): string {
  const baseUrl =
    process.env.KLOZON_BASE_URL || import.meta.env.PUBLIC_KLOZON_BASE_URL || "http://127.0.0.1:8080";
  return (
    process.env.KLOZON_MEDIA_BASE_URL ||
    import.meta.env.PUBLIC_KLOZON_MEDIA_BASE_URL ||
    `${baseUrl.replace(/\/+$/, "")}/media`
  );
}

export function getKlozonClient() {
  return createAstroKlozonClient({
    baseUrl: process.env.KLOZON_BASE_URL || import.meta.env.PUBLIC_KLOZON_BASE_URL || "http://127.0.0.1:8080",
    site: process.env.KLOZON_SITE || import.meta.env.PUBLIC_KLOZON_SITE || "default",
    mediaBaseUrl: getMediaBaseUrl(),
    onError: (error, context) => console.error(`[klozon] ${context.url}`, error),
  });
}

export function getSiteUrl(requestUrl: URL): string {
  return process.env.PUBLIC_SITE_URL || import.meta.env.PUBLIC_SITE_URL || requestUrl.origin;
}

export async function fetchSiteConfig(locale: Locale = getDefaultLocale()): Promise<SiteConfig> {
  const fallback = getDefaultSiteConfig(locale);
  const response = await getKlozonClient().singleton("site_config", {
    fields: "@detail",
    fallback,
  });
  return localizeRecord(response.data ?? fallback, locale);
}

export function getBrandName(siteConfig: SiteConfig): string {
  return siteConfig.brandName || siteConfig.title || "Klozon";
}

export function getCapabilities(siteConfig: SiteConfig): SiteCapabilities {
  const declared = siteConfig.capabilities ?? {};
  const capabilities: SiteCapabilities = {
    auth: CAPABILITY_DEFAULTS.auth,
    commerce: CAPABILITY_DEFAULTS.commerce,
    leadForm: CAPABILITY_DEFAULTS.leadForm,
    aiSupport: CAPABILITY_DEFAULTS.aiSupport,
  };
  for (const [name, value] of Object.entries(declared)) {
    capabilities[name] = Boolean(value);
  }
  return capabilities;
}

export function getNav(siteConfig: SiteConfig, key: "headerNav" | "footerNav"): NavItem[] {
  return (Array.isArray(siteConfig[key]) ? siteConfig[key] : []) as NavItem[];
}

export function getMediaUrl(key?: string | null): string {
  return getKlozonClient().mediaUrl(key);
}

export function paragraphs(body?: string): string[] {
  return (body ?? "").split(/\n\s*\n/).filter(Boolean);
}
