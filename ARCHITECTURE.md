# EVP / Plenum architecture

## 1. Context and scope

One director runs two sibling applications on a trusted workstation. Plenum convenes executive personas and presents decisions in Forum. Agora manages approved specialist identities, shared openings, trials, interviews, milestones and reviews. All employment records are local. Public listings, actual purchases and vendor access grants are outside the executable surface.

## 2. Requirements

| ID | Contract | Check |
| --- | --- | --- |
| FR-01 | Collect two to fifteen independent opinions before synthesis and preserve objections | A missing opinion produces no synthesis |
| FR-02 | Compare eligible trials by cost per accepted output | A trial with zero accepted outputs cannot win |
| FR-03 | Bind a local appointment to human approval | Changing the terms requires another approval |
| NFR-01 | Permit at most one activation per request | A repeat POST fails in the two-server smoke test |
| NFR-02 | Separate organization files | Two organization names share no meetings in the isolation test |

## 3. Use cases

```mermaid
flowchart LR
 director[Director] --> meeting[Convene meeting]
 director --> hire[Review trial]
 hire --> decision[Decide appointment]
 meeting --> decision
 decision --> record[Review outcome]
```

## 4. System context

```mermaid
flowchart LR
 director[Human director] --> evp[EVP workspace]
 evp --> inference[Local model]
 charters[Portable charters] --> compiler[LiteMCP]
 compiler --> harness[Agent harness]
```

## 5. Containers

```mermaid
flowchart TB
 Forum --> Ledger
 Agora --> Ledger
 Worker --> Ledger
 Worker --> Model
 Forum --> Model
```

Forum owns authorization. Agora owns trial records. Both use the same version of lib/ledger.ts. The worker can convene a meeting without an open dashboard. The shared file assumes one trusted operating system identity. A separate OS account and data directory are required for mutually untrusted operators.

## 6. Deployment

![Local execution topology](docs/architecture/local.png)

| Process | Location | Lifecycle |
| --- | --- | --- |
| Plenum with Forum | Loopback 4310 | Next.js 16.4.6 |
| Agora | Loopback 4311 | Next.js 16.4.6 |
| Worker | Local Node 24+ | Poll every minute |
| Inference | Loopback 11434 by default | Operator-managed chat endpoint |
| Ledger | EVP home directory | JSON file per organization |

## 7. Runtime flows

```mermaid
sequenceDiagram
 participant D as Director
 participant A as Agora
 participant F as Forum
 participant L as Ledger
 D->>A: Score trials and request appointment
 A->>L: Store frozen terms and digest
 D->>F: Approve displayed terms
 F->>L: Bind signature to id and digest
 D->>F: Activate locally
 alt Valid, unused and unexpired
 F->>L: Persist receipt with status
 else Stale or invalid
 F-->>D: Decline without effect
 end
```

```mermaid
sequenceDiagram
 participant P as Plenum
 participant M as Local model
 P->>M: Up to fifteen separate contexts with common evidence
 alt Every opinion present
 M-->>P: Initial positions
 P->>M: Optional challenge then synthesis
 M-->>P: Minutes with dissent
 else Failed call
 P->>P: Fail round without approval
 end
```

## 8. Data

```mermaid
erDiagram
 ORGANIZATION ||--o{ MEETING : holds
 MEETING ||--o{ POSITION : retains
 ORGANIZATION ||--o{ OPENING : owns
 OPENING ||--o{ BID : compares
 BID ||--o| REQUEST : proposes
 REQUEST ||--o| RECEIPT : consumes
```

```mermaid
stateDiagram-v2
 [*] --> pending
 pending --> approved
 pending --> rejected
 approved --> revoked
 approved --> executed
 executed --> suspended
 suspended --> terminated
 executed --> terminated
```

Expiry is checked at use. Monetary inputs are integer US cents. The ledger stores private evidence as local plaintext. Only use synthetic or authorized data.

## 9. Interfaces

