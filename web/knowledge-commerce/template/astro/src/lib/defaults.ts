import type { Article, Course, FaqItem, Instructor, MembershipPlan, Testimonial } from "../klozon-types";
import type { Locale } from "./i18n";

const DEFAULT_COURSES: Record<Locale, Course[]> = {
  "zh-CN": [
    {
      slug: "ai-agent-engineering",
      title: "AI Agent 工程化实战：从原理到生产级部署",
      summary: "拆解 Tool Calling、Memory 编排、上下文压缩与评测体系，带你构建稳定可控的 AI 应用。",
      category: "AI 实战",
      instructor: "林致远",
      level: "intermediate",
      duration: "14 小时",
      lessonCount: 28,
      price: 399,
      originalPrice: 599,
      currency: "CNY",
      featured: true,
      freePreview: true,
      chapters: [
        { title: "01. 为什么 Demo 容易、生产级 Agent 难做", duration: "24 分钟", free: true },
        { title: "02. 工具调用协议与结构化输出可靠性设计", duration: "36 分钟", free: true },
        { title: "03. 多轮对话记忆与 Context Budget 管理", duration: "42 分钟", free: false },
        { title: "04. 自动化 Eval 评测流水线与灰度上线", duration: "48 分钟", free: false },
      ],
      body: "本课程围绕真实生产环境中的 AI Agent 架构展开，涵盖状态机编排、错误恢复、延迟优化与成本控制。\n\n随课附带完整 TypeScript 与 Go 参考实现，以及 4 个可直接复用的 Eval 测试集。",
    },
    {
      slug: "system-design-playbook",
      title: "高并发系统架构课：从 0 到百万 QPS 演进",
      summary: "深入缓存一致性、分布式锁、消息削峰与全链路可观测性，掌握复杂业务系统的取舍之道。",
      category: "架构工程",
      instructor: "陈墨",
      level: "advanced",
      duration: "18 小时",
      lessonCount: 32,
      price: 499,
      originalPrice: 699,
      currency: "CNY",
      featured: true,
      freePreview: true,
      chapters: [
        { title: "01. 容量评估与核心链路瓶颈定位", duration: "28 分钟", free: true },
        { title: "02. 多级缓存架构与热点 Key 防护", duration: "40 分钟", free: false },
        { title: "03. 订单与库存系统的最终一致性实践", duration: "45 分钟", free: false },
      ],
      body: "不讲空洞八股文，全部基于真实电商、IM 与内容分发场景进行架构复盘与压测数据对比。",
    },
    {
      slug: "indie-product-monetization",
      title: "独立产品与知识商业化：冷启动到稳定盈利",
      summary: "从选题验证、定价策略、内容矩阵到自动化交付，打造属于个人构建者的可持续收入引擎。",
      category: "商业变现",
      instructor: "苏晚晴",
      level: "beginner",
      duration: "9 小时",
      lessonCount: 18,
      price: 299,
      originalPrice: 399,
      currency: "CNY",
      featured: true,
      freePreview: true,
      chapters: [
        { title: "01. 如何找到愿意付费的细分痛点", duration: "22 分钟", free: true },
        { title: "02. 阶梯定价与年卡会员转化设计", duration: "35 分钟", free: false },
        { title: "03. SEO + 免费试读长文漏斗搭建", duration: "30 分钟", free: false },
      ],
      body: "面向独立开发者与内容创作者的系统化商业指南，提供可直接套用的落地页模板与定价测算表。",
    },
  ],
  en: [
    {
      slug: "ai-agent-engineering",
      title: "Production AI Agent Engineering",
      summary: "Master tool calling, memory orchestration, context compaction, and automated eval pipelines.",
      category: "AI Engineering",
      instructor: "Zhiyuan Lin",
      level: "intermediate",
      duration: "14 hrs",
      lessonCount: 28,
      price: 79,
      originalPrice: 119,
      currency: "USD",
      featured: true,
      freePreview: true,
      chapters: [
        { title: "01. Why Production Agents Fail (and How to Fix Them)", duration: "24 min", free: true },
        { title: "02. Reliable Tool Calling & Structured Outputs", duration: "36 min", free: true },
        { title: "03. Memory & Context Budget Architecture", duration: "42 min", free: false },
      ],
      body: "A hands-on engineering course covering deterministic agent workflows, retries, latency optimization, and cost control.",
    },
    {
      slug: "system-design-playbook",
      title: "High-Throughput System Design Playbook",
      summary: "Deep dive into caching consistency, distributed queues, backpressure, and full-stack observability.",
      category: "Architecture",
      instructor: "Mo Chen",
      level: "advanced",
      duration: "18 hrs",
      lessonCount: 32,
      price: 99,
      originalPrice: 139,
      currency: "USD",
      featured: true,
      freePreview: true,
      chapters: [
        { title: "01. Capacity Planning & Bottleneck Profiling", duration: "28 min", free: true },
        { title: "02. Multi-Layer Caching & Hot-Key Protection", duration: "40 min", free: false },
      ],
      body: "Grounded in real production postmortems, load-test benchmarks, and architectural trade-offs.",
    },
    {
      slug: "indie-product-monetization",
      title: "Indie Product & Knowledge Monetization",
      summary: "From problem validation and tiered pricing to content funnels that compound recurring revenue.",
      category: "Growth",
      instructor: "Wanqing Su",
      level: "beginner",
      duration: "9 hrs",
      lessonCount: 18,
      price: 59,
      originalPrice: 79,
      currency: "USD",
      featured: true,
      freePreview: true,
      chapters: [
        { title: "01. Finding High-Intent Niche Problems", duration: "22 min", free: true },
        { title: "02. Tiered Pricing & Annual Pass Conversion", duration: "35 min", free: false },
      ],
      body: "A complete playbook for solo builders and creators launching digital courses and memberships.",
    },
  ],
};

