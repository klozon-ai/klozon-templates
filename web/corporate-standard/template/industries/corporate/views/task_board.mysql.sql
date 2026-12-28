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
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.taskStatus')), '') AS taskStatus,
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.assignedAgent')), '') AS assignedAgent,
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.assignedRole')), '') AS assignedRole,
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.priority')), 'normal') AS priority,
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.kind')), '') AS kind,
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.sourceType')), '') AS sourceType,
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.sourceRef')), '') AS sourceRef,
    COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.dueAt')), '') AS dueAt,
    status,
    created_at,
    updated_at
FROM contents
WHERE site = :site
  AND type = 'task'
  AND deleted_at IS NULL
  AND status <> 'archived'
  AND (:assignedAgent = '' OR COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.assignedAgent')), '') = :assignedAgent)
  AND (:taskStatus = '' OR COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.taskStatus')), '') = :taskStatus)
  AND (:priority = '' OR COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.priority')), 'normal') = :priority)
ORDER BY
    CASE COALESCE(JSON_UNQUOTE(JSON_EXTRACT(payload, '$.priority')), 'normal')
        WHEN 'urgent' THEN 0
        WHEN 'high' THEN 1
        WHEN 'normal' THEN 2
        ELSE 3
    END ASC,
    created_at ASC, id ASC
LIMIT :limit
