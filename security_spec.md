# WEMA FC — Firestore Security Specification (Phase 2 Initial Setup)

## 1. Core Data Invariants
1. **Verified Identity Required for Privileged Actions**: Every authenticated write or privileged read requires `request.auth != null` AND `request.auth.token.email_verified == true`.
2. **Explicit Role Lookup (`adminRoles`)**: Authenticated users have zero administrative permissions unless they hold an active record in `/adminRoles/{uid}` (or match the verified bootstrapped Super Admin email `thesonofbillionairemom@gmail.com`).
3. **No Self-Assigned Roles**: Ordinary users cannot create or elevate their own `adminRoles` document. Only an active `super_admin` (or the verified bootstrap Super Admin initializing their own `super_admin` doc) can write to `/adminRoles`.
4. **Published-Only Public Visibility**: Unauthenticated visitors can only read `trophies` and `media` documents whose `status == 'published'`. Drafts, pending-review items, and archived records remain hidden from public queries.
5. **PII & Audit Log Isolation**: `adminRoles` (containing staff emails) and `auditLogs` are never publicly readable. `auditLogs` are strictly append-only (no client updates or deletions).
6. **Temporal & Key Integrity**: Every create/update validates strict allowed keys (`hasAll` / `hasOnly`), string length bounds, ID format (`^[a-zA-Z0-9_\-]+$`), immutable creator/timestamp fields (`createdAt`), and server timestamps (`request.time`).

## 2. Adversarial "Dirty Dozen" Payloads (Must Return PERMISSION_DENIED)
1. **Unverified Email Spoof**: Signed-in user with `email_verified: false` claiming the Super Admin email attempts to write `/adminRoles/{uid}`.
2. **Self-Privilege Escalation**: Ordinary signed-in user attempts to create `/adminRoles/{theirUid}` with `role: "super_admin"`.
3. **Editor Role Tampering**: Active `content_editor` attempts to modify `/adminRoles/{otherUid}` or `/clubSettings/main`.
4. **Shadow Field Injection on Trophy**: Admin attempts to create `/trophies/t1` with an extra undocumented field `{"isFeaturedHack": true}`.
5. **Client Timestamp Forgery**: Admin attempts to create `/media/m1` with a backdated `createdAt` not equal to `request.time`.
6. **ID Poisoning**: Attacker attempts to write `/trophies/../../bad$id` or a 500-character document ID.
7. **Resource Exhaustion (1MB String)**: Editor submits a 100KB string inside `media.altText` (`maxLength: 300`).
8. **Public Draft Scrape**: Unauthenticated visitor runs a `list` query on `/trophies` without filtering `where('status', '==', 'published')`.
9. **Audit Log Tampering**: Even a `super_admin` attempts to `update` or `delete` an existing `/auditLogs/{logId}` entry.
10. **PII Leak on Admin Roles**: Public visitor or non-admin signed-in user attempts to `get` or `list` `/adminRoles`.
11. **Media Version Overwrite**: Editor attempts to `update` or `delete` a historical snapshot in `/media/{mediaId}/versions/{versionId}` instead of appending a new version.
12. **Author Spoofing**: Editor attempts to create a `/trophies/{id}` document with `authorId` set to another administrator's UID.
