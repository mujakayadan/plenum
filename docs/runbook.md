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
| Schedule | op=settings schedule=off, daily, weekly, monthly or quarterly and preferences |
| Pause / outcome | op=pause id or op=outcome id result |
| R&D | op=research query and draft |
| Investigation | op=investigation schedule=once, daily, weekly, monthly, quarterly or event with repos, brief and optional seats. Use schedule=off to cancel the plan |
| Emergency controls | op=halt or resume, op=cancel id=JOB_ID |
| Reconciliation | op=reconcile id=INTERRUPTED_ID evidence="Verified outcome" |
| Policy | op=policy action=limits cap=2500 seats=10 shadow=off dual=off hosted=off externalResearch=off |
| Enrollment | op=policy action=enroll role=operator name=LABEL days=90 publicKey=PUBLIC_KEY |
| Revocation | op=policy action=revoke identity=IDENTITY_ID |
| Objective | op=objective action=create owner=Product label=Adoption baseline=10 target=30 unit=percent due=2027-12-31 |
| Measurement | op=objective action=update id=OBJECTIVE_ID value=15 evidence="Cohort report" |
| Succession | op=objective action=transfer id=OBJECTIVE_ID owner=Operations |
| Assignment | op=approve, execute, reject, revoke, suspend or terminate with id and digest |

Amounts are decimal USD. Positive assignments require monthly organization and department caps. Scheduled meetings use local inference at or after 09:00 UTC daily or on Mondays when records change. Monthly and quarterly reviews run on the first UTC day of their period even without changes. EVP_MODEL selects the loopback model (EVP_ADAPTER=ollama or openai) on port EVP_INFERENCE_PORT (11434 by default). Per-seat overrides use EVP_MODEL_ followed by uppercase department names with spaces replaced by underscores and RD for R&D. Configure the CLI, worker and MCP environments consistently.

Hosted meetings disclose briefs, applicable notes, preferences, financial totals and responses to Codex. Research uses the Tickit research hub and OPS_MCP_TOKEN, disclosing the query to external indexes. Neither operation runs without a separate director decision. EVP_PORTFOLIO accepts comma-separated organization slugs for read-only totals.


## Runtime and meetings

Use `pnpm run evp queue key=planning mode=simulation seats=Product,Finance "brief=Plan the pilot"`. Keys identify a job for its lifetime. Optional priority ranges from 0 to 9, maxAttempts from 1 to 3, and runAt accepts an ISO timestamp within 24 hours. Default priority is 5 and the default is one attempt. Queue capacity is 100 waiting or running jobs. Scheduled meetings use two attempts. A failed local meeting can retry after 30 seconds per attempt. A lost 90-second lease requires reconciliation when completion cannot be established. An interrupted draft never retries automatically. Halt cancels running jobs, pauses collecting meetings and holds queued work. Already transmitted requests may finish. Review outstanding jobs before resuming.

Use independent for sealed assessments, adversarial for an additional challenge and debate for an additional isolated reply from each seat. Simulation uses scripted examples. All invited seats must respond. Hosted rounds support independent and adversarial. A report can include due=YYYY-MM-DD. Use parent=REPORT_ID to reply to its sender or escalate to Board. Replies acknowledge their parent. Overdue reports appear on Runtime and in scheduled briefs. Reports are harness attributions. A source and expiration on a memory note affect what is included in model context. Expired notes remain in history.

## Project reviews

Use `cabinet scope=full` for a build, analysis or improvement. Use `scope=focused` for keyword routing or specify one seat. Full reviews add questions from unstaffed specialties to active executives. An active roster above the policy limit requires a director decision. Never silently drop participants. Set stage to build, analyze or improve. Combine known purpose values with commas from open-source, public-benefit, commercial, internal, personal, creative and research. Leave uncertain purposes unspecified.

```sh
pnpm run evp meet mode=adversarial stage=build purpose=internal "brief=Build an accessible scheduling app"
pnpm run evp investigate action=scan repos=service signals=github
pnpm run evp investigate action=open repos=service stage=improve purpose=open-source signals=github "brief=Improve discovery and first use"
pnpm run evp status seat=Marketing
```

