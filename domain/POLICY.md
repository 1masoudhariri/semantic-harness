# Application exposure policy (fictional reference organization)

Scope: a synthetic private-company asset portfolio. The demo is not an actual company security assessment. Public advisory feeds contain external evidence; they are not company authority.

## Domain invariants

- INV-001: An advisory identifier is not an application exposure; exposure requires a specific observed deployment, component identity/version and matching advisory evidence.
- INV-002: A patch becoming available, a ticket closing, or a build succeeding is not evidence of production deployment.
- INV-003: Verified remediation requires an exact affected occurrence, successful remediation deployment to the same environment, a later complete verification observation and matching advisory identity; missing, stale or conflicting evidence is not verified.
- INV-004: A mitigation or an accepted risk is not verified remediation, and must remain distinguishable from an eliminated exposure.
- INV-005: One advisory affecting multiple deployments creates multiple exposure occurrences; duplicate advisory aliases do not create additional vulnerabilities.
- INV-006: A scan result with no matches means no matches in the observed source and scope; failed, incomplete or stale retrieval must not be reported as clean.
- INV-007: Proposed domain terms, alias changes and new rules are drafts until reviewed and committed. The runtime must not silently overwrite the canonical registry.
- INV-008: A handoff must be reconciled if its knowledge revision changes; scope must be confirmed again, and review receipts and permissions cannot transfer.
- INV-009: External advisory services receive only explicitly approved public package identifiers and versions, never application names, hostnames, internal inventory or private package identifiers.

## Review workflow

A decision receipt is review-only. This demo has no patch deployment, incident closure, vulnerability scanner exploitation, or real company asset modification capability. Newly proposed definitions require a unique source excerpt, scenario, alternatives and affected concepts. A human reviews and commits approved changes with regression tests. No automatic policy promotion.

For ambiguous requests such as "is it patched?", ask which application/deployment/environment and whether the user means fix availability, observed rollout, or verified remediation when that distinction changes the decision.
