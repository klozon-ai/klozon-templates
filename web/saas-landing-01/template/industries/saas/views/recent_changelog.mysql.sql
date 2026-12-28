/* ---
name: recent_changelog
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
  versionTag: string
  releaseType: string
  published_at: string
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
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.versionTag')), '') AS versionTag,
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.releaseType')), 'feature') AS releaseType,
    published_at
FROM contents
WHERE site = :site
  AND type = 'changelog'
  AND status = 'published'
  AND deleted_at IS NULL
ORDER BY published_at DESC, sort_order ASC, id ASC
LIMIT :limit
