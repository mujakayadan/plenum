# 0001. Use an operator-local ledger and explicit grants

## Status

Accepted

## Context

FR-01 through FR-03 require independent analysis, a private trial roster and bounded human decisions across two tools. The operator owns one workstation.

## Decision

Use separate Next.js processes with a shared per-organization JSON ledger. Serialize mutations by directory lock. Sign grants in Forum. Keep model calls outside the lock. Restrict activation to local records.

## Alternatives considered

An external workflow platform adds an account and operating commitments. A database service becomes worthwhile when storage must support multiple writers across hosts. Browser-only storage cannot support an unattended worker.

## Consequences

The applications share a trust boundary and ledger schema. Run the cross-repository smoke test for both builds. The host owner can modify records. A trusted service with independent identity and durable receipts is required before real external actions.
