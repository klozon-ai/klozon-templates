/* ---
name: audit_trail
role: auditor
cacheTtl: 0s
maxRows: 200
timeoutMs: 3000
output:
  id: string
  agent_name: string
  token_prefix: string
  command: string
  permission: string
  site: string
  entity_type: string
  target: string
  status: string
  reason: string
  created_at: string
params:
  - name: site
    type: string
    required: false
    default: default
  - name: agentName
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
    agent_name,
    token_prefix,
    command,
    permission,
    site,
    entity_type,
    target,
    status,
    reason,
    created_at
FROM audit_logs
WHERE (:site = '' OR site = :site OR site = '')
  AND (:agentName = '' OR agent_name = :agentName)
ORDER BY created_at DESC, id ASC
LIMIT :limit