const DEFAULT_PLANS: Record<Locale, MembershipPlan[]> = {
  "zh-CN": [
    {
      slug: "single-track",
      title: "单课畅学",
      summary: "适合聚焦单一技能突破的个人学习者",
      price: 299,
      currency: "CNY",
      billingCycle: "lifetime",
      highlighted: false,
      ctaLabel: "选择单门课程",
      ctaHref: "/courses",
      features: ["永久观看所购课程全部视频与讲义", "配套 GitHub 实战源码与练习题", "该课程后续更新免费获取"],
    },
    {
      slug: "annual-pro",
      title: "年度全站会员",
      summary: "最受学员欢迎，解锁全站 24+ 门精品课程",
      price: 799,
      currency: "CNY",
      billingCycle: "yearly",
      badge: "最受欢迎",
      highlighted: true,
      ctaLabel: "立即开通年卡",
      ctaHref: "/contact",
      features: ["畅学全站所有已上线及年度新增课程", "专属学员交流群与每月 2 次直播答疑", "全套工程模板、架构图与 Prompt 库", "支持开具正规电子发票"],
    },
    {
      slug: "team-enterprise",
      title: "企业团队版",
      summary: "面向研发与产品团队的系统化内训方案",
      price: 0,
      currency: "CNY",
      billingCycle: "custom",
      highlighted: false,
      ctaLabel: "获取团队报价",
      ctaHref: "/contact",
      features: ["5 人起享企业团体阶梯折扣", "专属学习进度看板与月度复盘", "支持讲师定制工作坊与架构评审"],
    },
  ],
  en: [
    {
      slug: "single-track",
      title: "Single Course",
      summary: "Ideal for focused mastery of one specific track",
      price: 59,
      currency: "USD",
      billingCycle: "lifetime",
      highlighted: false,
      ctaLabel: "Browse Courses",
      ctaHref: "/courses",
      features: ["Lifetime access to course videos & notes", "Downloadable source code & exercises", "All future updates to the course"],
    },
    {
      slug: "annual-pro",
      title: "All-Access Annual",
      summary: "Best value — unlock all 24+ courses and live Q&A",
      price: 149,
      currency: "USD",
      billingCycle: "yearly",
      badge: "Most Popular",
      highlighted: true,
      ctaLabel: "Join Annual Pass",
      ctaHref: "/contact",
      features: ["Unlimited access to all current & upcoming courses", "Private builder community & bi-weekly Q&A", "Full starter templates & architecture kits", "Official receipts for company reimbursement"],
    },
    {
      slug: "team-enterprise",
      title: "Team License",
      summary: "Upskill your engineering and product organization",
      price: 0,
      currency: "USD",
      billingCycle: "custom",
      highlighted: false,
      ctaLabel: "Request Team Quote",
      ctaHref: "/contact",
      features: ["Volume pricing starting at 5 seats", "Team progress reporting", "Optional private architecture workshops"],
    },
  ],
};

