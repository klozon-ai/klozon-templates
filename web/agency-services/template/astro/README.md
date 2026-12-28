# Klozon Agency & Advisory Services Astro Template

面向咨询、律所、代理商与专业服务机构的官方 Astro 服务端渲染模板。页面、品牌与导航由 Klozon 内容协议驱动，支持多语言（`src/lib/i18n.ts`）、咨询留资表单与 SEO（`sitemap.xml`、`llms.txt`）。

## 路由与内容映射

| 路由 | 源码文件 | 渲染逻辑与依赖 Schema |
| --- | --- | --- |
| `/` | `src/pages/index.astro` | 首页：Hero（`site_config`）、服务列表（`service` 前 6 条）、案例（`case_study` 前 4 条）、客户评价（`testimonial` 前 3 条）与底部咨询 CTA |
| `/services` | `src/pages/services/index.astro` | 服务列表页，读取 `service`（`@card`） |
| `/services/[slug].html` | `src/pages/services/[slug].html.astro` | 服务详情页，读取 `service`（`@detail`） |
| `/cases` | `src/pages/cases/index.astro` | 案例列表页，读取 `case_study`（`@card`） |
| `/cases/[slug].html` | `src/pages/cases/[slug].html.astro` | 案例详情页，读取 `case_study`（`@detail`） |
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