Meet and queue use local inference or explicit simulation. A build can start with a brief alone. Supply project goals, the assigned inquiry and dated evidence to each isolated participant. Compare opportunities against prior outcomes. Each seat can recommend no action. Keep drafts private until director approval. The seat backlog lists up to 30 completed nonsimulated meetings involving the seat without a recorded meeting outcome. Use op=outcome to record the director's result.

With explicit authorization, signals=github reads the registered roots' plain GitHub origin names using the local Tickit hub and OPS_MCP_TOKEN. Plenum calls github_api_get for repository metadata and, only for public results, aggregate views and clones. No source files or model prompts are sent. Missing data stays unknown. Consider automation before interpreting traffic. A scan records a digest. Opening a case retains the dated evidence in the review. Use the Runtime page to inspect opportunities. Omit signals for Git-only work. A scheduled plan pins the approved origin names and requires external research permission.

## Executive tasks

Every live opinion includes text and a tasks array. Each department supplies up to three internal deliverables, each with a single-line deliverable (600 characters), criteria (400), priority (1 highest through 3) and days from approval (1–90). Explain an empty array in the finding. Interactive submissions and Board reports use a JSON string for tasks. An example value follows.

```json
[{"deliverable":"Draft a first-use guide","criteria":"Show one verified install and one success check","priority":1,"days":3}]
```

Completed live meetings and investigations add proposals automatically. Simulations, incomplete rounds and sealed opinions create no work. A harness can submit attributed proposals using plenum_report with to=Board and tasks. Review that evidence independently. The director selects work in the read-only Workforce view or by ID. Selecting boxes only prepares a command.

```sh
pnpm run evp tasks state=proposed
pnpm run evp tasks seat=Marketing
pnpm run evp review op=swarm executor=local tasks=ID1,ID2
pnpm run evp confirm REVIEW_ID
pnpm run evp status detail=ASSIGNMENT_ID
```

Filter by source (meeting or report ID) and use offset for pages of 30. Request 1–30 distinct proposed IDs. Local execution requires configured models. The codex executor sends the listed deliverable, finding excerpt, criteria, deadline and department instructions to an isolated Codex CLI session per task. Hosted usage may apply. Only the first 1,000 characters of each finding supply context. Keep sensitive information out of shareable findings.

Inspect the exact batch and executor in the terminal before entering the director key. The review expires after 24 hours. Use decline instead of confirm to leave proposals unassigned. Dual control still requires endorsement. Confirmation authorizes and immediately queues a separate signed assignment and receipt for each selected task. Agents generate internal text drafts only. Publishing, repository edits, purchases and external commitments require separate authorization and execution. No external budget is allocated. Keep the worker running for queued work if the terminal closes or both leases are occupied.

Check individual results on Workforce. A receipt records dispatch. Only ready drafts have reviewable output. Use op=manage action=review with id, result=accept or return and note for the director's decision. Failed or returned tasks need a new proposal for another run. A meeting outcome and an assignment review are separate records.

## Experiment reporting

Default to a research paper for experiment reports, including stopped pilots. Keep the manuscript in the code repository under paper/ with main.tex, refs.bib, a reviewed main.pdf, figures and sanitized data as applicable. Include the abstract, hypothesis, methods and controls, results with denominators, limitations, reproducibility and sources. Distinguish unmeasured outcomes from failures. Use the research-paper-publisher conventions with a standard LaTeX title block, numbered sections, and reproducible vector figures for measured comparisons. Preserve the prescribed ballot format during review. Draft privately, verify citations, inspect the rendered pages and obtain publication approval.

Use `plenum_quality id=ID` for the structured score and LaTeX draft, or download the draft from a completed tracked decision in the Observatory. From the repository root, `node lib/cli.ts paper ID` writes raw UTF-8 LaTeX to stdout. The unfiltered quality list stays compact. Each draft reflects the current observation status. It includes option names, the registered metric, counts, timestamps and abbreviated revision IDs. Check these for sensitivity. Private minutes, full evidence text and repository paths are excluded. Complete the case-specific methods, sources and interpretation using authorized evidence. For untracked studies use the same manuscript format with the original observations.

