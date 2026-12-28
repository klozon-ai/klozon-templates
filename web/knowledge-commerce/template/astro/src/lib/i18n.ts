const TEMPLATE_LOCALES = ["zh-CN", "en"] as const;
export type Locale = (typeof TEMPLATE_LOCALES)[number];

const selected = import.meta.env.PUBLIC_SINGLE_LOCALE;
export const SINGLE_LOCALE = TEMPLATE_LOCALES.find((locale) => locale === selected);
if (selected && !SINGLE_LOCALE) throw new Error("Unsupported single locale");
export const SUPPORTED_LOCALES: readonly Locale[] = SINGLE_LOCALE ? [SINGLE_LOCALE] : TEMPLATE_LOCALES;

export const LOCALE_PREFIX: Record<Locale, string> = {
  "zh-CN": "zh",
  en: "en",
};

/** Normalize locale tags (e.g. "zh", "zh-Hans", "en-US") into supported locales. */
export function normalizeLocale(input?: string | null): Locale | null {
  if (!input) return null;
  if (SINGLE_LOCALE) return SINGLE_LOCALE;
  const value = input.trim().toLowerCase();
  if (value === "zh" || value.startsWith("zh-")) return "zh-CN";
  if (value === "en" || value.startsWith("en-")) return "en";
  return null;
}

export function getDefaultLocale(): Locale {
  if (SINGLE_LOCALE) return SINGLE_LOCALE;
  return (
    normalizeLocale(process.env.KLOZON_DEFAULT_LOCALE || import.meta.env.PUBLIC_DEFAULT_LOCALE) ??
    "zh-CN"
  );
}

export function getLocalePrefix(locale: Locale): string {
  return LOCALE_PREFIX[locale];
}

/** Strip leading /zh or /en prefix from a URL pathname. */
export function stripLocalePrefix(pathname: string): { locale: Locale | null; path: string } {
  for (const loc of TEMPLATE_LOCALES) {
    const prefix = `/${LOCALE_PREFIX[loc]}`;
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) {
      const rest = pathname.slice(prefix.length) || "/";
      return { locale: loc, path: rest };
    }
  }
  return { locale: null, path: pathname || "/" };
}

/** Build a localized internal path; the default locale stays prefix-free. */
export function localizePath(path: string, locale: Locale): string {
  if (!path || path.startsWith("#") || /^[a-z]+:/i.test(path) || path.startsWith("//")) {
    return path;
  }
  const { path: cleanPath } = stripLocalePrefix(path);
  const normalized = cleanPath.startsWith("/") ? cleanPath : `/${cleanPath}`;
  if (locale === getDefaultLocale()) return normalized;
  const prefix = `/${LOCALE_PREFIX[locale]}`;
  return normalized === "/" ? prefix : `${prefix}${normalized}`;
}

const PRESET_NAV_LABELS: Record<string, Record<Locale, string>> = {
  "Home": { "zh-CN": "首页", en: "Home" },
  "首页": { "zh-CN": "首页", en: "Home" },
  "Courses": { "zh-CN": "精品课程", en: "Courses" },
  "精品课程": { "zh-CN": "精品课程", en: "Courses" },
  "全部课程": { "zh-CN": "全部课程", en: "All Courses" },
  "Membership": { "zh-CN": "会员订阅", en: "Membership" },
  "会员订阅": { "zh-CN": "会员订阅", en: "Membership" },
  "会员权益": { "zh-CN": "会员权益", en: "Membership" },
  "Free Reads": { "zh-CN": "免费试读", en: "Free Reads" },
  "免费试读": { "zh-CN": "免费试读", en: "Free Reads" },
  "Consult": { "zh-CN": "课程咨询", en: "Consult" },
  "课程咨询": { "zh-CN": "课程咨询", en: "Consult" },
  "About": { "zh-CN": "关于学院", en: "About" },
  "关于学院": { "zh-CN": "关于学院", en: "About" },
  "Privacy Policy": { "zh-CN": "隐私政策", en: "Privacy Policy" },
  "隐私政策": { "zh-CN": "隐私政策", en: "Privacy Policy" },
  "Terms of Service": { "zh-CN": "服务条款", en: "Terms of Service" },
  "服务条款": { "zh-CN": "服务条款", en: "Terms of Service" },
};

