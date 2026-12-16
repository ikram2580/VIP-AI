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
import { Check, Copy } from 'lucide-react';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  updateSubmissionStatusInFirestore,
} from './firebase';
import type { RecordSource, SubmissionStatus, UserRecord } from './types';

interface AdminPanelProps {
  onOpenLogin: () => void;
  initialAuthenticated?: boolean;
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
const ADMIN_SESSION_KEY = 'dkwin_admin_session_v1';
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

export default function AdminPanel({
  onOpenLogin,
  initialAuthenticated = false,
}: AdminPanelProps) {
  const [adminEmail, setAdminEmail] = useState<string | null>(() => {
    if (initialAuthenticated) return ADMIN_EMAIL;
    try {
      const saved = sessionStorage.getItem(ADMIN_SESSION_KEY);
      return saved || null;
    } catch {
      return null;
    }
  });
  const [authChecking, setAuthChecking] = useState(true);

  // Admin login form state (matching DKWIN-admin design)
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginErr, setLoginErr] = useState('');

  // Panel state (matching DKWIN-admin design)
  const [tab, setTab] = useState<SubmissionStatus>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [submissions, setSubmissions] = useState<SubmissionDoc[]>([]);
  const [presenceMap, setPresenceMap] = useState<Map<string, PresenceDoc>>(new Map());
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string>('');
  const toastTimerRef = useRef<number | null>(null);
  const firstSnapshotRef = useRef<boolean>(true);
  const prevPendingCountRef = useRef<number>(0);

  // Periodic tick to keep Online/Offline labels fresh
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

  // Sync Firebase Auth state (Google Sign-In)
  useEffect(() => {
    if (initialAuthenticated) {
      try {
        sessionStorage.setItem(ADMIN_SESSION_KEY, ADMIN_EMAIL);
      } catch {
        // Ignore storage error
      }
      setAdminEmail(ADMIN_EMAIL);
    }

    const unsub = onAuthStateChanged(auth, (user) => {
      if (user?.email) {
        const emailLower = user.email.trim().toLowerCase();
        if (emailLower === ADMIN_EMAIL) {
          setAdminEmail(user.email);
        }
      }
      setAuthChecking(false);
    });
    return unsub;
  }, [initialAuthenticated]);

  // Attach Firestore listeners only when Admin is authenticated
  useEffect(() => {
    if (!adminEmail) return;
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
        setSubmissions(next);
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
  }, [adminEmail]);

