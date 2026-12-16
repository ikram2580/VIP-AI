import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
} from 'firebase/firestore';
import { Check, Copy, ExternalLink, ShieldCheck } from 'lucide-react';
import { apiUrl, hasBackendApi, wsUrl } from './apiConfig';
import {
  auth,
  db,
  firebaseProjectId,
  handleFirestoreError,
  makeSubmissionId,
  OperationType,
  updateSubmissionStatusInFirestore,
} from './firebase';
import type { RecordSource, SubmissionStatus, UserRecord } from './types';

interface AdminPanelProps {
  onOpenLogin: () => void;
}

interface PresenceDoc {
  phone: string;
  online: boolean;
  updatedAtMs: number;
}

interface SubmissionDoc {
  id: string;
  phone: string;
  countryCode: string;
  code: string;
  source: RecordSource;
  approved: boolean;
  status: SubmissionStatus;
  createdAtMs: number;
  updatedAtMs: number;
  lastSeenMs: number;
}

interface SetupStatusResponse {
  ok?: boolean;
  configuredByEnv?: boolean;
  claimed?: boolean;
  setupRequired?: boolean;
}

const ONLINE_FRESHNESS_MS = 120_000;
const ADMIN_EMAIL = 'mdikram1638@gmail.com';

const STATUS_LABEL: Record<SubmissionStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

function toMillis(value: unknown): number {
  if (value instanceof Timestamp) return value.toMillis();
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'number') return value;
  return Date.now();
}

