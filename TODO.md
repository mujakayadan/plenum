# Plenum delivery plan

## Milestones

| ID | Milestone | Exit criteria | Target date (YYYY-MM-DD) |
| --- | --- | --- | --- |
| M1 | Local pilot | Checked local handoff in both apps | 2026-12-13 |

```mermaid
gantt
 title Local pilot
 dateFormat YYYY-MM-DD
 section M1 Local pilot
 E-01 Decision loop :e01, 2026-12-13, 1d
```

## Definition of done

Both workspaces pass pnpm run check, pnpm build and the joint smoke scenario. Production approval requires a separate deployment decision.

## E-01 Decision loop

Test human authority and quality evidence before a provider can be connected.

### T-001 Convene independent assessments

- **Milestone:** M1
- **Depends on:** none
- **Traces:** FR-01, NFR-02, ARCHITECTURE.md §7 Runtime flows
- **Estimate:** 1d

**Acceptance criteria**

- [x] A fixture returns ten default opinions, challenge and synthesis. A failed department prevents completion.

### T-002 Evaluate workers and enforce one-use decisions

- **Milestone:** M1
- **Depends on:** T-001
- **Traces:** FR-02, FR-03, NFR-01, ARCHITECTURE.md §8 Data
- **Estimate:** 1d

**Acceptance criteria**

- [x] Exclude zero-output offers and refuse a second use of a local appointment.

## Release gates beyond the local pilot

- [ ] Run a director-approved live model evaluation and compare dissent quality against a generalist baseline.
- [ ] Move signing and receipt storage to an isolated service before delegating tools to external workers. Validate provider-specific approval, idempotency and reconciliation in Tickit.
- [ ] Verify contract terms, ownership, retention and cancellation for each vendor before enabling external hiring.
- [ ] Complete a restore rehearsal and an access-isolation review before admitting a second operator.
