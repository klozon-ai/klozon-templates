# @klozon-ai/starter-ecommerce-store

Official self-contained E-Commerce Storefront starter package for Klozon.

The default site omits project collaboration contracts. With the packaged template,
use `klz new demo --template ecommerce-store --industry ecommerce-team` to include
`task`, `feedback`, `goal`, the reader-level `task_board` and the auditor-level
`audit_trail`. This grants no additional permissions.

Includes:
- Astro 5 + Tailwind CSS v4 storefront (`astro/`) with product catalog, category filtering, product detail gallery, shopping cart, and order/inquiry submission
- E-Commerce industry contract (`industries/ecommerce/`) with schemas for products, categories, collections, order inquiries, FAQs, leads, and operational records
- Theme style presets (`styles/`)

## 微信扫码结账

默认使用独立的私有收件契约 order_inquiry 接受意向，未创建交易订单。实际收款需单独构建并部署 klozon-modules/services/commerce 的 klz-shop，在本站执行其 migrate，配置商户凭证、库存和回调路径。模板服务端进程配置 SHOP_API_URL 指向交易服务的 HTTPS 地址或本地回环地址。KLOZON_BASE_URL 只用于内容和表单，缺少交易地址时不回退。交易站需显式开启 auth、commerce、wechatPay 并核验支付状态端点。生产密钥和服务令牌不得放入网页。

在测试环境核对服务端重算价格、库存预留、支付回执、订单归属和金额。交易操作使用 klz-shop，内容和网站治理仍使用 klz。跨环境恢复前先初始化目标交易表。
