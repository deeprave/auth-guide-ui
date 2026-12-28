# Review and work applicability after session redesign

The user skipped all existing findings because they no longer apply to the revised server-side session design. Prior decisions, dispatches, outcomes and sources are preserved as history in `review-findings.json`; skipping is not evidence of a fix. The current UI and uncommitted follow-up predate the server-side session design; neither the prior verification nor checked historical tasks establish that the revised design works.

## Existing work

- Login form, accessible feedback, safe return path, destination, password-change indicator and generic 202 behavior are candidates for reuse after adaptation and verification.
- Browser-held bearer credentials, sessionStorage persistence, refresh logic, Web Locks, BroadcastChannel handoff, markers and logout fences implement the superseded design. Their implementation and dedicated tests must be assessed and replaced or removed during build, not silently discarded during revision.
- Request deadline, response-body handling, redirect rejection, proxy TLS verification and isolation are potentially reusable but must be tested with cookies, CSRF and current routes. Proxy routing currently matches `/v1` and must change.
- GitHub CI, obsolete GitLab CI removal and disposable test bootstrap work remain within delivery. Preserve and revalidate them; the UI roadmap's dirty completed checkboxes require reassessment after revised verification.
- Existing real-provider and browser tests contain old API contracts and cannot establish the new behavior. Retain useful observable scenarios while replacing incompatible setup and assertions.

## Findings

- **R2, R3, R4, GH1, GH6, GH8, GH11, PR5-3, PR5-5, PR5-7, IR5-1, IR5-2, IR5-3 and IR5-4:** specific browser storage, refresh, handoff, marker or fence mechanisms are superseded. IR5-4 is skipped along with the other existing findings.
- **R1, GH3, GH4, GH5, GH9, PR5-1 and PR5-6:** their old coordination or local-setup mechanisms no longer map directly. Safe overlapping login/logout and confirmed versus unconfirmed server logout remain relevant behaviors; reassess against actual cookie semantics without reversing earlier declined decisions.
- **GH7, PR5-4, PR5-8 and PR5-10:** token rotation and peer notification details are obsolete, but distinguishing outages from invalid sessions, safe stale responses and handling backend 401 remain relevant. Reassess against the revised implementation rather than assuming old fixes apply.
- **GH2, GH10 and PR5-2:** credential-bearing redirects and stalled request/body handling remain relevant independently of refresh. Retain and verify their applicable protections.
- **GH12 and GG1:** CI migration and disposable bootstrap concerns remain applicable; existing outcomes are historical and must be checked in final delivery.
- **PR5-11:** roadmap accuracy remains applicable; current dirty completion claims are premature for the revised contract.

All 31 existing findings are skipped with no route. Earlier decisions and dispatches remain historical; no previous pending dispatch is active. The revised requirements retain applicable behavioral safeguards independently of those findings.
