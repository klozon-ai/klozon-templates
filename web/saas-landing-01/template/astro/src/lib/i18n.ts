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
    bookDemo: "预约演示",
    themeToggleAria: "切换深色 / 浅色模式",
    footerProductHeading: "产品",
    footerResourcesHeading: "资源",
    footerFeatures: "核心功能",
    footerPricing: "定价方案",
    footerChangelog: "更新日志",
    footerDocs: "开发文档",
    footerStatus: "系统状态",
    footerContactHeading: "联系",
    footerTagline: "为开发者打造的平台",
    footerRights: "保留所有权利。",
    trustedBy: "深受全球团队信赖",
    testimonialAria: "用户评价",
    viewDocs: "查看文档",
    statusOperational: "所有系统运行正常",
    ctaTitleLines: ["有想法或问题，", "欢迎与我们交流。"],
    ctaBodyLines: ["从产品信息到合作需求，", "我们期待听见你的目标。"],
    contactBrand: (brand: string) => `联系 ${brand}`,
    viewPricing: "查看定价",
    viewAll: "查看全部",
    transparentPricing: "透明定价",
    fullComparison: "完整对比",
    customQuote: "定制报价",
    recommended: "推荐方案",
    latestReleases: "最新动态",
    runtimeStatus: "系统状态",
    readyToShip: "运行正常",
    billingYearly: "年",
    billingMonthly: "月",
    faqHeading: "常见问题",
    inquireNow: "立即咨询",
    backToChangelog: "返回更新日志",
    notFoundTitle: "页面未找到",
    notFoundText: "你访问的页面不存在或尚未发布。",
    backToHome: "返回首页",
    contactHeadingLines: ["从真实问题出发，", "一起寻找答案。"],
    inquiryUnavailable: "在线咨询暂未开放，请稍后再访问。",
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
    bookDemo: "Book a Demo",
    themeToggleAria: "Toggle dark / light mode",
    footerProductHeading: "Product",
    footerResourcesHeading: "Resources",
    footerFeatures: "Features",
    footerPricing: "Pricing",
    footerChangelog: "Changelog",
    footerDocs: "Docs",
    footerStatus: "Status",
    footerContactHeading: "Contact",
    footerTagline: "Built for developers.",
    footerRights: "All rights reserved.",
    trustedBy: "Trusted by teams worldwide",
    testimonialAria: "Customer testimonial",
    viewDocs: "Read the Docs",
    statusOperational: "All systems operational",
    ctaTitleLines: ["Ready to get started?", "Let's talk about your goals."],
    ctaBodyLines: ["From product walkthroughs to enterprise plans,", "we look forward to hearing from you."],
    contactBrand: (brand: string) => `Contact ${brand}`,
    viewPricing: "View Pricing",
    viewAll: "View All",
    transparentPricing: "Simple Pricing",
    fullComparison: "Full Comparison",
    customQuote: "Custom Pricing",
    recommended: "Recommended",
    latestReleases: "Latest Releases",
    runtimeStatus: "System Status",
    readyToShip: "Operational",
    billingYearly: "yr",
    billingMonthly: "mo",
    faqHeading: "Frequently Asked Questions",
    inquireNow: "Get Started",
    backToChangelog: "Back to Changelog",
    notFoundTitle: "Page Not Found",
    notFoundText: "The page you are looking for does not exist or has not been published yet.",
    backToHome: "Back to Home",
    contactHeadingLines: ["Start from real challenges,", "find clear answers together."],
    inquiryUnavailable: "Online inquiries are currently unavailable. Please check back later.",
    paginationSummary: (first: number, last: number, total: number) => `Showing ${first}–${last} of ${total}`,
    prevPage: "Previous",
    nextPage: "Next",
    pageNumberAria: (page: number) => `Page ${page}`,
    formTitle: "Book a Demo or Inquire",
    formIntro: "Fill out the form below so we can tailor a walkthrough for your team.",
    formName: "Name",
    formCompany: "Company",
    formEmail: "Work Email",
    formPhone: "Phone",
    formProduct: "Plan or Feature of Interest",
    formMessage: "Project Details",
    formMessagePlaceholder: "Briefly describe your goals or current workflow.",
    formHoneypot: "Do not fill this field",
    formSubmit: "Submit Request",
    formSubmitting: "Submitting…",
    formSuccess: (brand: string) => `Thank you for contacting ${brand}. We have received your request and will follow up shortly.`,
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
