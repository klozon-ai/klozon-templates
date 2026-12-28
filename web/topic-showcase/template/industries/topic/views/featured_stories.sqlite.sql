/* ---
name: featured_stories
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
  category: string
  author: string
  readTime: string
  featured: boolean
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
ORDER BY featured DESC, published_at DESC, sort_order ASC, id ASC
LIMIT :limit
