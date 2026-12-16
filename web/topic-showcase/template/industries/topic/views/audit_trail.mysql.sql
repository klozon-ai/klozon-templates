/* ---
name: audit_trail
role: auditor
cacheTtl: 0s
maxRows: 200
timeoutMs: 3000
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
ORDER BY created_at DESC
LIMIT :limit