const DEFAULT_INSTRUCTORS: Record<Locale, Instructor[]> = {
  "zh-CN": [
    { slug: "lin-zhiyuan", name: "林致远", title: "前头部云厂商 AI 架构师", bio: "10 年后端与大模型应用架构经验，主导过日均千万级调用的智能体平台。", credentials: ["10年+ 架构经验", "开源项目 8k+ Stars"] },
    { slug: "chen-mo", name: "陈墨", title: "资深分布式系统专家", bio: "曾负责高并发交易与消息中间件核心链路，擅长把复杂系统讲透。", credentials: ["百万 QPS 实战", "著有《分布式实战手记》"] },
    { slug: "su-wanqing", name: "苏晚晴", title: "独立产品主理人", bio: "多款效率工具与知识专栏作者，累计服务超过 1.2 万名付费用户。", credentials: ["独立产品盈利", "内容增长顾问"] },
  ],
  en: [
    { slug: "lin-zhiyuan", name: "Zhiyuan Lin", title: "Principal AI Architect", bio: "10+ years building distributed backends and high-throughput LLM agent platforms.", credentials: ["10+ yrs architecture", "8k+ GitHub Stars"] },
    { slug: "chen-mo", name: "Mo Chen", title: "Staff Systems Engineer", bio: "Led core payment and messaging infrastructure at scale, focused on pragmatic engineering.", credentials: ["1M+ QPS systems", "Technical Author"] },
    { slug: "su-wanqing", name: "Wanqing Su", title: "Indie Product Founder", bio: "Built multiple profitable micro-SaaS products and digital academies serving 12k+ learners.", credentials: ["Bootstrapped Founder", "Growth Advisor"] },
  ],
};

const DEFAULT_ARTICLES: Record<Locale, Article[]> = {
  "zh-CN": [
    {
      slug: "agent-eval-checklist",
      title: "上线 AI Agent 前必须检查的 7 个可靠性指标",
      summary: "为什么准确率不是唯一标准？一文讲清幻觉率、工具调用幂等性与首字延迟的基线设定。",
      category: "AI 实战",
      author: "林致远",
      readTime: "6 分钟",
      isFreePreview: true,
      body: "在真实生产环境中，用户对 Agent 的容忍度远低于传统软件中的偶发报错。\n\n建立可靠的评测集、对关键写入操作引入幂等键，并设置清晰的降级兜底路径，是 AI 应用走向成熟的必经之路。",
    },
    {
      slug: "pricing-psychology-for-creators",
      title: "知识付费定价指南：为什么 99 元比 19.9 元更好卖？",
      summary: "拆解高客单价专栏的价值锚点设计、试读漏斗与年卡权益组合逻辑。",
      category: "商业变现",
      author: "苏晚晴",
      readTime: "5 分钟",
      isFreePreview: true,
      body: "低价引流课往往带来极高的售后沟通成本与极低的完课率。\n\n当你把课程包装为可落地的解决方案、配套源码与答疑承诺时，合理的中高客单价反而能筛选出真正认可价值的高质量学员。",
    },
  ],
  en: [
    {
      slug: "agent-eval-checklist",
      title: "7 Reliability Metrics to Check Before Shipping an AI Agent",
      summary: "Why raw accuracy isn't enough: setting baselines for tool idempotency, latency, and fallback paths.",
      category: "AI Engineering",
      author: "Zhiyuan Lin",
      readTime: "6 min",
      isFreePreview: true,
      body: "In production, users expect predictable failure modes. Building deterministic eval suites and idempotent tool handlers is essential before scaling.",
    },
    {
      slug: "pricing-psychology-for-creators",
      title: "Course Pricing Playbook: Value Anchors Over Race-to-the-Bottom",
      summary: "How structured syllabi, free preview chapters, and annual passes lift conversion.",
      category: "Growth",
      author: "Wanqing Su",
      readTime: "5 min",
      isFreePreview: true,
      body: "Underpriced courses often suffer from low completion rates. Packaging actionable templates and code alongside clear outcomes builds lasting trust.",
    },
  ],
};

