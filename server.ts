import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import type { Request, Response } from 'express';

dotenv.config();

const ROOT_DIR = import.meta.dirname;
const parsedPort = Number(process.env.PORT);
const PORT = Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 3000;
const RUNNING_UNDER_TSX = process.execArgv.some((arg) => arg.includes('tsx'));
const HAS_DIST_BUILD = fs.existsSync(path.resolve(ROOT_DIR, 'dist', 'index.html'));
const IS_PRODUCTION =
  process.env.NODE_ENV === 'production' ||
  (!RUNNING_UNDER_TSX &&
    process.env.npm_lifecycle_event !== 'dev' &&
    HAS_DIST_BUILD);

interface FirebaseConfigFile {
  projectId: string;
}

function loadFirebaseProjectId(): string {
  const configPath = path.resolve(ROOT_DIR, 'firebase-applet-config.json');
  const raw = fs.readFileSync(configPath, 'utf8');
  const parsed = JSON.parse(raw) as FirebaseConfigFile;
  if (!parsed.projectId || typeof parsed.projectId !== 'string') {
    throw new Error('Missing projectId in firebase-applet-config.json');
  }
  return parsed.projectId;
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();
const GOOGLE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

let cachedCerts: Record<string, string> = {};
let certsExpiresAt = 0;

async function getGooglePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (now < certsExpiresAt && Object.keys(cachedCerts).length > 0) {
    return cachedCerts;
  }

  const response = await fetch(GOOGLE_CERTS_URL);
  if (!response.ok) {
    throw new Error('Unable to retrieve Google public verification certificates.');
  }

  const cacheControl = response.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/);
  const maxAgeMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 300_000;

  cachedCerts = (await response.json()) as Record<string, string>;
  certsExpiresAt = now + maxAgeMs;
  return cachedCerts;
}

function decodeBase64UrlJson<T>(segment: string): T {
  try {
    const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
    const json = Buffer.from(padded, 'base64').toString('utf8');
    return JSON.parse(json) as T;
  } catch {
    throw new Error('Invalid Firebase ID token format.');
  }
}

interface DecodedFirebaseToken {
  aud: string;
  iss: string;
  sub: string;
  exp: number;
  iat: number;
  auth_time?: number;
  email?: string;
  email_verified?: boolean;
  name?: string;
}

async function verifyFirebaseIdToken(token: string): Promise<DecodedFirebaseToken> {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw new Error('Invalid Firebase ID token format.');
  }

  const [headerB64, payloadB64, signatureB64] = parts;
  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Firebase token signing algorithm.');
  }

  const certs = await getGooglePublicCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Unknown token signing key identifier.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();

  const signatureBytes = Buffer.from(
    signatureB64.replace(/-/g, '+').replace(/_/g, '/'),
    'base64',
  );
  const signatureValid = verifier.verify(certPem, signatureBytes);
  if (!signatureValid) {
    throw new Error('Invalid Firebase ID token signature.');
  }

  const payload = decodeBase64UrlJson<DecodedFirebaseToken>(payloadB64);
  const nowSec = Math.floor(Date.now() / 1000);

  if (payload.aud !== FIREBASE_PROJECT_ID) {
    throw new Error('Token audience mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) {
    throw new Error('Token issuer mismatch.');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('Token subject is missing.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Firebase session token has expired.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Invalid token issued-at timestamp.');
  }
  if (payload.email_verified !== true || !payload.email) {
    throw new Error('Verified Google email address is required.');
  }

  return payload;
}

// Persistent server-side owner bootstrap lock (no hardcoded credentials)
const DESIGNATED_OWNER_EMAIL = 'thesonofbillionairemom@gmail.com';
const DATA_DIR = path.resolve(ROOT_DIR, '.data');
const BOOTSTRAP_FILE = path.resolve(DATA_DIR, 'owner-bootstrap.json');

interface OwnerBootstrapState {
  claimed: boolean;
  ownerUid?: string;
  passcodeHash?: string;
  passcodeSalt?: string;
  claimedAt?: string;
}

function readBootstrapStateFrom(filePath: string): OwnerBootstrapState {
  try {
    if (!fs.existsSync(filePath)) {
      return { claimed: false };
    }
    const raw = fs.readFileSync(filePath, 'utf8');
    return JSON.parse(raw) as OwnerBootstrapState;
  } catch {
    return { claimed: false };
  }
}

function writeBootstrapStateTo(filePath: string, state: OwnerBootstrapState): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(filePath, JSON.stringify(state, null, 2), { mode: 0o600 });
}

function hashPasscode(passcode: string, saltHex?: string): { hash: string; salt: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return { hash: derived, salt };
}

function safeTimingEqual(a: string, b: string): boolean {
  const digestA = crypto.createHash('sha256').update(a, 'utf8').digest();
  const digestB = crypto.createHash('sha256').update(b, 'utf8').digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

async function authenticateBearer(
  req: Request,
  verifyTokenFn: (token: string) => Promise<DecodedFirebaseToken> = verifyFirebaseIdToken,
): Promise<DecodedFirebaseToken> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw new Error('Missing Authorization Bearer token.');
  }
  const token = header.slice('Bearer '.length).trim();
  if (!token) {
    throw new Error('Empty Bearer token.');
  }
  return verifyTokenFn(token);
}

export interface ApiAppOptions {
  verifyIdTokenFn?: (token: string) => Promise<DecodedFirebaseToken>;
  bootstrapFile?: string;
  getEnvSetupCode?: () => string;
}

