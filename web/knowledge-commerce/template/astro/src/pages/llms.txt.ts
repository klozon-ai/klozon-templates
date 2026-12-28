import { allPages } from "../lib/content";
import type { APIRoute } from "astro";
import type { Course, MembershipPlan } from "../klozon-types";
import { getDefaultLocale, localizeList } from "../lib/i18n";
import { fetchSiteConfig, formatPrice, getBrandName, getKlozonClient, getSiteUrl } from "../lib/klozon";

export const GET: APIRoute = async ({ url }) => {
  const locale = getDefaultLocale();
  const klz = getKlozonClient();
  const siteUrl = getSiteUrl(url);
  const [siteConfig, coursesRes, plansRes] = await Promise.all([
    fetchSiteConfig(locale),
    allPages((page) => klz.list("course", { fields: "@card", page, pageSize: 100 })),
    allPages((page) => klz.list("membership_plan", { fields: "@card", page, pageSize: 100 })),
  ]);

  const courses = localizeList(coursesRes.data as unknown as Course[], locale);
  const plans = localizeList(plansRes.data as unknown as MembershipPlan[], locale);
  const brand = getBrandName(siteConfig);

  const lines = [
    `# ${brand}`,
    "",
    siteConfig.seoDefaultDescription ?? "",
    "",
    "## Navigation",
    `- Home: ${siteUrl}/`,
    `- Courses: ${siteUrl}/courses`,
    `- Membership: ${siteUrl}/membership`,
    `- Free Reads: ${siteUrl}/articles`,
    `- Consult: ${siteUrl}/contact`,
    "",
    "## Courses",
    ...courses.map((c) => `- [${c.title}](${siteUrl}/courses/${c.slug}.html): ${c.summary ?? ""} (${formatPrice(c.price, c.currency)})`),
    "",
    "## Membership Plans",
    ...plans.map((p) => `- ${p.title}: ${p.summary ?? ""} (${formatPrice(p.price, p.currency)})`),
  ];

  return new Response(lines.join("\n"), { headers: { "Content-Type": "text/plain; charset=utf-8" } });
};
