/* ---
name: featured_courses
role: public
cacheTtl: 60s
maxRows: 50
timeoutMs: 3000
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
    COALESCE(payload->>'category', '') AS category,
    COALESCE(payload->>'instructor', '') AS instructor,
    COALESCE((payload->>'price')::numeric, 0) AS price,
    COALESCE(payload->>'currency', 'CNY') AS currency,
    COALESCE((payload->>'featured')::boolean, false) AS featured
FROM contents
WHERE site = :site
  AND type = 'course'
  AND status = 'published'
  AND deleted_at IS NULL
ORDER BY featured DESC, sort_order ASC, updated_at DESC
