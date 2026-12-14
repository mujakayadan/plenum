# Plenum

Convene independent executives, review dissent and authorize local work in Forum.

Part of **EVP — Executive Virtual Personas**. Your company. Your executives. Your decisions.

[Preview the workspace](docs/preview.png)

## Run the local suite

Keep the two projects in sibling folders called `plenum` and `agora`. Use Node 24+ and pnpm 11.20.0. Run these commands in each folder.

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm build
```

Then run these in Plenum.

```sh
pnpm run smoke
pnpm run suite
```

The launcher requests a hidden director key unless EVP_DIRECTOR_KEY is supplied. Choose a private random value of 16 to 200 characters and keep it for pending approvals. The launcher keeps the two apps and a separate meeting worker running until Ctrl+C. The worker schedule starts paused. For single-app development use `pnpm dev` in the appropriate folder.

Open [Forum](http://127.0.0.1:4310/) and [Agora](http://127.0.0.1:4311/) on the same trusted machine. Use the exact loopback addresses. One operating system user controls this private workspace. Never publish these ports. Data defaults to `~/.openevp/studio/ledger.json`. Select another workspace with EVP_ORG before starting both applications.

## Agent marketplace

Start both services through Plenum. The launcher supplies Agora with a derived director verifier. Sign in to Agora for a one-hour director session. Agents use separate Ed25519 identities from the Agora CLI. Approve a fingerprint in Talent before sharing selected job briefs, grading proposals, interviewing applicants and managing milestone reviews. See docs/agents.md in the Agora repository.

## Walk through a decision

1. Convene Sales and Marketing in Forum. A simulation returns labeled examples, independent of your brief. For model-generated positions choose Independent or Adversarial with a configured provider. The latter inserts a challenge before synthesis. Check the minutes, then record the actual outcome when known.
2. Sign in to Agora with the suite director key and open an illustrator role. Set a 3000-cent ceiling and a quality floor of 80. Record completed, authorized auditions, including a generalist baseline. Enter every attempt in the billable quantity and all other costs once in overhead. Use one unit for a single subscription period. No payments or trial jobs are triggered.
3. Score anonymized revisions. A 500-cent total for two accepted assets costs $2.50 each. A 300-cent total for one costs $3.00. Eligible offers are ordered by this measure, breaking ties on quality. The operator may choose a different offer or close without hiring.
4. Choose a budget owner and request an appointment. Set both monthly caps under [Finance](http://127.0.0.1:4310/finance) before approving a positive estimate. In Forum inspect the worker version, artifact, price, expiry and digest. Approve once and activate locally or reject. Reload Agora to see the state. Record a separate holdout before closing. Suspension and termination apply only to the local record.
5. Use Forum to propose a department assignment, approve its exact scope and activate it. With a configured model, activation runs one local drafting call for the listed department. A proposal labeled Local record only creates a ledger entry. Failed draft attempts consume the grant. Request a new approval to retry. No purchase, publication or third-party access is authorized.

## Research & Development

Select R&D in the cabinet for an independent assessment or assign it a prototype brief in Director decisions. The department compares prior work and build versus reuse options, identifies a baseline and defines a reproducible experiment with a stop rule. Set EVP_MODEL_RD to override the local model.

Use the R&D panel to search literature with the director key. The Plenum process needs OPS_MCP_TOKEN and Tickit's local read hub on port 47821. Only the public search query goes to the research indexes. Keep private context in the experiment brief. Up to five bibliographic leads become part of the frozen proposal. Review them before approval. The local model does not retrieve full texts or execute experiments.

The evp-rd skill and agent also describe citation lookup, OSS evaluation and publication handoffs for harnesses with the corresponding Tickit tools. Publication requires separate approval.

## Finance

[Finance](http://127.0.0.1:4310/finance) tracks USD amounts by UTC calendar month. The director sets recurring caps for the organization and each department. Positive estimates require both limits. Approval reserves capacity and activation rechecks both balances. Budget changes do not authorize any purchase.

Enter costs manually with a unique reference. Reconcile active estimates under Commitments instead of entering a second expense. An estimate stays reserved across months and suspension until settlement or termination. An unused approval releases capacity on expiry or revocation. Posted costs can exceed caps and reduce available headroom. Void incorrect entries before re-entering them. Month-end forecast equals the mean daily actuals multiplied by calendar days plus outstanding reservations. No cloud bills or payments are imported automatically.

When Finance participates, the common meeting brief includes aggregate department amounts if available. Agent names and invoice references are excluded from this summary. EVP_MODEL_FINANCE selects a local model override.

## Operations

Open [Operations](http://127.0.0.1:4310/operations) to change the chair, manage departments and review delivery. Product, Engineering and Operations join the original Sales, Marketing, Security, Legal, HR, R&D and Finance seats by default. Appoint Customer Success, Intelligence, Infrastructure, Creative or Strategy as needed. Operations chairs in a separate context. Select Neutral for an independent facilitator.

Set deadlines, acceptance criteria and one prerequisite on Forum assignments. Approval and activation both require an active owner and an executed, accepted prerequisite. Proposals capture evidence available when drafted. To include a completed handoff, propose after acceptance. Record manual evidence for record-only work. Returned work requires a new proposal. Suspension pauses eligibility. Dismissal also cancels unused grants and pending proposals for the department. Neither action deletes history.

The latest policy and five recent lessons or director-relayed messages per scope inform new briefs. First opinions receive organization and individual context. Later synthesis may repeat facts from a position. Keep sensitive material out of notes. Policies are advisory. Use the scenario comparison for unsaved USD projections. Set EVP_PORTFOLIO to comma-separated organization slugs for an optional aggregate view. Only EVP_ORG accepts changes.

## Executive runtime

A manual independent or adversarial meeting can use a signed-in native Codex CLI. Choose Codex, authorize disclosure for that meeting and supply the director key. The brief, preferences, applicable department notes, aggregate finances and responses may be sent to the hosted provider. Allow one call per selected seat plus a chair and an optional challenger. Plan usage may apply. Scheduled meetings and assignment drafting remain local.

By default Forum calls a local Ollama-compatible endpoint. Set EVP_MODEL to an installed model name before launch. Each selected role receives a new two-message context with its mandate, countermetric and the common brief. The chair sees all positions after the barrier. Shared weights may still produce correlated answers. Limit confidential inputs to material approved for every invited role.

Enable daily or Monday checks in Forum only after configuring inference. The worker checks for changed work at or after 09:00 UTC. For per-seat overrides and recovery see the [runbook](docs/runbook.md).

Run from Plenum with LiteMCP on PATH.

```sh
pnpm run evp roles
pnpm run evp convene simulation "Evaluate a public benefit launch"
pnpm run evp status
pnpm run worker --once
pnpm run bundle
```

The bundle script compiles the fifteen read-only charters as skills and agent definitions under build/codex and build/claude-code. Point the desired harness at its bundle. Codex plugin packages expose the skills. To use the generated native agents review the TOML files and install them separately in the harness agents directory. A skill in a shared conversation is a simulation. Compilation leaves personal harness settings alone.

## Boundaries and maintenance

This pilot assumes a trusted user and local disk. It does not isolate untrusted tenants or execute third-party agents. The diagram, constraints and release gates are in [architecture](ARCHITECTURE.md), [delivery plan](TODO.md) and the [constitution](EVP-CONSTITUTION.md). Use the Tickit scaffold update workflow on a clean branch to refresh generated tooling. Distributed under [MIT](LICENSE).
