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
    title: "Klozon Store",
    brandName: "Klozon Store",
    siteType: "retail-storefront",
    capabilities: { ...CAPABILITY_DEFAULTS },
    headerNav: [
      { id: "nav_home", label: "首页", href: "/" },
      { id: "nav_products", label: "全部商品", href: "/products" },
      { id: "nav_collections", label: "精选专题", href: "/collections" },
      { id: "nav_about", label: "关于我们", href: "/about" },
      { id: "nav_contact", label: "客户支持", href: "/contact" },
    ],
    footerNav: [
      { id: "footer_shipping", label: "配送与退换", href: "/shipping" },
      { id: "footer_privacy", label: "隐私政策", href: "/privacy" },
      { id: "footer_terms", label: "服务条款", href: "/terms" },
    ],
    seoDefaultTitle: "Klozon Store — 严选生活好物",
    seoDefaultDescription: "由 Klozon 驱动的现代化品牌独立站与在线商城。",
  },
  en: {
    slug: "site-config",
    title: "Klozon Store",
    brandName: "Klozon Store",
    siteType: "retail-storefront",
    capabilities: { ...CAPABILITY_DEFAULTS },
    headerNav: [
      { id: "nav_home", label: "Home", href: "/" },
      { id: "nav_products", label: "Shop", href: "/products" },
      { id: "nav_collections", label: "Collections", href: "/collections" },
      { id: "nav_about", label: "About", href: "/about" },
      { id: "nav_contact", label: "Support", href: "/contact" },
    ],
    footerNav: [
      { id: "footer_shipping", label: "Shipping & Returns", href: "/shipping" },
      { id: "footer_privacy", label: "Privacy Policy", href: "/privacy" },
      { id: "footer_terms", label: "Terms of Service", href: "/terms" },
    ],
    seoDefaultTitle: "Klozon Store — Curated Everyday Goods",
    seoDefaultDescription: "Modern direct-to-consumer e-commerce storefront powered by Klozon.",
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
  return siteConfig.brandName || siteConfig.title || "Klozon Store";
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

export function formatMoney(amount?: number, currency = "CNY"): string {
  const value = Number.isFinite(amount) ? Number(amount) : 0;
  const symbolMap: Record<string, string> = { CNY: "¥", USD: "$", EUR: "€" };
  const symbol = symbolMap[currency] ?? `${currency} `;
  return `${symbol}${value.toFixed(value % 1 === 0 ? 0 : 2)}`;
}
