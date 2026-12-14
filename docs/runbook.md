# Plenum operator runbook

## Start and stop

Use Node 24+ and pnpm. Run pnpm install --frozen-lockfile, pnpm run check, pnpm build, then pnpm run smoke with port 4310 free. Initialize the director with `pnpm run evp init` once. Run `pnpm run evp migrate` on an empty destination to seed it from the organization’s ledger.json if present, or create an empty ledger. Keep the input and hash-named backup private. Start `pnpm run worker` and `pnpm run observe` in separate terminals. Stop each with Ctrl+C. Verify http://127.0.0.1:4310/api/health and the home page. The /api/ready endpoint requires readable storage, a worker pulse within 45 seconds and no emergency halt. Test model availability separately. The Runtime page shows recent jobs, board reviews, objectives, usage and commit hashes.

EVP_ORG defaults to studio. EVP_HOME selects the parent of the organization folder. Default workspace is ~/.openevp/<organization>. Keep loopback and local files private.

## Harness actions

Use pnpm run evp review followed by the fields below. Confirm from a separate interactive terminal using pnpm run evp confirm REVIEW_ID or refuse with decline. Never provide a key to the model.

| Purpose | Fields |
| --- | --- |
| Chair | op=manage action=chair chair=Operations |
| Seat | op=manage action=department role=Creative state=appoint, suspend or dismiss |
| Tools | op=manage action=capabilities role=HR tools=agora,ops-research |
| Memory | op=manage action=note kind=policy, lesson or message, scope, text, optional source and expires (YYYY-MM-DD), plus from for messages |
| Acceptance | op=manage action=review id, result=accept or return, note |
| Budget | op=finance operation=limit owner=Organization amount=100 |
| Expense | op=finance operation=expense owner, agent, reference and amount or request ID, reference and amount |
| Void | op=finance operation=void reference |
| Meeting | op=hosted mode=adversarial seats=Product,Engineering brief |
| Schedule | op=settings schedule=off, daily or weekly and preferences |
| Pause / outcome | op=pause id or op=outcome id result |
| R&D | op=research query and draft |
| Emergency controls | op=halt or resume, op=cancel id=JOB_ID |
| Reconciliation | op=reconcile id=INTERRUPTED_ID evidence="Verified outcome" |
| Policy | op=policy action=limits cap=2500 seats=10 shadow=off dual=off hosted=off externalResearch=off |
| Enrollment | op=policy action=enroll role=operator name=LABEL days=90 publicKey=PUBLIC_KEY |
| Revocation | op=policy action=revoke identity=IDENTITY_ID |
| Objective | op=objective action=create owner=Product label=Adoption baseline=10 target=30 unit=percent due=2027-12-31 |
| Measurement | op=objective action=update id=OBJECTIVE_ID value=15 evidence="Cohort report" |
| Succession | op=objective action=transfer id=OBJECTIVE_ID owner=Operations |
| Assignment | op=approve, execute, reject, revoke, suspend or terminate with id and digest |

Amounts are decimal USD. Positive assignments require monthly organization and department caps. Scheduled meetings use local inference only after 09:00 UTC daily or Mondays when records change. EVP_MODEL selects the loopback model (EVP_ADAPTER=ollama or openai) on port EVP_INFERENCE_PORT (11434 by default). Per-seat overrides use EVP_MODEL_ followed by uppercase department names with spaces replaced by underscores and RD for R&D. Configure the CLI, worker and MCP environments consistently.

Hosted meetings disclose briefs, applicable notes, preferences, financial totals and responses to Codex. Research uses the Tickit research hub and OPS_MCP_TOKEN, disclosing the query to external indexes. Neither operation runs without a separate director decision. EVP_PORTFOLIO accepts comma-separated organization slugs for read-only totals.


## Runtime and meetings

Use `pnpm run evp queue key=planning mode=simulation seats=Product,Finance "brief=Plan the pilot"`. Keys identify a job for its lifetime. Optional priority ranges from 0 to 9, maxAttempts from 1 to 3, and runAt accepts an ISO timestamp within 24 hours. Default priority is 5 and the default is one attempt. Queue capacity is 100 waiting or running jobs. Scheduled meetings use two attempts. A failed local meeting can retry after 30 seconds per attempt. A lost 90-second lease requires reconciliation when completion cannot be established. An interrupted draft never retries automatically. Halt cancels running jobs, pauses collecting meetings and holds queued work. Already transmitted requests may finish. Review outstanding jobs before resuming.

Use independent for sealed assessments, adversarial for an additional challenge and debate for an additional isolated reply from each seat. Simulation uses scripted examples. All invited seats must respond. Hosted rounds support independent and adversarial. A report can include due=YYYY-MM-DD. Use parent=REPORT_ID to reply to its sender or escalate to Board. Replies acknowledge their parent. Overdue reports appear on Runtime and in scheduled briefs. Reports are harness attributions. A source and expiration on a memory note affect what is included in model context. Expired notes remain in history.

## Access and policy

Keep the web process on trusted loopback. Local SQLite allows harness operator actions unless PLENUM_REQUIRE_IDENTITY=1. PostgreSQL requires registered identities for harness tools. Supply PLENUM_DATABASE_URL through a trusted environment for the CLI, MCP process, worker and viewer. Use a dedicated database with a trusted administrator. Run init before starting clients and migrate once per new organization. Database and OS administrators control storage directly. This deployment assumes trusted hosts and does not provide public tenant isolation or web sign-in.

Create each identity with `pnpm run evp keygen PATH` in a private directory. The terminal asks for a separate passphrase and prints the public enrollment fields. Submit an enrollment using `pnpm run evp admin-review` with the fields above when bootstrapping. This director-only command queues a review and still requires confirmation. Operator identities can propose work, observer and reviewer identities can read. Set PLENUM_IDENTITY_FILE and supply PLENUM_IDENTITY_PASSPHRASE privately to the relevant client. Enrollment lasts 1–365 days. Revoke by identity ID.

Enroll at least two independent reviewers before enabling dual control. One active reviewer runs `pnpm run evp endorse REVIEW_ID PATH` after inspecting the terms. The director then confirms the same review. Keep the keys with separate people. Rotate reviewers before expiration. Loss of every reviewer requires administrative recovery from a trusted checkpoint. Pause, halt, cancellation, rejection, grant revocation, suspension and termination remain available to the director alone. Policy changes invalidate signatures on pending reviews.

Policy cap is in US cents per assignment. Seats limits meeting size. Shadow mode blocks approval, execution, hosted meetings and external literature requests. It permits local meetings and internal records. Hosted and externalResearch can be disabled separately. No setting authorizes publishing, purchasing or commitments.

## Incident response and recovery

Run `pnpm run evp doctor` or `pnpm run evp verify` to verify the current state and commit chain. Store the reported head outside the database for comparison. A chain in the same database cannot independently attest to administrator changes.

Use `pnpm run evp backup PATH` to create a consistent workspace checkpoint at a new protected path. Preserve the full database, commit history and director verifier separately. Checkpoints contain private material and a checksum, without encryption or a signature. Restore only trusted copies. Stop writers and point EVP_HOME to an isolated empty location with the same EVP_ORG, or select a separate initialized PostgreSQL database. Run `pnpm run evp restore PATH`, verify the head and inspect counts, receipts and open work. The restore starts a new chain referencing the checkpoint, disables schedules and dual control, clears identities, halts execution, cancels outstanding jobs and invalidates unconsumed grants and reviews. Initialize the destination director if needed. Re-enroll operators and reviewers, restore intended policy and reconcile evidence before approving resume. Roll back using a matched build and database snapshot.
