/* ---
name: membership_tiers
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
    COALESCE((payload->>'price')::numeric, 0) AS price,
    COALESCE(payload->>'currency', 'CNY') AS currency,
    COALESCE(payload->>'billingCycle', 'yearly') AS "billingCycle",
    COALESCE((payload->>'highlighted')::boolean, false) AS highlighted
FROM contents
WHERE site = :site
  AND type = 'membership_plan'
  AND status = 'published'
  AND deleted_at IS NULL
ORDER BY sort_order ASC, price ASC
