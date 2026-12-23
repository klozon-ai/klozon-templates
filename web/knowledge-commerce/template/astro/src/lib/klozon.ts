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
  commerce: true,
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
    title: "知行学社",
    brandName: "知行学社",
    siteType: "knowledge-academy",
    capabilities: { ...CAPABILITY_DEFAULTS },
    headerNav: [
      { id: "nav_home", label: "首页", href: "/" },
      { id: "nav_courses", label: "精品课程", href: "/courses" },
      { id: "nav_membership", label: "会员订阅", href: "/membership" },
      { id: "nav_articles", label: "免费试读", href: "/articles" },
      { id: "nav_contact", label: "课程咨询", href: "/contact" },
    ],
    footerNav: [
      { id: "footer_about", label: "关于学院", href: "/about" },
      { id: "footer_privacy", label: "隐私政策", href: "/privacy" },
      { id: "footer_terms", label: "服务条款", href: "/terms" },
    ],
    seoDefaultTitle: "知行学社 · 面向构建者的实战知识付费平台",
    seoDefaultDescription: "面向技术人与产品构建者的系统化付费课程、年度会员与实战专栏。",
  },
  en: {
    slug: "site-config",
    title: "Klozon Academy",
    brandName: "Klozon Academy",
    siteType: "knowledge-academy",
    capabilities: { ...CAPABILITY_DEFAULTS },
    headerNav: [
      { id: "nav_home", label: "Home", href: "/" },
      { id: "nav_courses", label: "Courses", href: "/courses" },
      { id: "nav_membership", label: "Membership", href: "/membership" },
      { id: "nav_articles", label: "Free Reads", href: "/articles" },
      { id: "nav_contact", label: "Consult", href: "/contact" },
    ],
    footerNav: [
      { id: "footer_about", label: "About", href: "/about" },
      { id: "footer_privacy", label: "Privacy", href: "/privacy" },
      { id: "footer_terms", label: "Terms", href: "/terms" },
    ],
    seoDefaultTitle: "Klozon Academy · Practical Paid Courses & Membership",
    seoDefaultDescription: "Systematized paid courses, annual memberships, and hands-on playbooks for builders.",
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
  return localizeRecord((response.data ?? fallback) as SiteConfig, locale);
}

export function getBrandName(siteConfig: SiteConfig): string {
  return siteConfig.brandName || siteConfig.title || "知行学社";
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

/** Format currency and price concisely for course and membership cards. */
export function formatPrice(price?: number, currency = "CNY"): string {
  const symbol = currency === "USD" ? "$" : "¥";
  return `${symbol}${price ?? 0}`;
}
