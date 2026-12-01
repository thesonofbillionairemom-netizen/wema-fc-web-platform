import { FirebaseApp, getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { doc, getDocFromServer, getFirestore, initializeFirestore } from 'firebase/firestore';
import { FirebaseStorage, getStorage, list, ref, StorageReference } from 'firebase/storage';
import firebaseConfig from '../../firebase-applet-config.json';

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

function initClubFirestore(firebaseApp: FirebaseApp) {
  try {
    if (typeof window !== 'undefined') {
      return initializeFirestore(
        firebaseApp,
        {
          experimentalForceLongPolling: true,
          experimentalLongPollingOptions: { timeoutSeconds: 15 },
        },
        firebaseConfig.firestoreDatabaseId,
      );
    }
    return initializeFirestore(firebaseApp, {}, firebaseConfig.firestoreDatabaseId);
  } catch {
    return getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId);
  }
}

export const db = initClubFirestore(app);
export const firestore = db;

let cachedClubStorage: FirebaseStorage | null = null;

/**
 * Returns the normalized Firebase Storage bucket name from firebase-applet-config.json.
 * Throws if the bucket is unconfigured or still holds a placeholder value.
 */
export function getConfiguredStorageBucket(): string {
  const rawBucket = typeof firebaseConfig.storageBucket === 'string'
    ? firebaseConfig.storageBucket.trim()
    : '';
  const normalized = rawBucket.replace(/^gs:\/\//i, '').replace(/\/+$/, '');
  if (!normalized || normalized.includes('remixed-')) {
    throw new Error(
      'Firebase Storage bucket is missing or invalid in firebase-applet-config.json.',
    );
  }
  return normalized;
}

/**
 * Initializes (and caches) the Firebase Storage instance strictly bound to the
 * bucket defined in firebase-applet-config.json so all Storage operations target
 * the official WEMA FC bucket.
 */
export function initializeClubStorage(firebaseApp: FirebaseApp = app): FirebaseStorage {
  if (cachedClubStorage) {
    return cachedClubStorage;
  }
  const bucket = getConfiguredStorageBucket();
  cachedClubStorage = getStorage(firebaseApp, `gs://${bucket}`);
  return cachedClubStorage;
}

/**
 * Creates a StorageReference strictly within the configured WEMA FC Storage bucket,
 * preventing accidental cross-bucket URLs or empty paths.
 */
export function getStorageRef(objectPath: string): StorageReference {
  const cleanPath = objectPath.trim().replace(/^\/+/, '');
  if (!cleanPath || /^(gs|https?):\/\//i.test(cleanPath)) {
    throw new Error('Storage reference path must be a relative path inside the club bucket.');
  }
  return ref(initializeClubStorage(), cleanPath);
}

export const storage = initializeClubStorage(app);
export const getClubStorage = initializeClubStorage;

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<{ ok: boolean; error?: string }> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
    return { ok: false, error: message };
  }
}

export type StorageReadinessStatus =
  | 'ready'
  | 'not_configured'
  | 'auth_required'
  | 'bucket_not_enabled'
  | 'rules_blocked'
  | 'error';

export interface StorageDiagnosticResult {
  status: StorageReadinessStatus;
  message: string;
  guidance?: string;
}

export async function testStorageConnection(): Promise<StorageDiagnosticResult> {
  try {
    getConfiguredStorageBucket();
  } catch (configError) {
    return {
      status: 'not_configured',
      message:
        configError instanceof Error
          ? configError.message
          : 'No Firebase Storage bucket is configured in firebase-applet-config.json.',
      guidance: 'Enable Storage in Firebase Console and verify firebase-applet-config.json.',
    };
  }

  if (!auth.currentUser) {
    return {
      status: 'auth_required',
      message: 'Sign in with your verified administrator Google account to test Storage access.',
    };
  }

  try {
    // Non-destructive read-only probe routed through the configured club Storage bucket
    await list(getStorageRef('media/branding'), { maxResults: 1 });
    return {
      status: 'ready',
      message:
        'Firebase Storage bucket is initialized, bound to firebase-applet-config.json, and responding cleanly for verified administrators.',
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (
      message.includes('storage/bucket-not-found') ||
      message.includes('404') ||
      message.includes('Not Found')
    ) {
      return {
        status: 'bucket_not_enabled',
        message: 'Firebase Storage bucket has not been activated yet in Firebase Console.',
        guidance:
          'Open Firebase Console -> Build -> Storage -> Get started, then publish the rules from storage.rules.',
      };
    }
    if (message.includes('storage/unauthorized') || message.includes('403')) {
      return {
        status: 'rules_blocked',
        message: 'Firebase Storage bucket exists, but Storage security rules denied access.',
        guidance:
          'Open Firebase Console -> Storage -> Rules, paste the contents of storage.rules, and click Publish.',
      };
    }
    return {
      status: 'error',
      message: `Firebase Storage check failed: ${message}`,
      guidance:
        'Confirm Firebase Storage is enabled and your network/browser allows requests to firebasestorage.googleapis.com.',
    };
  }
}

void testConnection();
