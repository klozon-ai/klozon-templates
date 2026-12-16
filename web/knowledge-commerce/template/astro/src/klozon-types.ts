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
  [key: string]: unknown;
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
  [key: string]: unknown;
}

export interface CourseChapter {
  title: string;
  duration?: string;
  free?: boolean;
}

export interface Course {
  id?: string;
  slug: string;
  title: string;
  summary?: string;
  category?: string;
  instructor?: string;
  level?: "beginner" | "intermediate" | "advanced" | string;
  duration?: string;
  lessonCount?: number;
  price?: number;
  originalPrice?: number;
  currency?: string;
  coverImage?: string;
  featured?: boolean;
  freePreview?: boolean;
  chapters?: CourseChapter[];
  body?: string;
  updated_at?: string;
}

export interface MembershipPlan {
  id?: string;
  slug: string;
  title: string;
  summary?: string;
  price?: number;
  currency?: string;
  billingCycle?: "monthly" | "yearly" | "lifetime" | "custom" | string;
  badge?: string;
  highlighted?: boolean;
  ctaLabel?: string;
  ctaHref?: string;
  features?: string[];
  updated_at?: string;
}

export interface Instructor {
  id?: string;
  slug: string;
  name: string;
  title?: string;
  avatar?: string;
  bio?: string;
  credentials?: string[];
  featured?: boolean;
  updated_at?: string;
}

export interface Article {
  id?: string;
  slug: string;
  title: string;
  summary?: string;
  category?: string;
  author?: string;
  readTime?: string;
  isFreePreview?: boolean;
  coverImage?: string;
  body?: string;
  updated_at?: string;
}

export interface Testimonial {
  id?: string;
  slug: string;
  authorName: string;
  authorRole?: string;
  courseTitle?: string;
  quote: string;
  rating?: number;
  featured?: boolean;
  updated_at?: string;
}

export interface FaqItem {
  id?: string;
  slug: string;
  title: string;
  category?: string;
  answer: string;
}