export function createApiApp(options: ApiAppOptions = {}): express.Express {
  const verifyTokenFn = options.verifyIdTokenFn ?? verifyFirebaseIdToken;
  const bootstrapFile = options.bootstrapFile ?? BOOTSTRAP_FILE;
  const getEnvSetupCode =
    options.getEnvSetupCode ?? (() => (process.env.OWNER_SETUP_CODE || '').trim());

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'wema-fc-portal' });
  });

  app.get('/api/owner/setup-state', (_req: Request, res: Response) => {
    const envCode = getEnvSetupCode();
    const bootstrap = readBootstrapStateFrom(bootstrapFile);
    res.json({
      setupCodeConfigured: envCode.length > 0,
      serverClaimRecorded: Boolean(bootstrap.claimed),
    });
  });

  app.post('/api/owner/authorize-claim', async (req: Request, res: Response) => {
    let verifiedToken: DecodedFirebaseToken;
    try {
      verifiedToken = await authenticateBearer(req, verifyTokenFn);
    } catch (error) {
      res.status(401).json({
        authorized: false,
        error: error instanceof Error ? error.message : 'Token verification failed.',
      });
      return;
    }

    // Strict identity gate: only the designated verified Google account may claim ownership.
    const verifiedEmail = (verifiedToken.email || '').trim().toLowerCase();
    if (verifiedToken.email_verified !== true || verifiedEmail !== DESIGNATED_OWNER_EMAIL) {
      res.status(403).json({
        authorized: false,
        error: 'Ownership claim is restricted to the designated WEMA FC owner Google account.',
      });
      return;
    }

    const body = (req.body || {}) as { setupCode?: unknown };
    const suppliedCode = typeof body.setupCode === 'string' ? body.setupCode.trim() : '';
    const envCode = getEnvSetupCode();
    const bootstrap = readBootstrapStateFrom(bootstrapFile);

    if (envCode.length > 0) {
      if (!suppliedCode || !safeTimingEqual(suppliedCode, envCode)) {
        res.status(403).json({
          authorized: false,
          error: 'Invalid server owner setup authorization code.',
        });
        return;
      }
      writeBootstrapStateTo(bootstrapFile, {
        claimed: true,
        ownerUid: verifiedToken.sub,
        claimedAt: new Date().toISOString(),
      });
      res.json({ authorized: true, uid: verifiedToken.sub });
      return;
    }

    // First-run setup mode when OWNER_SETUP_CODE env var is unset
    if (bootstrap.claimed) {
      if (bootstrap.ownerUid !== verifiedToken.sub) {
        res.status(403).json({
          authorized: false,
          error: 'Initial platform ownership has already been claimed on this server.',
        });
        return;
      }
      if (bootstrap.passcodeHash && bootstrap.passcodeSalt) {
        const derived = hashPasscode(suppliedCode, bootstrap.passcodeSalt).hash;
        if (!suppliedCode || !safeTimingEqual(derived, bootstrap.passcodeHash)) {
          res.status(403).json({
            authorized: false,
            error: 'Invalid owner bootstrap passcode.',
          });
          return;
        }
      } else {
        res.status(403).json({
          authorized: false,
          error: 'Initial platform ownership has already been claimed on this server.',
        });
        return;
      }
      res.json({ authorized: true, uid: verifiedToken.sub });
      return;
    }

    if (suppliedCode.length < 8) {
      res.status(400).json({
        authorized: false,
        error: 'Create a strong owner setup recovery passcode (at least 8 characters).',
      });
      return;
    }

    const { hash, salt } = hashPasscode(suppliedCode);
    writeBootstrapStateTo(bootstrapFile, {
      claimed: true,
      ownerUid: verifiedToken.sub,
      passcodeHash: hash,
      passcodeSalt: salt,
      claimedAt: new Date().toISOString(),
    });

    res.json({ authorized: true, uid: verifiedToken.sub });
  });

  app.post('/api/owner/verify-reauth', async (req: Request, res: Response) => {
    try {
      const verifiedToken = await authenticateBearer(req, verifyTokenFn);
      const nowSec = Math.floor(Date.now() / 1000);
      const authTime = typeof verifiedToken.auth_time === 'number' ? verifiedToken.auth_time : 0;
      const ageSeconds = nowSec - authTime;

      if (ageSeconds > 600) {
        res.status(403).json({
          verified: false,
          reauthRequired: true,
          ageSeconds,
          error: 'Recent Google reauthentication (within 10 minutes) is required for owner-level actions.',
        });
        return;
      }

      res.json({
        verified: true,
        uid: verifiedToken.sub,
        authTime,
        ageSeconds,
      });
    } catch (error) {
      res.status(401).json({
        verified: false,
        error: error instanceof Error ? error.message : 'Unable to verify owner session.',
      });
    }
  });

  return app;
}

async function startServer() {
  const app = createApiApp();
  const httpServer = http.createServer(app);

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
        ws: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    if (process.env.DISABLE_HMR === 'true') {
      app.get('/@vite/client', (req: Request, res: Response, next) => {
        delete req.headers['accept-encoding'];
        const originalEnd = res.end.bind(res);
        const chunks: Buffer[] = [];
        res.write = ((chunk: unknown) => {
          if (chunk) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
          }
          return true;
        }) as typeof res.write;
        res.end = ((chunk?: unknown) => {
          if (chunk) {
            chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk)));
          }
          const body = Buffer.concat(chunks).toString('utf8');
          const patched = body.replace(
            'transport.connect(createHMRHandler(handleMessage));',
            'void 0;',
          );
          res.removeHeader('Content-Length');
          res.removeHeader('ETag');
          return originalEnd(patched);
        }) as typeof res.end;
        next();
      });
    }
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.resolve(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`WEMA FC server listening on http://0.0.0.0:${PORT}`);
  });
}

if (process.env.WEMA_TEST_MODE !== '1') {
  startServer().catch((error) => {
    console.error('Failed to start WEMA FC server:', error);
    process.exit(1);
  });
}