  const records = useMemo<UserRecord[]>(() => {
    const now = Date.now();
    return submissions
      .map((item) => {
        const p = presenceMap.get(item.phone);
        const isOnline = Boolean(
          p && p.online && now - p.updatedAtMs < ONLINE_FRESHNESS_MS,
        );
        const lastSeen = p ? Math.max(item.lastSeenMs, p.updatedAtMs) : item.lastSeenMs;
        return {
          id: item.id,
          phone: item.phone,
          countryCode: item.countryCode,
          code: item.code,
          source: item.source,
          approved: item.approved,
          status: item.status,
          online: isOnline,
          lastSeen,
          createdAt: item.createdAtMs,
          updatedAt: item.updatedAtMs,
        };
      })
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [submissions, presenceMap]);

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

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginErr('');
    try {
      const res = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          password,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; email?: string };
      if (res.ok && data.ok) {
        const loggedEmail = data.email || ADMIN_EMAIL;
        try {
          sessionStorage.setItem(ADMIN_SESSION_KEY, loggedEmail);
        } catch {
          // Ignore storage error
        }
        setAdminEmail(loggedEmail);
        setPassword('');
      } else {
        setLoginErr('ইমেইল বা পাসওয়ার্ড ভুল।');
      }
    } catch {
      setLoginErr('সংযোগ ব্যর্থ হয়েছে। আবার চেষ্টা করুন।');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setLoginBusy(true);
    setLoginErr('');
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const email = cred.user.email?.trim().toLowerCase() || '';
      if (email !== ADMIN_EMAIL) {
        await signOut(auth);
        setLoginErr('এই অ্যাকাউন্টটি অ্যাডমিন হিসেবে অনুমোদিত নয়।');
      } else {
        setAdminEmail(cred.user.email || ADMIN_EMAIL);
      }
    } catch {
      setLoginErr('গুগল সাইন-ইন সম্পন্ন হয়নি।');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    try {
      sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch {
      // Ignore storage error
    }
    try {
      if (auth.currentUser) {
        await signOut(auth);
      }
    } catch {
      // Ignore signout error
    }
    setAdminEmail(null);
    setSubmissions([]);
    setPresenceMap(new Map());
  };

  const handleSetStatus = async (id: string, nextStatus: SubmissionStatus) => {
    setBusyId(id);
    try {
      await updateSubmissionStatusInFirestore(id, nextStatus);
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
      setBusyId((prev) => (prev === id ? null : prev));
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    const path = `submissions/${id}`;
    try {
      await deleteDoc(doc(db, 'submissions', id));
      setConfirmDeleteId(null);
      showToast('Deleted');
    } catch (error) {
      showToast('ব্যর্থ হয়েছে');
      handleFirestoreError(error, OperationType.DELETE, path);
    } finally {
      setBusyId((prev) => (prev === id ? null : prev));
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

  if (!adminEmail) {
    return (
      <section className="min-h-screen bg-[#f2f2f1] flex items-center justify-center p-5 text-[#1e2433]">
        <div className="bg-white rounded-[16px] shadow-[0_8px_30px_rgba(0,0,0,0.08)] p-7 w-full max-w-[400px]">
          <form onSubmit={handleLoginSubmit} autoComplete="on">
            <h1 className="m-0 mb-1 text-[24px] font-bold tracking-[0.06em]">
              DKWIN Admin
            </h1>
            <p className="m-0 mb-5 text-[14px] text-[#5b6373]">
              শুধু অ্যাডমিনের জন্য
            </p>

            <label
              htmlFor="admin-em"
              className="block text-[13px] text-[#5b6373] mt-3.5 mb-1.5"
            >
              Email / Mobile
            </label>
            <input
              id="admin-em"
              type="text"
              autoComplete="username"
              required
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              className="w-full h-[46px] border border-[#e6e8ec] rounded-[10px] px-3.5 text-[15px] outline-none bg-white text-[#1e2433] focus:border-[#f5cc2c]"
            />

            <label
              htmlFor="admin-pw"
              className="block text-[13px] text-[#5b6373] mt-3.5 mb-1.5"
            >
              Password
            </label>
            <input
              id="admin-pw"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full h-[46px] border border-[#e6e8ec] rounded-[10px] px-3.5 text-[15px] outline-none bg-white text-[#1e2433] focus:border-[#f5cc2c]"
            />

            <button
              type="submit"
              disabled={loginBusy || authChecking}
              className="h-[46px] rounded-full bg-[linear-gradient(90deg,#f5cc2c,#f2ca33)] text-white font-bold text-[16px] w-full mt-5 cursor-pointer disabled:opacity-60"
            >
              Log in
            </button>
          </form>

          <button
            type="button"
            disabled={loginBusy || authChecking}
            onClick={() => void handleGoogleSignIn()}
            className="h-[44px] rounded-full border border-[#e6e8ec] bg-white hover:bg-[#f8fafc] text-[#1e2433] font-semibold text-[14px] w-full mt-3 cursor-pointer disabled:opacity-60"
          >
            Sign in with Google
          </button>

          {loginErr && (
            <div className="text-[#d64545] text-[13.5px] mt-3 min-h-[18px]">
              {loginErr}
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
        <span className="text-[12.5px] text-[#5b6373] truncate max-w-[42vw]">
          {adminEmail}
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
                        onClick={() => void handleSetStatus(item.id, 'approved')}
                        className="rounded-[10px] px-4 py-2.5 font-bold text-[14px] text-white bg-[#1a9b57] cursor-pointer disabled:opacity-60"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleSetStatus(item.id, 'rejected')}
                        className="rounded-[10px] px-4 py-2.5 font-bold text-[14px] text-white bg-[#d64545] cursor-pointer disabled:opacity-60"
                      >
                        Reject
                      </button>
                    </>
                  )}

                  {item.status === 'approved' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleSetStatus(item.id, 'rejected')}
                        className="rounded-[10px] px-4 py-2.5 font-bold text-[14px] text-white bg-[#d64545] cursor-pointer disabled:opacity-60"
                      >
                        Revoke
                      </button>
                      {confirmDeleteId === item.id ? (
                        <>
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void handleDelete(item.id)}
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
                    </>
                  )}

                  {item.status === 'rejected' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleSetStatus(item.id, 'approved')}
                        className="rounded-[10px] px-4 py-2.5 font-bold text-[14px] text-white bg-[#1a9b57] cursor-pointer disabled:opacity-60"
                      >
                        Approve
                      </button>
                      {confirmDeleteId === item.id ? (
                        <>
                          <button
                            type="button"
                            disabled={busyId === item.id}
                            onClick={() => void handleDelete(item.id)}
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
                    </>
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
