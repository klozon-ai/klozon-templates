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
  "专题首页": { "zh-CN": "专题首页", en: "Home" },
  "Products": { "zh-CN": "产品中心", en: "Products" },
  "Shop": { "zh-CN": "商店", en: "Shop" },
  "Catalog": { "zh-CN": "产品目录", en: "Catalog" },
  "News": { "zh-CN": "新闻动态", en: "News" },
  "Journal": { "zh-CN": "品牌志", en: "Journal" },
  "Bulletins": { "zh-CN": "公告通知", en: "Bulletins" },
  "Cart": { "zh-CN": "购物车", en: "Cart" },
  "Account": { "zh-CN": "账户", en: "Account" },
  "Portal": { "zh-CN": "会员中心", en: "Portal" },
  "Orders": { "zh-CN": "我的订单", en: "Orders" },
  "Member Account": { "zh-CN": "会员账户", en: "Member Account" },
  "About": { "zh-CN": "关于我们", en: "About" },
  "Contact": { "zh-CN": "联系我们", en: "Contact" },
  "Features": { "zh-CN": "核心功能", en: "Features" },
  "Pricing": { "zh-CN": "定价方案", en: "Pricing" },
  "Changelog": { "zh-CN": "更新日志", en: "Changelog" },
  "Docs": { "zh-CN": "文档", en: "Docs" },
  "Blog": { "zh-CN": "博客", en: "Blog" },
  "Feedback": { "zh-CN": "意见反馈", en: "Feedback" },
  "Services": { "zh-CN": "专业服务", en: "Services" },
  "Case Studies": { "zh-CN": "客户案例", en: "Case Studies" },
  "Team": { "zh-CN": "顾问团队", en: "Team" },
  "Consult": { "zh-CN": "预约咨询", en: "Consult" },
  "深度内容": { "zh-CN": "深度内容", en: "Stories" },
  "核心亮点": { "zh-CN": "核心亮点", en: "Highlights" },
  "关于专题": { "zh-CN": "关于专题", en: "About" },
  "合作联系": { "zh-CN": "合作联系", en: "Contact" },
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

