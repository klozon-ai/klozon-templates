import { defineConfig } from "astro/config";
import { klozon } from "@klozon-ai/astro";
import node from "@astrojs/node";
import tailwindcss from "@tailwindcss/vite";

// Pin SSR form checks to the configured host. Local previews can change ports.
const origin = new URL(process.env.PUBLIC_SITE_URL || "http://127.0.0.1");
const local = ["127.0.0.1", "localhost"].includes(origin.hostname);

export default defineConfig({
  security: {
    allowedDomains: local
      ? [{ hostname: "127.0.0.1" }, { hostname: "localhost" }]
      : [{ hostname: origin.hostname, protocol: origin.protocol.slice(0, -1), port: origin.port }],
  },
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
    // astro check and build must never replace live development dependencies.
    cacheDir: "node_modules/.vite-" + ({
      dev: "dev", typecheck: "check", build: "build", preview: "preview",
    }[process.env.KLOZON_FRONTEND_PHASE || process.env.npm_lifecycle_event] || "standalone"),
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
