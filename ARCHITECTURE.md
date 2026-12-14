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

Node 24+ and Next.js 16.4.6 on loopback port 4310. Run pnpm run observe from the checkout.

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

## 8. Data

One organization per ~/.openevp/<organization>/ledger.json. Atomic replacement after short locked writes. Monetary values use integer US cents.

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

GET /, /finance and /operations display state. MCP stdio and the CLI handle requests. A separate terminal accepts privileged decisions. GET /api/health reports readiness.

## 10. Security

A director enters the key into an interactive terminal after inspecting the requested operation. A salted verifier is stored per organization. Review IDs expire after 24 hours and can only be consumed once. Assignment grants bind the digest and require a separate activation. No MCP tool accepts the key or executes a director request. The host filesystem is trusted. Restrict access to loopback and the operator account.

## 11. Observability

Inspect local events and receipts. Never include secrets in prompts or logs.

## 12. Scalability and performance

Writes serialize per organization and rewrite the file. Use a transactional service before multi-host operation.

## 13. Resilience and disaster recovery

Stop writers, preserve the organization directory and reconcile grants before restoring. See the [runbook](docs/runbook.md).

## 14. Environments and delivery

Use disposable data for tests. Run pnpm run check, pnpm build and pnpm run smoke before starting the service.

## 15. Cost

Each live round uses one call per seat plus a chair and optional challenger. Hosted rounds may consume plan usage.

## 16. Open source and dependencies

MIT. Node built-ins implement stdio tools. LiteMCP compiles the plugin packages.

## 17. Decisions

[ADR 0001](docs/adr/0001-local.md)

## 18. Risks

A local operator can change files. Treat agent claims as unverified. Network exposure and public tenancy are outside this deployment.

## 19. Glossary

EVP means Executive Virtual Personas. A grant authorizes a single local operation. A listing is information explicitly shared for local discovery.
