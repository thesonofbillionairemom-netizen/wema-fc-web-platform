<div align="center">

<img src="public/wema-fc-crest-transparent.png" alt="WEMA FC official crest" width="144" />

# WEMA FC
### Official Club Portal

**HONOURING OUR PAST. CELEBRATING OUR PRESENT. BUILDING OUR FUTURE.**

*A Legacy in Motion.*

[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Firebase](https://img.shields.io/badge/Firebase-Platform-FFCA28?logo=firebase&logoColor=111827)](https://firebase.google.com/)
[![PWA](https://img.shields.io/badge/Progressive_Web_App-Enabled-5A0FC8)](https://web.dev/explore/progressive-web-apps)
[![License](https://img.shields.io/badge/License-Proprietary-lightgrey)](#project-status)

**Established 2010 · Benane Town, Garissa County, Kenya**

[Project overview](#about-the-project) · [Features](#platform-capabilities) · [Technology](#technology-stack) · [Setup](#getting-started) · [Architecture](docs/ARCHITECTURE.md) · [Security](SECURITY.md)

</div>

---

## About the project

The **WEMA FC Official Club Portal** is the club's digital home and a structured record of its identity, people, competitions, achievements and history.

The platform brings together three connected responsibilities:

- **Represent the club** — provide supporters, players, partners and visitors with a clear, accessible source of club information.
- **Preserve the record** — organise verified history, honours, seasons, photographs and milestones in a maintainable archive.
- **Support club operations** — give authorised personnel controlled tools to manage content, media and institutional records.

This is an existing full-stack application being improved incrementally. The repository is the source of truth for application code and engineering documentation; Firebase and Google Cloud resources are separate operational systems.

> **Content integrity comes first.** Unverified people, results, trophies, statistics, biographies, partnerships and historical claims must never be presented as established facts. Records awaiting confirmation should remain clearly labelled or unpublished.

## Platform capabilities

The application contains public-facing routes and administrative modules for the following areas. A route or module being present in the codebase does not, by itself, prove that every workflow is complete, populated or production-verified.

| Area | Purpose |
| --- | --- |
| Home | Club introduction, featured content and current information |
| About the club | Identity and institutional information |
| History | Historical milestones and heritage records |
| Trophy cabinet | Honours and trophy records |
| Teams and players | Squad and player information |
| Fixtures and results | Match schedules and recorded outcomes |
| Seasons archive | Season-based club records |
| Newsroom | News, announcements and editorial content |
| Media centre | Club photography and media assets |
| Hall of Fame | Recognition and legacy records |
| Club management | Leadership and administration information |
| Community | Supporter and community information |
| Sponsors and partners | Partnership information |
| Contact | Visitor enquiries |
| Administration | Protected content, media, approvals, governance, security and backup tools |

### Administration and governance

The codebase includes administrative areas for media management, club settings, squad and line-up management, content approvals, governance, ownership and administrator management, and security and backups.

Authorisation must be enforced by trusted server-side code and Firebase Security Rules. Hiding a button or route in the browser is not a security boundary. Privileged role assignment, ownership bootstrap, publishing and data access must not depend on client-supplied role claims.

### Mobile and installable experience

The project includes Progressive Web App (PWA) configuration, install icons, an offline fallback page and connectivity/install guidance. On supported browsers, a PWA can be installed from the website and launched in an app-like window.

A PWA is **not** the same as a native Android or iOS application published through Google Play or the Apple App Store.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, React Router |
| Build and development | Vite 8, TypeScript, Bun lockfile |
| Styling | Tailwind CSS 4 |
| Motion and icons | Motion, Lucide React |
| Application server | Node.js, Express, TypeScript via `server.ts` |
| Authentication | Firebase Authentication |
| Database | Cloud Firestore |
| File storage | Firebase Cloud Storage |
| AI integration | Google GenAI SDK |
| PWA | vite-plugin-pwa, Workbox |
| Testing and validation | TypeScript checks, Firebase Rules Unit Testing dependencies |

The authoritative dependency and script definitions are in [package.json](package.json); the committed lockfile is used for reproducible dependency installation.

## Repository structure

The main application is organised by responsibility:

```text
.
├── public/                  # Static assets, crest, PWA icons and offline page
├── src/
│   ├── components/
│   │   ├── admin/           # Administrative panels and workflows
│   │   ├── common/           # Shared interface components
│   │   ├── football/         # Football-specific components
│   │   ├── home/             # Homepage sections
│   │   ├── layout/           # Public navigation and page layout
│   │   └── pwa/              # Install and connectivity experience
│   ├── config/               # Application configuration
│   ├── contexts/             # Shared React contexts
│   ├── lib/                  # Shared libraries and integrations
│   ├── pages/                # Route-level pages
│   ├── services/             # Firebase, content, media, RBAC and backup services
│   ├── types/                # Domain and permission types
│   ├── utils/                # Shared utilities
│   ├── App.tsx               # Route composition
│   ├── main.tsx              # Frontend entry point
│   └── index.css             # Global styles
├── docs/                     # Architecture and contributor documentation
├── server.ts                 # Express application server
├── firestore.rules           # Firestore access-control rules
├── storage.rules             # Cloud Storage access-control rules
├── firebase.json             # Firebase CLI configuration
├── firebase-blueprint.json   # Firebase data/configuration blueprint
├── security_spec.md          # Security invariants and test scenarios
├── package.json
└── vite.config.ts
```

For application boundaries, data flow and deployment considerations, read the [Architecture Guide](docs/ARCHITECTURE.md).

## Getting started

### Prerequisites

- Git
- A supported Node.js LTS release compatible with the installed Vite toolchain
- Bun (the repository includes `bun.lock`)
- Firebase project access for features that connect to live Firebase services
- A Gemini API key only if you are developing or running server-side Gemini functionality

Check your local versions:

```bash
node --version
bun --version
git --version
```

### 1. Clone the repository

```bash
git clone https://github.com/thesonofbillionairemom-netizen/wema-fc-web-platform.git
cd wema-fc-web-platform
```

### 2. Install dependencies

```bash
bun install --frozen-lockfile
```

If the frozen install reports that the lockfile and package manifest are out of sync, resolve that mismatch deliberately. Do not delete the lockfile as a shortcut.

### 3. Configure environment variables

Create a local environment file from the example:

**Windows PowerShell**

```powershell
Copy-Item .env.example .env
```

**macOS / Linux**

```bash
cp .env.example .env
```

Review the example file and configure only the values required for your environment. Never commit real credentials.

| Variable | Purpose | Security handling |
| --- | --- | --- |
| `GEMINI_API_KEY` | Server-side Gemini API access | Secret; keep out of source control and browser bundles |
| `APP_URL` | Canonical application URL used by server functionality | Set separately for local and deployed environments |
| `OWNER_SETUP_CODE` | Initial ownership bootstrap protection, where enabled | High-sensitivity secret; never publish or share |

The example environment file contains placeholders, not working credentials. Firebase client configuration is maintained separately. Never commit service-account private keys, access tokens, API secrets or owner setup codes.

### 4. Run the development server

```bash
bun run dev
```

Open the local URL printed in the terminal. Keep the terminal running while you use the application.

### 5. Run validation checks

```bash
bun run typecheck
bun run build
```

Current script behaviour:

- `bun run typecheck` runs the TypeScript compiler with `--noEmit`. It performs static type validation; it is not a full ESLint analysis.
- `bun run build` creates the production frontend build.
- Firebase Rules Unit Testing dependencies are present. Run rule tests only with the intended emulator/test configuration.

A successful local build does not prove that production Firebase rules are deployed, that secrets are configured correctly, or that the Cloud Run service is healthy.

## Firebase and deployment

Firebase and Google Cloud resources are provisioned and operated separately from this Git repository. The key configuration files are:

| File | Responsibility |
| --- | --- |
| `firebase.json` | Firebase CLI configuration and rules file references |
| `firestore.rules` | Firestore document access control |
| `storage.rules` | Cloud Storage object access control |
| `firebase-blueprint.json` | Project data/configuration blueprint |

Before changing production rules or deploying application code:

1. Confirm the intended Google account and Google Cloud/Firebase project.
2. Verify the configured Firestore database and Storage bucket.
3. Review the exact code and rules changes.
4. Run relevant type, build and rules tests.
5. Confirm the deployment target and rollback approach.
6. Deploy only the intended resources.
7. Verify both allowed and denied access paths after deployment.

**Firestore Rules and Storage Rules protect different services.** Deploying one does not deploy or validate the other. Avoid broad production deployments from an unfamiliar account or project.

Production status is intentionally not asserted here. A deployment URL, successful local build or repository commit is not proof that the current production revision is healthy.

## Security and privacy

The portal may handle administrator identities, player information, private media, unpublished records and club governance data. Security must be designed into every layer.

- Keep credentials in approved secret-management facilities or ignored local environment files.
- Never commit real `.env` files, service-account keys, setup codes or access tokens.
- Enforce authorisation in trusted server-side code and Firebase Security Rules, not only in React components.
- Keep private submissions, administrator records, audit logs and unpublished content inaccessible to public users.
- Apply consent and privacy safeguards before publishing identifiable images or personal information about minors.
- Treat backup exports as sensitive records and store them in access-controlled locations.
- Review the [Security Specification](security_spec.md) before modifying authentication, roles, ownership bootstrap or data access rules.

For suspected vulnerabilities, do not publish exploit details, credentials or private records in a public issue. Follow the private reporting instructions in [SECURITY.md](SECURITY.md).

## Club history and content standards

The portal exists to preserve WEMA FC's real story. Contributors must not invent or infer:

- Founders, officials, coaches, players or biographies
- Fixtures, match results, statistics or season records
- Trophies, awards or achievements
- Sponsors, partnerships, contact details or social media accounts

Use club-approved photographs and source material. If a record has not been confirmed by an authorised club source, mark it as awaiting confirmation or keep it unpublished. Respect image ownership, consent and privacy requirements.

## Documentation

| Document | What it covers |
| --- | --- |
| [Architecture Guide](docs/ARCHITECTURE.md) | Application structure, service boundaries and deployment model |
| [Contributing Guide](CONTRIBUTING.md) | Branching, engineering standards and pull request workflow |
| [Security Policy](SECURITY.md) | Responsible vulnerability reporting |
| [Security Specification](security_spec.md) | Security invariants and adversarial test scenarios |

## Engineering principles

1. **Protect the existing platform.** Prefer incremental, reviewable improvements over unnecessary rewrites.
2. **Preserve club identity.** Use the official crest, approved assets and verified information.
3. **Secure by default.** Deny privileged access unless it is explicitly authorised.
4. **Keep changes traceable.** Use focused commits, reviewable pull requests and audit records for privileged workflows.
5. **Test before claiming.** State exactly which checks passed and which remain outstanding.
6. **Document operational truth.** Separate implemented code from planned work and production-verified behaviour.

## Project identity

**WEMA FC**  
Benane Town, Garissa County, Kenya  
Established 2010

**HONOURING OUR PAST. CELEBRATING OUR PRESENT. BUILDING OUR FUTURE.**

<div align="center">

*Built to preserve the club's story, serve its community and support its future.*

</div>
