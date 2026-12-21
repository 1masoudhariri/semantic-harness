# Semantic Harness

**Domain-aware context engineering for agentic software development.**

Semantic Harness is a headless middleware prototype for coding agents. It injects decision-scoped project knowledge through native lifecycle hooks, makes material ambiguity visible, binds session context to versioned project memory, reviews specific domain invariants and stages human-reviewed knowledge proposals. The reference project is an entirely fictional enterprise Application Security Intelligence Dashboard: synthetic application assets combined with read-only public vulnerability intelligence.

## Status

Early research alpha, not a production security tool or a general security boundary. All inventory, deployments, benchmark advisories, and remediation evidence are synthetic; public OSV results in live mode are real advisory data matched only to sample public package versions. The threat-intelligence connector does not deploy patches, perform exploitation, scan company networks, or update an actual company's records. Neither a version match nor an absence of matches establishes exploitability or safety.

## Run locally

Requires Node.js 24+, Git and, for agent integration, a hook-capable local Codex CLI. Runtime and tests use Node built-ins only.

```powershell
npm test
npm run dashboard
```

Open <http://127.0.0.1:5188>. The default is a frozen, explicitly synthetic benchmark snapshot. The dashboard distinguishes two distinct synthetic advisory IDs from four deployment-component occurrences, shows incomplete/uncovered components, and exposes separate remediation-review fixtures.

To query OSV directly and poll every 60 seconds:

```powershell
npm run sync:osv
npm run dashboard:live
```

The live mode contacts the fixed OSV public endpoint `https://api.osv.dev/v1/query`, deduplicating and querying only explicitly allowlisted public npm package/version coordinates from the synthetic inventory. It does not send application names, environments, deployment IDs or private identifiers. It marks failed/incomplete/stale responses unknown, rather than equating them to a clean inventory. The cache at `semantic-cache/osv.json` is ignored by Git. Public advisory publication/indexing delays still apply; polling frequency is not a guarantee of disclosure freshness. NVD and CISA KEV correlation, additional ecosystems, SBOM import and vendor backport-aware resolution are future milestones.

Sources:
- OSV query API: <https://google.github.io/osv.dev/api/>
- NIST National Vulnerability Database: <https://nvd.nist.gov/>
- CISA Known Exploited Vulnerabilities: <https://www.cisa.gov/known-exploited-vulnerabilities-catalog>
- CycloneDX SBOM: <https://cyclonedx.org/capabilities/sbom/>

## Native Codex, no separate chat interface

1. Review `.codex/config.toml`, `.codex/hooks.json` and the associated scripts before trusting them.
2. Commit the reviewed files in this standalone repository. The runtime reads domain policy and benchmark evidence from the committed local revision (default HEAD); uncommitted edits are not authoritative. The commit is a prototype review boundary, not proof of organizational approval.
3. Launch `codex` from the standalone checkout. Use `/hooks` to review and trust the five installed hooks only after inspection, and `/mcp` to confirm `semantic_harness` is available. Do not bypass trust checks. Check `codex mcp list` from PowerShell if needed.
4. Ask normal questions, such as "Is Order Processing patched?" and "Does a staging deployment establish production remediation?" The returned context includes candidate meanings and applicable domain rules. If ambiguity is material, the agent should request clarification. Session bindings are explicit, revision-bound, and never transfer permissions.

```powershell
npm run semantic:context -- "Is it patched?"
npm run semantic:review -- staging-only
npm run semantic:review -- verified-same-occurrence
```

The CLI context command reads local working files for diagnostics only. Native middleware uses the committed revision. Review-only results never authorize action or prove an actual patch; all plan evidence currently comes from frozen synthetic cases.

### Runtime boundaries

- **SessionStart / UserPromptSubmit / SubagentStart:** select relevant domain context. A conservative lexical recognizer identifies aliases and competing senses; it is not a semantic oracle.
- **PreToolUse:** denies recognizable direct editor/patch operations on governed knowledge and remediation-evidence files. It does not cover indirect shell writes, all tools, external processes or human edits.
- **Stop:** requests correction when a recognized guarded operation was denied.
- **MCP:** retrieval, explicit scope confirmation, same-revision handoff, synthetic/live exposure inspection, structured fixture remediation review, evidence-linked proposal staging.
- **Governance:** a human reviews proposed terminology and invariant changes, updates the registry through a reviewed commit, and reruns tests. No autonomous promotion or deployment. A new revision invalidates the prior session scope; old handoff record identifiers remain distinct and are rejected.

Domain registry and policy: `domain/registry.json`, `domain/POLICY.md`. Local session records live in Git metadata and are not committed; there are no retained prompts, tokens, transcripts or live secrets.

## Architecture

```mermaid
flowchart TD
  U[Developer or task agent] <--> C[Native Codex agent harness]
  C <--> H[Lifecycle hooks and MCP]
  H <--> K[Governed domain registry and context]
  H <--> S[Session scope and draft proposals]
  H <--> R[Review-only invariant evaluator]
  R <--> F[Synthetic inventory and evidence fixtures]
  O[Public OSV service] --> I[Read-only intelligence connector]
  I --> D[Local advisory snapshot]
  F --> A[Occurrence matching]
  D --> A
  A --> B[Application Security Intelligence Dashboard]
```

The application dashboard visualizes the **reference project's** domain, not an alternative Codex frontend.

## Research protocol

Freeze fixture snapshots, source revision, agent model/client configuration, task prompts and independent expected outcomes. Compare stock agent, retrieval-only augmentation and full middleware over held-out task families. Score exact domain decisions, material clarification, false approval/denial, stale handoff rejection, evidence-bound proposal staging and resource overhead separately from end-to-end task outcomes. The initial tests are component and protocol tests; no causal efficacy or production enforcement claim is made.

## Repository and release hygiene

Keep the development remote scoped to the intended independent repository. Configure Git's repository-specific commit identity using the correct account's verified or GitHub no-reply email. Do not commit credentials, tokens, generated caches, private asset data, session state, or unrelated repository history. Do not run live-mode polling without consent. The maintainer must confirm copyright ownership and licensing before publishing the source; this seed archive does not replace a pre-existing repository LICENSE.


## Research paper and citation

**Masoud Hariri.** *Semantic Harness: Domain-Aware Context Engineering for Agentic Software Development.* Research preprint, version 1.4 (December 21, 2026). [Read the open-access preprint (DOI: 10.5281/zenodo.25476736)](https://doi.org/10.5281/zenodo.25476736).

- [Research alpha release v0.1.0-alpha.1](https://github.com/1masoudhariri/semantic-harness/releases/tag/v0.1.0-alpha.1), with source archives and release notes.
- Tested reference commit: [`bf58e818dc815c7bdd522b060ba5bc6f67533e91`](https://github.com/1masoudhariri/semantic-harness/tree/bf58e818dc815c7bdd522b060ba5bc6f67533e91).
- [Citation metadata](CITATION.cff) and [verification record](VERIFICATION.md). Use the repository’s **Cite this repository** control to cite the software.

The 38 automated tests and live public vulnerability queries establish bounded implementation feasibility, not model-level accuracy improvements or production effectiveness. The comparative evaluation remains proposed. The illustrated interactive glossary UI is a design concept, not a shipped native Codex feature. The released source archive is preserved on Zenodo: [Software DOI 10.5281/zenodo.25476638](https://doi.org/10.5281/zenodo.25476638).
