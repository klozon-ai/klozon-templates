# Agent team loop

The smallest useful closed loop: one site, one `klz`, five agents. Every agent
reads and writes the same site through `klz`; no agent talks to another agent
directly. Feedback travels through content records, changes travel through the
transactional outbox, and every handover is auditable.

```
  growth      content      developer      operator      orchestrator
     |            |             |              |              |
  intake      feedback        task          content        goal
  lead     -> record   ->   record     ->  record  <->   record
                 |             |              |              |
                 +------------+--------------+--------------+
                              |
                     klz (single source of truth)
        content contracts · RBAC · audit trail · outbox events
```

## 1. Content types

Three new schemas ship with this starter, all on the content track.

| Type | Purpose | Workflow field |
| --- | --- | --- |
| `lead` | Public inquiry captured by the intake form | — |
| `feedback` | A product or service observation raised from a lead | `feedbackStatus` |
| `task` | A unit of work routed to an agent | `taskStatus` |
| `goal` | A business objective owned by the orchestrator | `goalStatus` |

`feedback` and `task` carry `sourceType` / `sourceId` / `sourceRef` pointing at
the record that raised them. `sourceId` is the anchor that closes the loop: a
task can always be traced back to the feedback, and the feedback back to the
lead.

### State model

`contents.status` only accepts `draft`, `published` and `archived`. It is the
publication state, not the workflow state. Fine grained workflow lives in the
payload:

| `contents.status` | Meaning in the loop |
| --- | --- |
| `draft` | Work in progress |
| `published` | Work accepted and visible |
| `archived` | Work dropped |

| `taskStatus` | Meaning |
| --- | --- |
| `open` | Raised, nobody owns it yet |
| `claimed` | An agent took it |
| `in_progress` | Being worked on |
| `review` | Waiting for the orchestrator |
| `done` | Accepted |
| `blocked` | Cannot proceed, needs a decision |

`feedbackStatus` runs `new → accepted → scheduled → rejected → shipped`.
`goalStatus` runs `active → achieved` with `paused` and `dropped`.

## 2. Event wiring

`klz` writes every content mutation to `events_outbox` inside the same
transaction. `klz serve` polls that table and delivers matching events to the
webhook subscriptions declared in `site_config.webhooks`.

| Event type | Emitted when |
| --- | --- |
| `content.created` | A content record is created (including `intake` submissions) |
| `content.updated` | A draft record is updated |
| `content.status_changed` | A record moves between `draft`, `published` and `archived` |

There is no per-type event. Filter on `entity_type` in the delivered payload,
which carries the content type (`lead`, `feedback`, `task`, `goal`).

### Delivered request

```http
POST /hooks/developer HTTP/1.1
Content-Type: application/json
X-Klz-Event: content.created
X-Klz-Delivery: ceab189c-bfee-4a7e-8bc1-4b9d9d95f0c4
X-Klz-Signature: sha256=<hex hmac of the raw body>

{
  "id": "ceab189c-bfee-4a7e-8bc1-4b9d9d95f0c4",
  "event_type": "content.created",
  "site": "loop-demo",
  "entity_type": "lead",
  "entity_id": "ce3dbc33-77b1-4115-8f4a-40ed996d9753",
  "payload": {"slug": "", "status": "draft"},
  "created_at": "2026-12-12 10:09:02"
}
```

The signature is `sha256=` followed by the hex HMAC-SHA256 of the raw request
body, keyed with the subscription `secret`. Verify it before acting on the
event.

The delivered payload is intentionally light. It carries the identifying
fields, not the full record. Read the record itself with
`klz content get --type <entity_type> --slug <payload.slug> --site <site>`.

### Subscription example

`site_config.webhooks` is an array of `{event_type, url, secret}`:

```json
{
  "slug": "site-config",
  "webhooks": [
    {
      "event_type": "content.created",
      "url": "https://agents.internal/hooks/developer",
      "secret": "replace-me"
    },
    {
      "event_type": "content.status_changed",
      "url": "https://agents.internal/hooks/orchestrator",
      "secret": "replace-me"
    }
  ]
}
```

A subscription receives every event whose `event_type` matches exactly.
Deliveries are retried with exponential backoff (5 seconds up to 15 minutes) and
the outbox row is marked processed only after a successful call, so a receiver
that is temporarily down does not lose the event.

To update the subscriptions at runtime:

```sh
klz content update --type site_config --slug site-config --site acme --file webhooks.json
```

## 3. Views

| View | Role | Purpose |
| --- | --- | --- |
| `task_board` | `reader` | Open work ordered by priority, filterable by agent and workflow state |
| `audit_trail` | `auditor` | Who changed what, filtered by site and agent |

```sh
klz view run task_board --site acme --param assignedAgent=developer
klz view run task_board --site acme --param taskStatus=blocked
klz view run audit_trail --site acme --param agentName=developer
```

