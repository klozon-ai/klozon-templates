/* ---
name: membership_tiers
role: public
cacheTtl: 60s
maxRows: 50
timeoutMs: 3000
output:
  id: string
  site: string
  slug: string
  title: string
  summary: string
  price: number
  currency: string
  billingCycle: string
  highlighted: boolean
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
    COALESCE((payload::jsonb ->>'price')::numeric, 0) AS price,
    COALESCE(payload::jsonb ->>'currency', 'CNY') AS currency,
    COALESCE(payload::jsonb ->>'billingCycle', 'yearly') AS "billingCycle",
    COALESCE((payload::jsonb ->>'highlighted')::boolean, false) AS highlighted
FROM contents
WHERE site = :site
  AND type = 'membership_plan'
  AND status = 'published'
  AND deleted_at IS NULL
ORDER BY sort_order ASC, price ASC, id ASC
