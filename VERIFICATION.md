# Seed verification record — 19 December 2026

Observed in the build environment using Node 24.24.0 and Git 2.56.1:

| Check | Observed result | Limit |
|---|---|---|
| Component, fixture and protocol tests | 38 passed; 0 failed | Not model-level decision accuracy. |
| Native Codex app-server hook discovery | Five configured hooks discovered with Codex 0.172.0-alpha.2 in a synthetic Git checkout | Registration, not end-to-end model invocation; user still reviews/trusts the hooks normally. |
| Native MCP stdio | Initialization, tool listing and retrieval exercised by tests | Not a live model run. |
| Frozen dashboard HTTP endpoint | HTML, stylesheet, script and JSON endpoint returned HTTP 200; two advisory IDs, four exposure occurrences, two uncovered/incomplete component rows | HTTP and data checks only; visual inspection in the build environment unavailable. |
| Direct public OSV integration | At 22:34 UTC, three sample public version queries succeeded (three complete responses). | Result is time-dependent; no internal asset information was sent. Generated advisory cache is not included in the seed. |
| Privacy hygiene | Reviewed file manifest and searched for known original project identifiers; none found | Maintainer must still review source provenance, ownership and licensing before public release. |

The tests caught an old-handoff identity bug during development; revision-specific records now preserve the old identity and stale-handoff regression passes. Cross-version explicit advisory alias deduplication is also covered.

Unverified: real organization assets, production patching, actual exploitability, model-level comparative results, NVD/KEV integration, Windows native hook trust, long-running availability and full visual/browser QA.
