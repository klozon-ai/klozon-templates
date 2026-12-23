import { defineConfig } from "astro/config";
import { klozon } from "@klozon-ai/astro";
import node from "@astrojs/node";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  output: "server",
  adapter: node({ mode: "standalone" }),
  i18n: {
    defaultLocale: process.env.KLOZON_DEFAULT_LOCALE ?? process.env.PUBLIC_DEFAULT_LOCALE ?? "zh-CN",
    locales: ["zh-CN", "en"],
    routing: {
      prefixDefaultLocale: false,
    },
  },
  vite: {
    ssr: {
      noExternal: ["@klozon-ai/core", "@klozon-ai/astro"],
    },
    plugins: [tailwindcss()],
    define: {
      "import.meta.env.PUBLIC_SITE_URL": JSON.stringify(process.env.PUBLIC_SITE_URL ?? ""),
      "import.meta.env.PUBLIC_DEFAULT_LOCALE": JSON.stringify(
        process.env.KLOZON_DEFAULT_LOCALE ?? process.env.PUBLIC_DEFAULT_LOCALE ?? "zh-CN",
      ),
    },
  },
  integrations: [
    klozon({
      baseUrl: process.env.KLOZON_BASE_URL ?? "http://127.0.0.1:8080",
      site: process.env.KLOZON_SITE ?? "default",
      mediaBaseUrl:
        process.env.KLOZON_MEDIA_BASE_URL ||
        `${(process.env.KLOZON_BASE_URL ?? "http://127.0.0.1:8080").replace(/\/+$/, "")}/media`,
    }),
  ],
});
