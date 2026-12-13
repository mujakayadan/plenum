# Plenum operator runbook

## Deploy

Use Node 24+ and pnpm. Install both projects in sibling directories called plenum and agora. Run `pnpm install --frozen-lockfile`, `pnpm run check` and `pnpm build` in each. Run `pnpm run smoke` in Plenum with ports 4310 and 4311 free. Run `pnpm run suite` from Plenum and keep its terminal open. Only use the numeric loopback URLs printed by the launcher. Do not publish the generated container ports to a public interface.

## Rollback

Stop with Ctrl+C. Copy the organization directory before changing versions. Restore the two matching builds and check both health routes before allowing new decisions. Keep the ledger offline if its schema differs.

## Configuration and secrets

EVP_HOME defaults to ~/.openevp and EVP_ORG defaults to studio. Set the same absolute home and organization in each process. Keep the directory private. Provide EVP_DIRECTOR_KEY through the hidden suite prompt or a protected process environment. Choose a random secret 16 to 200 characters long. Reuse it after restart to verify open approvals. Never put it in the repository. Rotating it invalidates existing signatures. Reject or revoke stale requests and submit fresh ones.

EVP_MODEL selects an operator-installed local chat model. EVP_MODEL_SALES, EVP_MODEL_MARKETING, EVP_MODEL_SECURITY, EVP_MODEL_LEGAL, EVP_MODEL_HR, EVP_MODEL_RD, EVP_MODEL_FINANCE, EVP_MODEL_PRODUCT, EVP_MODEL_ENGINEERING, EVP_MODEL_OPERATIONS, EVP_MODEL_CUSTOMER_SUCCESS, EVP_MODEL_INTELLIGENCE, EVP_MODEL_INFRASTRUCTURE, EVP_MODEL_CREATIVE, EVP_MODEL_STRATEGY, EVP_MODEL_CHAIR and EVP_MODEL_CHALLENGER override it. EVP_INFERENCE_PORT defaults to 11434. Use a trusted local endpoint with the Ollama /api/chat format. No model is bundled.

## Monitoring and alerts

Check /api/health on each port. Review failure events in Forum and worker diagnostics on stderr. If no meeting appears, check cadence, UTC time, changes since last review, model availability and worker uptime. Simulation requires no model. A failed independent round never automatically becomes a simulation.

## Incident response

Stop the processes, preserve the organization folder and withhold external actions. Rotate the director key if it may have been disclosed. If a writer crashed, confirm no writers remain before renaming the abandoned writing directory for inspection. Resume after reviewing the last ledger and receipts. Pause an abandoned collecting round in Forum, then convene a fresh round.

## Backup and restore

Quiesce both apps and worker. Copy the entire organization directory to protected backup storage. Test a restore in a separate EVP_HOME, check pending IDs and reconcile completed actions against receipts. No cloud backup is automatic.

## Disaster recovery

Start from reviewed sources and the most recent reconciled backup. Use a fresh director key and revoke outstanding approvals before resuming. If the ledger is lost, reconstruct from the last backup and operator records. No recovery time guarantee is offered.

## Routine operations

Review pending items before their 24-hour expiry. The schedule is off by default. Daily or Monday runs become eligible at 09:00 UTC on the matching day with changed revision. Each eligible day is attempted once while the worker is running. Missed prior days are skipped. A pause prevents late results from committing. It cannot retract a request already sent. Close searches after recording holdouts and separately suspend or terminate appointments in Forum.
