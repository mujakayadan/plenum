# Plenum architecture

## 1. Context and scope

Read-only Next.js Observatory, stdio tools, terminal confirmation and a scheduler. The optional HR adapter consumes only Agora’s catalog.

## 2. Requirements

| ID | Requirement | Acceptance |
| --- | --- | --- |
| FR-01 | Convene sealed assessments and show reports | Verify in the standalone smoke scenario |
| FR-02 | Require director review for changes | Verify in the standalone smoke scenario |
| FR-03 | Keep every Observatory page read-only | Verify in the standalone smoke scenario |
| NFR-01 | Local operation | No sibling checkout or shared database required |
| NFR-02 | Bounded authority | Reject stale approvals and duplicate consumption |

## 3. Use cases

The harness requests independent opinions and preserves dissent. The director reviews a specific proposal in a separate terminal. The Observatory reads outcomes.

```mermaid
flowchart LR
 Director --> Review
 Harness --> Submit
 Submit --> Review --> Decision
```

## 4. System context

```mermaid
flowchart LR
 Operator --> Plenum
 Plenum -->|Optional catalog| Agora
```

## 5. Containers

```mermaid
flowchart LR
 Harness --> MCP --> Ledger
 Director --> CLI --> Ledger
 Worker --> Ledger
 Ledger --> Observatory
```

## 6. Deployment

![Local architecture](docs/architecture/local.png)

Node 24+ and Next.js 16.4.6 on loopback port 4310. Run `pnpm run observe` and `pnpm run worker` independently from the checkout.

## 7. Runtime flows

```mermaid
sequenceDiagram
 participant C as Client
 participant A as Plenum
 participant D as Director
 C->>A: Submit proposal
 A-->>D: Present terms
 D->>A: Decide
 alt Authorized and valid
 A-->>D: Record bounded action
 else Invalid or expired
 A-->>D: Refuse
 end
```

The harness requests independent opinions and preserves dissent. The director reviews a specific proposal in a separate terminal. The Observatory reads outcomes.

Repository investigations use the same tool contract across stdio and CLI clients. The evidence broker resolves administrator-registered aliases, pins commits and reads selected blobs by object ID. The harness orchestrates interactive seats. Full project reviews assign all active executives and label extra questions from unstaffed departments. A registered root can supply a plain GitHub origin for an explicitly requested visibility check. Plenum sends only fixed metadata and aggregate traffic paths to Tickit's authenticated loopback GitHub read route. Scheduled visibility checks bind the approved origin names and recheck research policy. Prior completed minutes for the same ordered repository scope inform follow-up. A meeting outcome closes its seat follow-ups. An approved event plan accepts release, feedback, incident or competitor notifications from a harness, once per event type per UTC day. A leased worker runs approved local plans with isolated histories and a bounded JSON request loop. Each seat must cite previously retrieved lines from every source. Untracked full rounds and escalated tracked rounds route each sealed finding to the preceding peer in roster order, wrapping at the first seat. Authors respond after all objections arrive. The system validates structure and evidence ranges, while reviewers judge substance. Only final proposals enter the action list. Two recent returned notes from the last five reviews inform each author's next assignment. The challenge and board synthesis are recorded after full quorum. Registered operators bind one active identity to each interactive seat. A policy version change invalidates the investigation. Unbound supervised sessions rely on host attribution. Only the host can establish model provenance. Evidence attempts record a correlation ID, input digest and outcome without storing raw requests.

## 8. Data

SQLite keeps a database per organization at `~/.openevp/<organization>/plenum.sqlite`. PostgreSQL uses an organization key in each table. The workspace stores one JSON document per ledger section, a revision head and a hash-linked commit history. Heartbeats occupy a separate row. Investigation records store commit IDs, read ranges, blob IDs and submitted findings. Raw source pages stay in the temporary model context. The private repository registry resides outside the ledger. Monetary values use integer US cents.

```mermaid
erDiagram
 ORGANIZATION ||--o{ REQUEST : tracks
 REQUEST ||--o| RECEIPT : produces
```

```mermaid
stateDiagram-v2
 [*] --> pending
 pending --> approved
 pending --> rejected
 approved --> revoked
 approved --> executed
 executed --> suspended
 executed --> terminated
 suspended --> terminated
```

## 9. Interfaces

GET /, /finance, /runtime and /operations display state. MCP stdio and the CLI handle requests. A separate terminal accepts privileged decisions. GET /api/health reports web liveness. GET /api/ready checks storage, stop state and worker heartbeat. GET /api/events streams revision and worker availability only.

## 10. Security

A director enters the key into an interactive terminal after inspecting the requested operation. A salted verifier is stored per organization. Review IDs expire after 24 hours and can only be consumed once. Individual assignment grants bind the digest and require separate activation. A swarm review binds selected task IDs, source evidence, department, acceptance criteria, timing and executor. One director confirmation signs and consumes a distinct grant per internal draft atomically with job creation. Two leases bound parallel work. Each agent receives only its own draft brief. Hosted drafts require the Codex executor and hosted policy permission. Agents cannot publish or modify repositories. No MCP tool accepts the key or executes a director request. Optional reviewer endorsement signs the organization, policy version and review contents. Operator identities, database credentials, local processes and the host filesystem remain within a trusted administrative boundary. Restrict access to loopback and the operator account.

## 11. Observability

Inspect local events and receipts. Never include secrets in prompts or logs.

## 12. Scalability and performance

SQLite uses WAL and immediate transactions. PostgreSQL serializes writers on an organization row. Mutations compare sections and store changed documents. Reads still decode the whole workspace. Up to four meeting seat calls or three autonomous investigation seats run at once. The Git tree cache holds at most four manifests keyed by canonical root digest and commit. One meeting and up to two total jobs can hold leases per organization.

## 13. Resilience and disaster recovery

Stop writers, preserve the organization directory and reconcile grants before restoring. See the [runbook](docs/runbook.md).

## 14. Environments and delivery

Use disposable data for tests. Run pnpm run check, pnpm build and pnpm run smoke before starting the service.

## 15. Cost

Experiment reports default to research papers. The Observatory, CLI and per-decision quality query render a LaTeX draft on demand from structured fields without running a TeX engine. Batch queries omit manuscripts.

A tracked decision binds alternatives, risk, metric, threshold and horizon at intake. After quorum each reviewer privately reconsiders the same first reports. The router requires objections and responses for material risk, a split or uncertainty after exchange, or any initial or exchange block. The ledger preserves all ballots and director flags. Director confirmation binds one observation and its evidence to the closed decision. Only measured decisions enter the observed denominator.

Each untracked live round uses one call per seat plus a chair and optional challenger. Debate adds one reply per seat after a challenge. Hosted rounds may consume plan usage. Unknown token counts stay unmeasured.

## 16. Open source and dependencies

MIT. Node built-ins implement stdio and SQLite. The postgres package provides optional PostgreSQL access. LiteMCP compiles the plugin packages.

## 17. Decisions

[ADR 0001](docs/adr/0001-local.md)

## 18. Risks

A local operator can change files. Treat agent claims as unverified. Network exposure and public tenancy are outside this deployment.

## 19. Glossary

EVP means Executive Virtual Personas. A grant authorizes a single local operation. A listing is information explicitly shared for local discovery.
