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
    COALESCE(payload->>'client', '') AS client,
    COALESCE(payload->>'industry', '') AS industry,
    COALESCE((payload->>'featured')::boolean, false) AS featured,
    published_at
FROM contents
WHERE site = :site
  AND type = 'case_study'
  AND status = 'published'
  AND deleted_at IS NULL
ORDER BY featured DESC, sort_order ASC, published_at DESC
LIMIT :limit
