export interface SiteConfig {
  id?: string;
  slug: string;
  title: string;
  brandName: string;
  siteType?: string;
  capabilities?: Record<string, unknown>;
  headerNav?: unknown[];
  footerNav?: unknown[];
  logo?: string;
  seoDefaultTitle?: string;
  seoDefaultDescription?: string;
  i18n?: Record<string, unknown>;
}

export interface Page {
  id?: string;
  slug: string;
  title: string;
  summary?: string;
  template?: string;
  seoTitle?: string;
  seoDescription?: string;
  coverImage?: string;
  sections?: unknown[];
  body?: string;
  updated_at?: string;
}

export interface Feature {
  id?: string;
  slug: string;
  title: string;
  summary?: string;
  category?: string;
  icon?: string;
  highlight?: boolean;
  body?: string;
  updated_at?: string;
}

export interface PricingPlan {
  id?: string;
  slug: string;
  title: string;
  summary?: string;
  price?: number;
  currency?: string;
  billingCycle?: string;
  highlighted?: boolean;
  ctaLabel?: string;
  ctaHref?: string;
  features?: string[];
  updated_at?: string;
}

export interface ChangelogEntry {
  id?: string;
  slug: string;
  title: string;
  summary?: string;
  versionTag?: string;
  releaseType?: string;
  body?: string;
  published_at?: string;
  updated_at?: string;
}

export interface FaqItem {
  id?: string;
  slug: string;
  title: string;
  category?: string;
  answer: string;
}

export interface ContentMap {
  "site_config": SiteConfig;
  "page": Page;
  "feature": Feature;
  "pricing_plan": PricingPlan;
  "changelog": ChangelogEntry;
  "faq": FaqItem;
}

export type ContentType = keyof ContentMap;

declare module "@klozon-ai/core" {
  export interface ContentMap {
    "site_config": SiteConfig;
    "page": Page;
    "feature": Feature;
    "pricing_plan": PricingPlan;
    "changelog": ChangelogEntry;
    "faq": FaqItem;
  }
}
