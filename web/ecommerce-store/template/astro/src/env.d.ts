/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    // Bound by server middleware after verifying the app session and platform account.
    paymentClient?: {mode:"app"|"mini"; provider:"wechat"|"alipay"; payerOpenId?:string};
    verifiedMemberId?: string;
    locale: import("./lib/i18n").Locale;
    basePath: string;
  }
}
