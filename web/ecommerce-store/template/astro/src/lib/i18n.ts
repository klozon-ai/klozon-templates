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
  "Shop": { "zh-CN": "全部商品", en: "Shop" },
  "全部商品": { "zh-CN": "全部商品", en: "Shop" },
  "Collections": { "zh-CN": "精选专题", en: "Collections" },
  "精选专题": { "zh-CN": "精选专题", en: "Collections" },
  "Cart": { "zh-CN": "购物车", en: "Cart" },
  "About": { "zh-CN": "关于我们", en: "About" },
  "关于我们": { "zh-CN": "关于我们", en: "About" },
  "Support": { "zh-CN": "客户支持", en: "Support" },
  "客户支持": { "zh-CN": "客户支持", en: "Support" },
  "Contact": { "zh-CN": "联系我们", en: "Contact" },
  "Shipping & Returns": { "zh-CN": "配送与退换", en: "Shipping & Returns" },
  "配送与退换": { "zh-CN": "配送与退换", en: "Shipping & Returns" },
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
    shopNow: "立即选购",
    browseCollections: "浏览专题",
    featuredCategories: "热门分类",
    featuredProducts: "精选商品",
    allProducts: "全部商品",
    collectionsHeading: "精选专题",
    viewAll: "查看全部",
    searchPlaceholder: "搜索商品名称或关键词…",
    searchButton: "搜索",
    allCategories: "全部分类",
    noProductsFound: "暂无符合条件的商品。",
    addToCart: "加入购物车",
    addedToCart: "已加入购物车",
    outOfStock: "暂时缺货",
    inStock: (n: number) => `现货 ${n} 件`,
    skuLabel: "商品编码",
    categoryLabel: "所属分类",
    variantLabel: "规格选择",
    quantityLabel: "数量",
    specsHeading: "规格参数",
    relatedProducts: "猜你喜欢",
    backToProducts: "返回商品列表",
    cartTitle: "购物车",
    cartEmpty: "你的购物车还是空的。",
    cartContinue: "去逛逛商品",
    cartSubtotal: "商品小计",
    cartItemsCount: (n: number) => `共 ${n} 件商品`,
    cartRemove: "移除",
    cartClear: "清空购物车",
    checkoutHeading: "填写收货与订单信息",
    checkoutIntro: "提交订单后，我们的客服与履约团队会尽快为你确认发货。",
    checkoutName: "收货人姓名",
    checkoutEmail: "联系邮箱",
    checkoutPhone: "联系电话",
    checkoutAddress: "收货地址",
    checkoutNotes: "订单备注（选填）",
    checkoutSubmit: "提交订单",
    checkoutSubmitting: "正在提交…",
    checkoutSuccess: "订单已提交成功！我们会尽快通过邮箱或电话与你确认发货详情。",
    checkoutError: "提交失败，请检查必填信息后重试。",
    footerShopHeading: "购物",
    footerSupportHeading: "服务与支持",
    faqHeading: "购物常见问题",
    ctaTitleLines: ["大宗采购或定制需求，", "欢迎随时联系我们。"],
    ctaBodyLines: ["支持企业团购、礼品定制与售后咨询，", "专属顾问为你提供一对一响应。"],
    contactBrand: (brand: string) => `联系 ${brand}`,
    notFoundTitle: "页面未找到",
    notFoundText: "你访问的页面不存在或尚未发布。",
    backToHome: "返回首页",
    contactHeadingLines: ["关于商品、物流或合作，", "我们随时为你解答。"],
    inquiryUnavailable: "在线咨询暂未开放，请稍后再访问。",
    paginationSummary: (first: number, last: number, total: number) => `显示 ${first}–${last}，共 ${total} 件`,
    prevPage: "上一页",
    nextPage: "下一页",
    pageNumberAria: (page: number) => `第 ${page} 页`,
    formTitle: "联系客服 / 采购咨询",
    formIntro: "填写以下信息，我们的客服团队会尽快与你取得联系。",
    formName: "姓名",
    formCompany: "公司/组织（选填）",
    formEmail: "邮箱",
    formPhone: "联系电话",
    formProduct: "咨询商品",
    formMessage: "咨询内容",
    formMessagePlaceholder: "请填写你的问题、订单号或采购数量需求。",
    formHoneypot: "请勿填写此字段",
    formSubmit: "发送消息",
    formSubmitting: "正在提交…",
    formSuccess: (brand: string) => `已收到你的消息，感谢联系 ${brand}。我们会尽快回复。`,
    formSuccessFallback: "提交成功",
    formIncomplete: "提交信息不完整，请核对必填项后重试。",
    formNetworkError: "暂时无法提交，请检查网络后重试。",
    formSubmitFailed: "提交失败",
    formPrivacyPrefix: "提交即表示你同意我们依据",
    formPrivacyLink: "隐私政策",
    formPrivacySuffix: "处理本次信息。",
    apiFeatureDisabled: "该功能暂未开启",
    apiMissingFields: "请填写所有必填项",
    apiSubmitFailed: "暂时无法提交，请稍后重试",
    bannerText: "Your browser language is English.",
    bannerAction: "Switch to English",
    bannerDismissAria: "Dismiss language suggestion",
    announcementText: "全场满 ¥299 免运费 · 现货 48 小时内直发 · 支持 30 天无忧退换",
    toastAdded: "已加入购物车",
    toastViewCart: "去结算",
    newsletterHeading: "订阅新品与限定优惠",
    newsletterDesc: "第一时间获取新系列发售与会员专属礼遇。",
    newsletterPlaceholder: "输入你的邮箱地址",
    newsletterSubmit: "订阅",
    newsletterThanks: "感谢订阅！我们会在新品上线时通知你。",
    trustProps: [
      { title: "满 ¥299 包邮", desc: "顺丰 / 京东直发" },
      { title: "30 天无忧退换", desc: "支持原包装退货" },
      { title: "官方 1 年质保", desc: "直营品控与售后" },
      { title: "专属客服响应", desc: "工作时间极速解答" },
    ],
    featuredSpotlightEyebrow: "本周主推 · 明星单品",
    viewDetails: "查看详情",
    variantCountLabel: (n: number) => `${n} 种规格可选`,
    saveLabel: (pct: number) => `省 ${pct}%`,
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
    shopNow: "Shop Now",
    browseCollections: "Explore Collections",
    featuredCategories: "Shop by Category",
    featuredProducts: "Featured Products",
    allProducts: "All Products",
    collectionsHeading: "Curated Collections",
    viewAll: "View All",
    searchPlaceholder: "Search products…",
    searchButton: "Search",
    allCategories: "All Categories",
    noProductsFound: "No products match your current filter.",
    addToCart: "Add to Cart",
    addedToCart: "Added to Cart",
    outOfStock: "Out of Stock",
    inStock: (n: number) => `${n} in stock`,
    skuLabel: "SKU",
    categoryLabel: "Category",
    variantLabel: "Option",
    quantityLabel: "Quantity",
    specsHeading: "Specifications",
    relatedProducts: "You May Also Like",
    backToProducts: "Back to Shop",
    cartTitle: "Shopping Cart",
    cartEmpty: "Your cart is currently empty.",
    cartContinue: "Continue Shopping",
    cartSubtotal: "Subtotal",
    cartItemsCount: (n: number) => `${n} item${n === 1 ? "" : "s"}`,
    cartRemove: "Remove",
    cartClear: "Clear Cart",
    checkoutHeading: "Shipping & Order Details",
    checkoutIntro: "Submit your order request and our fulfillment team will confirm dispatch details promptly.",
    checkoutName: "Full Name",
    checkoutEmail: "Email",
    checkoutPhone: "Phone",
    checkoutAddress: "Shipping Address",
    checkoutNotes: "Order Notes (Optional)",
    checkoutSubmit: "Place Order",
    checkoutSubmitting: "Submitting…",
    checkoutSuccess: "Order received! We will confirm shipping details via email or phone shortly.",
    checkoutError: "Unable to place order. Please verify required fields and try again.",
    footerShopHeading: "Shop",
    footerSupportHeading: "Support",
    faqHeading: "Frequently Asked Questions",
    ctaTitleLines: ["Wholesale or custom orders?", "Let's talk."],
    ctaBodyLines: ["From bulk gifting to product questions,", "our support team is ready to help."],
    contactBrand: (brand: string) => `Contact ${brand}`,
    notFoundTitle: "Page Not Found",
    notFoundText: "The page you are looking for does not exist or has not been published yet.",
    backToHome: "Back to Home",
    contactHeadingLines: ["Questions about orders or products?", "We are here to help."],
    inquiryUnavailable: "Online inquiries are currently unavailable. Please check back later.",
    paginationSummary: (first: number, last: number, total: number) => `Showing ${first}–${last} of ${total}`,
    prevPage: "Previous",
    nextPage: "Next",
    pageNumberAria: (page: number) => `Page ${page}`,
    formTitle: "Customer Support & Wholesale",
    formIntro: "Fill out the form below and our team will get back to you shortly.",
    formName: "Name",
    formCompany: "Company (Optional)",
    formEmail: "Email",
    formPhone: "Phone",
    formProduct: "Product of Interest",
    formMessage: "Message",
    formMessagePlaceholder: "Share your question, order number, or wholesale inquiry.",
    formHoneypot: "Do not fill this field",
    formSubmit: "Send Message",
    formSubmitting: "Submitting…",
    formSuccess: (brand: string) => `Thank you for contacting ${brand}. We have received your message and will reply shortly.`,
    formSuccessFallback: "Submitted successfully",
    formIncomplete: "Please complete all required fields and try again.",
    formNetworkError: "Unable to submit right now. Please check your connection and try again.",
    formSubmitFailed: "Submission failed",
    formPrivacyPrefix: "By submitting, you agree to our ",
    formPrivacyLink: "Privacy Policy",
    formPrivacySuffix: ".",
    apiFeatureDisabled: "This feature is disabled",
    apiMissingFields: "Please fill in all required fields",
    apiSubmitFailed: "Unable to submit right now, please try again later",
    bannerText: "检测到你的浏览器语言为中文。",
    bannerAction: "切换为中文",
    bannerDismissAria: "关闭语言提示",
    announcementText: "Free shipping on orders over ¥299 · Dispatches within 48h · 30-day returns",
    toastAdded: "Added to your cart",
    toastViewCart: "View Cart",
    newsletterHeading: "Stay in the loop",
    newsletterDesc: "Get early access to new drops and seasonal offers.",
    newsletterPlaceholder: "Enter your email",
    newsletterSubmit: "Subscribe",
    newsletterThanks: "Thanks for subscribing! Watch your inbox for new arrivals.",
    trustProps: [
      { title: "Free Shipping", desc: "Orders over ¥299" },
      { title: "30-Day Returns", desc: "Hassle-free exchanges" },
      { title: "1-Year Warranty", desc: "Direct brand coverage" },
      { title: "Dedicated Support", desc: "Fast human assistance" },
    ],
    featuredSpotlightEyebrow: "SPOTLIGHT PICK",
    viewDetails: "View Details",
    variantCountLabel: (n: number) => `${n} options`,
    saveLabel: (pct: number) => `Save ${pct}%`,
  },
} as const;

export type Messages = (typeof MESSAGES)[Locale];

export function getMessages(locale: Locale): Messages {
  return MESSAGES[locale] ?? MESSAGES["zh-CN"];
}

// A category include replaces the relation ID with the related record.
export function categoryLabel(value: unknown, locale: Locale): string {
  if (!value || typeof value !== "object") return "";
  const category = localizeRecord(value, locale);
  return "title" in category && typeof category.title === "string" ? category.title : "";
}
