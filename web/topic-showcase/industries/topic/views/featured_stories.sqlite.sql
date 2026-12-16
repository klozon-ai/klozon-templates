/* ---
name: featured_stories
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
    COALESCE(json_extract(payload, '$.category'), '') AS category,
    COALESCE(json_extract(payload, '$.author'), '') AS author,
    COALESCE(json_extract(payload, '$.readTime'), '') AS readTime,
    COALESCE(json_extract(payload, '$.featured'), 0) AS featured,
    published_at
FROM contents
WHERE site = :site
  AND type = 'story'
  AND status = 'published'
  AND deleted_at IS NULL
ORDER BY featured DESC, published_at DESC, sort_order ASC
LIMIT :limit
