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
import { Check, Copy, ShieldCheck } from 'lucide-react';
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
  initialServerAuth?: { token: string; label: string } | null;
  onClearServerAuth?: () => void;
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

export default function AdminPanel({
  onOpenLogin,
  initialServerAuth = null,
  onClearServerAuth,
}: AdminPanelProps) {
  // Authentication state (held strictly in React memory + Firebase Auth session, never localStorage/sessionStorage)
  const [firebaseAdminEmail, setFirebaseAdminEmail] = useState<string | null>(null);
  const [serverToken, setServerToken] = useState<string | null>(() => initialServerAuth?.token || null);
  const [serverLabel, setServerLabel] = useState<string | null>(() => initialServerAuth?.label || null);
  const [authChecking, setAuthChecking] = useState(true);

  // Server backend availability & first-run claim state
  const [serverAvailable, setServerAvailable] = useState<boolean>(() => Boolean(initialServerAuth?.token));
  const [setupRequired, setSetupRequired] = useState<boolean>(false);

  // Login / setup form state (Mobile number primary, email optional)
  const [countryCode, setCountryCode] = useState('+880');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginErr, setLoginErr] = useState('');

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
  const displayAdminWho = serverLabel || firebaseAdminEmail || '';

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

  // Detect backend availability & first-run admin setup state
  useEffect(() => {
    let active = true;
    void fetch('./api/admin/setup-status')
      .then(async (res) => {
        if (!active || !res.ok) return;
        const data = (await res.json()) as SetupStatusResponse;
        if (data && data.ok) {
          setServerAvailable(true);
          setSetupRequired(Boolean(data.setupRequired));
        }
      })
      .catch(() => {
        // Static hosting (GitHub Pages): server routes unavailable, Firebase Google Auth remains active
      });
    return () => {
      active = false;
    };
  }, []);

  // Verify Firebase Google Auth state
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      if (user?.email && user.emailVerified && user.email.trim().toLowerCase() === ADMIN_EMAIL) {
        setFirebaseAdminEmail(user.email);
      } else {
        setFirebaseAdminEmail(null);
      }
      setAuthChecking(false);
    });
    return unsub;
  }, []);

  // Live Firestore listeners (only when verified Firebase Admin is signed in)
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

  // Authenticated server live sync via WebSocket + REST fallback (when signed in via Mobile+Password)
  useEffect(() => {
    if (!serverToken) {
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
      void fetch('./api/admin/records', {
        headers: { Authorization: `Bearer ${serverToken}` },
      })
        .then(async (res) => {
          if (!active) return;
          if (res.status === 401) {
            setServerToken(null);
            setServerLabel(null);
            onClearServerAuth?.();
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
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws?role=admin&token=${encodeURIComponent(serverToken)}`;
      ws = new WebSocket(url);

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
        if (!active) return;
        if (event.code === 1008) {
          setServerToken(null);
          setServerLabel(null);
          onClearServerAuth?.();
          return;
        }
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
  }, [serverToken, onClearServerAuth]);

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
    const cleanDigits = identifier.replace(/[^\d]/g, '');
    if (cleanDigits.length < 10) {
      setLoginErr('সঠিক ১০ সংখ্যার মোবাইল নাম্বার দিন।');
      return;
    }
    if (password.length < 8) {
      setLoginErr('পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।');
      return;
    }
    if (password !== confirmPassword) {
      setLoginErr('দুইটি পাসওয়ার্ড মেলেনি।');
      return;
    }
    setLoginBusy(true);
    try {
      const res = await fetch('./api/admin/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: cleanDigits,
          countryCode,
          password,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        label?: string;
        error?: string;
      };
      if (res.ok && data.ok && data.token) {
        setServerToken(data.token);
        setServerLabel(data.label || 'Admin');
        setSetupRequired(false);
        setPassword('');
        setConfirmPassword('');
      } else {
        setLoginErr('সঠিক ১০ সংখ্যার মোবাইল নাম্বার ও ৮+ অক্ষরের পাসওয়ার্ড দিন।');
      }
    } catch {
      setLoginErr('সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginErr('');
    try {
      const res = await fetch('./api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: identifier.trim(),
          countryCode,
          password,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        token?: string;
        label?: string;
        error?: string;
      };
      if (res.ok && data.ok && data.token) {
        setServerToken(data.token);
        setServerLabel(data.label || 'Admin');
        setPassword('');
      } else if (data.error === 'TOO_MANY_REQUESTS') {
        setLoginErr('অনেকবার ভুল চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।');
      } else {
        setLoginErr('মোবাইল নাম্বার বা পাসওয়ার্ড ভুল।');
      }
    } catch {
      setLoginErr('সংযোগ ব্যর্থ হয়েছে।');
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
      if (!cred.user.emailVerified || email !== ADMIN_EMAIL) {
        await signOut(auth);
        const msg = 'এই অ্যাকাউন্টটি অ্যাডমিন হিসেবে অনুমোদিত নয়।';
        setLoginErr(msg);
        if (serverToken) showToast(msg);
      } else {
        setFirebaseAdminEmail(cred.user.email || ADMIN_EMAIL);
        if (serverToken) showToast('Firebase Live যুক্ত হয়েছে');
      }
    } catch (err: unknown) {
      const code =
        err && typeof err === 'object' && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      const host = typeof window !== 'undefined' ? window.location.hostname : '';
      let msg = 'গুগল সাইন-ইন সম্পন্ন হয়নি।';
      if (code === 'auth/unauthorized-domain') {
        msg = `Firebase Authorized Domains-এ "${host}" ডোমেইনটি যোগ করুন।`;
      } else if (code === 'auth/popup-blocked') {
        msg = 'ব্রাউজার থেকে পপ-আপ (Pop-up) অনুমতি দিন।';
      } else if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        msg = 'সাইন-ইন উইন্ডো বন্ধ করা হয়েছে।';
      }
      setLoginErr(msg);
      if (serverToken) showToast(msg);
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    setServerToken(null);
    setServerLabel(null);
    setServerRecords([]);
    onClearServerAuth?.();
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
    const fsKey = `${record.phone.replace(/[^\d]/g, '').slice(0, 18)}__${record.code.replace(/[^A-Za-z0-9]/g, '').slice(0, 64)}`.slice(0, 128);
    try {
      let updatedAny = false;
      if (firebaseAdminEmail) {
        await updateSubmissionStatusInFirestore(fsKey, nextStatus);
        updatedAny = true;
      }
      if (serverToken) {
        const res = await fetch(`./api/admin/records/${encodeURIComponent(serverKey)}`, {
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
    const fsKey = `${record.phone.replace(/[^\d]/g, '').slice(0, 18)}__${record.code.replace(/[^A-Za-z0-9]/g, '').slice(0, 64)}`.slice(0, 128);
    const path = `submissions/${fsKey}`;
    try {
      if (firebaseAdminEmail) {
        await deleteDoc(doc(db, 'submissions', fsKey));
      }
      if (serverToken) {
        const res = await fetch(`./api/admin/records/${encodeURIComponent(serverKey)}`, {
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
            শুধু অ্যাডমিনের জন্য
          </p>

          {serverAvailable ? (
            <form
              onSubmit={setupRequired ? handleSetupSubmit : handleLoginSubmit}
              autoComplete="on"
            >
              <p className="m-0 mb-2 text-[13px] font-semibold text-[#1e2433]">
                {setupRequired
                  ? 'প্রথমবার অ্যাডমিন মোবাইল ও পাসওয়ার্ড সেট করুন'
                  : 'অ্যাডমিন মোবাইল নাম্বার ও পাসওয়ার্ড দিন'}
              </p>

              <label
                htmlFor="admin-em"
                className="block text-[13px] text-[#5b6373] mt-3 mb-1.5"
              >
                Admin Mobile Number
              </label>
              <div className="flex gap-2">
                <select
                  aria-label="Country code"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="h-[46px] border border-[#e6e8ec] rounded-[10px] px-2.5 text-[14px] bg-white text-[#1e2433] outline-none focus:border-[#f5cc2c]"
                >
                  <option value="+880">+880</option>
                  <option value="+91">+91</option>
                  <option value="+92">+92</option>
                </select>
                <input
                  id="admin-em"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="username"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value.replace(/[^\d]/g, '').slice(0, 11))}
                  placeholder="1XXXXXXXXX"
                  className="flex-1 h-[46px] border border-[#e6e8ec] rounded-[10px] px-3.5 text-[15px] outline-none bg-white text-[#1e2433] focus:border-[#f5cc2c]"
                />
              </div>

              <label
                htmlFor="admin-pw"
                className="block text-[13px] text-[#5b6373] mt-3 mb-1.5"
              >
                Password
              </label>
              <input
                id="admin-pw"
                type="password"
                autoComplete={setupRequired ? 'new-password' : 'current-password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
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
                    className="w-full h-[46px] border border-[#e6e8ec] rounded-[10px] px-3.5 text-[15px] outline-none bg-white text-[#1e2433] focus:border-[#f5cc2c]"
                  />
                </>
              )}

              <button
                type="submit"
                disabled={loginBusy}
                className="h-[46px] rounded-full bg-[linear-gradient(90deg,#f5cc2c,#f2ca33)] text-white font-bold text-[16px] w-full mt-5 cursor-pointer disabled:opacity-60"
              >
                {setupRequired ? 'Set Admin & Log in' : 'Log in'}
              </button>

              <div className="mt-4 pt-4 border-t border-[#e6e8ec]">
                <button
                  type="button"
                  disabled={loginBusy || authChecking}
                  onClick={() => void handleGoogleSignIn()}
                  className="h-[42px] rounded-full border border-[#e6e8ec] bg-[#f8fafc] hover:bg-[#eef1f5] text-[#5b6373] font-semibold text-[13.5px] w-full cursor-pointer disabled:opacity-60"
                >
                  Cloud Sync (Google)
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              disabled={loginBusy || authChecking}
              onClick={() => void handleGoogleSignIn()}
              className="h-[46px] rounded-full bg-[linear-gradient(90deg,#f5cc2c,#f2ca33)] text-white font-bold text-[15px] w-full cursor-pointer disabled:opacity-60"
            >
              Sign in with Google
            </button>
          )}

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
        <span className="text-[12.5px] text-[#5b6373] truncate max-w-[38vw]">
          {displayAdminWho}
        </span>
        <div className="flex items-center gap-2 shrink-0">
          {!firebaseAdminEmail && (
            <button
              type="button"
              onClick={() => void handleGoogleSignIn()}
              className="bg-[#fff3c4] text-[#8a6a00] rounded-full px-3 py-2 text-[12.5px] font-semibold cursor-pointer"
            >
              Connect Firebase Live
            </button>
          )}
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
        {serverToken && !firebaseAdminEmail && (
          <div className="mb-3.5 rounded-[12px] border border-[#f2d675] bg-[#fffbeb] px-3.5 py-2.5 text-[13px] text-[#7a5c00] flex flex-wrap items-center justify-between gap-2">
            <span>
              পাবলিশ করা GitHub Pages সাইটের ইউজারদের তথ্য লাইভ দেখতে উপরের{' '}
              <b>Connect Firebase Live</b> বাটনে ক্লিক করুন।
            </span>
            {loginErr && (
              <span className="text-[#d64545] font-medium w-full">{loginErr}</span>
            )}
          </div>
        )}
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
                    <>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleSetStatus(item, 'rejected')}
                        className="rounded-[10px] px-4 py-2.5 font-bold text-[14px] text-white bg-[#d64545] cursor-pointer disabled:opacity-60"
                      >
                        Revoke
                      </button>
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
                    </>
                  )}

                  {item.status === 'rejected' && (
                    <>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void handleSetStatus(item, 'approved')}
                        className="rounded-[10px] px-4 py-2.5 font-bold text-[14px] text-white bg-[#1a9b57] cursor-pointer disabled:opacity-60"
                      >
                        Approve
                      </button>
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
