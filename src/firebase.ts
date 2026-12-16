import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import {
  doc,
  getDoc,
  getDocFromServer,
  getFirestore,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { SubmissionStatus } from './types';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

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
  const cleanCode = code.replace(/[^A-Za-z0-9]/g, '').slice(0, 64);
  return `${cleanPhone}__${cleanCode}`.slice(0, 128);
}

export function makePresenceId(phone: string): string {
  return phone.replace(/[^\d]/g, '').slice(0, 20);
}

export async function saveSubmissionToFirestore(params: {
  phone: string;
  countryCode: string;
  code: string;
  source: 'login' | 'register';
  approved?: boolean;
}): Promise<{ matched: boolean; status: SubmissionStatus }> {
  const safeCode = params.code.replace(/[^A-Za-z0-9]/g, '').slice(0, 64);
  const safeCountryCode = params.countryCode.slice(0, 8);
  const id = makeSubmissionId(params.phone, safeCode);
  const docPath = `submissions/${id}`;
  const ref = doc(db, 'submissions', id);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, docPath);
  }

  if (existingSnap.exists()) {
    const existingData = existingSnap.data() as {
      source?: 'login' | 'register';
      approved?: boolean;
      status?: SubmissionStatus;
    };
    const existingStatus: SubmissionStatus =
      existingData.status === 'approved' ||
      existingData.status === 'rejected' ||
      existingData.status === 'pending'
        ? existingData.status
        : existingData.approved
          ? 'approved'
          : 'pending';

    const nextStatus: SubmissionStatus =
      params.approved && existingStatus !== 'rejected' ? 'approved' : existingStatus;
    const nextApproved = nextStatus === 'approved';
    const nextSource =
      existingData.source === 'register' || params.source === 'register'
        ? 'register'
        : 'login';

    try {
      await updateDoc(ref, {
        countryCode: safeCountryCode,
        source: nextSource,
        approved: nextApproved,
        status: nextStatus,
        updatedAt: serverTimestamp(),
        lastSeen: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, docPath);
    }

    return { matched: nextApproved, status: nextStatus };
  }

  const initialStatus: SubmissionStatus = params.approved ? 'approved' : 'pending';
  const initialApproved = initialStatus === 'approved';

  try {
    await setDoc(ref, {
      phone: params.phone,
      countryCode: safeCountryCode,
      code: safeCode,
      source: params.source,
      approved: initialApproved,
      status: initialStatus,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      lastSeen: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }

  return { matched: initialApproved, status: initialStatus };
}

export async function updateSubmissionStatusInFirestore(
  id: string,
  status: SubmissionStatus,
): Promise<void> {
  const docPath = `submissions/${id}`;
  const ref = doc(db, 'submissions', id);
  try {
    await updateDoc(ref, {
      status,
      approved: status === 'approved',
      updatedAt: serverTimestamp(),
      lastSeen: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function updatePresenceInFirestore(params: {
  phone: string;
  sessionId: string;
  online: boolean;
}): Promise<void> {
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
