/* ---
name: doc_tree
role: public
cacheTtl: 60s
maxRows: 500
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
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.section')), 'General') AS section,
    COALESCE(CAST(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.order')) AS DECIMAL(10,2)), 0) AS docOrder
FROM contents
WHERE site = :site
  AND type = 'doc_page'
  AND status = 'published'
  AND deleted_at IS NULL
ORDER BY section ASC, docOrder ASC, sort_order ASC
