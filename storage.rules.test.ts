/**
 * WEMA FC — Firebase Storage Security Rules Verification Suite
 *
 * Run against Firebase Local Emulator Suite (requires Java + @firebase/rules-unit-testing):
 *   firebase emulators:exec --only auth,storage "npx tsx storage.rules.test.ts"
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteObject, getBytes, list, ref, updateMetadata, uploadBytes } from 'firebase/storage';

const PROJECT_ID = 'wema-fc-storage-test';
const JPEG_BYTES = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]);
const SVG_BYTES = new TextEncoder().encode('<svg><script>alert(1)</script></svg>');

async function runTests() {
  const testEnv: RulesTestEnvironment = await initializeTestEnvironment({
    projectId: PROJECT_ID,
    storage: {
      rules: fs.readFileSync('storage.rules', 'utf8'),
      host: '127.0.0.1',
      port: 9199,
    },
  });

  try {
    // Seed a published public image and an unpublished draft image + private admin doc
    await testEnv.withSecurityRulesDisabled(async (ctx) => {
      const adminStorage = ctx.storage();
      await uploadBytes(ref(adminStorage, 'media/branding/official-crest.png'), JPEG_BYTES, {
        contentType: 'image/png',
        customMetadata: { visibility: 'public', uploadedBy: 'seed-superadmin' },
      });
      await uploadBytes(ref(adminStorage, 'media/teams/unpublished-draft.jpg'), JPEG_BYTES, {
        contentType: 'image/jpeg',
        customMetadata: { visibility: 'private', uploadedBy: 'seed-admin' },
      });
      await uploadBytes(ref(adminStorage, 'admin/internal-notes.jpg'), JPEG_BYTES, {
        contentType: 'image/jpeg',
        customMetadata: { visibility: 'private', uploadedBy: 'seed-superadmin' },
      });
    });

    const unauth = testEnv.unauthenticatedContext().storage();
    const regularUser = testEnv
      .authenticatedContext('fan-user-1', { email: 'fan@example.com', email_verified: true })
      .storage();
    const unverifiedAdminEmail = testEnv
      .authenticatedContext('spoof-1', {
        email: 'thesonofbillionairemom@gmail.com',
        email_verified: false,
      })
      .storage();
    const adminUser = testEnv
      .authenticatedContext('admin-1', {
        email: 'clubadmin@wemafc.org',
        email_verified: true,
        role: 'admin',
      })
      .storage();
    const superAdminUser = testEnv
      .authenticatedContext('superadmin-1', {
        email: 'owner@wemafc.org',
        email_verified: true,
        role: 'superadmin',
      })
      .storage();
    const revokedAdmin = testEnv
      .authenticatedContext('admin-1', {
        email: 'clubadmin@wemafc.org',
        email_verified: true,
        role: 'revoked',
        revoked: true,
      })
      .storage();

    // 1. Public read tests
    await assertSucceeds(getBytes(ref(unauth, 'media/branding/official-crest.png')));
    await assertFails(getBytes(ref(unauth, 'media/teams/unpublished-draft.jpg')));
    await assertFails(getBytes(ref(unauth, 'admin/internal-notes.jpg')));
    await assertFails(list(ref(unauth, 'media/branding'), { maxResults: 5 }));

    // 2. Unauthorized write / client spoofing tests
    await assertFails(
      uploadBytes(ref(unauth, 'media/news/anon.jpg'), JPEG_BYTES, {
        contentType: 'image/jpeg',
        customMetadata: { visibility: 'public', uploadedBy: 'anon' },
      }),
    );
    await assertFails(
      uploadBytes(ref(regularUser, 'media/players/spoof.jpg'), JPEG_BYTES, {
        contentType: 'image/jpeg',
        customMetadata: { role: 'superadmin', visibility: 'public', uploadedBy: 'fan-user-1' },
      }),
    );
    await assertFails(
      uploadBytes(ref(unverifiedAdminEmail, 'media/branding/spoof.png'), JPEG_BYTES, {
        contentType: 'image/png',
        customMetadata: { visibility: 'public', uploadedBy: 'spoof-1' },
      }),
    );
    await assertFails(deleteObject(ref(regularUser, 'media/branding/official-crest.png')));

    // 3. File type, size, and path structure validation for authorized admins
    await assertFails(
      uploadBytes(ref(adminUser, 'media/news/bad.svg'), SVG_BYTES, {
        contentType: 'image/svg+xml',
        customMetadata: { visibility: 'public', uploadedBy: 'admin-1' },
      }),
    );
    await assertFails(
      uploadBytes(ref(adminUser, 'media/unapproved/photo.jpg'), JPEG_BYTES, {
        contentType: 'image/jpeg',
        customMetadata: { visibility: 'public', uploadedBy: 'admin-1' },
      }),
    );
    const oversized = new Uint8Array(5 * 1024 * 1024 + 10);
    await assertFails(
      uploadBytes(ref(adminUser, 'media/matches/too-big.jpg'), oversized, {
        contentType: 'image/jpeg',
        customMetadata: { visibility: 'public', uploadedBy: 'admin-1' },
      }),
    );

    // 4. Authorized admin & superadmin uploads across structured folders, metadata updates, and deletes
    const folders = ['branding', 'teams', 'players', 'trophies', 'history', 'matches', 'news', 'community'];
    for (const folder of folders) {
      await assertSucceeds(
        uploadBytes(ref(adminUser, `media/${folder}/verified-${folder}.jpg`), JPEG_BYTES, {
          contentType: 'image/jpeg',
          customMetadata: { visibility: 'private', uploadedBy: 'admin-1' },
        }),
      );
    }

    const structuredFolders = [
      'club/logo',
      'club/hero',
      'players',
      'coaches',
      'trophies',
      'matches',
      'news',
      'gallery',
      'history',
      'sponsors',
    ];
    for (const pathFolder of structuredFolders) {
      await assertSucceeds(
        uploadBytes(ref(adminUser, `${pathFolder}/1733000000-verified.webp`), JPEG_BYTES, {
          contentType: 'image/webp',
          customMetadata: { visibility: 'private', uploadedBy: 'admin-1' },
        }),
      );
    }

    await assertSucceeds(
      updateMetadata(ref(superAdminUser, 'media/teams/verified-teams.jpg'), {
        customMetadata: { visibility: 'public', uploadedBy: 'admin-1' },
      }),
    );
    await assertSucceeds(getBytes(ref(unauth, 'media/teams/verified-teams.jpg')));
    await assertSucceeds(deleteObject(ref(superAdminUser, 'media/community/verified-community.jpg')));
    await assertSucceeds(deleteObject(ref(adminUser, 'club/logo/1733000000-verified.webp')));

    // 5. Role revocation immediately revokes write & delete access
    await assertFails(
      uploadBytes(ref(revokedAdmin, 'media/news/after-revoke.jpg'), JPEG_BYTES, {
        contentType: 'image/jpeg',
        customMetadata: { visibility: 'public', uploadedBy: 'admin-1' },
      }),
    );
    await assertFails(
      uploadBytes(ref(revokedAdmin, 'players/after-revoke.jpg'), JPEG_BYTES, {
        contentType: 'image/jpeg',
        customMetadata: { visibility: 'public', uploadedBy: 'admin-1' },
      }),
    );
    await assertFails(deleteObject(ref(revokedAdmin, 'media/branding/official-crest.png')));

    assert.ok(true);
    console.log('All WEMA FC Firebase Storage security rule assertions passed.');
  } finally {
    await testEnv.cleanup();
  }
}

void runTests();
