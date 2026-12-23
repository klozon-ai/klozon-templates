import { createAstroKlozonClient } from "@klozon-ai/astro";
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

export interface NavItem {
  id?: string;
  label: string;
  href: string;
}

const DEFAULT_SITE_CONFIG_BY_LOCALE: Record<Locale, SiteConfig> = {
  "zh-CN": {
    slug: "site-config",
    title: "Advisory & Services",
    brandName: "Klozon Advisory",
    siteType: "agency-advisory",
    capabilities: { ...CAPABILITY_DEFAULTS },
    headerNav: [
      { id: "nav_home", label: "首页", href: "/" },
      { id: "nav_services", label: "专业服务", href: "/services" },
      { id: "nav_cases", label: "客户案例", href: "/cases" },
      { id: "nav_team", label: "顾问团队", href: "/team" },
      { id: "nav_contact", label: "预约咨询", href: "/contact" },
    ],
    footerNav: [],
    seoDefaultTitle: "Advisory & Services",
    seoDefaultDescription: "由 Klozon 驱动的 B2B 咨询、律所与专业服务官网。",
  },
  en: {
    slug: "site-config",
    title: "Advisory & Services",
    brandName: "Klozon Advisory",
    siteType: "agency-advisory",
    capabilities: { ...CAPABILITY_DEFAULTS },
    headerNav: [
      { id: "nav_home", label: "Home", href: "/" },
      { id: "nav_services", label: "Services", href: "/services" },
      { id: "nav_cases", label: "Case Studies", href: "/cases" },
      { id: "nav_team", label: "Team", href: "/team" },
      { id: "nav_contact", label: "Contact", href: "/contact" },
    ],
    footerNav: [],
    seoDefaultTitle: "Advisory & Services",
    seoDefaultDescription: "B2B advisory, legal, and professional services website powered by Klozon.",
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
  return siteConfig.brandName || siteConfig.title || "Klozon Advisory";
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
