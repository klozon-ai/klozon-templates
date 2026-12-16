/* ---
name: featured_cases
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
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.client')), '') AS client,
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.industry')), '') AS industry,
    COALESCE(JSON_EXTRACT(payload, '$.featured'), false) AS featured,
    published_at
FROM contents
WHERE site = :site
  AND type = 'case_study'
  AND status = 'published'
  AND deleted_at IS NULL
ORDER BY featured DESC, sort_order ASC, published_at DESC
LIMIT :limit
