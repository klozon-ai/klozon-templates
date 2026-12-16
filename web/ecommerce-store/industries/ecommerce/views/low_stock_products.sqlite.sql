/* ---
name: low_stock_products
role: reader
cacheTtl: 30s
maxRows: 200
timeoutMs: 3000
params:
  - name: site
    type: string
    required: false
    default: default
  - name: threshold
    type: int
    required: false
    default: 10
  - name: limit
    type: int
    required: false
    default: 50
--- */
SELECT
    id,
    site,
    slug,
    title,
    COALESCE(json_extract(payload, '$.sku'), '') AS sku,
    COALESCE(CAST(json_extract(payload, '$.stock') AS INTEGER), 0) AS stock,
    COALESCE(json_extract(payload, '$.category'), '') AS category,
    updated_at
FROM contents
WHERE site = :site
  AND type = 'product'
  AND deleted_at IS NULL
  AND COALESCE(CAST(json_extract(payload, '$.stock') AS INTEGER), 0) <= :threshold
ORDER BY stock ASC, updated_at DESC
LIMIT :limit
