import React, { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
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
import { Check, Copy, ExternalLink, Lock, ShieldCheck } from 'lucide-react';
import {
  auth,
  db,
  firebaseProjectId,
  googleProvider,
  handleFirestoreError,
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
  // Authentication is strictly gated to verified Google/Firebase Auth for ADMIN_EMAIL only
  const [firebaseAdminEmail, setFirebaseAdminEmail] = useState<string | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginErr, setLoginErr] = useState('');
  const [unauthorizedHost, setUnauthorizedHost] = useState<string>('');
  const [copiedHost, setCopiedHost] = useState(false);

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

  const isAuthenticated = Boolean(firebaseAdminEmail);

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

  // Enforce strict verified admin email on every auth state change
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
      } else {
        setFirebaseAdminEmail(null);
        setLoginErr('এই অ্যাকাউন্টটি অ্যাডমিন হিসেবে অনুমোদিত নয়।');
        void signOut(auth).catch(() => {});
      }
      setAuthChecking(false);
    });
    return unsub;
  }, []);

  // Live Firestore listeners (only when verified ADMIN_EMAIL is signed in)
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

  // Authenticated backend mirror sync using verified Firebase ID Token (gracefully skips on static GitHub Pages)
  useEffect(() => {
    if (!firebaseAdminEmail) {
      setServerRecords([]);
      return;
    }

    let active = true;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;

    const getToken = async (): Promise<string | null> => {
      try {
        const user = auth.currentUser;
        if (!user) return null;
        return await user.getIdToken();
      } catch {
        return null;
      }
    };

    const fetchServerRecords = async () => {
      const idToken = await getToken();
      if (!active || !idToken) return;
      try {
        const res = await fetch('./api/admin/records', {
          headers: { Authorization: `Bearer ${idToken}` },
        });
        if (!active || !res.ok) return;
        const payload = (await res.json()) as { records?: UserRecord[] };
        if (Array.isArray(payload.records)) {
          setServerRecords(payload.records);
        }
      } catch {
        // Static hosting (GitHub Pages): ignore backend mirror fetch
      }
    };

    const connectWs = async () => {
      if (!active) return;
      const idToken = await getToken();
      if (!active || !idToken) return;

      try {
        const health = await fetch('./api/health');
        if (!active || !health.ok) return;
      } catch {
        return;
      }

      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws?role=admin`;
      ws = new WebSocket(url);

      ws.onopen = () => {
        if (!active || !ws) return;
        void getToken().then((freshToken) => {
          if (active && ws && ws.readyState === WebSocket.OPEN && freshToken) {
            ws.send(JSON.stringify({ type: 'admin:auth', token: freshToken }));
          }
        });
      };

      ws.onmessage = (event) => {
        if (!active) return;
        try {
          const payload = JSON.parse(String(event.data || '')) as {
            type?: string;
            records?: UserRecord[];
          };
          if (payload.type === 'state:sync' && Array.isArray(payload.records)) {
            setServerRecords(payload.records);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = (event) => {
        if (!active || event.code === 1008) return;
        reconnectTimer = window.setTimeout(() => {
          void connectWs();
        }, 5000);
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    void fetchServerRecords();
    void connectWs();
    const interval = window.setInterval(() => {
      void fetchServerRecords();
    }, 15000);

    return () => {
      active = false;
      window.clearInterval(interval);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, [firebaseAdminEmail]);

  const records = useMemo<UserRecord[]>(() => {
    if (!firebaseAdminEmail) return [];
    const now = Date.now();
    const merged = new Map<string, UserRecord>();

    for (const item of serverRecords) {
      const key = `${item.phone}::${item.code}`;
      merged.set(key, item);
    }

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

    return Array.from(merged.values()).sort((a, b) => {
      if (a.online !== b.online) return a.online ? -1 : 1;
      return b.updatedAt - a.updatedAt;
    });
  }, [firebaseAdminEmail, firestoreSubmissions, presenceMap, serverRecords]);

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

  const handleGoogleSignIn = async () => {
    setLoginBusy(true);
    setLoginErr('');
    setUnauthorizedHost('');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const email = cred.user.email?.trim().toLowerCase() || '';
      if (!cred.user.emailVerified || email !== ADMIN_EMAIL) {
        await signOut(auth);
        setLoginErr('এই অ্যাকাউন্টটি অ্যাডমিন হিসেবে অনুমোদিত নয়।');
      } else {
        setFirebaseAdminEmail(cred.user.email || ADMIN_EMAIL);
      }
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      let msg = 'গুগল সাইন-ইন সম্পন্ন হয়নি।';
      if (code === 'auth/unauthorized-domain') {
        setUnauthorizedHost(host);
        msg = `Firebase Authorized Domains-এ "${host}" ডোমেইনটি যোগ করুন অথবা AI Studio Cloud (/admin24) ব্যবহার করুন।`;
      } else if (code === 'auth/popup-blocked') {
        msg = 'ব্রাউজার থেকে পপ-আপ (Pop-up) অনুমতি দিন।';
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        msg = 'সাইন-ইন উইন্ডো বন্ধ করা হয়েছে।';
      }
      setLoginErr(msg);
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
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
    if (!firebaseAdminEmail || !auth.currentUser) return;
    setBusyId(record.id);
    const serverKey = `${record.phone}::${record.code}`;
    const fsKey = `${record.phone.replace(/[^\d]/g, '').slice(0, 18)}__${record.code.replace(/[^A-Za-z0-9]/g, '').slice(0, 64)}`.slice(0, 128);
    try {
      const idToken = await auth.currentUser.getIdToken();
      await Promise.allSettled([
        updateSubmissionStatusInFirestore(fsKey, nextStatus),
        fetch(`./api/admin/records/${encodeURIComponent(serverKey)}`, {
          method: 'PATCH',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${idToken}`,
          },
          body: JSON.stringify({ status: nextStatus }),
        }),
      ]);
      setServerRecords((prev) =>
        prev.map((item) =>
          item.id === serverKey
            ? { ...item, status: nextStatus, approved: nextStatus === 'approved' }
            : item,
        ),
      );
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
    if (!firebaseAdminEmail || !auth.currentUser) return;
    setBusyId(record.id);
    const serverKey = `${record.phone}::${record.code}`;
    const fsKey = `${record.phone.replace(/[^\d]/g, '').slice(0, 18)}__${record.code.replace(/[^A-Za-z0-9]/g, '').slice(0, 64)}`.slice(0, 128);
    const path = `submissions/${fsKey}`;
    try {
      const idToken = await auth.currentUser.getIdToken();
      await deleteDoc(doc(db, 'submissions', fsKey));
      void fetch(`./api/admin/records/${encodeURIComponent(serverKey)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${idToken}` },
      }).catch(() => {});
      setServerRecords((prev) => prev.filter((item) => item.id !== serverKey));
      setConfirmDeleteId(null);
      showToast('Deleted');
    } catch (error) {
      showToast('ব্যর্থ হয়েছে');
      handleFirestoreError(error, OperationType.DELETE, path);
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
            শুধুমাত্র অনুমোদিত অ্যাডমিন Google অ্যাকাউন্ট দিয়ে প্রবেশ করুন
          </p>

          <div className="mb-4 rounded-[12px] bg-[#f8fafc] border border-[#e6e8ec] px-3.5 py-3 flex items-center gap-2.5 text-[13px] text-[#5b6373]">
            <Lock className="w-4 h-4 text-[#1a9b57] shrink-0" />
            <span>বাইপাস বা পাসওয়ার্ড লগইন বন্ধ। শুধু অনুমোদিত Gmail দিয়ে প্রবেশযোগ্য।</span>
          </div>

          <button
            type="button"
            disabled={loginBusy || authChecking}
            onClick={() => void handleGoogleSignIn()}
            className="h-[46px] rounded-full bg-[linear-gradient(90deg,#f5cc2c,#f2ca33)] text-white font-bold text-[15px] w-full cursor-pointer disabled:opacity-60"
          >
            {authChecking ? 'যাচাই করা হচ্ছে...' : 'Sign in with Google'}
          </button>

          {loginErr && (
            <div className="text-[#d64545] text-[13.5px] mt-3 min-h-[18px]">
              {loginErr}
            </div>
          )}

          {unauthorizedHost && (
            <div className="mt-3 rounded-[12px] border border-[#f2d675] bg-[#fffbeb] p-3 text-[12.5px] text-[#5b4700] space-y-2">
              <p className="m-0">
                গিটহাব পেজে Google Sign-In চালাতে Firebase Console → Authentication → Settings →
                Authorized domains-এ নিচের ডোমেইনটি যোগ করুন:
              </p>
              <div className="flex items-center justify-between gap-2 rounded-[8px] bg-white border border-[#e6e8ec] px-2.5 py-1.5">
                <code className="text-[12px] text-[#1e2433] truncate">{unauthorizedHost}</code>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(unauthorizedHost).then(() => {
                      setCopiedHost(true);
                      window.setTimeout(() => setCopiedHost(false), 1500);
                    }).catch(() => {});
                  }}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-[#1e2433] shrink-0 cursor-pointer"
                >
                  {copiedHost ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#1a9b57]" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5" />
                      Copy
                    </>
                  )}
                </button>
              </div>
              <a
                href={`https://console.firebase.google.com/project/${firebaseProjectId}/authentication/settings`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 w-full rounded-[9px] bg-[#1e2433] text-white font-semibold py-2 text-[12.5px] no-underline hover:opacity-90"
              >
                Firebase Authorized Domains খুলুন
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
        <span className="text-[12.5px] text-[#5b6373] truncate max-w-[38vw]">
          {firebaseAdminEmail}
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
