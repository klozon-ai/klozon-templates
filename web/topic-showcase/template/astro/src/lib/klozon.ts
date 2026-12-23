import { createAstroKlozonClient } from "@klozon-ai/astro";
import type { NavItem } from "./sections";
import type { SiteConfig } from "../klozon-types";
import { getDefaultLocale, localizeRecord, type Locale } from "./i18n";

export interface SiteCapabilities {
  auth: boolean;
  commerce: boolean;
  leadForm: boolean;
  aiSupport: boolean;
  [name: string]: boolean;
}

const CAPABILITY_DEFAULTS: Record<string, boolean> = {
  auth: false,
  commerce: false,
  leadForm: true,
  aiSupport: false,
};

const DEFAULT_SITE_CONFIG_BY_LOCALE: Record<Locale, SiteConfig> = {
  "zh-CN": {
    slug: "site-config",
    title: "年度专题策划",
    brandName: "Klozon Topic",
    siteType: "topic-editorial",
    capabilities: { ...CAPABILITY_DEFAULTS },
    headerNav: [
      { id: "nav_home", label: "专题首页", href: "/" },
      { id: "nav_stories", label: "深度内容", href: "/stories" },
      { id: "nav_highlights", label: "核心亮点", href: "/highlights" },
      { id: "nav_about", label: "关于专题", href: "/about" },
      { id: "nav_contact", label: "合作联系", href: "/contact" },
    ],
    footerNav: [
      { id: "footer_about", label: "关于专题", href: "/about" },
      { id: "footer_privacy", label: "隐私政策", href: "/privacy" },
      { id: "footer_terms", label: "服务条款", href: "/terms" },
    ],
    seoDefaultTitle: "年度专题策划",
    seoDefaultDescription: "由 Klozon 驱动的沉浸式专题展示模板，呈现大图视觉、结构化导航与精选深度内容。",
  },
  en: {
    slug: "site-config",
    title: "Annual Special Feature",
    brandName: "Klozon Topic",
    siteType: "topic-editorial",
    capabilities: { ...CAPABILITY_DEFAULTS },
    headerNav: [
      { id: "nav_home", label: "Topic Home", href: "/" },
      { id: "nav_stories", label: "Stories", href: "/stories" },
      { id: "nav_highlights", label: "Highlights", href: "/highlights" },
      { id: "nav_about", label: "About", href: "/about" },
      { id: "nav_contact", label: "Contact", href: "/contact" },
    ],
    footerNav: [
      { id: "footer_about", label: "About", href: "/about" },
      { id: "footer_privacy", label: "Privacy Policy", href: "/privacy" },
      { id: "footer_terms", label: "Terms of Service", href: "/terms" },
    ],
    seoDefaultTitle: "Annual Special Feature",
    seoDefaultDescription: "Immersive editorial topic showcase powered by Klozon with full-bleed visuals and structured chapters.",
  },
};

export function getDefaultSiteConfig(locale: Locale = getDefaultLocale()): SiteConfig {
  return DEFAULT_SITE_CONFIG_BY_LOCALE[locale] ?? DEFAULT_SITE_CONFIG_BY_LOCALE["zh-CN"];
}

export function getKlozonClient() {
  const baseUrl =
    process.env.KLOZON_BASE_URL || import.meta.env.PUBLIC_KLOZON_BASE_URL || "http://127.0.0.1:8080";
  return createAstroKlozonClient({
    baseUrl,
    site: process.env.KLOZON_SITE || import.meta.env.PUBLIC_KLOZON_SITE || "default",
    mediaBaseUrl:
      process.env.KLOZON_MEDIA_BASE_URL ||
      import.meta.env.PUBLIC_KLOZON_MEDIA_BASE_URL ||
      `${baseUrl.replace(/\/+$/, "")}/media`,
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
  return siteConfig.brandName || siteConfig.title || "Klozon Topic";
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
  if (!key) return "";
  // Allow static public assets (e.g. /hero-default.svg) and absolute URLs directly.
  if (key.startsWith("/") || /^https?:\/\//i.test(key)) return key;
  return getKlozonClient().mediaUrl(key);
}

export function paragraphs(body?: string): string[] {
  return (body ?? "").split(/\n\s*\n/).filter(Boolean);
}

export function formatDate(value?: string, locale: Locale = getDefaultLocale()): string {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value.slice(0, 10);
  return date.toLocaleDateString(locale, { year: "numeric", month: "short", day: "numeric" });
}
