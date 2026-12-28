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
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.category')), '') AS category,
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.instructor')), '') AS instructor,
    COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.price')) AS DECIMAL(12,2)), 0) AS price,
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.currency')), 'CNY') AS currency,
    COALESCE(JSON_EXTRACT(payload, '$.featured'), false) AS featured
FROM contents
WHERE site = :site
  AND type = 'course'
  AND status = 'published'
  AND deleted_at IS NULL
ORDER BY featured DESC, sort_order ASC, updated_at DESC, id ASC
