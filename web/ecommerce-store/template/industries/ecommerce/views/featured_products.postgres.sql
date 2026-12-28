/* ---
name: featured_products
role: public
cacheTtl: 60s
maxRows: 100
timeoutMs: 3000
output:
  id: string
  site: string
  slug: string
  title: string
  summary: string
  price: number
  currency: string
  stock: number
  category: string
  coverImage: string
  published_at: string
params:
  - name: site
    type: string
    required: false
    default: default
  - name: limit
    type: int
    required: false
    default: 12
--- */
SELECT
    id,
    site,
    slug,
    title,
    summary,
    COALESCE(CAST(NULLIF(payload::jsonb ->> 'price', '') AS DOUBLE PRECISION), 0) AS price,
    COALESCE(payload::jsonb ->> 'currency', 'CNY') AS currency,
    COALESCE(CAST(NULLIF(payload::jsonb ->> 'stock', '') AS INTEGER), 0) AS stock,
    COALESCE(payload::jsonb ->> 'category', '') AS category,
    COALESCE(payload::jsonb ->> 'coverImage', '') AS "coverImage",
    published_at
FROM contents
WHERE site = :site
  AND type = 'product'
  AND status = 'published'
  AND deleted_at IS NULL
  AND COALESCE(LOWER(payload::jsonb ->> 'featured'), 'false') = 'true'
ORDER BY sort_order ASC, published_at DESC, id ASC
LIMIT :limit