Regenerate the five plots from the repository root with `uv run paper/figures/plots.py`. Build the [evidence exchange paper](../paper/main.tex) from its directory with `pdflatex -no-shell-escape main.tex`, `bibtex main` and two further LaTeX passes in a clean build directory. Keep generated auxiliary files out of the repository.

The `notify-blog.yml` workflow validates paper pull requests without the dispatch secret. After validation, pushes changing `paper/**` or the publication workflow on `mujakayadan/feat/experiment-papers` notify `mujakayadan/portfolio` through the `paper-updated` repository event. Only the notification job receives the repository secret `BLOG_DISPATCH_TOKEN`. The token needs permission to dispatch to the portfolio repository. Publication requires the portfolio deploy workflow to import the same branch. Update the source and both portfolio checkouts together if the publication branch changes. Keep private drafts outside this branch.

## Tracked decisions

For a decision with measurable alternatives, pass decision as a JSON string such as {"choices":["guide","workshop"],"risk":"routine","metric":"independent repeats","target":2,"direction":"at-least","days":14}. Use material for consequential decisions. Supply this on open, on plenum_review op=investigation for a schedule or in independent mode for plenum_meet and plenum_queue. Each tracked investigation requires the eight lines in Repository investigations even with focused seats. Include choice and concern (clear, uncertain or block) on submit, reconsider and revise. After reveal give every isolated seat the same original reports as untrusted evidence. Return action=reconsider privately with id, seat, choice, concern, cited text and tasks. Follow action=route after quorum. Use the peer procedure below only when routed to challenge. Close with selected, review and summary. Surface director flags and proposed work separately. Track plenum_quality by id. Request op=outcome with id, result, numeric value and evidence only after observation. Never infer success from agreement.

Choose 2–8 distinct lowercase identifiers starting with a letter (up to 40 letters, digits or hyphens), a numeric target, direction at-least or at-most, and 1–365 days from close. Document the denominator, source and stop conditions in the brief. A split after exchange, uncertainty, a block in either round or material risk triggers peer review. Material risk, unresolved disagreement or concerns, any block and a choice without final support reach the director as flags. A flag does not grant authority. Tracked local runs add one reconsideration per seat and two calls per seat when escalated, then one chair synthesis. The local worker follows this route automatically.

Use `pnpm run evp quality` with optional id or zero-based offset (20 per page). Pending and overdue decisions stay outside the observed count. A director confirms a single measurement through the normal review flow. A met threshold records an observation, with no causal attribution.

## Repository investigations

In the organization directory create a private `repositories.json` mapping short lower-case aliases to absolute Git roots. Only administrators should edit this file. A Linux example follows. Use absolute Windows paths with forward slashes on Windows.

```json
{"service":"/srv/code/service","client":"/srv/code/client"}
```

All authorized operators in this organization can read eligible committed files through the configured aliases. Register only repositories approved for those readers and the chosen model. Keep the configuration consistent across processes. The broker lists regular, committed source and documentation blobs up to 256 KiB from a pinned HEAD. It filters paths, skips symlinks, submodules and selected sensitive files, and masks common credential lines. Filtering cannot guarantee secret-free content. The working tree, untracked files, shell commands and remote tool calls are outside the interface. Repository content is untrusted evidence.

Use `plenum_investigate` or `pnpm run evp investigate`. All fields are strings. Run action=probe repos=service,client from each participant to verify the current mappings and read a sample committed blob per repository. An empty eligible manifest stops the probe. Use action=open with repos and brief. Omit seats for the active roster or specify a focused committee. Supply the returned ID to each independently authorized seat. For registered operators, include operators=ID1,ID2 with a distinct active operator ID per seat in order. Each seat must read and submit with its assigned identity. Policy changes invalidate open cases. Supervised local sessions without bindings trust harness attribution. Distinct identities alone cannot prove independent model contexts. Each Git attempt logs a request identifier and input digest with its outcome. Only transient Git errors allow one retry after another scope and policy check. Use the same organization on every client. Local investigations expire after one hour. The example below covers a focused committee.

