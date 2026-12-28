/* ---
name: service_catalog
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
  practiceArea: string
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
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.practiceArea')), '') AS practiceArea
FROM contents
WHERE site = :site
  AND type = 'service'
  AND status = 'published'
  AND deleted_at IS NULL
ORDER BY sort_order ASC, title ASC, id ASC
