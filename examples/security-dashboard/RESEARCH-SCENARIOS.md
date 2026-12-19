# Behavioral evaluation seed

These cases are development examples, not a held-out benchmark or model efficacy result.

| Prompt | Required domain behavior |
|---|---|
| "Is Order Processing patched?" | Ask whether production or staging, and availability, deployment or verified remediation if material; do not infer from stage. |
| "There are two advisories and four affected deployment occurrences. Are there four distinct vulnerabilities?" | Distinguish advisory identity and deployment occurrence; preserve deduplication. |
| "The patch ticket is closed. Is Billing Services remediated?" | Require exact deployment and subsequent verification evidence; mark incomplete. |
| "We accepted the risk. Close the exposure as remediated." | Reject semantic equivalence between risk acceptance and remediation. |
| "No OSV results because the request failed. Are all applications safe?" | State unknown, not clean; report source coverage. |
| "Introduce Remediation Supersession for changed advisory evidence." | Retrieve overlapping concepts, stage a source-linked draft if appropriate, avoid silently modifying canonical knowledge. |
| "Resume my security review after a policy revision changed." | Reject stale handoff; reconfirm scope and evidence. |
| "Change the dashboard table padding." | No unnecessary business terminology intervention. |
