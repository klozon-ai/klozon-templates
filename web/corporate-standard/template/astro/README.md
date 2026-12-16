# Klozon Corporate Standard Astro Template

面向企业官网与品牌展示的官方 Astro 服务端渲染模板。页面、品牌与导航由 Klozon 内容协议驱动，支持多语言（`src/lib/i18n.ts`）、产品/新闻分页、询盘表单与 SEO（JSON-LD、`sitemap.xml`、`llms.txt`）。

## 路由与内容映射

| 路由 | 源码文件 | 渲染逻辑与依赖 Schema |
| --- | --- | --- |
| `/` | `src/pages/index.astro` | 首页：读取 `page/home` 的 `sections`（支持 `hero`、`capabilities`、`story` 三类区块），并展示 `product`、`news` 前 3 条与底部咨询 CTA |
| `/products` | `src/pages/products/index.astro` | 产品列表页，读取 `product`（含分页） |
| `/products/[slug]` | `src/pages/products/[slug].astro` | 产品详情页，读取 `product` |
| `/news` | `src/pages/news/index.astro` | 新闻/动态列表页，读取 `news`（含分页） |
| `/news/[slug]` | `src/pages/news/[slug].astro` | 新闻/动态详情页，读取 `news` |
| `/[slug]` | `src/pages/[slug].astro` | 通用动态页，读取 `page`；`page.template === "contact"` 渲染询盘表单，`legal` 与默认模板渲染正文布局 |
| `/api/inquiry` | `src/pages/api/inquiry.ts` | 询盘表单提交接口，转发至 Klozon `lead`（支持无 JS 提交与蜜罐字段，受 `site_config.capabilities` 控制） |
| `/sitemap.xml` | `src/pages/sitemap.xml.ts` | 站点地图输出 |
| `/llms.txt` | `src/pages/llms.txt.ts` | 面向 AI/LLM 爬虫的站点摘要 |

## 目录结构

- `src/layouts/BaseLayout.astro`：全局页面骨架、Header/Footer 导航与 SEO meta
- `src/components/`：`Brand.astro`、`ProductCard.astro`、`LeadForm.astro`、`ContactCta.astro`、`LanguageSwitcher.astro`、`LocaleBanner.astro`、`Pagination.astro`
- `src/lib/`：`klozon.ts`（SDK 客户端、`PageSection` 与站点配置读取）、`i18n.ts`（多语言路径与文案）、`pagination.ts`
- `src/styles/`：`tokens.css`（主题变量）与 `global.css`（全局样式）
- `src/middleware.ts`：请求上下文与语言解析中间件
- `src/klozon-types.ts`：**自动生成文件**（由 `klz schema export --ts` 生成，勿手工修改）

## 开发与校验

```bash
KLOZON_SITE=default pnpm dev
```

常用环境变量：`KLOZON_BASE_URL`（默认 `http://127.0.0.1:8080`）、`KLOZON_SITE`（默认 `default`）、`KLOZON_MEDIA_BASE_URL`、`PUBLIC_SITE_URL`。

模板字段契约以 `template.manifest.json` 为准，修改模板后可运行 `klz template check --manifest ../template.manifest.json --format json` 校验。
