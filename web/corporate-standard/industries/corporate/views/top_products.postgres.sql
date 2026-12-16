/* ---
name: top_products
role: public
cacheTtl: 60s
maxRows: 500
timeoutMs: 3000
params:
  - name: site
    type: string
    required: false
    default: default
  - name: minPrice
    type: number
    required: false
    default: 0
  - name: limit
    type: int
    required: false
    default: 20
--- */
SELECT
    id,
    site,
    slug,
    title,
    summary,
    COALESCE(CAST(NULLIF(payload::jsonb ->> 'price', '') AS DOUBLE PRECISION), 0) AS price,
    COALESCE(payload::jsonb ->> 'currency', 'CNY') AS currency,
    COALESCE(payload::jsonb ->> 'coverImage', '') AS coverImage,
    published_at
FROM contents
WHERE site = :site
  AND type = 'product'
  AND status = 'published'
  AND deleted_at IS NULL
  AND COALESCE(CAST(NULLIF(payload::jsonb ->> 'price', '') AS DOUBLE PRECISION), 0) >= :minPrice
ORDER BY price DESC, sort_order ASC, published_at DESC
LIMIT :limit
