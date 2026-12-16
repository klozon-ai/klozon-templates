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
        slug: "api-first",
        title: "API-First 内容引擎",
        summary: "以类型安全的 API 管理内容模型、发布流水线与版本历史，分钟级接入现有技术栈。",
        category: "PLATFORM",
        highlight: true,
      },
      {
        slug: "realtime-telemetry",
        title: "实时遥测与追踪",
        summary: "毫秒级追踪每次调用的耗时、Token 消耗与异常链路。",
        category: "TELEMETRY",
      },
      {
        slug: "rbac-audit",
        title: "细粒度权限与审计",
        summary: "内置 RBAC 角色体系与不可篡改的操作审计日志。",
        category: "SECURITY",
      },
      {
        slug: "agent-workflows",
        title: "AI 代理工作流",
        summary: "通过 Agent 编排与 Webhook 事件流，让内容生产与审核自动运转。",
        category: "AI",
        highlight: true,
      },
      {
        slug: "bilingual-publishing",
        title: "中英双语发布",
        summary: "开箱即用的中英文路由与字段级内容覆写，一次创作、全球交付。",
        category: "GLOBAL",
      },
      {
        slug: "edge-delivery",
        title: "边缘加速交付",
        summary: "无状态边缘节点全球分发，从原型到高并发生产环境平滑演进。",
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
        summary: "适合个人开发者验证想法与原型。",
        features: ["核心 API 调用额度", "最多 3 名团队成员", "社区支持"],
        ctaHref: "/contact",
      },
      {
        slug: "pro",
        title: "Pro",
        price: 49,
        currency: "USD",
        billingCycle: "monthly",
        highlighted: true,
        summary: "为成长中的产品团队提供完整自动化与观测能力。",
        features: ["更高并发与配额", "无限 Agent 工作流", "实时遥测面板", "优先技术支持"],
        ctaHref: "/contact",
      },
      {
        slug: "enterprise",
        title: "Enterprise",
        billingCycle: "custom",
        summary: "为大型组织提供私有化部署、SLA 与专属支持。",
        features: ["SSO / SAML 单点登录", "独立部署与完整审计", "99.99% SLA 保障"],
        ctaHref: "/contact",
      },
    ],
    changelogs: [
      {
        slug: "v2-4-agent-engine",
        title: "Agent 编排引擎升级，端到端延迟降低 38%",
        summary: "重构任务调度管线，新增结构化状态追踪与实时事件流。",
        versionTag: "v2.4.0",
        releaseType: "feature",
      },
      {
        slug: "v2-3-audit-stream",
        title: "审计事件流与 Webhook 自动重试",
        summary: "支持导出全量操作审计日志，下游超时时自动指数退避重试。",
        versionTag: "v2.3.2",
        releaseType: "improvement",
      },
      {
        slug: "v2-3-i18n-kit",
        title: "中英文内容同步与本地化工具集",
        summary: "内置双语字段覆写与路由自动协商，一次创作即可面向全球交付。",
        versionTag: "v2.3.0",
        releaseType: "feature",
      },
    ],
    faqs: [
      {
        slug: "quick-start",
        title: "接入 Klozon 需要多久？",
        answer: "通过预设内容模型与标准化 API，大多数团队可在当天完成配置并发布上线。",
      },
      {
        slug: "data-privacy",
        title: "数据与访问权限如何保障安全？",
        answer: "所有请求均经过传输加密与 RBAC 权限校验，企业版支持独立部署与完整审计追踪。",
      },
      {
        slug: "plan-upgrade",
        title: "之后可以随时升级或定制方案吗？",
        answer: "支持按需平滑升级，也可以随时联系我们的团队定制专属配额与部署方式。",
      },
    ],
  },
  en: {
    features: [
      {
        slug: "api-first",
        title: "API-First Content Engine",
        summary: "Model content, publishing pipelines, and version history through a type-safe API that plugs into your stack in minutes.",
        category: "PLATFORM",
        highlight: true,
      },
      {
        slug: "realtime-telemetry",
        title: "Real-Time Telemetry",
        summary: "Track request latency, token usage, and trace diagnostics at millisecond precision.",
        category: "TELEMETRY",
      },
      {
        slug: "rbac-audit",
        title: "Fine-Grained RBAC & Audit",
        summary: "Role-based access control with immutable audit logs out of the box.",
        category: "SECURITY",
      },
      {
        slug: "agent-workflows",
        title: "AI Agent Workflows",
        summary: "Orchestrate agents and webhook event streams so content production and review run themselves.",
        category: "AI",
        highlight: true,
      },
      {
        slug: "bilingual-publishing",
        title: "Bilingual Publishing",
        summary: "Chinese and English routing with field-level overrides — write once, deliver globally.",
        category: "GLOBAL",
      },
      {
        slug: "edge-delivery",
        title: "Edge-Accelerated Delivery",
        summary: "Stateless edge distribution that scales smoothly from prototype to high-traffic production.",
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
        summary: "For growing product teams that need full automation and telemetry.",
        features: ["Higher throughput & quotas", "Unlimited agent workflows", "Live telemetry dashboard", "Priority support"],
        ctaHref: "/contact",
      },
      {
        slug: "enterprise",
        title: "Enterprise",
        billingCycle: "custom",
        summary: "Private deployment, custom SLAs, and dedicated support.",
        features: ["SSO / SAML authentication", "Isolated deployment & full audit", "99.99% uptime SLA"],
        ctaHref: "/contact",
      },
    ],
    changelogs: [
      {
        slug: "v2-4-agent-engine",
        title: "Agent Engine Upgrade, 38% Lower Latency",
        summary: "Rebuilt the task scheduling pipeline with structured trace states and live event streams.",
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
        title: "Chinese / English Content Sync Toolkit",
        summary: "First-class bilingual field overrides and automatic locale negotiation.",
        versionTag: "v2.3.0",
        releaseType: "feature",
      },
    ],
    faqs: [
      {
        slug: "quick-start",
        title: "How fast can we integrate Klozon?",
        answer: "With preset content models and typed SDKs, most teams configure and ship within a day.",
      },
      {
        slug: "data-privacy",
        title: "How is data and access secured?",
        answer: "All traffic is encrypted in transit with strict RBAC and full audit trails; Enterprise adds isolated deployment.",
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
