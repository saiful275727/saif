import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAnalytics, isSupported } from 'firebase/analytics';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import { FirestoreErrorInfo, OperationType } from '../types';

// User-provided Firebase configuration for project: saif-fc356
export const firebaseConfig = {
  apiKey: 'AIzaSyAW0LZhRz3qdgEDDwfoHQOmLsWgBqDmkdE',
  authDomain: 'saif-fc356.firebaseapp.com',
  projectId: 'saif-fc356',
  storageBucket: 'saif-fc356.firebasestorage.app',
  messagingSenderId: '56160318210',
  appId: '1:56160318210:web:84bd21c6670209169bc81b',
  measurementId: 'G-QW6973829Y',
};

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Safely initialize Analytics (only in supported browser environments)
export let analyticsPromise: Promise<unknown> | null = null;
if (typeof window !== 'undefined') {
  analyticsPromise = isSupported()
    .then((supported) => (supported ? getAnalytics(app) : null))
    .catch(() => null);
}

export interface ConnectionTestResult {
  ok: boolean;
  code?: string;
  message: string;
}

export async function testConnection(): Promise<ConnectionTestResult> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return {
      ok: true,
      message: 'Connected to Cloud Firestore (saif-fc356).',
    };
  } catch (error) {
    const rawMsg = error instanceof Error ? error.message : String(error);
    const code =
      typeof error === 'object' && error !== null && 'code' in error
        ? String((error as { code?: unknown }).code)
        : undefined;

    // A permission-denied error on test/connection still proves Firestore is reachable,
    // just locked by rules; offline or not-found database indicates setup needed.
    if (code === 'permission-denied') {
      return {
        ok: false,
        code: 'permission-denied',
        message: 'Firestore is reachable, but security rules block read access. Deploy firestore.rules in your Firebase Console.',
      };
    }

    if (rawMsg.toLowerCase().includes('offline') || code === 'unavailable') {
      return {
        ok: false,
        code: code ?? 'unavailable',
        message: 'Firestore appears offline or not yet created in project saif-fc356.',
      };
    }

    return {
      ok: false,
      code,
      message: rawMsg || 'Could not reach Cloud Firestore.',
    };
  }
}

export function buildFirestoreErrorInfo(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): FirestoreErrorInfo {
  return {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid ?? null,
      email: auth.currentUser?.email ?? null,
      emailVerified: auth.currentUser?.emailVerified ?? null,
      isAnonymous: auth.currentUser?.isAnonymous ?? null,
      tenantId: auth.currentUser?.tenantId ?? null,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) ?? [],
    },
    operationType,
    path,
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo = buildFirestoreErrorInfo(error, operationType, path);
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
