# Plenum

Executive Virtual Personas for your coding harness. The organization is independent of a project. Product, Engineering, Operations, Sales, Marketing, Finance, HR, Legal, Security and R&D start active. Customer Success, Creative, Intelligence, Infrastructure and Strategy are available by appointment.

## Executive initiative

Start with the original project question. A broad brief brings in every active department. A focused committee can handle a specific issue. Additional questions from inactive specialties are labeled under the active executive covering them.

```sh
pnpm run evp cabinet stage=build purpose=public-benefit,personal "brief=Build an accessible study app"
pnpm run evp cabinet scope=focused "brief=Investigate a runtime timeout"
pnpm run evp status seat=Marketing
```

Use the [project review workflow](docs/runbook.md#project-reviews) for evidence, read-only GitHub visibility checks and scheduled reviews. A cabinet response is a plan. Independent opinions require separate calls.

## Executive tasks

Every live seat supplies a prioritized list or explains why there is no work. Proposals appear after the meeting completes. See [Workforce](http://127.0.0.1:4310/operations#tasks) or run `pnpm run evp tasks state=proposed`. Select drafts and request one scoped director review with `pnpm run evp review op=swarm executor=local tasks=ID1,ID2`. Approval starts independent draft agents, two at a time. Use executor=codex only for authorized hosted processing. See the [approval workflow](docs/runbook.md#executive-tasks).

## Install

Use Node 24+ and pnpm 11.20.0. From this checkout run the following commands. The one-time initialization stores a salted verifier for the active organization. Use a random director key and keep it in a password manager.

```sh
pnpm install --frozen-lockfile
pnpm run check
pnpm build
pnpm run smoke
pnpm run evp init
pnpm run evp migrate
pnpm run observe
```

Run `pnpm run worker` in a second terminal for queued and scheduled meetings. The worker can run while the viewer is closed. Use `pnpm run evp migrate` once per empty destination. SQLite is the default. PostgreSQL, role enrollment, approval policies and restore drills are covered in the [runbook](docs/runbook.md).

The MCP server runs independently of the dashboard. Register node with the absolute path to lib/mcp.ts in any stdio host. For Codex use `codex mcp add plenum -- node /absolute/path/to/plenum/lib/mcp.ts`. Start a fresh session. With LiteMCP on PATH run `pnpm run bundle` to build Codex, Claude Code, Cursor, Antigravity, Gemini CLI, OpenCode and Copilot packages. The bundle check exercises their generated stdio entries against one shared disposable investigation. Keep build paths stable and verify installation separately in each host. Choose one registration method per host. The default packages in `build/core/<host>` expose one skill, plenum-core. Fetch charters through plenum_cabinet and pass them to independent generic workers. To install individual agents and role skills run `pnpm run bundle:expanded` and select the desired files in `build/expanded/<host>`. Codex agent TOMLs are in `build/expanded/codex/.codex/agents`. Choose one profile. Building packages leaves separately installed agents untouched.

## Work from the harness

| Tool | Purpose |
| --- | --- |
| plenum_cabinet | Use scope=focused for two or three active seats, seat=NAME for one charter and scope=full for broad decisions. Pass the selected names as seats when opening a focused review |
| plenum_tasks | List proposed work, acceptance criteria and assignment results by owner, source or state |
| plenum_status | Compact counts and three recent meeting previews. Use view=records for recent activity, seat=NAME for follow-ups or detail=ID for a meeting or assignment |
| plenum_report | Attribute an authorized contribution to a seat in the Observatory |
| plenum_queue | Submit an idempotent local meeting with a priority, start time and retry limit |
| plenum_investigate | Probe Git access, scan GitHub visibility, signal an approved event, open a pinned review, list and read evidence, seal cited positions and close after challenge |
| plenum_meet | Run isolated local opinions or an explicit scripted simulation |
| plenum_assign | Propose internal work with criteria, deadline, dependency and USD estimate |
| plenum_quality | Inspect votes, escalation, director flags and outcomes. Supply id for a LaTeX paper draft |
| plenum_review | Queue a human decision without sending a key through MCP |
| plenum_hr | Search the optional Agora catalog for explicitly listed profiles and roles |

Experiment reports default to research papers in `papers/<slug>/` in the code repository. Read [When Does Debate Improve an AI Committee’s Decision?](papers/plenum-evidence-exchange/main.pdf) or inspect the [source and case data](papers/plenum-evidence-exchange/). See [experiment reporting](docs/runbook.md#experiment-reporting) for draft generation and review.

Try “Use Plenum to identify who should assess a launch, then explain the competing metrics.” A shared conversation is a simulation. A harness report is attributed by the caller. It cannot substitute for a sealed opinion or approval. Set EVP_MODEL and choose EVP_ADAPTER=ollama or EVP_ADAPTER=openai for a compatible loopback server. The chair synthesizes after every seat responds. Adversarial mode adds a challenger. Local debate mode gives each seat an isolated reply before synthesis.

The CLI exposes the same tools without the plenum_ prefix. Run from this checkout.

```sh
pnpm run evp cabinet "brief=Recruit a designer"
pnpm run evp meet mode=simulation seats=Product,Engineering "brief=Evaluate the pilot"
pnpm run evp queue key=pilot mode=simulation seats=Product,Finance "brief=Compare pilot costs"
pnpm run evp assign owner=Product amount=0 "draft=Define adoption criteria"
pnpm run evp status
pnpm run evp review op=approve id=ASSIGNMENT_ID digest=DIGEST
pnpm run evp confirm REVIEW_ID
```

Review the exact fields in your own terminal before entering the hidden director key. Use decline instead of confirm to refuse. Individual plenum_assign activation requires a separate op=execute with the same assignment ID and digest and a new director review. See the [runbook](docs/runbook.md) for all control families.

## Investigate repositories

Register trusted Git roots in the active organization's private `repositories.json` as described in the [runbook](docs/runbook.md#repository-investigations). Start a new MCP session after installing a bundle. Try “Have Product and Engineering independently review the registered service and client repositories, challenge their findings and record the board decision.” The host supplies the independent contexts for interactive reviews. Plenum owns evidence retrieval, citation checks and quorum. For [tracked decisions](docs/runbook.md#tracked-decisions), every seat privately reconsiders the same cited reports. Plenum routes unresolved or material decisions to peer challenge and records a measurable target for director review. Untracked full live reviews compare three strategies per executive, preserve the first findings, collect peer objections and require revised recommendations before creating tasks. The Observatory shows both rounds. Allow for two additional model calls per seat and a challenger in full independent meetings. The Workforce view recommends coaching after returned work. Of the five most recent director reviews per seat, two returns trigger a training recommendation and three prompt a staffing review. Only the director changes appointments.

```sh
pnpm run evp investigate action=probe repos=service,client
pnpm run evp investigate action=open repos=service,client seats=Product,Engineering "brief=Assess adoption risks"
pnpm run evp status detail=INVESTIGATION_ID
```

For identity-bound seats, supply `operators=ID1,ID2` in seat order when opening. Registered operators must use this mode. Each participant needs the assigned identity. Run the [supervised pilot](docs/runbook.md#supervised-pilot) with `pnpm run bundle` and `pnpm run pilot codex`. Compare measured costs with `pnpm run evp economics measurements.json`.

A director can approve a separate autonomous investigation plan for the local worker. It runs without an open harness and requires a configured local model capable of following JSON instructions. Review its schedule, current jobs and evidence counts on Runtime.

## Observe

The [Observatory](http://127.0.0.1:4310/), [Workforce](http://127.0.0.1:4310/operations), [Finance](http://127.0.0.1:4310/finance) and [Runtime](http://127.0.0.1:4310/runtime) refresh on revision and worker availability events. Views are read-only. The scenario calculator is transient. No host transcript or private reasoning is collected. Reports must be submitted explicitly.

[Architecture](ARCHITECTURE.md) · [Plan](TODO.md) · [Constitution](EVP-CONSTITUTION.md) · [MIT](LICENSE)
