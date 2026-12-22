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

## 微信与支付宝支付

本模板的 Node 服务端支持直连商户扫码、小程序和 App 支付、人民币整单与部分退款。未设置 PAY_CHANNELS 时保留原有意向表单或旧版微信服务入口。设置该变量后只使用 commerce 1.2.0 模块，缺少配置时拒绝付款。生产环境不支持模拟渠道。该版本尚需商户侧联调，不能把本地测试通过当成已开通收款。

### 快速接入

使用 klz v1.2.2 和电商模板 1.1.0 的 Node 24 服务端，在站点根目录执行。先安装模板依赖，核对站点和商户环境。仅静态托管不能处理支付。已安装旧版 commerce 或 klz-shop 的项目先走单写切换和升级评审，不要覆盖本地修改或并行收款。

1. 在可信模块目录预检并安装 commerce 1.2.0。确认 product 模型和价格字段兼容。已有正确版本可略过安装。
2. 启用当前终端的支付扩展。只指定自己核对过的真实路径，不要把扩展路径写进站点 dotenv。旧版 klz 可用 `node template/src/server/payments/cli.mjs` 替换下方的 `klz payment`，或在站点根使用 `pnpm --dir template payment`。
3. 查看所需变量清单。将自己的商户参数及 HTTPS 站点地址放进未跟踪的 .env.local 或服务端密钥管理器。命名环境使用 -e prod 和服务器 .env.prod.local，文件权限 0600。已有配置勿用重定向覆盖。

```sh
export KLZ_MODULE_REGISTRY=https://raw.githubusercontent.com/klozon-ai/klozon-modules/main/dist
export KLZ_MODULE_CATALOG_INTEGRITY=sha256:7688b70bd51321c9b202cb0bf8a0e05711ee3b0b01ef1e34c9b076f3383175f1
klz add commerce --dry-run
klz add commerce
export KLZ_EXTENSION_PAYMENT="$PWD/template/src/server/payments/cli.mjs"
klz payment setup --example --modes wechat-qr,alipay-qr,wechat-mini,alipay-mini,wechat-app,alipay-app
```

4. setup 从各端的 APP_ID 推断已配置的入口，也可用 --modes 限定。默认只预览。确认站点、当前身份、迁移清单、22 条受控路由、角色、启用项及回调地址。网页支持访客时显式传 --guest，已有站点会员会话时省略它。两次运行的选项应相同。审核后将确认摘要替换为本次输出的 confirm。命名环境每条命令都带上相同的 -e 参数。

```sh
klz payment setup --guest
klz payment setup --guest --confirm <本次确认摘要>
klz payment doctor
```

5. 将路由纳入站点发布包。把生成的私密配置仅注入目标站点服务端，生产环境应在目标服务器重新生成身份，不能从开发库复制令牌。重启 klz serve 和模板 SSR 进程后，执行 `klz payment doctor --probe`。它向此站点的 HTTPS 支付通知地址发送一次性签名探测请求，核对回调路由、配置和凭证一致性，不向商户渠道发起交易。检查输出的 issues 和 deferredChecks。ok 表示本轮已执行的检查通过，不能证明已获渠道签约或已真实收款。

6. 发布人民币商品，按实际数量通过独立库存身份初始化库存。doctor 只抽查最多五个已发布商品，不会自动写入库存。上线前用各渠道授权的测试条件验证真机登录、支付、回调重投、退款和对账。在网关配置频率限制、请求体上限及过期订单处理策略。

### 装配与权限

setup 校验模块和迁移摘要，生成 routes/payment.yaml。自动配置只在明确确认后执行。若站点有定制路由、身份冲突或来源发生变更，先查看冲突并人工合并，避免覆盖。失败时检查 applied 列表，按站点审计核实已执行的迁移和身份，处理未保存的令牌后重新预览。多个步骤不构成一次跨文件和数据库的原子事务。

- store-checkout 仅限本站 product 范围，持有 store:delegate、content:product:read、commerce:order:read、commerce:order:write、commerce:payment:write。
- store-settlement 仅限本站，持有 commerce:payment:reconcile 和 commerce:payment:callback。退款申请、审批、关单、库存管理由单独的操作人负责。
- 网页默认需要站点中间件验证会员并设置 locals.verifiedMemberId。--guest 仅给网页启用访客会话，使用 HTTPS HttpOnly Cookie。移动端默认使用内置平台授权码交换。已有可信用户会话的项目用 --site-auth。
- PAY_CHANNELS、PAY_WEB、PAY_MOBILE、PAY_MOBILE_AUTH、PAY_GUEST_CHECKOUT、PAY_PROBE_KEY、PAY_SESSION_KEY 和两个专用令牌由 setup 按需生成。不会主动替换已有密钥。切换已有渠道前先核对仍在途的交易和退款。

### 服务端配置

只在部署环境的密钥管理器或受保护的 .env.<env>.local 提供下列变量。不要使用 PUBLIC_ 前缀，禁止把密钥放入页面、日志、YAML、事件和任务参数。多行 PEM 支持实际换行或反斜杠 n。支付宝使用普通公钥模式，微信使用微信支付公钥模式。