const MESSAGES = {
  "zh-CN": {
    langName: "中文",
    switchToLabel: "EN",
    switchToAria: "Switch to English",
    skipToContent: "跳至主要内容",
    mainNavLabel: "主导航",
    footerNavLabel: "页脚导航",
    menu: "菜单",
    homeAria: (brand: string) => `${brand} 首页`,
    contactPartner: "合作联系",
    footerTopicNavHeading: "专题导航",
    footerTopicHome: "专题首页",
    footerStories: "深度内容",
    footerHighlights: "核心亮点",
    footerAbout: "关于专题",
    footerContactHeading: "参与与联系",
    footerContactLink: "合作与投稿",
    chapterNavLabel: "专题章节导航",
    chapterOverview: "专题导览",
    chapterStories: "精选内容",
    chapterHighlights: "核心亮点",
    chapterFaq: "常见问答",
    chapterCta: "参与专题合作 →",
    heroDefaultTitle: "探索下一代数字体验的年度专题",
    heroDefaultSummary: "用大图视觉、清晰章节导航与深度内容，系统呈现值得反复阅读的精选专题。",
    heroMetricsLabel: "专题概览数据",
    metricStories: "深度专题篇章",
    metricHighlights: "核心亮点聚焦",
    metricYearTitle: "年度精选策划",
    startReading: "开始阅读专题",
    viewHighlights: "查看核心亮点",
    overviewDefaultHeading: "把复杂议题整理成清晰可感的视觉与阅读旅程。",
    overviewDefaultText: "每一个值得深入讨论的主题，都应该拥有从容的叙事空间。我们用头图聚焦核心命题，以章节导航串联脉络，让读者在舒适的排版与数据对照中获得真正有价值的洞察。",
    aboutTopicLink: "了解专题策划背景",
    featuredStoriesHeading: "精选专题内容",
    browseAllStories: "浏览全部篇章",
    highlightsHeading: "核心亮点与关键视角",
    viewAllHighlights: "查看全部亮点",
    faqHeading: "专题常见问答",
    faqIntro: "关于本专题的内容范围、更新计划与合作方式，这里整理了最受关注的问题。",
    readMore: "阅读全文",
    highlightsDescription: (brand: string) => `${brand} 专题关键指标、洞察视角与亮点总览。`,
    highlightsIntro: "精选本专题最值得关注的数据指标、阶段里程碑与深度视角。",
    emptyHighlights: "暂无已发布的专题亮点。",
    storiesDescription: (brand: string) => `${brand} 专题全部深度报道与精选篇章。`,
    storiesIntro: "围绕本专题的核心议题，按主题沉淀的深度报道、方法拆解与实践案例。",
    categoryFilterLabel: "内容分类筛选",
    allCategories: "全部",
    emptyStories: "暂无已发布的专题篇章。",
    storyNotFoundTitle: "篇章未找到",
    storyNotFoundHeading: "专题篇章未找到",
    backToStoriesList: "返回专题列表",
    backToStories: "返回深度内容",
    authorPrefix: "作者：",
    continueReading: "继续阅读本专题",
    notFoundTitle: "页面未找到",
    notFoundText: "你访问的页面不存在或尚未发布。",
    backToTopicHome: "返回专题首页",
    contactHeadingLines: ["分享你的线索与观点，", "共同丰富本专题。"],
    inquiryUnavailable: "在线联系暂未开放，请稍后再访问。",
    ctaTitleLines: ["有想法或问题，", "欢迎与我们交流。"],
    ctaBodyLines: ["从产品信息到合作需求，", "我们期待听见你的目标。"],
    contactBrand: (brand: string) => `联系 ${brand}`,
    paginationSummary: (first: number, last: number, total: number) => `显示 ${first}–${last}，共 ${total} 条`,
    prevPage: "上一页",
    nextPage: "下一页",
    pageNumberAria: (page: number) => `第 ${page} 页`,
    formTitle: "聊聊你的需求",
    formIntro: "填写以下信息，让我们更了解你的需求。",
    formName: "姓名",
    formCompany: "公司名称",
    formEmail: "工作邮箱",
    formPhone: "联系电话",
    formProduct: "感兴趣的产品或方案",
    formMessage: "需求描述",
    formMessagePlaceholder: "请简要描述你的目标或目前遇到的挑战。",
    formHoneypot: "请勿填写此字段",
    formSubmit: "提交需求",
    formSubmitting: "正在提交…",
    formSuccess: (brand: string) => `已收到你的需求，感谢你联系 ${brand}。我们会尽快与你沟通。`,
    formSuccessFallback: "提交成功",
    formIncomplete: "提交信息不完整，请核对必填项后重试。",
    formNetworkError: "暂时无法提交，请检查网络后重试。你填写的内容仍保留在表单中。",
    formSubmitFailed: "提交失败",
    formPrivacyPrefix: "提交即表示你同意我们依据",
    formPrivacyLink: "隐私政策",
    formPrivacySuffix: "处理本次咨询信息。",
    apiFeatureDisabled: "询盘功能未开启",
    apiMissingFields: "请填写所有必填项",
    apiSubmitFailed: "暂时无法提交，请稍后重试",
    bannerText: "Your browser language is English.",
    bannerAction: "Switch to English",
    bannerDismissAria: "Dismiss language suggestion",
  },
  en: {
    langName: "English",
    switchToLabel: "中文",
    switchToAria: "切换为中文",
    skipToContent: "Skip to main content",
    mainNavLabel: "Main navigation",
    footerNavLabel: "Footer navigation",
    menu: "Menu",
    homeAria: (brand: string) => `${brand} Home`,
    contactPartner: "Collaborate",
    footerTopicNavHeading: "Topic Sections",
    footerTopicHome: "Topic Home",
    footerStories: "In-Depth Stories",
    footerHighlights: "Key Highlights",
    footerAbout: "About Topic",
    footerContactHeading: "Participate",
    footerContactLink: "Collaborate & Submit",
    chapterNavLabel: "Topic chapter navigation",
    chapterOverview: "Overview",
    chapterStories: "Featured Stories",
    chapterHighlights: "Highlights",
    chapterFaq: "FAQ",
    chapterCta: "Collaborate →",
    heroDefaultTitle: "Exploring Next-Generation Digital Experiences",
    heroDefaultSummary: "An immersive editorial showcase with full-bleed visuals, chapter navigation, and in-depth stories.",
    heroMetricsLabel: "Topic overview metrics",
    metricStories: "In-Depth Chapters",
    metricHighlights: "Key Highlights",
    metricYearTitle: "Annual Special",
    startReading: "Start Reading",
    viewHighlights: "View Highlights",
    overviewDefaultHeading: "Turning complex topics into a clear, engaging visual reading journey.",
    overviewDefaultText: "Every topic worth exploring deserves a calm narrative space. We pair a focused hero visual with sticky chapter navigation and data highlights so readers gain lasting insights.",
    aboutTopicLink: "About This Special Feature",
    featuredStoriesHeading: "Featured Stories",
    browseAllStories: "Browse All Stories",
    highlightsHeading: "Key Highlights & Perspectives",
    viewAllHighlights: "View All Highlights",
    faqHeading: "Frequently Asked Questions",
    faqIntro: "Answers to common questions about the scope, update cadence, and collaboration opportunities.",
    readMore: "Read Story",
    highlightsDescription: (brand: string) => `Key metrics, insights, and highlights from ${brand}.`,
    highlightsIntro: "Curated metrics, milestones, and key perspectives from this special feature.",
    emptyHighlights: "No highlights published yet.",
    storiesDescription: (brand: string) => `All in-depth stories and chapters from ${brand}.`,
    storiesIntro: "Deep-dive articles, frameworks, and case studies organized around core themes.",
    categoryFilterLabel: "Filter by category",
    allCategories: "All",
    emptyStories: "No stories published yet.",
    storyNotFoundTitle: "Story Not Found",
    storyNotFoundHeading: "Story not found",
    backToStoriesList: "Back to Stories",
    backToStories: "Back to Stories",
    authorPrefix: "By ",
    continueReading: "Continue Reading",
    notFoundTitle: "Page Not Found",
    notFoundText: "The page you are looking for does not exist or has not been published yet.",
    backToTopicHome: "Back to Topic Home",
    contactHeadingLines: ["Share your leads and perspectives,", "shape this special feature together."],
    inquiryUnavailable: "Online inquiries are currently unavailable. Please check back later.",
    ctaTitleLines: ["Have ideas or questions?", "Let's start a conversation."],
    ctaBodyLines: ["From editorial tips to collaboration inquiries,", "we look forward to hearing from you."],
    contactBrand: (brand: string) => `Contact ${brand}`,
    paginationSummary: (first: number, last: number, total: number) => `Showing ${first}–${last} of ${total}`,
    prevPage: "Previous",
    nextPage: "Next",
    pageNumberAria: (page: number) => `Page ${page}`,
    formTitle: "Get in Touch",
    formIntro: "Fill out the form below to share your inquiry or editorial contribution.",
    formName: "Name",
    formCompany: "Organization",
    formEmail: "Work Email",
    formPhone: "Phone",
    formProduct: "Topic or Section",
    formMessage: "Message",
    formMessagePlaceholder: "Briefly describe your idea, tip, or collaboration goal.",
    formHoneypot: "Do not fill this field",
    formSubmit: "Submit",
    formSubmitting: "Submitting…",
    formSuccess: (brand: string) => `Thank you for contacting ${brand}. We have received your message and will follow up shortly.`,
    formSuccessFallback: "Submitted successfully",
    formIncomplete: "Please complete all required fields and try again.",
    formNetworkError: "Unable to submit right now. Please check your connection and try again. Your input is preserved.",
    formSubmitFailed: "Submission failed",
    formPrivacyPrefix: "By submitting, you agree to our ",
    formPrivacyLink: "Privacy Policy",
    formPrivacySuffix: ".",
    apiFeatureDisabled: "Inquiry form is disabled",
    apiMissingFields: "Please fill in all required fields",
    apiSubmitFailed: "Unable to submit right now, please try again later",
    bannerText: "检测到你的浏览器语言为中文。",
    bannerAction: "切换为中文",
    bannerDismissAria: "关闭语言提示",
  },
} as const;

export type Messages = (typeof MESSAGES)[Locale];

export function getMessages(locale: Locale): Messages {
  return MESSAGES[locale] ?? MESSAGES["zh-CN"];
}