export function localizeNav<T extends { href: string; label?: string; i18n?: Record<string, { label?: string }> }>(
  items: T[],
  locale: Locale,
): T[] {
  return items.map((item) => {
    const custom = item.i18n?.[locale]?.label;
    const preset = item.label ? PRESET_NAV_LABELS[item.label]?.[locale] : undefined;
    return {
      ...item,
      href: localizePath(item.href, locale),
      ...(item.label !== undefined ? { label: custom || preset || item.label } : {}),
    };
  });
}

export function getLocale(locals?: Partial<App.Locals>): Locale {
  return locals?.locale ?? getDefaultLocale();
}

export function getBasePath(url: URL, locals?: Partial<App.Locals>): string {
  return locals?.basePath ?? stripLocalePrefix(url.pathname).path;
}

export function getAlternateLocale(locale: Locale): Locale {
  return locale === "zh-CN" ? "en" : "zh-CN";
}

/** Build a relative URL that switches to the target locale while preserving path and params. */
export function buildLocaleSwitchHref(
  url: URL,
  targetLocale: Locale,
  locals?: Partial<App.Locals>,
): string {
  const basePath = getBasePath(url, locals);
  const localized = localizePath(basePath, targetLocale);
  const params = new URLSearchParams(url.searchParams);
  params.delete("lang");
  const query = params.toString();
  return query ? `${localized}?${query}` : localized;
}

function getLocaleOverride(i18n: unknown, locale: Locale): Record<string, unknown> | null {
  if (!i18n || typeof i18n !== "object" || Array.isArray(i18n)) return null;
  const map = i18n as Record<string, unknown>;
  const shortKey = locale === "zh-CN" ? "zh" : "en";
  const direct = map[locale] ?? map[shortKey] ?? map[locale.toLowerCase()];
  if (!direct || typeof direct !== "object" || Array.isArray(direct)) return null;
  return direct as Record<string, unknown>;
}

/** Merge optional CMS record.i18n[locale] overrides onto the base record. */
export function localizeRecord<T>(record: T, locale: Locale): T {
  if (!record || typeof record !== "object" || Array.isArray(record)) return record;
  const source = record as Record<string, unknown>;
  const override = getLocaleOverride(source.i18n, locale);
  if (!override) return record;

  const merged: Record<string, unknown> = { ...source };
  for (const [key, value] of Object.entries(override)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value) && value.length === 0) continue;
    merged[key] = value;
  }
  return merged as T;
}

export function localizeList<T>(items: T[], locale: Locale): T[] {
  return items.map((item) => localizeRecord(item, locale));
}

export function getDateLocale(locale: Locale): string {
  return locale === "en" ? "en-US" : "zh-CN";
}

export function getHtmlLang(locale: Locale): string {
  return locale;
}

