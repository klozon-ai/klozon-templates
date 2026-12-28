/* ---
name: doc_tree
role: public
cacheTtl: 60s
maxRows: 500
timeoutMs: 3000
output:
  id: string
  site: string
  slug: string
  title: string
  summary: string
  section: string
  docOrder: number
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
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.section')), 'General') AS section,
    COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.order')) AS DECIMAL(10,2)), 0) AS docOrder
FROM contents
WHERE site = :site
  AND type = 'doc_page'
  AND status = 'published'
  AND deleted_at IS NULL
ORDER BY section ASC, docOrder ASC, sort_order ASC, id ASC
