import { initializeApp, getApps, getApp } from 'firebase/app';
import { getFirestore, initializeFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { getAuth, signInAnonymously, onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { getAnalytics, isSupported } from 'firebase/analytics';
import firebaseConfig from '../../firebase-applet-config.json';

// Initialize Firebase SDK
const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

// Connect to Firestore with long-polling to prevent WebChannel disconnects in sandboxed and proxied environments
const rawDbId = (firebaseConfig as any).firestoreDatabaseId;
const dbId = rawDbId && rawDbId !== '(default)' ? rawDbId : undefined;

export const db = (() => {
  try {
    return initializeFirestore(app, {
      experimentalForceLongPolling: true,
    }, dbId);
  } catch {
    return dbId ? getFirestore(app, dbId) : getFirestore(app);
  }
})();
export const auth = getAuth(app);

// Connection test for Firestore as prescribed by Firebase integration guidelines
if (typeof window !== 'undefined') {
  (async () => {
    try {
      await getDocFromServer(doc(db, 'test', 'connection'));
    } catch {
      // Resilient local fallback active
    }
  })();
}

// Optional Analytics (browser only)
export let analytics: any = null;
if (typeof window !== 'undefined') {
  isSupported().then((supported) => {
    if (supported) {
      analytics = getAnalytics(app);
    }
  }).catch(() => {});
}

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

export function formatFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): FirestoreErrorInfo {
  return {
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
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  silent = false
): void {
  const errInfo = formatFirestoreError(error, operationType, path);
  console.warn('Firestore Error:', JSON.stringify(errInfo));
  if (!silent) {
    throw new Error(JSON.stringify(errInfo));
  }
}

// Helper to ensure Firebase user authentication (anonymous session if available)
let cachedAuthPromise: Promise<FirebaseUser | null> | null = null;

export async function ensureFirebaseAuth(): Promise<FirebaseUser | null> {
  if (auth.currentUser) {
    return auth.currentUser;
  }
  if (cachedAuthPromise) {
    return cachedAuthPromise;
  }

  cachedAuthPromise = new Promise((resolve) => {
    let resolved = false;
    const finish = (val: FirebaseUser | null) => {
      if (!resolved) {
        resolved = true;
        try { unsubscribe(); } catch {}
        if (!val) {
          // Allow future retries if offline/timeout occurred
          cachedAuthPromise = null;
        }
        resolve(val);
      }
    };

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        finish(user);
      } else {
        try {
          const cred = await signInAnonymously(auth);
          finish(cred.user);
        } catch {
          finish(null);
        }
      }
    });

    // Safety timeout in case onAuthStateChanged hangs on slow mobile connections
    setTimeout(() => {
      finish(null);
    }, 3500);
  });

  return cachedAuthPromise;
}
