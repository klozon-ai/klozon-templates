import type { ChangelogEntry, FaqItem, Feature, PricingPlan } from "../klozon-types";
import type { Locale } from "./i18n";

export interface ShowcaseDefaults {
  features: Feature[];
  plans: PricingPlan[];
  changelogs: ChangelogEntry[];
  faqs: FaqItem[];
}

const DEFAULTS: Record<Locale, ShowcaseDefaults> = {
  "zh-CN": {
    features: [
      {
        slug: "unified-workspace",
        title: "一体化智能工作台",
        summary: "将模型编排、知识库检索与业务工作流统一在一个低延迟控制台中管理。",
        category: "PLATFORM",
        highlight: true,
      },
      {
        slug: "realtime-observability",
        title: "实时可观测性",
        summary: "毫秒级追踪每次调用耗时、Token 消耗与异常链路。",
        category: "TELEMETRY",
      },
      {
        slug: "enterprise-security",
        title: "企业级权限与审计",
        summary: "细粒度 RBAC 权限控制与完整操作审计日志。",
        category: "SECURITY",
      },
      {
        slug: "api-first-sdk",
        title: "API-First 与自动化集成",
        summary: "提供类型安全的 SDK 与 Webhook 事件流，分钟级接入现有研发管线。",
        category: "DEVELOPER",
        highlight: true,
      },
      {
        slug: "native-i18n",
        title: "原生多语言支持",
        summary: "开箱即用的双语路由与内容覆写机制，轻松面向全球团队发布。",
        category: "GLOBAL",
      },
      {
        slug: "instant-deployment",
        title: "弹性扩展与秒级发布",
        summary: "无状态边缘节点部署，从原型验证到高并发生产环境平滑演进。",
        category: "INFRA",
      },
    ],
    plans: [
      {
        slug: "starter",
        title: "Starter",
        price: 0,
        currency: "USD",
        billingCycle: "monthly",
        summary: "适合个人开发者与早期产品原型验证。",
        features: ["基础 API 调用额度", "最多 3 名团队成员", "标准社区支持"],
        ctaHref: "/contact",
      },
      {
        slug: "pro",
        title: "Pro",
        price: 49,
        currency: "USD",
        billingCycle: "monthly",
        highlighted: true,
        summary: "面向成长型 SaaS 团队，包含完整自动化与观测能力。",
        features: ["更高并发与配额", "无限工作流与 Webhook", "实时可观测性面板", "优先技术支持"],
        ctaHref: "/contact",
      },
      {
        slug: "enterprise",
        title: "Enterprise",
        billingCycle: "custom",
        summary: "为大型组织提供私有化部署、SLA 与专属架构支持。",
        features: ["SSO / SAML 单点登录", "专属私有部署与审计", "99.99% SLA 保障"],
        ctaHref: "/contact",
      },
    ],
    changelogs: [
      {
        slug: "v2-4-bento-engine",
        title: "工作流编排引擎升级与延迟优化",
        summary: "重构任务调度管线，端到端响应延迟降低 38%，并新增结构化状态追踪。",
        versionTag: "v2.4.0",
        releaseType: "feature",
      },
      {
        slug: "v2-3-audit-stream",
        title: "实时审计事件流与 Webhook 重试",
        summary: "支持导出全量操作审计日志，并在下游超时时自动执行指数退避重试。",
        versionTag: "v2.3.2",
        releaseType: "improvement",
      },
      {
        slug: "v2-3-i18n-kit",
        title: "多语言内容同步与本地化工具集",
        summary: "内置中英文内容字段覆写与路由自动协商，开箱即可面向全球交付。",
        versionTag: "v2.3.0",
        releaseType: "feature",
      },
    ],
    faqs: [
      {
        slug: "quick-start",
        title: "需要多久可以完成产品接入与上线？",
        answer: "通过预设模板与标准化 API，大多数团队可在当天完成核心配置并发布上线。",
      },
      {
        slug: "data-privacy",
        title: "业务数据与用户留资信息如何保障安全？",
        answer: "所有请求均经过传输加密与权限校验，企业版支持独立存储与完整审计追踪。",
      },
      {
        slug: "plan-upgrade",
        title: "后续可以随时升级或定制方案吗？",
        answer: "支持按需平滑升级套餐，也可随时联系我们的解决方案团队定制专属配额。",
      },
    ],
  },
  en: {
    features: [
      {
        slug: "unified-workspace",
        title: "Unified AI & Product Workspace",
        summary: "Orchestrate models, knowledge retrieval, and business workflows in one low-latency console.",
        category: "PLATFORM",
        highlight: true,
      },
      {
        slug: "realtime-observability",
        title: "Real-Time Observability",
        summary: "Track request latency, token usage, and trace diagnostics at millisecond precision.",
        category: "TELEMETRY",
      },
      {
        slug: "enterprise-security",
        title: "Enterprise RBAC & Audit",
        summary: "Fine-grained role permissions with immutable audit logs out of the box.",
        category: "SECURITY",
      },
      {
        slug: "api-first-sdk",
        title: "API-First & Event Webhooks",
        summary: "Type-safe SDKs and reliable webhook pipelines that plug into your stack in minutes.",
        category: "DEVELOPER",
        highlight: true,
      },
      {
        slug: "native-i18n",
        title: "Built-in Localization",
        summary: "Automatic locale routing and field-level overrides ready for global launches.",
        category: "GLOBAL",
      },
      {
        slug: "instant-deployment",
        title: "Elastic Edge Scaling",
        summary: "Stateless deployment architecture that scales smoothly from prototype to production.",
        category: "INFRA",
      },
    ],
    plans: [
      {
        slug: "starter",
        title: "Starter",
        price: 0,
        currency: "USD",
        billingCycle: "monthly",
        summary: "Ideal for solo builders and early product validation.",
        features: ["Core API quota", "Up to 3 team seats", "Community support"],
        ctaHref: "/contact",
      },
      {
        slug: "pro",
        title: "Pro",
        price: 49,
        currency: "USD",
        billingCycle: "monthly",
        highlighted: true,
        summary: "Built for growing SaaS teams needing full automation and telemetry.",
        features: ["Higher throughput & quotas", "Unlimited workflows & webhooks", "Live observability dashboard", "Priority support"],
        ctaHref: "/contact",
      },
      {
        slug: "enterprise",
        title: "Enterprise",
        billingCycle: "custom",
        summary: "Dedicated deployment, custom SLAs, and architecture support.",
        features: ["SSO / SAML authentication", "Dedicated isolated runtime", "99.99% uptime SLA"],
        ctaHref: "/contact",
      },
    ],
    changelogs: [
      {
        slug: "v2-4-bento-engine",
        title: "Workflow Engine Upgrade & Latency Reduction",
        summary: "Rebuilt task scheduling pipeline cutting end-to-end latency by 38% with live trace states.",
        versionTag: "v2.4.0",
        releaseType: "feature",
      },
      {
        slug: "v2-3-audit-stream",
        title: "Live Audit Stream & Webhook Retries",
        summary: "Stream structured audit events with automatic exponential backoff on timeouts.",
        versionTag: "v2.3.2",
        releaseType: "improvement",
      },
      {
        slug: "v2-3-i18n-kit",
        title: "Multi-Locale Content Sync Toolkit",
        summary: "First-class bilingual overrides and automatic locale negotiation for global teams.",
        versionTag: "v2.3.0",
        releaseType: "feature",
      },
    ],
    faqs: [
      {
        slug: "quick-start",
        title: "How fast can we integrate and launch?",
        answer: "With preset schemas and typed SDKs, most teams configure and ship their launch site within a day.",
      },
      {
        slug: "data-privacy",
        title: "How are workspace data and leads secured?",
        answer: "All traffic is encrypted in transit with strict role-based access control and full audit trails.",
      },
      {
        slug: "plan-upgrade",
        title: "Can we upgrade or customize our plan later?",
        answer: "Yes, you can upgrade seamlessly anytime or work with our team on custom enterprise quotas.",
      },
    ],
  },
};

export function getShowcaseDefaults(locale: Locale): ShowcaseDefaults {
  return DEFAULTS[locale] ?? DEFAULTS["zh-CN"];
}
