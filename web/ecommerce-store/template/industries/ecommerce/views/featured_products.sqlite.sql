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
    COALESCE(CAST(json_extract(payload, '$.price') AS REAL), 0) AS price,
    COALESCE(json_extract(payload, '$.currency'), 'CNY') AS currency,
    COALESCE(CAST(json_extract(payload, '$.stock') AS INTEGER), 0) AS stock,
    COALESCE(json_extract(payload, '$.category'), '') AS category,
    COALESCE(json_extract(payload, '$.coverImage'), '') AS coverImage,
    published_at
FROM contents
WHERE site = :site
  AND type = 'product'
  AND status = 'published'
  AND deleted_at IS NULL
  AND COALESCE(json_extract(payload, '$.featured'), 0) IN (1, 'true', true)
ORDER BY sort_order ASC, published_at DESC, id ASC
LIMIT :limit
