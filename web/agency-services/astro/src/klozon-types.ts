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

export interface Service {
  id?: string;
  slug: string;
  title: string;
  summary?: string;
  practiceArea?: string;
  deliverables?: string[];
  coverImage?: string;
  body?: string;
  updated_at?: string;
}

export interface CaseStudy {
  id?: string;
  slug: string;
  title: string;
  summary?: string;
  client?: string;
  industry?: string;
  metrics?: string[];
  coverImage?: string;
  featured?: boolean;
  body?: string;
  updated_at?: string;
}

export interface TeamMember {
  id?: string;
  slug: string;
  title: string;
  role?: string;
  practiceArea?: string;
  avatar?: string;
  bio?: string;
}

export interface Testimonial {
  id?: string;
  slug: string;
  title: string;
  quote: string;
  company?: string;
  role?: string;
}

export interface ContentMap {
  "site_config": SiteConfig;
  "page": Page;
  "service": Service;
  "case_study": CaseStudy;
  "team_member": TeamMember;
  "testimonial": Testimonial;
}

export type ContentType = keyof ContentMap;

declare module "@klozon-ai/core" {
  export interface ContentMap {
    "site_config": SiteConfig;
    "page": Page;
    "service": Service;
    "case_study": CaseStudy;
    "team_member": TeamMember;
    "testimonial": Testimonial;
  }
}
