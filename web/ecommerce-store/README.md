# @klozon-ai/starter-ecommerce-store

Official self-contained E-Commerce Storefront starter package for Klozon.

Includes:
- Astro 5 + Tailwind CSS v4 storefront (`astro/`) with product catalog, category filtering, product detail gallery, shopping cart, and order/inquiry submission
- E-Commerce industry contract (`industries/ecommerce/`) with schemas for products, categories, collections, order inquiries, FAQs, leads, and operational records
- Theme style presets (`styles/`)

## 微信扫码结账

默认提交订单意向。要启用微信 Native 支付，请使用带 0012_operations 的引擎，配置直连商户的密钥和回调，按已发布商品 slug 设置可售库存，再启用 auth、commerce、wechatPay。模板在提交前会检查 payments/status 的 provider 是否为 wechat。会员登录或注册后，服务端按商品重新计价，页面展示微信二维码并查询会员订单状态。关闭页面不会撤销待支付订单。运营人员需在确认未支付后关单释放库存。

设置 KLOZON_BASE_URL 与 KLOZON_SITE 指向后端。线上使用 HTTPS，商户密钥只交给 Go 服务。订单接口不接受前端报价作为结算依据。规格作为配送备注，库存和计价按商品 slug 管理。详见引擎仓库 docs/operations.md。