GET / presents server-rendered views. GET /operations includes roster management, acceptance reviews, scoped notes and optional portfolio totals. Proposed assignments bind criteria and dependencies into the signed terms. GET /api/health returns process readiness. POST /api/office on Forum and /api/market on Agora accept same-origin form data under 32,000 bytes. A redirect with error=1 means failure. The CLI and scheduler use the same meeting code. Agora exposes a local POST /api/agent for signed commands. Director sign-in uses a derived verifier from the launcher. The one-hour cookie authorizes marketplace management. Forum checks the bound agent identity at approval and activation. There is no public API. The director can explicitly submit a public R&D query to Tickit on loopback port 47821. The research read tool queries external indexes. Research queries exclude private briefs. Hosted meetings disclose selected context to Codex with per-round consent. A search produces a pending assignment only when it returns usable records.

## 10. Security

Treat model text as evidence. The model has no action tools. A human key signs approval with HMAC-SHA256 over the request identifier and SHA-256 terms digest. Only local roster and assignment operations exist. Activating a model-bound assignment consumes its grant before one local drafting call. Changed provider settings require a fresh proposal. Hooks and charters do not grant rights. A future Tickit provider must verify authority independently at its own boundary. Do not expose this local pilot to a network or untrusted local accounts.

## 11. Observability

Use the event timeline, receipt identifiers, process stderr and health endpoints. A failed round leaves its status and a failure event. No external telemetry service is required for the applications.

## 12. Scalability and performance

One active round per organization. Ten seats are active by default. Up to fifteen role calls precede an optional challenger and a chair. Local calls allow 600 output tokens and 120 seconds each. A manual Codex round uses ephemeral CLI processes with a 180-second timeout per call and a recorded director opt-in. JSON rewrites scale linearly with ledger size. Keep this pilot small. Move to transactional storage before multi-host use.

## 13. Resilience and disaster recovery

Writes take a directory lock, flush a temporary file and rename it. An abandoned lock blocks writes. Stop all processes before recovery. Follow the [runbook](docs/runbook.md). A restored snapshot requires reconciliation of grants before restart.

## 14. Environments and delivery

Tickit Copier v2.15.0 generates project tooling. Use pnpm 11.20.0, feature branches from dev, checks, then reviewed promotion. The smoke run uses a disposable home. The intended deployment runs on the operator workstation.

## 15. Cost

No payment integration. Simulation uses zero model calls. With ten seats an independent round uses eleven calls and a challenge round uses twelve. Hosted rounds can consume plan usage. Trial expense is a manually entered estimate. Rates include all billable attempts, with review and overhead added once.

Forum owns the Finance page and monthly USD caps. Under the organization write lock, approval checks available headroom and activation checks the reserved balance. A reservation is counted once. Actual expenses replace matched estimates and remain independent of worker status. Monetary inputs on Finance are decimal USD, stored as integer cents. Agora binds the chosen budget owner to the signed terms. Appointments without an explicit owner use HR.

## 16. Open source and dependencies

| Component | Version | License | Scorecard | Verdict | Rationale |
| --- | --- | --- | --- | --- | --- |
| Next.js | 16.4.6 | MIT | 6.2 | Trial | Tickit default, no package flags in the checked snapshot |
| React and React DOM | 19.3.1 | MIT | Unavailable in package report | Trial | Tickit default, review release updates |
| Paperclip | Reference only | MIT | Unrated | Reject | Study organization control, no runtime dependency |
| Mission Control | Reference only | MIT | Unrated | Reject | Study dashboard visibility, no runtime dependency |

Preserve MIT notices when distributing. No exemplar code is embedded.

## 17. Decisions

See [ADR 0001](docs/adr/0001-local.md) and the [EVP constitution](EVP-CONSTITUTION.md).

## 18. Risks

Shared models can make correlated mistakes. Blind scoring hides prices during review but the person entering data can remember them. The ledger is writable by its OS owner. The director key is a shared local credential without individual identity or recovery. This is unsuitable for public tenancy.

## 19. Glossary

EVP means Executive Virtual Personas. A position is a department's first assessment. An appointment is a local link to a named worker version. A holdout is a separate production sample used to check the audition.
