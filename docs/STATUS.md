# Maintenance status

Source/documentation audit: 2026-09-21. This record distinguishes code from live-service verification.

| Area | Observed state | Verification boundary |
| --- | --- | --- |
| Auth and sessions | Routes and implementation present | Not exercised with accounts in this audit |
| Memories, journal, features, universe | Authenticated routes and services present | Full privacy regression not rerun |
| Media | Authenticated routes and local/GridFS storage implementation | Hosted upload/read/delete not exercised |
| Pinterest | OAuth and board/pin routes present | Approval, credentials and live connection not checked |
| Production deployment | Render configuration and deployment docs present | Live health and hosting configuration not reverified |
| Release checks | typecheck/build/verify:core scripts present | No automated test script at repository root; no new pass claimed |

Keep this repository private. Do not publish real screenshots, invite codes, user records, database exports, production configuration, or internal deployment notes in a public portfolio.

## Documentation map

- [Start here](../START-HERE.md): Windows onboarding.
- [Deployment](../DEPLOYMENT.md): production setup.
- [Technical reference](REFERENCE.md): preserved feature/API/environment documentation and historical milestones.
- [Pinterest setup](../PINTEREST-SETUP.md): optional integration and external prerequisites.
- [Final checklist](../FINAL-DEPLOY-CHECKLIST.md): release gate.

Before declaring a capability production-ready, record current typecheck/build results and the relevant authenticated runtime checks. Do not carry old verification results across different checkouts or infer current service status from release notes.