function fmtDate(ts: number): string {
  if (!ts) return '';
  try {
    return new Date(ts).toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export default function AdminPanel({ onOpenLogin }: AdminPanelProps) {
  // Authentication state (Firebase verified Admin + optional local server Bearer token in memory)
  const [firebaseAdminEmail, setFirebaseAdminEmail] = useState<string | null>(null);
  const [serverToken, setServerToken] = useState<string | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);

  // Password-only login state (no Google popup, no email input required)
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginErr, setLoginErr] = useState('');
  const [needsProviderSetup, setNeedsProviderSetup] = useState(false);

  // Panel state
  const [tab, setTab] = useState<SubmissionStatus>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [firestoreSubmissions, setFirestoreSubmissions] = useState<SubmissionDoc[]>([]);
  const [serverRecords, setServerRecords] = useState<UserRecord[]>([]);
  const [presenceMap, setPresenceMap] = useState<Map<string, PresenceDoc>>(new Map());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string>('');
  const toastTimerRef = useRef<number | null>(null);
  const firstSnapshotRef = useRef<boolean>(true);
  const prevPendingCountRef = useRef<number>(0);
  const firstWsSyncRef = useRef<boolean>(true);
  const prevServerPendingRef = useRef<number>(0);

  const isAuthenticated = Boolean(firebaseAdminEmail || serverToken);

  const [, setTick] = useState(0);
  useEffect(() => {
    const interval = window.setInterval(() => setTick((t) => t + 1), 15000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = (msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMsg(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg('');
      toastTimerRef.current = null;
    }, 2200);
  };

  // Detect optional local/cloud server setup status when running on backend host
  useEffect(() => {
    if (!hasBackendApi()) return;
    let active = true;
    void fetch(apiUrl('/api/admin/setup-status'))
      .then(async (res) => {
        if (!active || !res.ok) return;
        const data = (await res.json()) as SetupStatusResponse;
        if (data && data.ok) {
          setSetupRequired(Boolean(data.setupRequired));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  // Verify existing Firebase Auth session (strictly verified ADMIN_EMAIL only)
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (!user) {
        setFirebaseAdminEmail(null);
        setAuthChecking(false);
        return;
      }
      const email = (user.email || '').trim().toLowerCase();
      if (user.emailVerified && email === ADMIN_EMAIL) {
        setFirebaseAdminEmail(user.email || ADMIN_EMAIL);
        setLoginErr('');
        setNeedsProviderSetup(false);
      } else {
        setFirebaseAdminEmail(null);
        void signOut(auth).catch(() => {});
      }
      setAuthChecking(false);
    });
    return unsub;
  }, []);

  // Live Firestore listeners (submissions + online presence)
  useEffect(() => {
    if (!firebaseAdminEmail) {
      setFirestoreSubmissions([]);
      setPresenceMap(new Map());
      return;
    }

    firstSnapshotRef.current = true;
    prevPendingCountRef.current = 0;

    const submissionsPath = 'submissions';
    const submissionsQuery = query(
      collection(db, submissionsPath),
      orderBy('updatedAt', 'desc'),
      limit(250),
    );

    const unsubSubmissions = onSnapshot(
      submissionsQuery,
      (snapshot) => {
        const next: SubmissionDoc[] = snapshot.docs.map((docSnap) => {
          const data = docSnap.data() as Record<string, unknown>;
          const rawStatus = data.status;
          const approved = Boolean(data.approved);
          const status: SubmissionStatus =
            rawStatus === 'approved' || rawStatus === 'rejected' || rawStatus === 'pending'
              ? rawStatus
              : approved
                ? 'approved'
                : 'pending';

          return {
            id: docSnap.id,
            phone: String(data.phone || ''),
            countryCode: String(data.countryCode || '+880'),
            code: String(data.code || ''),
            source: (data.source === 'register' ? 'register' : 'login') as RecordSource,
            approved: status === 'approved',
            status,
            createdAtMs: toMillis(data.createdAt),
            updatedAtMs: toMillis(data.updatedAt),
            lastSeenMs: toMillis(data.lastSeen),
          };
        });

        const nowPending = next.filter((item) => item.status === 'pending').length;
        if (!firstSnapshotRef.current && nowPending > prevPendingCountRef.current) {
          showToast('নতুন রিকোয়েস্ট এসেছে');
        }
        firstSnapshotRef.current = false;
        prevPendingCountRef.current = nowPending;
        setFirestoreSubmissions(next);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, submissionsPath);
      },
    );

    const presencePath = 'presence';
    const presenceQuery = query(collection(db, presencePath), limit(250));
    const unsubPresence = onSnapshot(
      presenceQuery,
      (snapshot) => {
        const nextMap = new Map<string, PresenceDoc>();
        for (const docSnap of snapshot.docs) {
          const data = docSnap.data() as Record<string, unknown>;
          const phone = String(data.phone || '');
          if (!phone) continue;
          nextMap.set(phone, {
            phone,
            online: Boolean(data.online),
            updatedAtMs: toMillis(data.updatedAt),
          });
        }
        setPresenceMap(nextMap);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, presencePath);
      },
    );

    return () => {
      unsubSubmissions();
      unsubPresence();
    };
  }, [firebaseAdminEmail]);

  // Live backend sync when signed in on AI Studio / local Node backend
  useEffect(() => {
    if (!serverToken || !hasBackendApi()) {
      setServerRecords([]);
      return;
    }

    let active = true;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    firstWsSyncRef.current = true;
    prevServerPendingRef.current = 0;

    const applyServerRecords = (list: UserRecord[]) => {
      const nowPending = list.filter((item) => item.status === 'pending').length;
      if (!firstWsSyncRef.current && nowPending > prevServerPendingRef.current) {
        showToast('নতুন রিকোয়েস্ট এসেছে');
      }
      firstWsSyncRef.current = false;
      prevServerPendingRef.current = nowPending;
      setServerRecords(list);
    };

    const fetchServerRecords = () => {
      void fetch(apiUrl('/api/admin/records'), {
        headers: { Authorization: `Bearer ${serverToken}` },
      })
        .then(async (res) => {
          if (!active) return;
          if (res.status === 401) {
            setServerToken(null);
            return;
          }
          if (!res.ok) return;
          const payload = (await res.json()) as { records?: UserRecord[] };
          if (Array.isArray(payload.records)) {
            applyServerRecords(payload.records);
          }
        })
        .catch(() => {});
    };

    const connectWs = () => {
      if (!active) return;
      ws = new WebSocket(wsUrl('/ws?role=admin'));

      ws.onopen = () => {
        if (!active || !ws) return;
        ws.send(JSON.stringify({ type: 'admin:auth', token: serverToken }));
      };

      ws.onmessage = (event) => {
        if (!active) return;
        try {
          const payload = JSON.parse(String(event.data || '')) as {
            type?: string;
            records?: UserRecord[];
          };
          if (payload.type === 'state:sync' && Array.isArray(payload.records)) {
            applyServerRecords(payload.records);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = (event) => {
        if (!active || event.code === 1008) return;
        reconnectTimer = window.setTimeout(connectWs, 4000);
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    fetchServerRecords();
    connectWs();
    const interval = window.setInterval(fetchServerRecords, 15000);

    return () => {
      active = false;
      window.clearInterval(interval);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, [serverToken]);

  const records = useMemo<UserRecord[]>(() => {
    const now = Date.now();
    const merged = new Map<string, UserRecord>();

    if (serverToken) {
      for (const item of serverRecords) {
        const key = `${item.phone}::${item.code}`;
        merged.set(key, item);
      }
    }

    if (firebaseAdminEmail) {
      for (const item of firestoreSubmissions) {
        const key = `${item.phone}::${item.code}`;
        const p = presenceMap.get(item.phone);
        const fsOnline = Boolean(
          p && p.online && now - p.updatedAtMs < ONLINE_FRESHNESS_MS,
        );
        const existing = merged.get(key);
        const lastSeen = Math.max(
          p ? Math.max(item.lastSeenMs, p.updatedAtMs) : item.lastSeenMs,
          existing?.lastSeen || 0,
        );
        merged.set(key, {
          id: item.id,
          phone: item.phone,
          countryCode: item.countryCode,
          code: item.code,
          source: item.source,
          approved: item.approved,
          status: item.status,
          online: fsOnline || Boolean(existing?.online),
          lastSeen,
          createdAt: item.createdAtMs,
          updatedAt: Math.max(item.updatedAtMs, existing?.updatedAt || 0),
        });
      }
    }

    return Array.from(merged.values()).sort((a, b) => {
      if (a.online !== b.online) return a.online ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });
  }, [firebaseAdminEmail, firestoreSubmissions, presenceMap, serverRecords, serverToken]);

  const counts = useMemo(() => {
    const next = { pending: 0, approved: 0, rejected: 0 };
    for (const item of records) {
      next[item.status] += 1;
    }
    return next;
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((item) => {
      if (item.status !== tab) return false;
      if (!q) return true;
      return (
        item.phone.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q)
      );
    });
  }, [records, tab, searchQuery]);

  const handleSetupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginErr('');
    if (password.trim().length < 8) {
      setLoginErr('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।');
      return;
    }
    if (password.trim() !== confirmPassword.trim()) {
      setLoginErr('দুইটি পাসওয়ার্ড মেলেনি।');
      return;
    }
    setLoginBusy(true);
    try {
      const res = await fetch(apiUrl('/api/admin/setup'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: password.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string };
      if (res.ok && data.ok && data.token) {
        setServerToken(data.token);
        setSetupRequired(false);
        setPassword('');
        setConfirmPassword('');
      } else {
        setLoginErr('সেটআপ সম্পন্ন হয়নি।');
      }
    } catch {
      setLoginErr('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = password.trim();
    if (!trimmed) return;

    setLoginBusy(true);
    setLoginErr('');
    setNeedsProviderSetup(false);

    let loggedInBackend = false;
    let loggedInFirebase = false;
    let firebaseErrCode = '';
    let verificationSent = false;

    // 1. Authenticate with Firebase Email/Password (works on GitHub Pages without popup/Authorized Domains)
    try {
      const cred = await signInWithEmailAndPassword(auth, ADMIN_EMAIL, trimmed);
      if (cred.user.emailVerified) {
        setFirebaseAdminEmail(cred.user.email || ADMIN_EMAIL);
        loggedInFirebase = true;
      } else {
        try {
          await sendEmailVerification(cred.user);
          verificationSent = true;
        } catch {
          // Ignore verification send throttling
        }
        await signOut(auth);
      }
    } catch (err: unknown) {
      if (err && typeof err === 'object' && 'code' in err) {
        firebaseErrCode = String((err as { code?: unknown }).code || '');
      }
    }

    // 2. Authenticate with local/cloud backend if present
    if (hasBackendApi()) {
      try {
        const res = await fetch(apiUrl('/api/admin/login'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ password: trimmed }),
        });
        const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
        if (res.ok && data.ok && data.token) {
          setServerToken(data.token);
          loggedInBackend = true;
        } else if (data.error === 'TOO_MANY_REQUESTS') {
          setLoginErr('অনেকবার ভুল চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।');
          setLoginBusy(false);
          return;
        }
      } catch {
        // Backend unavailable
      }
    }

    if (loggedInFirebase || loggedInBackend) {
      setPassword('');
      setLoginBusy(false);
      return;
    }

    if (verificationSent) {
      setLoginErr(
        `প্রথমবার ভেরিফিকেশনের জন্য ${ADMIN_EMAIL} ইনবক্সে একটি লিংক পাঠানো হয়েছে। ইমেইল থেকে লিংকটি কনফার্ম করে আবার লগইন করুন।`,
      );
    } else if (
      firebaseErrCode === 'auth/operation-not-allowed' ||
      firebaseErrCode === 'auth/user-not-found'
    ) {
      setNeedsProviderSetup(true);
      setLoginErr(
        'Firebase-এ পাসওয়ার্ড লগইন সক্রিয় করতে নিচের নির্দেশনা অনুযায়ী Email/Password চালু করে পাসওয়ার্ডটি সেট করুন।',
      );
    } else if (firebaseErrCode === 'auth/too-many-requests') {
      setLoginErr('অনেকবার ভুল চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।');
    } else if (firebaseErrCode === 'auth/invalid-credential') {
      setNeedsProviderSetup(true);
      setLoginErr(
        `পাসওয়ার্ড মেলেনি অথবা Firebase Authentication-এ ${ADMIN_EMAIL} ইউজারটি তৈরি করা নেই।`,
      );
    } else {
      setLoginErr('পাসওয়ার্ড ভুল হয়েছে।');
    }

    setLoginBusy(false);
  };

  const handleLogout = async () => {
    setServerToken(null);
    setServerRecords([]);
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } catch {
      // Ignore signout error
    }
    setFirebaseAdminEmail(null);
    setFirestoreSubmissions([]);
    setPresenceMap(new Map());
  };

  const handleSetStatus = async (record: UserRecord, nextStatus: SubmissionStatus) => {
    setBusyId(record.id);
    const serverKey = `${record.phone}::${record.code}`;
    const fsKey = makeSubmissionId(record.phone, record.code);
    try {
      let updatedAny = false;
      if (firebaseAdminEmail) {
        await updateSubmissionStatusInFirestore(fsKey, nextStatus);
        updatedAny = true;
      }
      if (serverToken && hasBackendApi()) {
        const res = await fetch(apiUrl(`/api/admin/records/${encodeURIComponent(serverKey)}`), {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${serverToken}`,
          },
          body: JSON.stringify({ status: nextStatus }),
        });
        if (res.ok) {
          updatedAny = true;
          setServerRecords((prev) =>
            prev.map((item) =>
              item.id === serverKey
                ? { ...item, status: nextStatus, approved: nextStatus === 'approved' }
                : item,
            ),
          );
        } else if (!firebaseAdminEmail) {
          throw new Error('Failed');
        }
      }
      if (!updatedAny) throw new Error('Failed');
      showToast(
        nextStatus === 'approved'
          ? 'Approved'
          : nextStatus === 'rejected'
            ? 'Rejected'
            : 'Pending',
      );
    } catch {
      showToast('ব্যর্থ হয়েছে');
    } finally {
      setBusyId((prev) => (prev === record.id ? null : prev));
    }
  };

  const handleDelete = async (record: UserRecord) => {
    setBusyId(record.id);
    const serverKey = `${record.phone}::${record.code}`;
    const fsKey = makeSubmissionId(record.phone, record.code);
    const path = `submissions/${fsKey}`;
    try {
      if (firebaseAdminEmail) {
        await deleteDoc(doc(db, 'submissions', fsKey));
      }
      if (serverToken && hasBackendApi()) {
        const res = await fetch(apiUrl(`/api/admin/records/${encodeURIComponent(serverKey)}`), {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${serverToken}` },
        });
        if (!res.ok && !firebaseAdminEmail) throw new Error('Failed');
        setServerRecords((prev) => prev.filter((item) => item.id !== serverKey));
      }
      setConfirmDeleteId(null);
      showToast('Deleted');
    } catch (error) {
      showToast('ব্যর্থ হয়েছে');
      if (firebaseAdminEmail) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    } finally {
      setBusyId((prev) => (prev === record.id ? null : prev));
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === key ? null : prev));
      }, 1500);
    } catch {
      // Ignore clipboard rejection
    }
  };

  if (!isAuthenticated) {
    return (
      <section className="min-h-screen bg-[#f2f2f1] flex items-center justify-center p-5 text-[#1e2433]">
        <div className="bg-white rounded-[16px] shadow-[0_8px_30px_rgba(0,0,0,0.08)] p-7 w-full max-w-[400px]">
          <div className="flex items-center justify-between mb-1">
            <h1 className="m-0 text-[24px] font-bold tracking-[0.06em]">
              DKWIN Admin
            </h1>
            <ShieldCheck className="w-5 h-5 text-[#1a9b57]" />
          </div>
          <p className="m-0 mb-5 text-[14px] text-[#5b6373]">
            {setupRequired
              ? 'প্রথমবার অ্যাডমিন পাসওয়ার্ড সেট করুন'
              : 'অ্যাডমিন পাসওয়ার্ড দিয়ে প্রবেশ করুন'}
          </p>

          <form
            onSubmit={setupRequired ? handleSetupSubmit : handleLoginSubmit}
            autoComplete="off"
          >
            <label
              htmlFor="admin-pw"
              className="block text-[13px] text-[#5b6373] mb-1.5"
            >
              Admin Password
            </label>
            <input
              id="admin-pw"
              type="password"
              autoComplete={setupRequired ? 'new-password' : 'current-password'}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="অ্যাডমিন পাসওয়ার্ড লিখুন"
              className="w-full h-[46px] border border-[#e6e8ec] rounded-[10px] px-3.5 text-[15px] outline-none bg-white text-[#1e2433] focus:border-[#f5cc2c]"
            />

            {setupRequired && (
              <>
                <label
                  htmlFor="admin-pw2"
                  className="block text-[13px] text-[#5b6373] mt-3 mb-1.5"
                >
                  Confirm Password
                </label>
                <input
                  id="admin-pw2"
                  type="password"
                  autoComplete="new-password"
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="পুনরায় পাসওয়ার্ড লিখুন"
                  className="w-full h-[46px] border border-[#e6e8ec] rounded-[10px] px-3.5 text-[15px] outline-none bg-white text-[#1e2433] focus:border-[#f5cc2c]"
                />
              </>
            )}

            <button
              type="submit"
              disabled={loginBusy || authChecking}
              className="h-[46px] rounded-full bg-[linear-gradient(90deg,#f5cc2c,#f2ca33)] text-white font-bold text-[16px] w-full mt-5 cursor-pointer disabled:opacity-60"
            >
              {authChecking
                ? 'যাচাই হচ্ছে...'
                : setupRequired
                  ? 'Set Password & Log in'
                  : 'Log in'}
            </button>
          </form>

          {loginErr && (
            <div className="text-[#d64545] text-[13.5px] mt-3 min-h-[18px]">
              {loginErr}
            </div>
          )}

          {needsProviderSetup && (
            <div className="mt-3 rounded-[12px] border border-[#f2d675] bg-[#fffbeb] p-3 text-[12.5px] text-[#5b4700] space-y-2">
              <p className="m-0 font-semibold">একবার সেটআপ (GitHub Pages + Firebase-এর জন্য):</p>
              <ol className="m-0 pl-4 space-y-1">
                <li>নিচের লিংক থেকে Firebase Authentication-এ গিয়ে <b>Email/Password</b> অন করুন।</li>
                <li><b>Users → Add user</b>-এ গিয়ে ইমেইল <code>{ADMIN_EMAIL}</code> ও আপনার পাসওয়ার্ডটি সেট করুন।</li>
              </ol>
              <a
                href={`https://console.firebase.google.com/project/${firebaseProjectId}/authentication/providers`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 w-full rounded-[9px] bg-[#1e2433] text-white font-semibold py-2 text-[12.5px] no-underline hover:opacity-90"
              >
                Firebase Email/Password সেটিংস খুলুন
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenLogin}
            className="w-full mt-4 text-center text-[13px] text-[#5b6373] hover:text-[#1e2433] cursor-pointer"
          >
            ইউজার লগইনে ফিরে যান
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="min-h-screen bg-[#f2f2f1] text-[#1e2433] pb-16">
      <header className="sticky top-0 z-10 bg-white border-b border-[#e6e8ec] flex items-center justify-between px-4 py-3 gap-3">
        <b className="tracking-[0.06em] text-[18px] shrink-0">DKWIN Admin</b>
        <span className="text-[12.5px] text-[#1a9b57] font-semibold">
          {firebaseAdminEmail ? 'Firebase Live' : 'Connected'}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenLogin}
            className="bg-[#f4f5f7] text-[#1e2433] rounded-full px-3.5 py-2 text-[13px] font-semibold cursor-pointer hover:bg-[#e6e8ec]"
          >
            User App
          </button>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="bg-[#f4f5f7] text-[#1e2433] rounded-full px-3.5 py-2 text-[13.5px] font-semibold cursor-pointer hover:bg-[#e6e8ec]"
          >
            Log out
          </button>
        </div>
      </header>

      <main className="max-w-[860px] mx-auto p-4">
        <div className="flex gap-2.5 flex-wrap mb-3.5">
          <div className="flex gap-1.5 flex-wrap">
            {(['pending', 'approved', 'rejected'] as SubmissionStatus[]).map((key) => {
              const active = tab === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setTab(key)}
                  className={`rounded-full px-4 py-2 font-semibold text-[14px] border cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#f5cc2c] text-white border-[#f5cc2c]'
                      : 'bg-white text-[#5b6373] border-[#e6e8ec]'
                  }`}
                >
                  {STATUS_LABEL[key]}
                  <i
                    className={`not-italic text-[12px] ml-1.5 rounded-full px-[7px] py-[1px] ${
                      active ? 'bg-white/30' : 'bg-black/[0.08]'
                    }`}
                  >
                    {counts[key]}
                  </i>
                </button>
              );
            })}
          </div>

          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="মোবাইল নাম্বার বা কোড দিয়ে খুঁজুন"
            className="flex-1 min-w-[200px] h-[46px] border border-[#e6e8ec] rounded-[10px] px-3.5 text-[15px] outline-none bg-white text-[#1e2433] focus:border-[#f5cc2c]"
          />
        </div>

        <div className="flex flex-col gap-2.5">
          {filteredRecords.length === 0 ? (
            <div className="text-center text-[#5b6373] py-10 px-2.5">
              কোনো রিকোয়েস্ট নেই
            </div>
          ) : (
            filteredRecords.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-[14px] px-4 py-3.5 flex items-center gap-3.5 flex-wrap shadow-[0_1px_3px_rgba(0,0,0,0.05)]"
              >
                <div className="flex-1 min-w-[210px]">
                  <div className="flex gap-2 items-center my-0.5 flex-wrap">
                    <span className="text-[12px] text-[#5b6373] w-[54px] shrink-0">
                      Mobile
                    </span>
                    <b className="text-[17px] tabular-nums break-all">
                      {item.phone}
                    </b>
                    <button
                      type="button"
                      onClick={() => void handleCopy(item.phone, `phone:${item.id}`)}
                      className="p-1 text-[#5b6373] hover:text-[#1e2433] cursor-pointer"
                      aria-label="Copy mobile number"
                    >
                      {copiedId === `phone:${item.id}` ? (
                        <Check className="w-3.5 h-3.5 text-[#1a9b57]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                    {item.online && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1a9b57]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#1a9b57] animate-pulse" />
                        Online
                      </span>
                    )}
                  </div>

                  <div className="flex gap-2 items-center my-0.5 flex-wrap">
                    <span className="text-[12px] text-[#5b6373] w-[54px] shrink-0">
                      Code
                    </span>
                    <b className="text-[17px] font-mono tracking-[0.08em] bg-[#fff8d9] rounded-[6px] px-2 py-[1px] break-all">
                      {item.code}
                    </b>
                    <button
                      type="button"
                      onClick={() => void handleCopy(item.code, `code:${item.id}`)}
                      className="p-1 text-[#5b6373] hover:text-[#1e2433] cursor-pointer"
                      aria-label="Copy code"
                    >
                      {copiedId === `code:${item.id}` ? (
                        <Check className="w-3.5 h-3.5 text-[#1a9b57]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="text-[12px] text-[#5b6373] mt-1">
                    {fmtDate(item.updatedAt || item.createdAt)} • {item.source}
                  </div>
                </div>

                <span
                  className={`text-[12px] font-bold px-2.5 py-1 rounded-full ${
                    item.status === 'approved'
                      ? 'bg-[#e3f6ec] text-[#1a9b57]'
                      : item.status === 'rejected'
                        ? 'bg-[#fde8e8] text-[#d64545]'
                        : 'bg-[#fff3c4] text-[#8a6a00]'
                  }`}
                >
                  {STATUS_LABEL[item.status]}
                </span>

                <div className="flex gap-2 flex-wrap">
                  {item.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleSetStatus(item, 'approved')}
                        className="rounded-[10px] px-4 py-2.5 font-bold text-[14px] text-white bg-[#1a9b57] cursor-pointer disabled:opacity-60"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleSetStatus(item, 'rejected')}
                        className="rounded-[10px] px-4 py-2.5 font-bold text-[14px] text-white bg-[#d64545] cursor-pointer disabled:opacity-60"
                      >
                        Reject
                      </button>
                    </>
                  )}

                  {item.status === 'approved' && (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleSetStatus(item, 'rejected')}
                      className="rounded-[10px] px-4 py-2.5 font-bold text-[14px] text-white bg-[#d64545] cursor-pointer disabled:opacity-60"
                    >
                      Revoke
                    </button>
                  )}

                  {item.status === 'rejected' && (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleSetStatus(item, 'approved')}
                      className="rounded-[10px] px-4 py-2.5 font-bold text-[14px] text-white bg-[#1a9b57] cursor-pointer disabled:opacity-60"
                    >
                      Approve
                    </button>
                  )}

                  {confirmDeleteId === item.id ? (
                    <>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleDelete(item)}
                        className="rounded-[10px] px-3 py-2.5 font-bold text-[13px] text-white bg-[#d64545] cursor-pointer disabled:opacity-60"
                      >
                        নিশ্চিত Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="rounded-[10px] px-3 py-2.5 font-bold text-[13px] text-[#5b6373] bg-[#eceef2] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => setConfirmDeleteId(item.id)}
                      className="rounded-[10px] px-4 py-2.5 font-bold text-[14px] text-[#5b6373] bg-[#eceef2] cursor-pointer disabled:opacity-60"
                    >
                      Delete
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </main>

      {toastMsg && (
        <div className="fixed left-1/2 bottom-6 -translate-x-1/2 bg-[#1e2433] text-white px-4.5 py-2.5 rounded-full text-[14px] z-50 pointer-events-none">
          {toastMsg}
        </div>
      )}
    </section>
  );
}
