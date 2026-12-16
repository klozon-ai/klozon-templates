# Klozon Docs & Blog Astro Template

面向技术文档、知识库与博客的官方 Astro 服务端渲染模板。页面、品牌与导航由 Klozon 内容协议驱动，支持多语言（`src/lib/i18n.ts`）、文档与文章阅读、联系表单与 SEO（`sitemap.xml`、`llms.txt`）。

## 路由与内容映射

| 路由 | 源码文件 | 渲染逻辑与依赖 Schema |
| --- | --- | --- |
| `/` | `src/pages/index.astro` | 首页：Hero（`site_config`）、快速开始文档（`doc_page` 前 6 条）与最新文章（`article` 前 6 条） |
| `/docs` | `src/pages/docs/index.astro` | 文档目录页，读取 `doc_page`（`@card`） |
| `/docs/[slug]` | `src/pages/docs/[slug].astro` | 文档详情页，读取 `doc_page`（`@detail`） |
| `/blog` | `src/pages/blog/index.astro` | 博客列表页，读取 `article`（`@card`） |
| `/blog/[slug]` | `src/pages/blog/[slug].astro` | 博客详情页，读取 `article`（`@detail`） |
| `/[slug]` | `src/pages/[slug].astro` | 通用动态页，读取 `page`；`page.template === "contact"` 渲染联系表单，`legal` 与默认模板渲染正文布局 |
| `/api/inquiry` | `src/pages/api/inquiry.ts` | 联系表单提交接口，转发至 Klozon `lead`（受 `site_config.capabilities.leadForm` 控制） |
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