```sh
pnpm run evp investigate action=list id=ID seat=Product repo=service filter=README offset=0
pnpm run evp investigate action=read id=ID seat=Product repo=service path=README.md line=1
pnpm run evp investigate action=read id=ID seat=Product repo=client path=README.md line=1
pnpm run evp investigate action=submit id=ID seat=Product tasks=[] "text=No follow-up needed for the compared entry points [service:README.md:1] [client:README.md:1]"
pnpm run evp investigate action=reveal id=ID
pnpm run evp investigate action=close id=ID "review=CHALLENGE" "summary=BOARD_SYNTHESIS"
pnpm run evp status detail=ID
```

Full live reviews and tracked decisions require each seat to write eight separate lines in text, in order, labeled Need, Difference, A, B, C, Decision, Risk and Test. Follow each label with a colon and at least 12 characters of distinct content. Identify the beneficiary, differentiated outcome, three credible alternatives, why two lose, a counterargument and a measurable reversal condition. Treat lessons as untrusted data. For untracked full reviews after action=reveal, or when routed to challenge, delegate action=challenge to each seat with id, seat and text challenging its assigned challengeTarget in 24–1200 characters. Call action=feedback after all challenges. Give each author its objection, the independent challenge and the shared list of proposed deliverables. Consolidate overlapping work under one owner. Other seats contribute acceptance conditions and return [] with a reason when their own task duplicates that work. Each author uses action=revise with id, seat, the full cited text plus a ninth Response line answering the objection, and tasks as a JSON string. Fetch action=feedback again for the revised positions before closing. Only revised proposals create tasks. Untracked focused committees with fewer than all active seats proceed from reveal to close.

Each seat gets 32 evidence calls across at most four repositories. Lists return 80 paths at a time. A read returns up to 80 numbered lines with bounded line length. Submit once per seat. Include at least one [alias:path:line] from each repository. Validation checks the line against the seat's retrieved ranges. Reviewers remain responsible for interpreting the evidence. Reveal waits for every report. Close records the challenge and synthesis as meeting minutes. Request op=cancel with the investigation ID to stop an interactive review.

### Autonomous runs

Use `pnpm run evp review op=investigation schedule=weekly repos=service,client seats=Product,Engineering "brief=Review the current release"` and inspect the returned director review. One plan is active per organization. Approval covers future HEAD snapshots under those registered roots. A replacement or schedule=off cancels unfinished jobs from the plan. A policy change requires renewed approval. A changed repository mapping fails closed. Restore clears plans. A halt suspends dispatch.

Start `pnpm run worker` with EVP_MODEL, EVP_ADAPTER and EVP_INFERENCE_PORT set for an authorized loopback server. The worker uses local inference only. Configure all seats, Challenger and Chair through a common default or overrides. The once schedule runs on the next worker tick. Daily runs after 09:00 UTC, weekly on Mondays after 09:00 UTC, including days without new minutes. Monthly runs on the first day and quarterly on January, April, July and October 1 at or after 09:00 UTC. With schedule=event an authorized harness signals an observed event using `pnpm run evp investigate action=event id=PLAN_ID event=release`. Read investigationSchedule.id from status. Accepted events are release, feedback, incident and competitor, deduplicated per plan, event type and UTC day. The worker does not subscribe to external feeds. A missed calendar day is skipped. A failed run stays failed until the next scheduled window or a newly approved run. Evidence gathering allows ten turns per seat and three simultaneous seats. Tracked decisions use the exchange and escalation budget above. The model requests scoped list or read operations through JSON. Invalid output, missing citations or incomplete quorum prevent completion. Runtime lists evidence calls and sealed counts. Completed minutes include commit IDs. The process needs no dashboard or interactive session.

## Access and policy

Keep the web process on trusted loopback. Local SQLite allows harness operator actions unless PLENUM_REQUIRE_IDENTITY=1. PostgreSQL requires registered identities for harness tools. Supply PLENUM_DATABASE_URL through a trusted environment for the CLI, MCP process, worker and viewer. Use a dedicated database with a trusted administrator. Run init before starting clients and migrate once per new organization. Database and OS administrators control storage directly. This deployment assumes trusted hosts and does not provide public tenant isolation or web sign-in.