`task_board` is declared with the `reader` role so every role in the loop can
read it. `audit_trail` is declared with the `auditor` role, which keeps it away
from agents that only implement work.

## 4. Agent responsibilities

| Agent | Reads | Writes | Trigger |
| --- | --- | --- | --- |
| Growth | — | `lead` via intake | External |
| Content | `lead`, `feedback` | `feedback` | Poll `lead` list, or `content.created` webhook |
| Developer | `feedback`, `task` | `task` | `content.created` webhook |
| Operator | `task`, `feedback` | `page`, `news`, `product` | `content.status_changed` webhook |
| Orchestrator | `goal`, `task`, `audit_trail` | `goal`, `task` | Scheduled sweep over `task_board` |

## 5. Creating and moving work

Content commands take a JSON file, not inline flags:

```sh
cat > /tmp/task.json <<'JSON'
{
  "slug": "add-export-to-product-list",
  "title": "Add CSV export to the product list",
  "summary": "Sales asked for a spreadsheet export of the catalog.",
  "taskStatus": "open",
  "priority": "high",
  "kind": "feature",
  "sourceType": "feedback",
  "sourceId": "c0ffee00-0000-4000-8000-000000000001",
  "sourceRef": "catalog-export-request",
  "assignedRole": "developer"
}
JSON

klz content create --type task --site acme --file /tmp/task.json
klz content update --type task --slug add-export-to-product-list --site acme --file /tmp/patch.json
klz content set-status --type task --slug add-export-to-product-list --to published --site acme
```

`klz content set-status` only moves between `draft`, `published` and
`archived`. Advancing `taskStatus` is a normal content update:

```sh
echo '{"taskStatus":"in_progress","assignedAgent":"developer"}' > /tmp/patch.json
klz content update --type task --slug add-export-to-product-list --site acme --file /tmp/patch.json
```

## 6. Permissions

The loop needs three different privilege levels.

| Level | Permissions | Agents |
| --- | --- | --- |
| Observe | `content:*:read`, `view:read`, `search:read` | all |
| Execute | `content:*:read`, `content:*:write`, `schema:read` | content, developer, operator |
| Govern | `agent:manage`, `token:manage`, `site:manage`, `audit:read` | orchestrator |

The orchestrator deliberately holds no content write permission. It routes work
and verifies results; it never implements them. See the `rolePermissions` and
`defaultAgents` blocks in `industries/corporate/presets/corporate-showcase.yaml`
for the shipped baseline.

## 7. Preconditions

The loop needs three things that `klz` does not provide, because they belong to
the runtime rather than the engine:

1. **A resident receiver.** `klz` pushes webhooks; it never wakes an agent. Each
   agent needs an endpoint that stays up, or a scheduler that polls on its
   behalf.
2. **A sweeper.** Agents are passive. Something has to read `task_board`
   periodically to notice blocked or stale work and re-route it.
3. **An acceptance anchor.** `sourceId` on the task records which feedback it
   answers. Without it, the loop is four agents working in the same place rather
   than a loop.

Two limits are worth stating explicitly:

- **Schema changes are not events.** Adding a field does not broadcast. After
  changing a schema, run `klz schema export --ts` and rebuild the frontend.
- **Frontend code is outside `klz`.** Adding a page or component means editing
  the site `template/` sources, or upgrading the starter and running
  `klz site upgrade-starter`.

## 8. Dialect coverage

`task_board` and `audit_trail` ship in three dialects
(`task_board.sqlite.sql`, `task_board.postgres.sql`, `task_board.mysql.sql`).
The engine selects the file matching the site database, so a SQLite site never
parses the PostgreSQL variant. The PostgreSQL and MySQL variants are only
executed against a live server, so validate them once per deployment target
before relying on them.

## 9. Verified behaviour

The loop above was exercised end to end against a local site:

| Step | Result |
| --- | --- |
| `klz init` with this starter | `coreReady: true`, all schemas and views copied into the workspace |
| `klz content create --type task` | Task stored, `content.created` written to `events_outbox` in the same transaction |
| `klz view run task_board` | Row returned with `taskStatus`, `assignedAgent`, `priority` and `sourceRef` resolved from the payload |
| `klz view run task_board --param priority=low` | Correctly returns zero rows |
| `klz view run task_board --param unknown=x` | Rejected with `unknown parameter`, undeclared inputs are never silently ignored |
| `klz view run audit_trail` | Returns the audit rows, including failed commands |
| Webhook delivery | `content.created` reached `/hooks/developer`, `content.status_changed` reached `/hooks/orchestrator`, both with a valid `X-Klz-Signature` |
| Delivery failure | Recorded in `events_outbox.last_error` with a retry count, and retried with backoff |
