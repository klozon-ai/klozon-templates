/* ---
name: task_board
role: reader
cacheTtl: 0s
maxRows: 200
timeoutMs: 3000
output:
  id: string
  site: string
  slug: string
  title: string
  summary: string
  taskStatus: string
  assignedAgent: string
  assignedRole: string
  priority: string
  kind: string
  sourceType: string
  sourceRef: string
  dueAt: string
  status: string
  created_at: string
  updated_at: string
params:
  - name: site
    type: string
    required: false
    default: default
  - name: assignedAgent
    type: string
    required: false
    default: ""
  - name: taskStatus
    type: string
    required: false
    default: ""
  - name: priority
    type: string
    required: false
    default: ""
  - name: limit
    type: int
    required: false
    default: 50
--- */
SELECT
    id,
    site,
    slug,
    title,
    summary,
    COALESCE(json_extract(payload, '$.taskStatus'), '') AS taskStatus,
    COALESCE(json_extract(payload, '$.assignedAgent'), '') AS assignedAgent,
    COALESCE(json_extract(payload, '$.assignedRole'), '') AS assignedRole,
    COALESCE(json_extract(payload, '$.priority'), 'normal') AS priority,
    COALESCE(json_extract(payload, '$.kind'), '') AS kind,
    COALESCE(json_extract(payload, '$.sourceType'), '') AS sourceType,
    COALESCE(json_extract(payload, '$.sourceRef'), '') AS sourceRef,
    COALESCE(json_extract(payload, '$.dueAt'), '') AS dueAt,
    status,
    created_at,
    updated_at
FROM contents
WHERE site = :site
  AND type = 'task'
  AND deleted_at IS NULL
  AND status <> 'archived'
  AND (:assignedAgent = '' OR COALESCE(json_extract(payload, '$.assignedAgent'), '') = :assignedAgent)
  AND (:taskStatus = '' OR COALESCE(json_extract(payload, '$.taskStatus'), '') = :taskStatus)
  AND (:priority = '' OR COALESCE(json_extract(payload, '$.priority'), 'normal') = :priority)
ORDER BY
    CASE COALESCE(json_extract(payload, '$.priority'), 'normal')
        WHEN 'urgent' THEN 0
        WHEN 'high' THEN 1
        WHEN 'normal' THEN 2
        ELSE 3
    END ASC,
    created_at ASC, id ASC
LIMIT :limit
