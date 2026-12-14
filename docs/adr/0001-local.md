# 0001. Independent organization storage and human authority

## Status

Accepted

## Context

FR-01 through FR-03 require independent operation on a trusted workstation.

## Decision

Read-only Next.js Observatory, stdio tools, terminal confirmation and a scheduler. The optional HR adapter consumes only Agora’s catalog. A director enters the key into an interactive terminal after inspecting the requested operation. A salted verifier is stored per organization. Review IDs expire after 24 hours and can only be consumed once. Assignment grants bind the digest and require a separate activation. No MCP tool accepts the key or executes a director request. Serialize organization updates in SQLite or PostgreSQL transactions. Run a leased worker independently of the viewer. Use an explicitly listed catalog for cross-product discovery.

## Alternatives considered

A shared store couples startup, permissions and recovery. A hosted broker requires additional identity and operational controls.

## Consequences

Each product has its own backup and tests. The host owner remains trusted. There is no cross-product payment, approval or implicit transfer of private evidence.