| 变量 | 用途 |
| --- | --- |
| KLOZON_SITE、KLOZON_BASE_URL | 本站标识和受信任的 klz HTTPS 地址，开发可用本地回环 |
| PAY_CHANNELS | wechat、alipay 或 wechat,alipay |
| PAY_PUBLIC_ORIGIN | 无路径的公开 HTTPS 站点地址 |
| PAY_CHECKOUT_TOKEN、PAY_SETTLEMENT_TOKEN | 上述两个不同的受限身份 |
| WECHAT_APP_ID、WECHAT_MCH_ID、WECHAT_MERCHANT_SERIAL | 应用、直连商户与商户证书序列号 |
| WECHAT_PRIVATE_KEY、WECHAT_API_V3_KEY | 商户 RSA 私钥 PEM 和 32 字节 API v3 密钥 |
| WECHAT_PAY_PUBLIC_KEY_ID、WECHAT_PAY_PUBLIC_KEY | 微信支付公钥 ID 和对应公钥 PEM |
| ALIPAY_APP_ID、ALIPAY_SELLER_ID | 应用 ID 和卖家 ID |
| ALIPAY_PRIVATE_KEY、ALIPAY_PUBLIC_KEY | 应用 PKCS#8 私钥 PEM 和支付宝公钥 PEM |

在已注入环境变量的模板目录运行 `node src/server/payments/check.ts`。检查仅解析本地配置，不请求平台。回调为本站 `/api/payments/wechat` 和 `/api/payments/alipay`。确保网关保留原始请求体及验签头，关闭请求体日志。确保两家平台的扫码产品均已完成签约并允许回调。更新密钥后重启服务并用测试商户复验。

### 核对与退款

- 下单从已发布商品重算价格并预留库存。订单号也是支付号、支付会话 ID 和原整单退款请求号。收款通知验签后再主动查单，核对订单、商户、金额、币种和状态。仅在模块已落库或确认重复后认可成功。浏览器最多轮询约六分钟，超时不能视为未付款。
- 在可信运维环境用 `node src/server/payments/worker.ts query PAYMENT_ID` 核对单笔交易。可由站点消费支付事件并安排定时重查。命令退出 2 表示待处理、异常或参数不完整，1 表示核对失败。每日交易账单核对见下文。关闭订单前先查单并确认渠道已关单，不能仅凭超时释放库存。
- 退款先由独立业务身份预览 commerce.requestRefund，复核订单、版本和全额金额，由另一身份核对差异并批准，再由申请人确认。只有订单和支付都进入 refunding 后才可运行 `node src/server/payments/worker.ts refund PAYMENT_ID`。再次执行时沿用同一退款号。结果不明确时用 query 复核，不要生成新退款号或人工改表。支付宝退款需主动查询，不能只依赖回调。
- 未开通真实商户时，勿将真实网关当测试环境。在模板仓根目录运行 `node --test scripts/channels.test.mjs scripts/checkout.test.mjs` 和 `python3 scripts/checkout-integration.py ../klozon-modules`。前者使用临时测试密钥和本地响应，后者在临时站点运行真实 klz 和模拟微信渠道。上线前另行验证商户下单、重复通知、关单、退款及账单对账。

### 小程序与 App

按需选择以下入口。移动端可独立启用，不要求配置扫码专用 AppID。每个应用须与同一渠道的收款商户绑定。先配置宿主平台的应用资质、回调和客户端 SDK。服务端运行 check.ts 核对配置。

| 启用项 | 补充服务端变量 | 客户端 |
| --- | --- | --- |
| wechat-mini | WECHAT_MINI_APP_ID、WECHAT_MINI_APP_SECRET | wx.requestPayment |
| wechat-app | WECHAT_NATIVE_APP_ID、WECHAT_NATIVE_APP_SECRET | 微信开放平台 App SDK |
| alipay-mini | ALIPAY_MINI_APP_ID、ALIPAY_MINI_PRIVATE_KEY、ALIPAY_MINI_PUBLIC_KEY | my.tradePay |
| alipay-app | ALIPAY_NATIVE_APP_ID、ALIPAY_NATIVE_PRIVATE_KEY、ALIPAY_NATIVE_PUBLIC_KEY | 支付宝 App SDK |

默认模式下客户端通过 POST /api/payments/session 提交平台一次性授权码。服务端向指定平台换取用户标识，签发有效期 15 分钟的加密结账会话，绑定站点、渠道、应用和客户端类型。支付会话不等于正式会员账号。登录授权、平台密钥、合法域名及原生 SDK 必须在相应平台准备好。应用日志不得记录授权码、会话令牌或包含应用密钥的请求 URL。

```ts
// 从模板 src/lib/mobile-payment.ts 引入 createPaymentClient
const origin = 'https://shop.example'
const wechatMini = createPaymentClient(wx, {origin, provider:'wechat', mode:'mini'})
const alipayMini = createPaymentClient(my, {origin, provider:'alipay', mode:'mini'})
const app = createPaymentClient(uni, {
  origin, provider:'wechat', mode:'app', getCode: getFreshWechatAuthorizationCode
})
const result = await wechatMini.pay(cart)
const status = await wechatMini.status(result.id)
```

