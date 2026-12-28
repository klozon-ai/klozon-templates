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
    COALESCE(CAST(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.price')), '') AS DECIMAL(18,4)), 0) AS price,
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.currency')), 'CNY') AS currency,
    COALESCE(CAST(NULLIF(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.stock')), '') AS SIGNED), 0) AS stock,
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.category')), '') AS category,
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.coverImage')), '') AS coverImage,
    published_at
FROM contents
WHERE site = :site
  AND type = 'product'
  AND status = 'published'
  AND deleted_at IS NULL
  AND JSON_EXTRACT(payload, '$.featured') = true
ORDER BY sort_order ASC, published_at DESC, id ASC
LIMIT :limit
