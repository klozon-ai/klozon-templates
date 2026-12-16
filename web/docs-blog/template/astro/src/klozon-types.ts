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

export interface DocPage {
  id?: string;
  slug: string;
  title: string;
  summary?: string;
  section?: string;
  order?: number;
  body?: string;
  updated_at?: string;
}

export interface Article {
  id?: string;
  slug: string;
  title: string;
  summary?: string;
  author?: string;
  tags?: string[];
  coverImage?: string;
  readingTime?: string;
  body?: string;
  published_at?: string;
  updated_at?: string;
}

export interface Author {
  id?: string;
  slug: string;
  title: string;
  role?: string;
  bio?: string;
  avatar?: string;
}

export interface Tag {
  id?: string;
  slug: string;
  title: string;
  description?: string;
}

export interface ContentMap {
  "site_config": SiteConfig;
  "page": Page;
  "doc_page": DocPage;
  "article": Article;
  "author": Author;
  "tag": Tag;
}

export type ContentType = keyof ContentMap;

declare module "@klozon-ai/core" {
  export interface ContentMap {
    "site_config": SiteConfig;
    "page": Page;
    "doc_page": DocPage;
    "article": Article;
    "author": Author;
    "tag": Tag;
  }
}
