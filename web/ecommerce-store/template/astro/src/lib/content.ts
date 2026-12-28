import { KlozonClientError, type PaginationMeta } from "@klozon-ai/core";

export class ContentUnavailable extends Error {}

export function contentFailure(cause: unknown): never {
  throw new ContentUnavailable("Content API unavailable", { cause });
}

// Only a confirmed missing record may render the detail page's 404 state.
export function missingDetail(cause: unknown): { data: null } {
  if (cause instanceof KlozonClientError && cause.status === 404 && cause.code === "NOT_FOUND") {
    return { data: null };
  }
  return contentFailure(cause);
}

// A scoped revision preview can omit the singleton while allowing the article.
// Never recover from a live configuration error, including an ordinary 404.
export function previewConfig(cause: unknown) {
  if (import.meta.env.DEV && cause instanceof KlozonClientError
      && cause.status === 404 && cause.code === "PREVIEW_SCOPE_EXCLUDED") {
    const site = process.env.KLOZON_SITE || "Preview";
    return { data: {
      slug: "site-config", title: site, brandName: site,
      capabilities: { leadForm: false, commerce: false, auth: false, aiSupport: false },
    } };
  }
  return contentFailure(cause);
}

type ListPage<T> = { data: T[]; meta?: { pagination?: PaginationMeta } };

// Follow the API's effective page size, including lower server-side limits.
export async function allPages<T>(load: (page: number) => Promise<ListPage<T>>) {
  const data: T[] = [];
  for (let page = 1; ; page++) {
    const result = await load(page).catch(contentFailure);
    const pagination = result.meta?.pagination;
    if (!pagination || pagination.page !== page || !Number.isSafeInteger(pagination.pageCount)
        || pagination.pageCount < 0 || (page < pagination.pageCount && !result.data.length)) {
      throw new ContentUnavailable("Invalid content pagination");
    }
    data.push(...result.data);
    if (page >= pagination.pageCount) return { data };
  }
}
