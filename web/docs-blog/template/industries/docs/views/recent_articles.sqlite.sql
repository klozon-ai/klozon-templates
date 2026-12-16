/* ---
name: recent_articles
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
    default: 20
--- */
SELECT
    id,
    site,
    slug,
    title,
    summary,
    COALESCE(json_extract(payload, '$.author'), '') AS author,
    COALESCE(json_extract(payload, '$.readingTime'), '') AS readingTime,
    published_at
FROM contents
WHERE site = :site
  AND type = 'article'
  AND status = 'published'
  AND deleted_at IS NULL
ORDER BY published_at DESC, sort_order ASC
LIMIT :limit
