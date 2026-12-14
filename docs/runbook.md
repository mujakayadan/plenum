# Plenum operator runbook

## Start and stop

Use Node 24+ and pnpm. Run pnpm install --frozen-lockfile, pnpm run check, pnpm build, then pnpm run smoke with port 4310 free. Start with pnpm run observe. Stop the foreground launcher with Ctrl+C. Verify http://127.0.0.1:4310/api/health and the home page. A healthy web process does not prove a model or agent is available.

EVP_ORG defaults to studio. EVP_HOME selects the parent of the organization folder. Default workspace is ~/.openevp/<organization>. Keep loopback and local files private.

## Harness actions

Use pnpm run evp review followed by the fields below. Confirm from a separate interactive terminal using pnpm run evp confirm REVIEW_ID or refuse with decline. Never provide a key to the model.

| Purpose | Fields |
| --- | --- |
| Chair | op=manage action=chair chair=Operations |
| Seat | op=manage action=department role=Creative state=appoint, suspend or dismiss |
| Tools | op=manage action=capabilities role=HR tools=agora,ops-research |
| Memory | op=manage action=note kind=policy, lesson or message, scope, text and message from |
| Acceptance | op=manage action=review id, result=accept or return, note |
| Budget | op=finance operation=limit owner=Organization amount=100 |
| Expense | op=finance operation=expense owner, agent, reference and amount or request ID, reference and amount |
| Void | op=finance operation=void reference |
| Meeting | op=hosted mode=adversarial seats=Product,Engineering brief |
| Schedule | op=settings schedule=off, daily or weekly and preferences |
| Pause / outcome | op=pause id or op=outcome id result |
| R&D | op=research query and draft |
| Assignment | op=approve, execute, reject, revoke, suspend or terminate with id and digest |

Amounts are decimal USD. Positive assignments require monthly organization and department caps. Scheduled meetings use local inference only after 09:00 UTC daily or Mondays when records change. EVP_MODEL selects the Ollama-compatible model on port EVP_INFERENCE_PORT (11434 by default). Per-seat overrides use EVP_MODEL_ followed by uppercase department names with spaces replaced by underscores and RD for R&D. Configure the CLI, worker and MCP environments consistently.

Hosted meetings disclose briefs, applicable notes, preferences, financial totals and responses to Codex. Research uses the Tickit research hub and OPS_MCP_TOKEN, disclosing the query to external indexes. Neither operation runs without a separate director decision. EVP_PORTFOLIO accepts comma-separated organization slugs for read-only totals.

## Incident response and recovery

Stop all writers before copying the organization directory. Check active processes before removing a stale writing lock. Restore a backup to an isolated directory and inspect counts, outstanding grants and receipts before resuming. Never rerun a pending operation blindly. For suspected key disclosure stop access and reconcile pending decisions. Preserve the directory, quarantine the verifier and initialize a fresh key with pnpm run evp init. Revoke unused grants. Roll back using a matched application build and backup.
