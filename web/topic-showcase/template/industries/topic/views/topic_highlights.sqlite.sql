/* ---
name: topic_highlights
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
  metric: string
  tag: string
  displayOrder: number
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
    COALESCE(json_extract(payload, '$.metric'), '') AS metric,
    COALESCE(json_extract(payload, '$.tag'), '') AS tag,
    COALESCE(CAST(json_extract(payload, '$.sortOrder') AS INTEGER), sort_order) AS displayOrder,
    published_at
FROM contents
WHERE site = :site
  AND type = 'highlight'
  AND status = 'published'
  AND deleted_at IS NULL
ORDER BY displayOrder ASC, published_at DESC, id ASC
LIMIT :limit
