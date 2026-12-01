# Security Policy

The WEMA FC Official Club Portal may handle administrator identities, unpublished club records, player information, media and operational configuration. Security reports should be handled privately and responsibly.

## Supported version

Security work should target the current default branch unless maintainers identify a specific deployed release or revision that needs remediation.

## Reporting a vulnerability

**Do not report suspected vulnerabilities in a public GitHub issue.**

Use GitHub's private vulnerability reporting feature for this repository if it is enabled. Otherwise, contact the repository owner or project maintainer through a private, independently verified channel.

Include, where possible:

- A concise description of the suspected issue.
- The affected route, component, service or Firebase rule.
- Reproduction steps that do not expose real user data.
- The potential security impact.
- A suggested mitigation, if known.

Do not include passwords, API keys, access tokens, service-account credentials, owner setup codes, private backups, or identifiable player information in a report.

## Scope priorities

Examples of high-priority security concerns include:

- Authentication bypass or account takeover.
- Unauthorized role assignment or privilege escalation.
- Access to private administrator or player information.
- Unauthorized reading or modification of unpublished content.
- Storage upload, download or deletion outside intended permissions.
- Exposure of server-side secrets.
- Backup disclosure or audit-log tampering.

## Response expectations

The maintainers should acknowledge reports, investigate impact, coordinate a fix, and communicate when a remediation is available. Please allow reasonable time for investigation and patching before any public disclosure.

This policy does not grant permission to access, alter, download or disclose data belonging to the club or its users.