小程序调用 wx.login 或 my.getAuthCode。App 的 getCode 由宿主提供，每次返回相应渠道 SDK 取得的新授权码。支付宝 App 设 provider 为 alipay，使用支付宝授权码。站点自有会话模式改为传入 getSiteToken，不调用平台换码。请将请求和回调域名加入相应平台的域名配置，并明确用户授权范围。

使用 --site-auth 时，客户端复用 POST /api/payments/checkout，提交 Bearer 会话和 JSON。站点中间件在核实会话、所属应用和登录主体后设置 locals.verifiedMemberId 和 locals.paymentClient。后者含 mode（mini 或 app）、provider（wechat 或 alipay）及小程序必需的 payerOpenId。微信使用对应小程序下的 openid，支付宝使用 buyer_open_id。身份字段必须来自可信会话，不能复制请求体或未核验请求头。移动支付不允许访客模式。支付通知路径保留服务端生成的 mode 查询参数。自有会话模式需要完成身份中间件适配。

客户端可复用 src/lib/mobile-payment.ts。post 是宿主提供的请求函数，将对象作为 JSON 向本站上述路径提交，附登录会话，解析并返回响应。每笔结账生成一次 UUID，重试复用同一购物车、渠道和 requestKey。服务端根据已发布价格计算金额。

```ts
const cart = {requestKey, customerName, phone, shippingAddress, items: [{slug, quantity: 2}]}
// 根据客户端选择一行
await payMobile(wx, post, 'mini', 'wechat', cart)
await payMobile(my, post, 'mini', 'alipay', cart)
await payMobile(uni, post, 'app', 'wechat', cart)
await payMobile(uni, post, 'app', 'alipay', cart)
```

App 示例使用 uni-app 的原生支付桥。直接集成原生 SDK 时，微信取 launch 下的 appId、partnerId、prepayId、package、nonceStr、timeStamp、sign，支付宝取 launch.orderString。不要将商户私钥、平台密钥或站点代理令牌下发。客户端成功回调只用于提示，须继续用 checkPayment 查询服务端状态。网络中断时先核对原订单。

### 分笔退款

仅适用于完成 0003 迁移并重新选择路由后新入账的 CNY 订单。先查 commerce.paymentContext、settlementOrder 和 refundBalance。旧订单无余额时走旧整单流程，不能推算补录。部分退款只允许发货前的已付款订单，每次仅允许一笔在途。

1. 申请人对 commerce.requestPartialRefund 做 dry-run。传入 paymentId、orderNo、refundId、amountMinor（正整数分）、priorStatus（paid 或 partial）、payment_version、order_version、balance_version。退款号为小写 r 加 31 位随机小写十六进制字符，不能跨业务复用。
2. 由另一审批人核对差异并批准，再由申请人确认。批准的金额先从可退余额中预留。退款号和金额不能由客户端直接指定给渠道。
3. 由私有执行器消费 commerce.refund_requested 事件。先用 commerce.refundDetail 确认支付号，再运行 `node src/server/payments/worker.ts refund PAYMENT_ID REFUND_ID`。如结果未知，运行 `node src/server/payments/worker.ts query PAYMENT_ID` 主动复查。同一笔重试只用原退款号，失败未确认前保留冻结状态，交人工核查。
4. 部分退成功后继续使用分笔接口退剩余部分。累计退清才释放库存，普通部分退款不回补单品库存。当前不处理按商品退货或部分发货。

### 日账单批量核对

在私有运维环境中执行，输出保存在受保护目录。只有显式指定 --download 时才向渠道请求账单。以下日期仅为格式示例。

```sh
umask 077
node src/server/payments/batch.ts wechat 2026-01-01 qr --download > wx-report.json
node src/server/payments/batch.ts alipay 2026-01-01 app --download > ali-report.json
node src/server/payments/batch.ts alipay 2026-01-01 qr ./trade.zip > imported.json
```

按北京时间自然日对比渠道交易账单和本站对应渠道的全部本地入账事件。qr、mini、app 选择下载凭证。每次提供同一商户、同一日的完整交易账单。多商户、多站点或分应用账单请先按对应范围归集，避免产生单边差异。离线文件必须先核实来源和日期。支持微信交易 CSV、支付宝业务明细 CSV 或 ZIP，UTF-8 或 GB18030，文件及解压后的明细上限各为 32 MiB。微信校验账单摘要，支付宝校验下载链接响应签名并限制下载域名。

金额单位为分，净额为交易金额减退款，不含手续费。退出 0 表示匹配，2 表示有差异，1 表示未完成核对。报告列出重复项、单边记录、订单不符及金额不符，不回写状态。跨日通知可能产生时间差，须主动查单复核。每次读取最多 500 行，截断时拆分时间窗，单秒仍超过上限时停止并报错。此工具核对交易及退款，不核算银行到账或分账。
