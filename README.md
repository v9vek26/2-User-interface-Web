# Our Little World — ANVIVV

A private, two-person relationship and memory application built with React, TypeScript, Express, and MongoDB.

**Repository role:** maintained private application, separate from the public portfolio. Keep personal content, deployment credentials, and account details out of documentation and commits.

[Local start](START-HERE.md) · [Deployment](DEPLOYMENT.md) · [Current status](docs/STATUS.md) · [Technical reference](docs/REFERENCE.md) · [Release checklist](FINAL-DEPLOY-CHECKLIST.md)

## Architecture

- React/Vite client in `client/`.
- Express/TypeScript API in `server/`, under `/api/v1`.
- MongoDB persistence and authenticated media storage; production configuration uses GridFS.
- Server authentication and couple-scoped content access; private/shared visibility is enforced in backend services.

## Implemented areas

The source includes registration/login and device sessions, memories, journals, chat and relationship features, Story Universe, media access, and the Secret Room experience. The Pinterest integration code is present but requires external app approval and configured credentials. Code presence does not verify the current hosted integration.

## Development

Use Node.js 20+ and npm 10+, as documented by this release. Copy the environment template to `server/.env`, supply local-only values, and provide MongoDB. The V2.3 registration implementation uses atomic slot reservation and supports standalone MongoDB; do not substitute setup instructions from an older checkout.

```sh
npm ci
npm run dev
npm run typecheck
npm run build
```

Windows users can use `start-local.cmd` and `verify-release.cmd`. See [START-HERE.md](START-HERE.md) for first-run behavior and [the reference](docs/REFERENCE.md) for environment variables and endpoint details. Do not print or publish generated secret values in shared logs.

## Status and maintenance

V2.3 is described by the existing release notes as a release candidate. This documentation audit does not recertify production readiness, runtime privacy, SMTP delivery, Pinterest approval, or live service health. See [the evidence boundaries](docs/STATUS.md).

Historical release notes remain at the repository root and are linked from the reference. Preserve deployment paths and scripts. A rename can be considered later after checking hosting integrations; no rename is needed for the public portfolio.
