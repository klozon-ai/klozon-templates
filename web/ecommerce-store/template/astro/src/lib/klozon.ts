import { ContentUnavailable, previewConfig } from "./content";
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
  });
}

export function getSiteUrl(requestUrl: URL): string {
  return process.env.PUBLIC_SITE_URL || import.meta.env.PUBLIC_SITE_URL || requestUrl.origin;
}

export async function fetchSiteConfig(locale: Locale = getDefaultLocale()): Promise<SiteConfig> {
  const response = await getKlozonClient().singleton("site_config", {
    fields: "@detail",
  }).catch(previewConfig);
  if (!response.data) throw new ContentUnavailable("Missing site configuration");
  return localizeRecord(response.data, locale);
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
