// Content type definitions for the topic-showcase starter.
export interface NavItem {
  id?: string;
  label: string;
  href: string;
}

export interface SiteConfig {
  id?: string;
  slug: string;
  title: string;
  brandName?: string;
  siteType?: string;
  capabilities?: Record<string, boolean>;
  headerNav?: NavItem[];
  footerNav?: NavItem[];
  seoDefaultTitle?: string;
  seoDefaultDescription?: string;
}

export interface PageAction {
  label: string;
  href: string;
}

export interface PageSectionItem {
  title: string;
  text?: string;
  metric?: string;
  href?: string;
}

export interface PageSection {
  type: string;
  eyebrow?: string;
  heading?: string;
  text?: string;
  image?: string;
  primaryAction?: PageAction;
  secondaryAction?: PageAction;
  items?: PageSectionItem[];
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
  sections?: PageSection[];
  body?: string;
  updated_at?: string;
}

export interface Story {
  id?: string;
  slug: string;
  title: string;
  summary?: string;
  category?: string;
  coverImage?: string;
  author?: string;
  readTime?: string;
  featured?: boolean;
  body?: string;
  published_at?: string;
  updated_at?: string;
}

export interface Highlight {
  id?: string;
  slug: string;
  title: string;
  summary?: string;
  metric?: string;
  tag?: string;
  coverImage?: string;
  sortOrder?: number;
  body?: string;
  updated_at?: string;
}

export interface FaqItem {
  id?: string;
  slug: string;
  title: string;
  category?: string;
  answer?: string;
}
