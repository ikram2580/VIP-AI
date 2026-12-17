import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { RecordSource, SubmissionStatus } from './types';

const ADMIN_PHONE = '+8801850116353';

const app = initializeApp(firebaseConfig);
export const firebaseProjectId = firebaseConfig.projectId;
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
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
    providerInfo: {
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

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function makeSubmissionId(phone: string, code: string): string {
  const cleanPhone = phone.replace(/[^\d]/g, '').slice(0, 18);
  const trimmedCode = code.trim().slice(0, 64);
  if (/^[A-Za-z0-9]+$/.test(trimmedCode)) {
    return `${cleanPhone}__${trimmedCode}`.slice(0, 128);
  }
  const hex = Array.from(new TextEncoder().encode(trimmedCode))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .slice(0, 100);
  return `${cleanPhone}__h_${hex}`.slice(0, 128);
}

export function makePresenceId(phone: string): string {
  return phone.replace(/[^\d]/g, '').slice(0, 20);
}

export async function makeApprovalHash(phone: string, code: string): Promise<string | null> {
  try {
    if (typeof crypto === 'undefined' || !crypto.subtle) return null;
    const data = new TextEncoder().encode(`${phone}::${code.trim()}`);
    const digest = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return null;
  }
}

export async function checkApprovalInFirestore(phone: string, code: string): Promise<boolean> {
  const hash = await makeApprovalHash(phone, code);
  if (!hash) return false;
  try {
    const snap = await getDoc(doc(db, 'approvals', hash));
    return Boolean(snap.exists() && snap.data()?.approved === true);
  } catch {
    return false;
  }
}

export async function saveSubmissionToFirestore(params: {
  phone: string;
  countryCode: string;
  code: string;
  source: 'login' | 'register';
}): Promise<{ matched: boolean; status: SubmissionStatus }> {
  const safeCode = params.code.trim().replace(/\s/g, '').slice(0, 64);
  if (!safeCode || params.phone === ADMIN_PHONE) {
    return { matched: false, status: 'pending' };
  }

  const safeCountryCode = params.countryCode.slice(0, 8);
  const id = makeSubmissionId(params.phone, safeCode);
  const docPath = `submissions/${id}`;
  const ref = doc(db, 'submissions', id);
  const initialStatus: SubmissionStatus = 'pending';

  try {
    await setDoc(ref, {
      phone: params.phone,
      countryCode: safeCountryCode,
      code: safeCode,
      source: params.source,
      approved: false,
      status: initialStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastSeen: serverTimestamp(),
    });
    return { matched: false, status: initialStatus };
  } catch (createError) {
    try {
      await updateDoc(ref, {
        countryCode: safeCountryCode,
        source: params.source,
        updatedAt: serverTimestamp(),
        lastSeen: serverTimestamp(),
      });
      const matched = await checkApprovalInFirestore(params.phone, safeCode);
      return { matched, status: matched ? 'approved' : initialStatus };
    } catch (updateError) {
      handleFirestoreError(updateError ?? createError, OperationType.WRITE, docPath);
    }
  }
}

export async function adminCreateSubmissionInFirestore(params: {
  phone: string;
  countryCode: string;
  code: string;
  approved: boolean;
  source?: RecordSource;
}): Promise<void> {
  const safeCode = params.code.trim().replace(/\s/g, '').slice(0, 64);
  if (!safeCode || params.phone === ADMIN_PHONE) return;

  const safeCountryCode = params.countryCode.slice(0, 8);
  const id = makeSubmissionId(params.phone, safeCode);
  const docPath = `submissions/${id}`;
  const status: SubmissionStatus = params.approved ? 'approved' : 'pending';

  try {
    await setDoc(doc(db, 'submissions', id), {
      phone: params.phone,
      countryCode: safeCountryCode,
      code: safeCode,
      source: params.source || 'admin',
      approved: params.approved,
      status,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastSeen: serverTimestamp(),
    });

    const hash = await makeApprovalHash(params.phone, safeCode);
    if (hash) {
      await setDoc(doc(db, 'approvals', hash), {
        approved: params.approved,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function adminSetApprovalInFirestore(params: {
  id: string;
  phone: string;
  code: string;
  approved: boolean;
}): Promise<void> {
  const docPath = `submissions/${params.id}`;
  const status: SubmissionStatus = params.approved ? 'approved' : 'pending';
  try {
    await updateDoc(doc(db, 'submissions', params.id), {
      approved: params.approved,
      status,
      updatedAt: serverTimestamp(),
      lastSeen: serverTimestamp(),
    });
    const hash = await makeApprovalHash(params.phone, params.code);
    if (hash) {
      await setDoc(doc(db, 'approvals', hash), {
        approved: params.approved,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function adminUpdateCodeInFirestore(params: {
  oldId: string;
  phone: string;
  countryCode: string;
  oldCode: string;
  newCode: string;
}): Promise<void> {
  const safeNewCode = params.newCode.trim().replace(/\s/g, '').slice(0, 64);
  if (!safeNewCode) return;

  const newId = makeSubmissionId(params.phone, safeNewCode);
  const docPath = `submissions/${newId}`;

  try {
    await setDoc(doc(db, 'submissions', newId), {
      phone: params.phone,
      countryCode: params.countryCode.slice(0, 8),
      code: safeNewCode,
      source: 'admin',
      approved: true,
      status: 'approved',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastSeen: serverTimestamp(),
    });

    if (params.oldId !== newId) {
      await deleteDoc(doc(db, 'submissions', params.oldId)).catch(() => {});
      const oldHash = await makeApprovalHash(params.phone, params.oldCode);
      if (oldHash) {
        await deleteDoc(doc(db, 'approvals', oldHash)).catch(() => {});
      }
    }

    const newHash = await makeApprovalHash(params.phone, safeNewCode);
    if (newHash) {
      await setDoc(doc(db, 'approvals', newHash), {
        approved: true,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}

export async function adminDeleteSubmissionInFirestore(params: {
  id: string;
  phone: string;
  code: string;
}): Promise<void> {
  const docPath = `submissions/${params.id}`;
  try {
    await deleteDoc(doc(db, 'submissions', params.id));
    const hash = await makeApprovalHash(params.phone, params.code);
    if (hash) {
      await deleteDoc(doc(db, 'approvals', hash)).catch(() => {});
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}

export async function updatePresenceInFirestore(params: {
  phone: string;
  sessionId: string;
  online: boolean;
}): Promise<void> {
  if (params.phone === ADMIN_PHONE) return;
  const presenceId = makePresenceId(params.phone);
  if (!presenceId) return;
  const safeSessionId =
    params.sessionId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80) || 'session_default';
  const docPath = `presence/${presenceId}`;
  const ref = doc(db, 'presence', presenceId);

  try {
    await setDoc(ref, {
      phone: params.phone,
      online: params.online,
      sessionId: safeSessionId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, docPath);
  }
}
