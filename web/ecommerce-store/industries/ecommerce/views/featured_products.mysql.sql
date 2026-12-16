/* ---
name: featured_products
role: public
cacheTtl: 60s
maxRows: 100
timeoutMs: 3000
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
ORDER BY sort_order ASC, published_at DESC
LIMIT :limit