const MESSAGES = {
  "zh-CN": {
    langName: "中文",
    skipToContent: "跳转到正文内容",
    mainNavLabel: "主导航",
    footerNavLabel: "页脚链接",
    homeAria: (brand: string) => `${brand} 首页`,
    menu: "菜单",
    consultNow: "课程咨询",
    switchToLabel: "EN",
    switchToAria: "Switch to English",
    bannerText: "English version is available for this site.",
    bannerAction: "Switch to English",
    bannerDismissAria: "关闭语言提示",
    heroEyebrow: "实战知识库",
    heroDefaultTitle: "把一线实战经验，沉淀为可复用的系统课程",
    heroDefaultSummary: "面向技术人与产品构建者的知识付费学院：深度专栏、实战训练营与年度会员，助你跳过试错成本。",
    heroPrimaryCta: "浏览全部课程",
    heroSecondaryCta: "开通年度会员",
    heroStats: [
      { value: "18,400+", label: "付费学员" },
      { value: "24 门", label: "系统实战课" },
      { value: "98.6%", label: "完课好评率" },
    ],
    featuredCoursesEyebrow: "精选课程",
    featuredCoursesHeading: "精选系统课程",
    viewAllCourses: "查看全部课程",
    allCategories: "全部方向",
    freePreviewTag: "支持试看",
    lessonsUnit: "节",
    enrollCourse: "立即学习",
    viewSyllabus: "查看大纲",
    levelLabels: { beginner: "入门", intermediate: "进阶", advanced: "实战高阶" },
    courseSyllabusHeading: "课程大纲",
    freeChapterBadge: "免费试看",
    lockedChapterBadge: "付费解锁",
    courseOverviewHeading: "课程介绍",
    courseJoinCta: "购买单课或开通会员",
    courseConsultCta: "咨询课程顾问 / 团队采购",
    backToCourses: "返回课程目录",
    instructorsEyebrow: "讲师",
    instructorsHeading: "一线实战主理人",
    membershipEyebrow: "会员方案",
    membershipHeading: "加入会员，畅学全站体系课程",
    membershipSummary: "单课按需购买，或开通年度会员一次解锁全部课程、源码仓库与专属答疑社群。",
    billingMonthly: "月",
    billingYearly: "年",
    billingLifetime: "终身",
    customQuote: "企业定制报价",
    inquireNow: "立即加入",
    articlesEyebrow: "免费试读",
    articlesHeading: "免费试读与干货专栏",
    viewAllArticles: "阅读更多干货",
    backToArticles: "返回专栏列表",
    freeReadBadge: "免费试读",
    testimonialsEyebrow: "学员故事",
    testimonialsHeading: "来自付费学员的真实反馈",
    faqHeading: "常见问题解答",
    footerProductHeading: "知识产品",
    footerCourses: "精品课程",
    footerMembership: "会员订阅",
    footerArticles: "免费试读",
    footerContactHeading: "咨询服务",
    contactBrand: (brand: string) => `联系 ${brand}`,
    ctaTitleLines: ["不确定选哪门课？", "让顾问为你规划学习路径"],
    ctaBodyLines: ["支持个人选课咨询、发票开具与企业团队批量采购方案。", "提交需求后，我们将在 1 个工作日内响应。"],
    contactHeadingLines: ["从真实问题出发，", "定制你的学习路径。"],
    inquiryUnavailable: "在线咨询暂未开放，请稍后再访问。",
    formTitle: "课程咨询与企业内训预约",
    formIntro: "留下您的联系方式与学习目标，获取试听章节与定制学习方案。",
    formName: "您的姓名",
    formCompany: "所在公司 / 团队（个人可填自由职业）",
    formEmail: "联系邮箱",
    formPhone: "联系电话 / 微信（选填）",
    formProduct: "意向课程或会员方案",
    formMessage: "咨询内容",
    formMessagePlaceholder: "请简述您的技术背景、当前目标或团队培训需求...",
    formHoneypot: "请勿填写此字段",
    formPrivacyPrefix: "提交即代表您同意我们的",
    formPrivacyLink: "隐私政策",
    formPrivacySuffix: "，我们仅用于回复您的咨询。",
    formSubmit: "提交咨询",
    formSubmitting: "提交中...",
    formIncomplete: "请填写必填项后再提交。",
    formSuccess: (brand: string) => `已收到您的咨询！${brand} 课程顾问将在 1 个工作日内联系您。`,
    formSuccessFallback: "提交成功，感谢您的关注。",
    formSubmitFailed: "提交失败，请稍后重试。",
    formNetworkError: "网络异常，请检查连接后重试。",
    apiFeatureDisabled: "当前未开启咨询表单功能。",
    apiMissingFields: "请完整填写姓名、团队、邮箱与咨询内容。",
    apiSubmitFailed: "服务暂时不可用，请稍后重试。",
    prevPage: "上一页",
    nextPage: "下一页",
    pageNumberAria: (page: number) => `第 ${page} 页`,
    paginationSummary: (first: number, last: number, total: number) => `显示 ${first}–${last}，共 ${total} 条`,
    notFoundTitle: "页面未找到",
    notFoundText: "抱歉，您访问的课程或页面不存在。",
    backToHome: "返回首页",
  },
  en: {
    langName: "English",
    skipToContent: "Skip to content",
    mainNavLabel: "Main navigation",
    footerNavLabel: "Footer links",
    homeAria: (brand: string) => `${brand} Home`,
    menu: "Menu",
    consultNow: "Consult",
    switchToLabel: "中文",
    switchToAria: "切换到中文",
    bannerText: "本站点支持中文浏览。",
    bannerAction: "切换到中文",
    bannerDismissAria: "Dismiss language notice",
    heroEyebrow: "KNOWLEDGE ACADEMY · HANDS-ON PLAYBOOKS",
    heroDefaultTitle: "Turn Real-World Engineering & Product Craft into Repeatable Courses",
    heroDefaultSummary: "A practical paid-knowledge academy for builders: deep-dive columns, production workshops, and all-access membership.",
    heroPrimaryCta: "Browse Courses",
    heroSecondaryCta: "View Membership",
    heroStats: [
      { value: "18,400+", label: "Paid Learners" },
      { value: "24", label: "Deep-Dive Courses" },
      { value: "98.6%", label: "Completion Rating" },
    ],
    featuredCoursesEyebrow: "CURATED COURSES",
    featuredCoursesHeading: "Featured Paid Courses",
    viewAllCourses: "All Courses",
    allCategories: "All Topics",
    freePreviewTag: "Free Preview",
    lessonsUnit: "lessons",
    enrollCourse: "Enroll Now",
    viewSyllabus: "Syllabus",
    levelLabels: { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced" },
    courseSyllabusHeading: "Course Syllabus",
    freeChapterBadge: "Free Preview",
    lockedChapterBadge: "Members Only",
    courseOverviewHeading: "Course Overview",
    courseJoinCta: "Buy Course or Join Membership",
    courseConsultCta: "Ask Advisor / Team License",
    backToCourses: "Back to Courses",
    instructorsEyebrow: "MENTORS",
    instructorsHeading: "Learn from Active Practitioners",
    membershipEyebrow: "MEMBERSHIP",
    membershipHeading: "Unlock Every Course with Membership",
    membershipSummary: "Purchase a single course on demand, or subscribe for full access to all courses, source repos, and Q&A.",
    billingMonthly: "mo",
    billingYearly: "yr",
    billingLifetime: "lifetime",
    customQuote: "Custom Team Quote",
    inquireNow: "Get Started",
    articlesEyebrow: "FREE PREVIEW",
    articlesHeading: "Free Preview Essays & Notes",
    viewAllArticles: "Read All Essays",
    backToArticles: "Back to Articles",
    freeReadBadge: "Free Read",
    testimonialsEyebrow: "LEARNER STORIES",
    testimonialsHeading: "What Paid Learners Say",
    faqHeading: "Frequently Asked Questions",
    footerProductHeading: "Catalog",
    footerCourses: "Courses",
    footerMembership: "Membership",
    footerArticles: "Free Reads",
    footerContactHeading: "Advisory",
    contactBrand: (brand: string) => `Contact ${brand}`,
    ctaTitleLines: ["Not sure which track fits best?", "Get a tailored learning plan"],
    ctaBodyLines: ["Individual guidance, invoicing, and team training packages are available.", "Our advisors reply within 1 business day."],
    contactHeadingLines: ["Start from real goals,", "build your learning track."],
    inquiryUnavailable: "Online inquiries are currently unavailable. Please check back later.",
    formTitle: "Course Advisory & Team Training",
    formIntro: "Share your goals to unlock sample chapters or request a team license quote.",
    formName: "Your Name",
    formCompany: "Company / Team (or Independent)",
    formEmail: "Email Address",
    formPhone: "Phone / WeChat (Optional)",
    formProduct: "Course or Membership Plan",
    formMessage: "Message",
    formMessagePlaceholder: "Tell us about your current role, learning goals, or team size...",
    formHoneypot: "Do not fill this field",
    formPrivacyPrefix: "By submitting, you agree to our ",
    formPrivacyLink: "Privacy Policy",
    formPrivacySuffix: ".",
    formSubmit: "Submit Inquiry",
    formSubmitting: "Submitting...",
    formIncomplete: "Please fill in all required fields.",
    formSuccess: (brand: string) => `Thanks! An advisor from ${brand} will reach out within 1 business day.`,
    formSuccessFallback: "Submitted successfully.",
    formSubmitFailed: "Submission failed. Please try again.",
    formNetworkError: "Network error. Please check your connection.",
    apiFeatureDisabled: "Inquiry form is currently disabled.",
    apiMissingFields: "Please complete name, company, email, and message.",
    apiSubmitFailed: "Service unavailable. Please try again later.",
    prevPage: "Previous",
    nextPage: "Next",
    pageNumberAria: (page: number) => `Page ${page}`,
    paginationSummary: (first: number, last: number, total: number) => `Showing ${first}–${last} of ${total}`,
    notFoundTitle: "Page Not Found",
    notFoundText: "Sorry, the requested course or page could not be found.",
    backToHome: "Back to Home",
  },
} as const;

export type Messages = (typeof MESSAGES)[Locale];

export function getMessages(locale: Locale): Messages {
  return MESSAGES[locale] ?? MESSAGES["zh-CN"];
}
