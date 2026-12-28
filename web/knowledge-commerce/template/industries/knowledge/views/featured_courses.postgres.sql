/* ---
name: featured_courses
role: public
cacheTtl: 60s
maxRows: 50
timeoutMs: 3000
output:
  id: string
  site: string
  slug: string
  title: string
  summary: string
  category: string
  instructor: string
  price: number
  currency: string
  featured: boolean
params:
  - name: site
    type: string
    required: false
    default: default
--- */
SELECT
    id,
    site,
    slug,
    title,
    summary,
    COALESCE(payload::jsonb ->>'category', '') AS category,
    COALESCE(payload::jsonb ->>'instructor', '') AS instructor,
    COALESCE((payload::jsonb ->>'price')::numeric, 0) AS price,
    COALESCE(payload::jsonb ->>'currency', 'CNY') AS currency,
    COALESCE((payload::jsonb ->>'featured')::boolean, false) AS featured
FROM contents
WHERE site = :site
  AND type = 'course'
  AND status = 'published'
  AND deleted_at IS NULL
ORDER BY featured DESC, sort_order ASC, updated_at DESC, id ASC
