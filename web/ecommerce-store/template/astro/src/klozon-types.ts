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

export interface Category {
  id?: string;
  slug: string;
  title: string;
  summary?: string;
  coverImage?: string;
  sortOrder?: number;
  i18n?: Record<string, unknown>;
}

export interface Product {
  id?: string;
  slug: string;
  title: string;
  summary?: string;
  sku?: string;
  price: number;
  compareAtPrice?: number;
  currency?: string;
  stock?: number;
  badge?: string;
  featured?: boolean;
  category?: string;
  specs?: Record<string, unknown>;
  variants?: string[];
  coverImage?: string;
  gallery?: string[];
  body?: string;
  published_at?: string;
  updated_at?: string;
  i18n?: Record<string, unknown>;
}

export interface Collection {
  id?: string;
  slug: string;
  title: string;
  summary?: string;
  badge?: string;
  coverImage?: string;
  body?: string;
  published_at?: string;
  i18n?: Record<string, unknown>;
}

export interface Faq {
  id?: string;
  slug: string;
  title: string;
  category?: string;
  answer: string;
}

export interface ContentMap {
  "site_config": SiteConfig;
  "page": Page;
  "category": Category;
  "product": Product;
  "collection": Collection;
  "faq": Faq;
}

export type ContentType = keyof ContentMap;

declare module "@klozon-ai/core" {
  export interface ContentMap {
    "site_config": SiteConfig;
    "page": Page;
    "category": Category;
    "product": Product;
    "collection": Collection;
    "faq": Faq;
  }
}
