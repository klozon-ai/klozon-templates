# Knowledge Commerce Astro Frontend

Astro 5 + Tailwind v4 frontend for Klozon's `knowledge-commerce` starter.

详情路由使用 `/articles/[slug].html`、`/courses/[slug].html`。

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
