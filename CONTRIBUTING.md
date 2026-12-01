# Contributing to WEMA FC

Thank you for helping improve the WEMA FC Official Club Portal. Contributions should protect the club's identity, preserve historical accuracy, and keep the platform secure and maintainable.

## Before you begin

- Read the [README](README.md) and [Architecture Guide](docs/ARCHITECTURE.md).
- Review [SECURITY.md](SECURITY.md) and [security_spec.md](security_spec.md) before touching authentication, permissions, Firebase Rules, ownership, uploads or backups.
- Check existing issues and pull requests to avoid duplicate work.
- Do not use real club member data, private photographs or credentials in test fixtures.

## Branching

Use a focused branch name:

- **docs/** — documentation
- **feat/** — new functionality
- **fix/** — bug fixes
- **refactor/** — internal restructuring
- **test/** — tests and test infrastructure
- **chore/** — tooling and maintenance

Do not work directly on **main** unless repository maintainers explicitly request it.

## Development setup

~~~bash
git clone https://github.com/thesonofbillionairemom-netizen/wema-fc-web-platform.git
cd wema-fc-web-platform
bun install --frozen-lockfile
~~~

Create a local **.env** from **.env.example** and use authorised development credentials. Never commit a real **.env** file or secret.

Start the application:

~~~bash
bun run dev
~~~

Run the available checks:

~~~bash
bun run lint
bun run build
~~~

The current **lint** script runs TypeScript's no-emit check. Do not describe it as a complete ESLint run.

## Code expectations

- Use TypeScript types that describe the domain clearly.
- Keep components focused and reuse existing shared components and services.
- Keep data access in service modules where practical.
- Handle loading, empty, error and permission-denied states explicitly.
- Keep accessibility in mind: semantic HTML, keyboard access, labels and useful alternative text.
- Avoid adding dependencies for functionality already available in the project.
- Preserve the existing visual identity and responsive behaviour.
- Do not add fake buttons, fabricated records, placeholder achievements or misleading statistics.

## Security-sensitive changes

Changes involving authentication, role management, owner bootstrap, Firestore Rules, Storage Rules, file uploads, private data or backups require extra care.

- Enforce authorization in trusted server code and Firebase Rules, not only in the UI.
- Do not allow users to grant themselves roles or broaden their own permissions.
- Include tests for both allowed and denied access.
- Do not weaken a rule to make a failing UI action work.
- Never include API keys, tokens, service-account keys, setup codes or private data in commits or issues.
- Do not deploy rules or production code as part of an unrelated documentation or UI change.

## Club information and media

Only publish information confirmed by an authorised club source. Do not invent player identities, biographies, officials, founders, match results, fixtures, trophies, records, sponsors or contact details.

Use genuine club-approved media. Obtain and respect the required permission before publishing identifiable images or information about minors.

## Pull request checklist

Before requesting review, confirm:

- [ ] The change has a clear, limited purpose.
- [ ] Existing behaviour and unrelated files are preserved.
- [ ] No secrets or private records are included.
- [ ] Loading, empty, error and access-denied states are handled where relevant.
- [ ] Relevant tests or checks have been run.
- [ ] Documentation is updated where behaviour or setup changes.
- [ ] Firebase Rules and deployment effects are clearly identified.
- [ ] The pull request explains what changed, why, how it was tested, and any remaining risks.

## Commit messages

Use concise, descriptive messages, for example:

- **docs: document local development setup**
- **fix: handle denied media uploads**
- **feat: add season archive filtering**
- **test: cover storage upload permissions**

Maintainers may request revisions before merging. A pull request should not be merged solely because the build passes; the behaviour and security implications must also be reviewed.
