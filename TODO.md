# Plenum delivery plan

## Milestones

| ID | Milestone | Exit criteria | Target date (YYYY-MM-DD) |
| --- | --- | --- | --- |
| M1 | Standalone operation | Independent build and smoke tests | 2026-12-14 |

```mermaid
gantt
 title Standalone pilot
 dateFormat YYYY-MM-DD
 section M1 Local pilot
 E-01 Local workflow :e01, 2026-12-14, 1d
```

## Definition of done

Pass type checks, unit tests, production build, smoke scenario and plugin compilation.

## E-01 Local workflow

The harness requests independent opinions and preserves dissent. The director reviews a specific proposal in a separate terminal. The Observatory reads outcomes.

### T-001 Convene sealed assessments and show reports

- **Milestone:** M1
- **Depends on:** none
- **Traces:** FR-01, NFR-01, ARCHITECTURE.md §7 Runtime flows
- **Estimate:** 1d

**Acceptance criteria**

- [x] Convene sealed assessments and show reports in the standalone pilot.

### T-002 Require director review for changes

- **Milestone:** M1
- **Depends on:** none
- **Traces:** FR-02, NFR-01, ARCHITECTURE.md §7 Runtime flows
- **Estimate:** 1d

**Acceptance criteria**

- [x] Require director review for changes in the standalone pilot.

### T-003 Keep every Observatory page read-only

- **Milestone:** M1
- **Depends on:** none
- **Traces:** FR-03, NFR-01, ARCHITECTURE.md §7 Runtime flows
- **Estimate:** 1d

**Acceptance criteria**

- [x] Keep every Observatory page read-only in the standalone pilot.

## Release gates

- [ ] Review isolation and recovery before admitting untrusted users.
- [ ] Verify commercial terms before enabling paid external execution.


- [x] Verify SQLite and PostgreSQL transaction recovery, concurrency and exclusive job claims.
- [x] Verify reviewer endorsements, emergency controls, local debate, objectives and live observation.
- [x] Exercise the shared investigation workflow through seven generated MCP entry points.
- [ ] Check clean-install delegation, model independence, trust and provider readiness in each actual host.
- [ ] Exercise the CI matrix and restore procedures on deployment hosts.
- [ ] Integrate an organization identity provider and managed service identities before remote team access.
- [ ] Prove retention limits, capacity, failover, monitoring and recovery targets on production infrastructure.
