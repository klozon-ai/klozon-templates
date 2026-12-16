# Klozon Agency & Advisory Services Astro Template

面向咨询、律所、代理商与专业服务机构的官方 Astro 服务端渲染模板。页面、品牌与导航由 Klozon 内容协议驱动，支持多语言（`src/lib/i18n.ts`）、咨询留资表单与 SEO（`sitemap.xml`、`llms.txt`）。

## 路由与内容映射

| 路由 | 源码文件 | 渲染逻辑与依赖 Schema |
| --- | --- | --- |
| `/` | `src/pages/index.astro` | 首页：Hero（`site_config`）、服务列表（`service` 前 6 条）、案例（`case_study` 前 4 条）、客户评价（`testimonial` 前 3 条）与底部咨询 CTA |
| `/services` | `src/pages/services/index.astro` | 服务列表页，读取 `service`（`@card`） |
| `/services/[slug]` | `src/pages/services/[slug].astro` | 服务详情页，读取 `service`（`@detail`） |
| `/cases` | `src/pages/cases/index.astro` | 案例列表页，读取 `case_study`（`@card`） |
| `/cases/[slug]` | `src/pages/cases/[slug].astro` | 案例详情页，读取 `case_study`（`@detail`） |
| `/team` | `src/pages/team.astro` | 团队目录页，读取 `team_member`（`@detail`） |
| `/[slug]` | `src/pages/[slug].astro` | 通用动态页，读取 `page`；`page.template === "contact"` 渲染咨询表单，`legal` 与默认模板渲染正文布局 |
| `/api/inquiry` | `src/pages/api/inquiry.ts` | 咨询表单提交接口，转发至 Klozon `lead`（受 `site_config.capabilities.leadForm` 控制） |
| `/sitemap.xml` | `src/pages/sitemap.xml.ts` | 站点地图输出 |
| `/llms.txt` | `src/pages/llms.txt.ts` | 面向 AI/LLM 爬虫的站点摘要 |

## 目录结构

- `src/layouts/BaseLayout.astro`：全局页面骨架、Header/Footer 导航与 SEO meta
- `src/components/`：`Brand.astro`、`LeadForm.astro`、`ContactCta.astro`、`LanguageSwitcher.astro`、`LocaleBanner.astro`、`Pagination.astro`
- `src/lib/`：`klozon.ts`（SDK 客户端与站点配置读取）、`i18n.ts`（多语言路径与文案）、`pagination.ts`
- `src/styles/`：`tokens.css`（主题变量）与 `global.css`（全局样式）
- `src/middleware.ts`：请求上下文与语言解析中间件
- `src/klozon-types.ts`：**自动生成文件**（由 `klz schema export --ts` 生成，勿手工修改）

## 开发与校验

```bash
KLOZON_SITE=default pnpm dev
```

常用环境变量：`KLOZON_BASE_URL`（默认 `http://127.0.0.1:8080`）、`KLOZON_SITE`（默认 `default`）、`KLOZON_MEDIA_BASE_URL`、`PUBLIC_SITE_URL`。

模板字段契约以 `template.manifest.json` 为准，修改模板后可运行 `klz template check --manifest ../template.manifest.json --format json` 校验。
