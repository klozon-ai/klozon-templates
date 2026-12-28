/* ---
name: featured_cases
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
  client: string
  industry: string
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
    COALESCE(payload::jsonb ->>'client', '') AS client,
    COALESCE(payload::jsonb ->>'industry', '') AS industry,
    COALESCE((payload::jsonb ->>'featured')::boolean, false) AS featured,
    published_at
FROM contents
WHERE site = :site
  AND type = 'case_study'
  AND status = 'published'
  AND deleted_at IS NULL
ORDER BY featured DESC, sort_order ASC, published_at DESC, id ASC
LIMIT :limit
