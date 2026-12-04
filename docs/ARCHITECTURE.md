# WEMA FC Platform Architecture

This document describes the repository structure and the intended responsibilities of its main layers. It is based on the code currently present in the repository; it is not a claim that every production integration or operational control has been independently verified.

## 1. System context

The platform has four principal parts:

1. **Browser application** — React pages, shared components, navigation and the installable PWA experience.
2. **Application server** — the Express server in **server.ts**, including server-side endpoints and production serving responsibilities.
3. **Firebase services** — Authentication, Cloud Firestore and Cloud Storage.
4. **External AI service** — Google Gemini through the Google GenAI SDK, with the API key intended to remain server-side.

The browser should never receive privileged server credentials. Public client configuration is not a substitute for server authorization.

## 2. Frontend composition

### Entry points

- **src/main.tsx** mounts the React application.
- **src/App.tsx** defines the route map and lazy-loads route-level pages.
- **src/index.css** contains global styles.
- **index.html** defines document metadata, social sharing metadata, typography loading and PWA-related browser metadata.

### Component domains

| Directory | Responsibility |
| --- | --- |
| src/components/admin | Administration panels, content workflows, media and governance tools |
| src/components/common | Shared visual components, notices, loading and error handling |
| src/components/football | Football-specific visualisations such as line-up presentation |
| src/components/home | Homepage content sections |
| src/components/layout | Public navigation, layout and footer |
| src/components/pwa | Installation and connectivity experience |
| src/pages | Route-level page composition |

### Current public route map

The route definitions in **src/App.tsx** include:

| Route | Page purpose |
| --- | --- |
| / | Home |
| /about | Club information |
| /history | Historical archive |
| /trophies | Honours |
| /teams | Teams and players |
| /fixtures | Fixtures and results |
| /seasons | Season archive |
| /media | Media centre |
| /news | Newsroom |
| /hall-of-fame | Recognition and legacy |
| /community | Community |
| /management | Club management |
| /sponsors | Sponsors and partners |
| /contact | Contact |
| /privacy | Privacy information |
| /terms | Terms and conditions |
| /admin | Administrative portal |

Unknown routes are handled by the application's not-found page.

## 3. Service and domain layer

The **src/services** directory separates application operations from page presentation. Current service modules include:

- **contentService.ts** — club content data operations.
- **mediaService.ts** — media metadata and file-related operations.
- **rbacService.ts** — role and permission-related operations.
- **clubSettingsService.ts** — club settings.
- **auditService.ts** — audit-related operations.
- **backupService.ts** — backup/export functionality.
- **firestoreUtils.ts** — Firestore helper utilities.

Domain types live in **src/types**. Shared application state and Firebase configuration are organised under **src/contexts** and **src/config**.

When extending the platform, keep Firebase access and permission decisions in the appropriate service/security layer rather than duplicating them inside multiple page components.

## 4. Backend and trust boundaries

**server.ts** is the Express server entry point. Server-only integrations and privileged operations belong on the server, with explicit request validation and authentication.

The following trust boundaries must remain clear:

- **Unauthenticated visitor:** may read only content explicitly made public by the application and Firebase rules.
- **Authenticated ordinary user:** is not automatically an administrator.
- **Administrator:** must have an active, trusted role and only the permissions assigned to that role.
- **Super administrator / platform owner:** privileged ownership actions require a secure bootstrap and recovery process; no client-side flag is sufficient.

A frontend route guard improves user experience but is not a security boundary. Firestore Rules, Storage Rules and server-side authorization must independently enforce access.

## 5. Firebase data and file security

The repository includes:

- **firestore.rules** — document-level Firestore access policy.
- **storage.rules** — Cloud Storage object access policy.
- **firebase.json** — Firebase CLI mapping to those rule files.
- **firebase-blueprint.json** — project data/configuration blueprint.
- **security_spec.md** — security invariants and adversarial test cases.

Firestore documents and Storage objects are separate resources. Rules must be reviewed and deployed for each service. Do not assume that deploying Firestore Rules also deploys Storage Rules.

Any change to role claims, role documents, ownership bootstrap, upload paths, MIME validation, file-size limits, or publication visibility requires a security review and relevant positive/negative tests.

## 6. PWA and asset delivery

The Vite configuration uses **vite-plugin-pwa** with a web app manifest, install icons, Workbox precaching and selected runtime caching for Google Fonts. The repository also contains an offline fallback page and PWA UI components.

The configured service worker excludes administrative and API navigation paths from the SPA navigation fallback. Sensitive authenticated responses and private admin data must not be added to public caches.

Club crest and hero assets are in **public/**; approved media should be used instead of fabricated player imagery or unverified club photography.

## 7. Local development lifecycle

1. Install dependencies with the committed Bun lockfile.
2. Create a local **.env** from **.env.example**.
3. Configure only the Firebase and server settings for an authorised development environment.
4. Start the server with **bun run dev**.
5. Run **bun run typecheck** and **bun run build**.
6. Exercise the relevant Firebase Rules tests in a configured test environment.

The **typecheck** script invokes TypeScript with **--noEmit**; it is not a full ESLint run despite the presence of an ESLint configuration file. This should be considered when reporting quality checks.

## 8. Deployment model

The repository contains Firebase rules configuration and a Node/Express server intended to serve the application. Production deployment may involve Firebase services and a container-based hosting environment.

Before any deployment, verify:

- Target Google Cloud project and Firebase project/database.
- Cloud Storage bucket and Storage Rules deployment.
- Runtime service account and IAM permissions for required server operations.
- Required environment variables and secrets.
- Container startup command and listening port.
- Health endpoint behaviour and Cloud Run revision readiness.
- Public routes, admin authentication, upload permissions and denial cases.

A local build passing is not evidence that a production Cloud Run revision is healthy. Production status must be checked from the deployment platform after release.

## 9. Change management

Changes should be small, reviewable and reversible:

1. Create a focused branch from the current default branch.
2. Inspect the existing implementation before editing.
3. Avoid changing Firebase project identifiers, database IDs, bucket names, rules or deployment targets unless the change explicitly requires it.
4. Add or update tests for security-sensitive behaviour.
5. Run checks and record their exact results.
6. Open a pull request and review the diff before merging.
7. Deploy separately from source-control changes, with an explicit environment check.

Never commit real credentials, private player records, private media, backup exports or owner setup codes.
