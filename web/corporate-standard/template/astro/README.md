# Klozon Corporate Standard Astro Template

面向企业官网与品牌展示的官方 Astro 服务端渲染模板。页面、品牌与导航由 Klozon 内容协议驱动，支持多语言（`src/lib/i18n.ts`）、产品/新闻分页、询盘表单与 SEO（JSON-LD、`sitemap.xml`、`llms.txt`）。

## 路由与内容映射

| 路由 | 源码文件 | 渲染逻辑与依赖 Schema |
| --- | --- | --- |
| `/` | `src/pages/index.astro` | 首页：读取 `page/home` 的 `sections`（支持 `hero`、`capabilities`、`story` 三类区块），并展示 `product`、`news` 前 3 条与底部咨询 CTA |
| `/products` | `src/pages/products/[...page].astro` | 产品列表页，读取 `product`（含分页） |
| `/products/[slug].html` | `src/pages/products/[slug].html.astro` | 产品详情页，读取 `product` |
| `/news` | `src/pages/news/[...page].astro` | 新闻/动态列表页，读取 `news`（含分页） |
| `/news/[slug].html` | `src/pages/news/[slug].html.astro` | 新闻/动态详情页，读取 `news` |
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

以下命令适用于 klz new 创建的完整站点。请在包含 klozon.yaml 的根目录执行以下命令。klz dev 会注入站点、语言和 API 地址。请使用它输出的本地预览地址，检查完成后停止开发服务。仅前端项目请按 .env.example 连接已授权的 API，使用 klz dev 和 klz build。模型校验在后端工作区完成。

```sh
klz doctor --intent build --format json
klz dev
```

修改模板后，在同一目录校验清单并执行构建检查。

```sh
klz template check --manifest template/template.manifest.json --format json
klz check --profile release --format json
```

清单应声明实际读取的类型、字段、关联目标和本地化字段。前端、SSR 与打包脚本只通过 Klozon SDK 或 klz serve 访问数据。验证 sitemap.xml 和 llms.txt 能跨页读取完整目录，详情缺失和越界页返回 404，API 故障返回不可缓存的 5xx。检查通过不会发布站点。
