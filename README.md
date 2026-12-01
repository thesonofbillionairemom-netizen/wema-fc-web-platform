<div align="center">

<img src="public/wema-fc-crest-transparent.png" alt="WEMA FC crest" width="150" />

# WEMA FC — Official Club Portal

### HONOURING OUR PAST. CELEBRATING OUR PRESENT. BUILDING OUR FUTURE.

**A LEGACY IN MOTION.**

[![React](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Firebase](https://img.shields.io/badge/Firebase-Backend-FFCA28?logo=firebase&logoColor=111827)](https://firebase.google.com/)
[![PWA](https://img.shields.io/badge/PWA-Enabled-5A0FC8)](https://web.dev/explore/progressive-web-apps)

**Established 2010 · Benane Town, Garissa County, Kenya**

[Overview](#project-overview) · [Capabilities](#platform-capabilities) · [Technology](#technology-stack) · [Setup](#getting-started) · [Architecture](docs/ARCHITECTURE.md) · [Contributing](CONTRIBUTING.md)

</div>

---

## Project overview

The **WEMA FC Official Club Portal** is the club's digital home: a public-facing football website, an institutional record of the club's history, and an administrative platform for maintaining club information.

The platform is being developed to bring club information and records into one managed digital environment. It is designed around three responsibilities:

- **Inform:** give supporters, players, partners and visitors a reliable place to find club information.
- **Preserve:** organise historical milestones, honours, seasons and media as a long-term club archive.
- **Manage:** provide authorised administrators with tools to maintain content and club records through controlled workflows.

The club's identity and historical record take priority over decorative content. Unverified facts, results, honours, biographies and statistics must not be presented as confirmed information.

## Platform capabilities

The application currently includes public routes and administrative modules for the areas below. Availability of a page or module does not mean that every record has already been populated or that every workflow has been independently production-verified.

| Area | Purpose |
| --- | --- |
| Home | Club introduction, featured content and current information |
| About | Club identity and institutional information |
| History | Historical milestones and heritage |
| Trophy cabinet | Club honours and trophy records |
| Teams | Team and player information |
| Fixtures | Match fixtures and results |
| Seasons | Season-based records and archive |
| Newsroom | Club news and announcements |
| Media centre | Club photography and media |
| Hall of Fame | Recognition and legacy records |
| Management | Club leadership and administration information |
| Community | Supporter and community information |
| Sponsors | Sponsor and partner information |
| Contact | Visitor enquiries |
| Administration | Protected content, media, governance, approvals, security and backup tools |

### Administration and governance

The codebase includes administrative modules for content approvals, club settings, squad and line-up management, media management, governance, ownership and administrator management, and security/backups.

Administrative access must be enforced by trusted authentication and backend security rules. Hiding a control in the interface is not an authorization boundary. Role assignment, ownership bootstrap, and privileged operations must remain restricted to trusted server-side or security-rule enforcement.

### Mobile and installable experience

The project includes Progressive Web App (PWA) configuration, install icons, an offline fallback page, and connectivity/install guidance. This supports an installable web experience on compatible devices; it does **not** by itself mean that a native Android or iOS application has been published to an app store.

## Technology stack

| Layer | Technologies |
| --- | --- |
| User interface | React 19, TypeScript, React Router |
| Build tooling | Vite 8, TypeScript |
| Styling | Tailwind CSS 4 |
| Motion and icons | Motion, Lucide React |
| Backend runtime | Node.js, Express, TypeScript (server.ts) |
| Data and identity | Firebase Authentication, Cloud Firestore |
| File storage | Firebase Cloud Storage |
| AI integration | Google GenAI SDK (server-side key configuration) |
| PWA | vite-plugin-pwa, Workbox |
| Quality and tests | TypeScript checks, ESLint, Firebase Rules Unit Testing |

Versions and scripts are defined in **package.json**. The lockfile is committed to support reproducible dependency installation.

## Architecture at a glance

The repository is organised by application responsibility:

~~~text
.
├── public/                 # Static assets, club imagery, PWA icons, offline page
├── src/
│   ├── components/
│   │   ├── admin/          # Administrative panels and workflows
│   │   ├── common/         # Shared interface components
│   │   ├── football/       # Football-specific visual components
│   │   ├── home/           # Homepage sections
│   │   ├── layout/         # Public navigation and page layout
│   │   └── pwa/            # Install and connectivity experience
│   ├── config/             # Application configuration
│   ├── contexts/           # Shared React contexts
│   ├── lib/                # Shared libraries and integrations
│   ├── pages/              # Route-level pages
│   ├── services/           # Firebase, content, media, RBAC and backup services
│   ├── types/              # Domain and permission types
│   ├── utils/              # Shared utilities
│   ├── App.tsx             # Route composition
│   ├── main.tsx            # Application entry point
│   └── index.css           # Global styles
├── docs/                   # Engineering and operational documentation
├── server.ts               # Express server and server-side endpoints
├── firestore.rules         # Firestore authorization rules
├── storage.rules           # Cloud Storage authorization rules
├── firebase.json           # Firebase rules deployment configuration
├── firebase-blueprint.json # Firebase data/configuration blueprint
├── security_spec.md        # Security invariants and adversarial test cases
├── package.json
└── vite.config.ts
~~~

For the detailed request flow, data boundaries, and deployment considerations, see [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Getting started

### Prerequisites

- Git
- Node.js compatible with the installed Vite toolchain (use a current supported Node.js LTS release)
- Bun, because this repository includes bun.lock
- Access to the required Firebase project for features that use live Firebase services
- A configured Gemini API key if you are working on server-side Gemini functionality

Check your installed versions:

~~~bash
node --version
bun --version
git --version
~~~

### 1. Clone the repository

~~~bash
git clone https://github.com/thesonofbillionairemom-netizen/wema-fc-web-platform.git
cd wema-fc-web-platform
~~~

### 2. Install dependencies

~~~bash
bun install --frozen-lockfile
~~~

If the frozen install reports that the lockfile and manifest are out of sync, stop and resolve that mismatch deliberately. Do not delete the lockfile as a shortcut.

### 3. Configure environment variables

Create a local environment file from the example:

**PowerShell**
~~~powershell
Copy-Item .env.example .env
~~~

**macOS / Linux**
~~~bash
cp .env.example .env
~~~

Review every variable and replace placeholders only with values from the authorised project configuration.

| Variable | Purpose | Handling |
| --- | --- | --- |
| GEMINI_API_KEY | Server-side Gemini API access | Secret; never commit a real value |
| APP_URL | Canonical application URL used by server functionality | Set to the correct environment URL |
| OWNER_SETUP_CODE | Optional initial ownership bootstrap protection | Treat as a private secret; never share in chat or commit |

The example file contains placeholders, not working credentials. Firebase client configuration is maintained separately in the project's Firebase configuration files. Do not paste service-account private keys, API secrets, setup codes, or access tokens into source control.

### 4. Start the development server

~~~bash
bun run dev
~~~

Open the local address printed by the development server. Keep the terminal running while using the application.

### 5. Run project checks

~~~bash
bun run lint
bun run build
~~~

- **lint** currently runs the TypeScript compiler in no-emit mode.
- **build** creates the production frontend build.
- Firebase Storage rules tests are present in **storage.rules.test.ts**; run them only after checking the project's configured test environment and dependencies.

A successful local build does not prove that Firebase rules are deployed, that production secrets are configured, or that the Cloud Run service is healthy.

## Firebase and deployment

Firebase configuration is split across:

- **firebase.json** — points Firebase CLI to the Firestore and Storage rules files.
- **firestore.rules** — Firestore read/write authorization.
- **storage.rules** — Cloud Storage object authorization.
- **firebase-blueprint.json** and application configuration — project data/configuration references.

Before deploying rules or application code:

1. Confirm the intended Google Cloud/Firebase project and the active account.
2. Review the exact rules diff and verify the expected administrator permissions.
3. Confirm that the deployed database and Storage bucket match the application configuration.
4. Run the relevant rules tests where the environment supports them.
5. Deploy to the intended environment only after review.
6. Verify the resulting deployment and test both permitted and denied access paths.

**Important:** Firestore Rules and Storage Rules protect different services. A successful deployment of one does not prove that the other has been deployed. Do not run a broad production deployment from an unfamiliar account or project.

Deployment configuration and service health can change independently of this repository. No production URL or deployment status is asserted by this README.

## Security and privacy

Security is a core requirement because the portal may handle administrator identities, player information, private media, and club records.

- Keep secrets in approved secret-management facilities or local ignored environment files.
- Never commit .env files containing real credentials, service-account keys, setup codes, or tokens.
- Enforce permissions in Firebase Security Rules and trusted server-side code, not only in React components.
- Keep administrator records, audit logs, private submissions and unpublished content inaccessible to public users.
- Apply appropriate consent and privacy safeguards before publishing identifiable images or information about minors.
- Treat backup exports as sensitive data and store them in access-controlled locations.
- Review [security_spec.md](security_spec.md) before changing authentication, roles, ownership bootstrap, or data access rules.

For a suspected vulnerability, do not publish exploit details or sensitive records in a public issue. Follow the private reporting guidance in [SECURITY.md](SECURITY.md).

## Content integrity

This portal is intended to preserve the club's real history. Contributors must not invent or infer:

- Founders, officials, coaches, players or biographies
- Match results, fixtures, statistics or season records
- Trophies, awards or achievements
- Sponsors, partnerships, contact details or social accounts

When a record has not been confirmed by an authorised club source, label it as awaiting confirmation or leave it unpublished. Use genuine club-approved photographs and respect consent requirements.

## Project documentation

| Document | Description |
| --- | --- |
| [Architecture](docs/ARCHITECTURE.md) | Application structure, service boundaries and deployment model |
| [Contributing](CONTRIBUTING.md) | Branching, change and review expectations |
| [Security policy](SECURITY.md) | Responsible vulnerability reporting |
| [Security specification](security_spec.md) | Security invariants and adversarial cases |

## Development principles

1. **Protect the existing platform.** Prefer incremental, reviewable changes over rewrites.
2. **Preserve club identity.** Use approved club assets and verified information.
3. **Secure by default.** Deny privileged access unless explicitly authorised.
4. **Make changes traceable.** Use clear commits, reviewable pull requests and audit records for privileged workflows.
5. **Test before claiming.** Report exactly which checks were run and which remain outstanding.
6. **Document operational truth.** Distinguish implemented functionality from planned work and production-verified behaviour.

## Project identity

**WEMA FC**  
Benane Town, Garissa County, Kenya  
Established 2010

**HONOURING OUR PAST. CELEBRATING OUR PRESENT. BUILDING OUR FUTURE.**

---

<div align="center">

*Built to preserve the club's story, serve its community, and support its future.*

</div>
