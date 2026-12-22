// Pass wx, my or uni from the client. Only the server's order state confirms a payment.
type Provider = 'wechat' | 'alipay';
type Mode = 'mini' | 'app';
type Callbacks = { success: () => void; fail: (err: unknown) => void };
type Runtime = {
  requestPayment?: (options: Callbacks & Record<string, unknown>) => void;
  tradePay?: (options: Callbacks & { tradeNO: string }) => void;
};
type Launch = Record<string, string>;
type Reply = {
  ok: boolean;
  provider?: Provider;
  mode?: Mode;
  order: { id: string; status: string };
  launch?: Launch;
};
type Post = (body: Record<string, unknown>) => Promise<Reply>;

export function launchPayment(runtime: Runtime, mode: Mode, provider: Provider, data: Launch) {
  return new Promise<void>((resolve, reject) => {
    const callbacks = { success: resolve, fail: reject };
    if (mode === 'mini' && provider === 'alipay') {
      if (!runtime.tradePay || !data.tradeNO) throw Error('Alipay mini program SDK unavailable');
      runtime.tradePay({ tradeNO: data.tradeNO, ...callbacks });
      return;
    }
    if (!runtime.requestPayment) throw Error('Payment SDK unavailable');
    if (mode === 'mini') {
      const { timeStamp, nonceStr, signType, paySign } = data;
      runtime.requestPayment({ timeStamp, nonceStr, signType, paySign, package: data.package, ...callbacks });
      return;
    }
    const orderInfo =
      provider === 'alipay'
        ? data.orderString
        : {
            appid: data.appId,
            partnerid: data.partnerId,
            prepayid: data.prepayId,
            package: data.package,
            noncestr: data.nonceStr,
            timestamp: data.timeStamp,
            sign: data.sign,
          };
    runtime.requestPayment({ provider: provider === 'wechat' ? 'wxpay' : 'alipay', orderInfo, ...callbacks });
  });
}

export async function checkPayment(post: Post, id: string, recheck = true) {
  const result = await post({ action: 'status', id, recheck });
  if (!result.ok) throw Error('Could not verify order');
  return result.order.status;
}

export async function payMobile(
  runtime: Runtime,
  post: Post,
  mode: Mode,
  provider: Provider,
  cart: {
    requestKey: string;
    customerName: string;
    phone: string;
    shippingAddress: string;
    items: { slug: string; quantity: number }[];
  },
) {
  const response = await post({ ...cart, action: 'checkout', provider });
  if (!response.ok || response.mode !== mode || response.provider !== provider)
    throw Error('Checkout unavailable');
  const { id, status } = response.order;
  if (status !== 'pending') return { id, status };
  if (!response.launch) throw Error('No payment session');
  try {
    await launchPayment(runtime, mode, provider, response.launch);
  } catch {
    return { id, status: await checkPayment(post, id) };
  }
  for (let i = 0; i < 12; i++) {
    const current = await checkPayment(post, id, i % 5 === 0);
    if (current !== 'pending') return { id, status: current };
    await new Promise((resolve) => setTimeout(resolve, 2500));
  }
  return { id, status: 'pending' };
}

type MobileHost = Runtime & {
  login?: (options: { success: (r: { code: string }) => void; fail: (e: unknown) => void }) => void;
  getAuthCode?: (options: {
    scopes: string[];
    success: (r: { authCode: string }) => void;
    fail: (e: unknown) => void;
  }) => void;
  request: (options: {
    url: string;
    method: 'POST';
    header?: Record<string, string>;
    headers?: Record<string, string>;
    data: object;
    success: (res: { data: unknown }) => void;
    fail: (err: unknown) => void;
  }) => void;
};
type Cart = Parameters<typeof payMobile>[4];

// Mini programs use their native login API. App hosts supply a fresh code from the provider SDK.
export function createPaymentClient(
  runtime: MobileHost,
  options: {
    origin: string;
    provider: Provider;
    mode: Mode;
    getCode?: () => Promise<string>;
    getSiteToken?: () => Promise<string>;
  },
) {
  const { origin, mode, provider } = options;
  if (!/^https:\/\/[\w.-]+(:\d+)?$/.test(origin)) throw Error('Expected an HTTPS site origin');
  const code = () =>
    options.getCode?.() ??
    new Promise<string>((resolve, reject) => {
      if (mode === 'mini' && provider === 'wechat' && runtime.login)
        runtime.login({ success: (r) => resolve(r.code), fail: reject });
      else if (mode === 'mini' && provider === 'alipay' && runtime.getAuthCode)
        runtime.getAuthCode({ scopes: ['auth_base'], success: (r) => resolve(r.authCode), fail: reject });
      else reject(Error('Supply a provider authorization code or verified site session'));
    });
  function request<T>(path: string, data: object, token?: string) {
    const header = {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
    };
    return new Promise<T>((resolve, reject) =>
      runtime.request({
        url: origin + '/api/payments/' + path,
        method: 'POST',
        data,
        ...(mode === 'mini' && provider === 'alipay' ? { headers: header } : { header }),
        success: (response) => resolve(response.data as T),
        fail: reject,
      }),
    );
  }
  let session: { token: string; expires: number } | undefined;
  const post: Post = async (data) => {
    if (options.getSiteToken) return request<Reply>('checkout', data, await options.getSiteToken());
    if (!session || session.expires < Date.now() + 30000) {
      const auth = await request<{ ok: boolean; token: string; expires: number }>('session', {
        provider,
        mode,
        code: await code(),
      });
      if (!auth.ok || !auth.token) throw Error('Checkout authentication failed');
      session = auth;
    }
    return request<Reply>('checkout', data, session.token);
  };
  return {
    pay: (cart: Cart) => payMobile(runtime, post, mode, provider, cart),
    status: (id: string) => checkPayment(post, id),
  };
}