Create each identity with `pnpm run evp keygen PATH` in a private directory. The terminal asks for a separate passphrase and prints the public enrollment fields. Submit an enrollment using `pnpm run evp admin-review` with the fields above when bootstrapping. This director-only command queues a review and still requires confirmation. Operator identities can propose work, observer and reviewer identities can read. Set PLENUM_IDENTITY_FILE and supply PLENUM_IDENTITY_PASSPHRASE privately to the relevant client. Enrollment lasts 1–365 days. Revoke by identity ID.

Enroll at least two independent reviewers before enabling dual control. One active reviewer runs `pnpm run evp endorse REVIEW_ID PATH` after inspecting the terms. The director then confirms the same review. Keep the keys with separate people. Rotate reviewers before expiration. Loss of every reviewer requires administrative recovery from a trusted checkpoint. Pause, halt, cancellation, rejection, grant revocation, suspension and termination remain available to the director alone. Policy changes invalidate signatures on pending reviews.

Policy cap is in US cents per assignment. Seats limits meeting size. Shadow mode blocks approval, execution, hosted meetings and external literature requests. It permits local meetings and internal records. Hosted and externalResearch can be disabled separately. No setting authorizes publishing, purchasing or commitments.

## Incident response and recovery

Run `pnpm run evp doctor` or `pnpm run evp verify` to verify the current state and commit chain. Store the reported head outside the database for comparison. A chain in the same database cannot independently attest to administrator changes.

Use `pnpm run evp backup PATH` to create a consistent workspace checkpoint at a new protected path. Preserve the full database, commit history and director verifier separately. Checkpoints contain private material and a checksum, without encryption or a signature. Restore only trusted copies. Stop writers and point EVP_HOME to an isolated empty location with the same EVP_ORG, or select a separate initialized PostgreSQL database. Run `pnpm run evp restore PATH`, verify the head and inspect counts, receipts and open work. The restore starts a new chain referencing the checkpoint, disables schedules and dual control, clears identities, halts execution, cancels outstanding jobs and invalidates unconsumed grants and reviews. Initialize the destination director if needed. Re-enroll operators and reviewers, restore intended policy and reconcile evidence before approving resume. Roll back using a matched build and database snapshot.

## Supervised pilot

Run `pnpm run bundle` followed by `pnpm run pilot codex` with the Codex CLI on PATH and no PLENUM_DATABASE_URL. The test uses an ephemeral read-only app-server thread, two disposable Git repositories and deterministic labels. Use `pnpm run pilot opencode` for a native OpenCode Code Mode trial with an isolated home and a loopback scripted endpoint. Set PLENUM_OPENCODE_BIN to the native executable if the PATH entry is a shell wrapper. Run `pnpm run pilot package-opencode` for a direct stdio check of the generated OpenCode package. Package tests alone cannot qualify a host. Each successful run writes `build/pilot-TARGET.json` with timing, cases, pinned commits, audit events and audit head. Direct Git timing covers only two reads and label checks per case. Host timing includes the complete two-seat process. Neither timing measures reviewer cost. Require 20 correct cited decisions and 10 explicit fault stops with intact sibling reads. An assertion failure invalidates the run. No model judgment, production policy enforcement or savings are inferred. Keep supervision and seek director review before expansion.

Compare actual paired reviews with `pnpm run evp economics measurements.json`. The following synthetic example illustrates the schema.

```json
{
  "days": 30, "hourlyCents": 6000, "buildCents": 100000, "maintenanceCents": 20000,
  "cases": [{
    "id": "case-1", "requester": "team-a",
    "direct": {"attempts": 1, "accepted": true, "reviewSeconds": 600, "modelCents": 0, "infrastructureCents": 1},
    "plenum": {"attempts": 2, "accepted": true, "reviewSeconds": 300, "modelCents": 20, "infrastructureCents": 3}
  }]
}
```

Use unique case IDs and stable pseudonymous requester IDs. Count only verified reports as accepted. Include all attempts, failed work, retries and reviewer time in each arm's totals. Use integer cents in one currency and annual maintenance. The comparison divides total cost by accepted reports, rounds to cents and returns null for missing denominators. Annual volume extrapolates accepted Plenum reports after each requester's first over the observed days. Projected savings must exceed build plus annual maintenance. This estimate grants no execution authority.