const DEFAULT_TESTIMONIALS: Record<Locale, Testimonial[]> = {
  "zh-CN": [
    { slug: "review-1", authorName: "张明轩", authorRole: "资深全栈工程师", courseTitle: "AI Agent 工程化实战", quote: "没有废话，第三章的上下文压缩方案直接帮我们把线上 Token 成本压低了 42%。", rating: 5, featured: true },
    { slug: "review-2", authorName: "李思琪", authorRole: "产品负责人", courseTitle: "年度全站会员", quote: "公司报销开了年卡，整个团队周五下午一起刷课复盘，比买零散的书高效太多。", rating: 5, featured: true },
    { slug: "review-3", authorName: "王昊", authorRole: "独立开发者", courseTitle: "独立产品与知识商业化", quote: "照着课程里的试读漏斗和定价结构改版官网后，首月会员转化率翻了两倍。", rating: 5, featured: true },
  ],
  en: [
    { slug: "review-1", authorName: "Alex Zhang", authorRole: "Senior Full-Stack Engineer", courseTitle: "Production AI Agent Engineering", quote: "Zero fluff. The context compaction patterns cut our production token spend by 42%.", rating: 5, featured: true },
    { slug: "review-2", authorName: "Sarah Lee", authorRole: "Head of Product", courseTitle: "All-Access Annual", quote: "Our team uses the annual pass for weekly engineering study groups. Worth every penny.", rating: 5, featured: true },
    { slug: "review-3", authorName: "Daniel Wang", authorRole: "Indie Hacker", courseTitle: "Indie Product & Knowledge Monetization", quote: "Rebuilt our landing page and pricing tiers using the playbook—conversion doubled in 30 days.", rating: 5, featured: true },
  ],
};

const DEFAULT_FAQS: Record<Locale, FaqItem[]> = {
  "zh-CN": [
    { slug: "faq-access", title: "购买课程或开通会员后，内容有效期是多久？", category: "学习权益", answer: "单门课程购买后支持永久观看及免费获取该课程的后续迭代更新；年度会员在有效期内可无限畅学全站所有课程。" },
    { slug: "faq-invoice", title: "支持企业报销和开具发票吗？", category: "支付发票", answer: "支持。无论个人单课购买、年度会员还是企业团队采购，均支持开具正规增值税电子普通发票，可直接在咨询页提交开票需求。" },
    { slug: "faq-preview", title: "购买前可以先试听或试读吗？", category: "课程试听", answer: "每门课程均开放前 1-2 节免费试看章节，同时“免费试读”专栏提供完整干货长文，建议先体验再决定。" },
    { slug: "faq-team", title: "团队 5 人以上采购有什么优惠？", category: "企业内训", answer: "5 人以上团队可享 8 折起阶梯团购价，并额外赠送团队学习进度看板与季度技术答疑。" },
  ],
  en: [
    { slug: "faq-access", title: "How long do I have access after purchasing?", category: "Access", answer: "Single courses include lifetime access and all future updates. Annual memberships grant unlimited access to the entire catalog for 12 months." },
    { slug: "faq-invoice", title: "Do you provide receipts for company reimbursement?", category: "Billing", answer: "Yes, every purchase and membership includes an itemized invoice suitable for L&D reimbursement." },
    { slug: "faq-preview", title: "Can I preview a course before buying?", category: "Preview", answer: "Every course includes 1–2 free preview chapters, and our Free Reads section is open to everyone." },
  ],
};

import type { PaginationMeta } from "@klozon-ai/core";

/** Pick non-empty CMS records or fall back to localized defaults. */
export function resolveCollection<T>(cmsItems: unknown[], defaults: Record<Locale, T[]>, locale: Locale): T[] {
  return cmsItems.length > 0 ? (cmsItems as T[]) : (defaults[locale] ?? defaults["zh-CN"]);
}

/** Paginate an in-memory collection into a PaginationMeta shape. */
export function paginateItems<T>(items: T[], page: number, pageSize: number): { items: T[]; pagination: PaginationMeta } {
  const total = items.length;
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(Math.max(1, page), pageCount);
  const start = (safePage - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    pagination: { page: safePage, pageSize, pageCount, total },
  };
}

export const DEFAULTS = {
  courses: DEFAULT_COURSES,
  plans: DEFAULT_PLANS,
  instructors: DEFAULT_INSTRUCTORS,
  articles: DEFAULT_ARTICLES,
  testimonials: DEFAULT_TESTIMONIALS,
  faqs: DEFAULT_FAQS,
};
