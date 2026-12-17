import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
} from 'firebase/firestore';
import {
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  ExternalLink,
  Plus,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { apiUrl, hasBackendApi, wsUrl } from './apiConfig';
import {
  adminCreateSubmissionInFirestore,
  adminDeleteSubmissionInFirestore,
  adminSetApprovalInFirestore,
  adminUpdateCodeInFirestore,
  auth,
  db,
  firebaseProjectId,
  googleProvider,
  handleFirestoreError,
  makeSubmissionId,
  OperationType,
} from './firebase';
import type { AdminSyncPayload, RecordSource, UserRecord } from './types';

interface AdminPanelProps {
  onOpenLogin: () => void;
  serverUnlocked?: boolean;
}

type StatusFilter = 'all' | 'online' | 'offline';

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
  createdAtMs: number;
  updatedAtMs: number;
  lastSeenMs: number;
}

const ONLINE_FRESHNESS_MS = 120_000;
const ADMIN_EMAIL = 'mdikram1638@gmail.com';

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

function formatRelativeTime(timestamp: number): string {
  if (!timestamp) return '-';
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 10) return 'Just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(timestamp).toLocaleDateString();
}

export default function AdminPanel({
  onOpenLogin,
  serverUnlocked = false,
}: AdminPanelProps) {
  const [firebaseAdminEmail, setFirebaseAdminEmail] = useState<string | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [cloudPw, setCloudPw] = useState('');
  const [cloudBusy, setCloudBusy] = useState(false);
  const [cloudErr, setCloudErr] = useState('');
  const [needsProviderSetup, setNeedsProviderSetup] = useState(false);

  const [serverRecords, setServerRecords] = useState<UserRecord[]>([]);
  const [firestoreSubmissions, setFirestoreSubmissions] = useState<SubmissionDoc[]>([]);
  const [presenceMap, setPresenceMap] = useState<Map<string, PresenceDoc>>(new Map());
  const [activeVisitorCount, setActiveVisitorCount] = useState(0);
  const [wsConnected, setWsConnected] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<StatusFilter>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add user modal state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCountryCode, setNewCountryCode] = useState('+880');
  const [newPhone, setNewPhone] = useState('');
  const [newCode, setNewCode] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Inline code editor state (keyed by record.id)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingCode, setEditingCode] = useState('');

  // Periodic tick to keep "last seen" labels fresh
  const [, setTick] = useState(0);
  const wsRef = useRef<WebSocket | null>(null);

  const hasServerSession = hasBackendApi() && serverUnlocked;
  const isAuthenticated = Boolean(firebaseAdminEmail || hasServerSession);

  useEffect(() => {
    const interval = window.setInterval(() => setTick((t) => t + 1), 15000);
    return () => window.clearInterval(interval);
  }, []);

  // Track Firebase Admin session (strictly verified mdikram1638@gmail.com)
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
        setCloudErr('');
        setNeedsProviderSetup(false);
      } else {
        setFirebaseAdminEmail(null);
        void signOut(auth).catch(() => {});
      }
      setAuthChecking(false);
    });
    return unsub;
  }, []);

  // Live Firestore listeners (submissions + presence)
  useEffect(() => {
    if (!firebaseAdminEmail) {
      setFirestoreSubmissions([]);
      setPresenceMap(new Map());
      return;
    }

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
          return {
            id: docSnap.id,
            phone: String(data.phone || ''),
            countryCode: String(data.countryCode || '+880'),
            code: String(data.code || ''),
            source: (data.source === 'register' || data.source === 'admin'
              ? data.source
              : 'login') as RecordSource,
            approved: Boolean(data.approved),
            createdAtMs: toMillis(data.createdAt),
            updatedAtMs: toMillis(data.updatedAt),
            lastSeenMs: toMillis(data.lastSeen),
          };
        });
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

  // Local / preview Node server sync when backend API is active
  useEffect(() => {
    if (!hasServerSession) {
      setServerRecords([]);
      setWsConnected(false);
      return;
    }

    let active = true;
    let reconnectTimer: number | null = null;

    const loadInitial = async () => {
      try {
        const res = await fetch(apiUrl('/api/admin/records'));
        if (res.ok && active) {
          const data = (await res.json()) as AdminSyncPayload;
          setServerRecords(data.records || []);
          setActiveVisitorCount(data.activeVisitorCount || 0);
        }
      } catch {
        // Initial fetch failure handled on WS reconnect
      }
    };

    const connectWs = () => {
      if (!active) return;
      const ws = new WebSocket(wsUrl('/ws?role=admin'));
      wsRef.current = ws;

      ws.onopen = () => {
        if (active) setWsConnected(true);
      };

      ws.onmessage = (event) => {
        if (!active) return;
        try {
          const payload = JSON.parse(String(event.data)) as AdminSyncPayload;
          if (payload.type === 'state:sync') {
            setServerRecords(payload.records || []);
            setActiveVisitorCount(payload.activeVisitorCount || 0);
          }
        } catch {
          // Ignore invalid JSON frames
        }
      };

      ws.onclose = () => {
        if (!active) return;
        setWsConnected(false);
        reconnectTimer = window.setTimeout(connectWs, 2000);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    void loadInitial();
    connectWs();

    return () => {
      active = false;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (wsRef.current) wsRef.current.close();
    };
  }, [hasServerSession]);

  // Merge records from local server and Cloud Firestore by (phone, code)
  const records = useMemo<UserRecord[]>(() => {
    const now = Date.now();
    const merged = new Map<string, UserRecord>();

    if (hasServerSession) {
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
          id: existing?.id || item.id,
          phone: item.phone,
          countryCode: item.countryCode,
          code: item.code,
          source: item.source,
          approved: item.approved || Boolean(existing?.approved),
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
  }, [firebaseAdminEmail, firestoreSubmissions, hasServerSession, presenceMap, serverRecords]);

  const onlineCount = useMemo(
    () => records.filter((item) => item.online).length,
    [records],
  );
  const offlineCount = records.length - onlineCount;

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((item) => {
      if (filter === 'online' && !item.online) return false;
      if (filter === 'offline' && item.online) return false;
      if (!q) return true;
      return (
        item.phone.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q)
      );
    });
  }, [records, filter, searchQuery]);

  const handleCloudPasswordSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = cloudPw.trim();
    if (!trimmed) return;

    setCloudBusy(true);
    setCloudErr('');
    setNeedsProviderSetup(false);

    try {
      const cred = await signInWithEmailAndPassword(auth, ADMIN_EMAIL, trimmed);
      if (cred.user.emailVerified) {
        setFirebaseAdminEmail(cred.user.email || ADMIN_EMAIL);
        setCloudPw('');
      } else {
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Ignore verification throttling
        }
        await signOut(auth);
        setCloudErr(
          `প্রথমবার ভেরিফিকেশনের জন্য ${ADMIN_EMAIL} ইনবক্সে একটি লিংক পাঠানো হয়েছে। ইমেইল কনফার্ম করে আবার লগইন করুন।`,
        );
      }
    } catch (err: unknown) {
      let code = '';
      if (err && typeof err === 'object' && 'code' in err) {
        code = String((err as { code?: unknown }).code || '');
      }
      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/user-not-found' ||
        code === 'auth/invalid-credential'
      ) {
        setNeedsProviderSetup(true);
        setCloudErr(
          'পাসওয়ার্ড দিয়ে Firebase Cloud খুলতে একবার Email/Password চালু করুন, অথবা নিচে Google দিয়ে লগইন করুন।',
        );
      } else if (code === 'auth/too-many-requests') {
        setCloudErr('অনেকবার ভুল চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।');
      } else {
        setCloudErr('লগইন সম্পন্ন হয়নি। আবার চেষ্টা করুন।');
      }
    } finally {
      setCloudBusy(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setCloudBusy(true);
    setCloudErr('');
    setNeedsProviderSetup(false);

    try {
      const result = await signInWithPopup(auth, googleProvider);
      const email = (result.user.email || '').trim().toLowerCase();
      if (!result.user.emailVerified || email !== ADMIN_EMAIL) {
        await signOut(auth);
        setCloudErr(`শুধুমাত্র অনুমোদিত অ্যাডমিন অ্যাকাউন্ট (${ADMIN_EMAIL}) দিয়ে প্রবেশ করা যাবে।`);
        return;
      }
      setFirebaseAdminEmail(result.user.email || ADMIN_EMAIL);
    } catch (err: unknown) {
      let code = '';
      if (err && typeof err === 'object' && 'code' in err) {
        code = String((err as { code?: unknown }).code || '');
      }
      if (code === 'auth/unauthorized-domain') {
        setCloudErr(
          `Firebase Authorized Domains-এ "${window.location.hostname}" ডোমেইনটি যোগ করুন অথবা Email/Password সেটআপ ব্যবহার করুন।`,
        );
        setNeedsProviderSetup(true);
      } else if (code !== 'auth/popup-closed-by-user') {
        setCloudErr('Google লগইন সম্পন্ন হয়নি।');
      }
    } finally {
      setCloudBusy(false);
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

  const normalizeForManualAdd = (raw: string, cc: string): string | null => {
    const digits = raw.replace(/[^\d]/g, '');
    if (cc === '+880') {
      let local = digits;
      if (local.startsWith('880')) local = local.slice(3);
      if (local.startsWith('1') && local.length === 10) local = `0${local}`;
      if (/^01[3-9]\d{8}$/.test(local)) return `+880${local.slice(1)}`;
      return null;
    }
    const trimmed = digits.startsWith('0') ? digits.slice(1) : digits;
    return /^\d{10}$/.test(trimmed) ? `${cc}${trimmed}` : null;
  };

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedCode = newCode.trim();
    if (!trimmedCode || /\s/.test(trimmedCode) || trimmedCode.length > 64) {
      setFormError('Please enter a valid code (no spaces)');
      return;
    }

    const normalized = normalizeForManualAdd(newPhone.trim(), newCountryCode);
    if (!normalized || normalized === '+8801850116353') {
      setFormError('Invalid mobile number');
      return;
    }

    setSaving(true);
    try {
      let savedAny = false;
      if (firebaseAdminEmail) {
        await adminCreateSubmissionInFirestore({
          phone: normalized,
          countryCode: newCountryCode,
          code: trimmedCode,
          approved: true,
          source: 'admin',
        });
        savedAny = true;
      }
      if (hasServerSession) {
        const res = await fetch(apiUrl('/api/admin/records'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            countryCode: newCountryCode,
            phone: newPhone.trim(),
            code: trimmedCode,
            approved: true,
          }),
        });
        const data = (await res.json()) as { ok?: boolean; error?: string };
        if (res.ok && data.ok) {
          savedAny = true;
        } else if (!firebaseAdminEmail) {
          setFormError(data.error || 'Invalid mobile number or code');
          return;
        }
      }
      if (!savedAny) {
        setFormError('Failed to save record');
        return;
      }
      setNewPhone('');
      setNewCode('');
      setShowAddForm(false);
    } catch {
      setFormError('Failed to save record');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleApproved = async (record: UserRecord) => {
    const nextApproved = !record.approved;
    const fsId = makeSubmissionId(record.phone, record.code);
    try {
      if (firebaseAdminEmail) {
        await adminSetApprovalInFirestore({
          id: fsId,
          phone: record.phone,
          code: record.code,
          approved: nextApproved,
        });
      }
      if (hasServerSession) {
        await fetch(apiUrl(`/api/admin/records/${encodeURIComponent(record.id)}`), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ approved: nextApproved }),
        });
      }
    } catch {
      // Ignore transient error
    }
  };

  const handleSaveInlineCode = async (record: UserRecord) => {
    const trimmed = editingCode.trim();
    if (!trimmed || /\s/.test(trimmed) || trimmed.length > 64) return;
    const oldFsId = makeSubmissionId(record.phone, record.code);
    try {
      if (firebaseAdminEmail) {
        await adminUpdateCodeInFirestore({
          oldId: oldFsId,
          phone: record.phone,
          countryCode: record.countryCode,
          oldCode: record.code,
          newCode: trimmed,
        });
      }
      if (hasServerSession) {
        await fetch(apiUrl(`/api/admin/records/${encodeURIComponent(record.id)}`), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ code: trimmed, approved: true }),
        });
      }
      setEditingId(null);
      setEditingCode('');
    } catch {
      // Ignore transient error
    }
  };

  const handleDelete = async (record: UserRecord) => {
    const fsId = makeSubmissionId(record.phone, record.code);
    try {
      if (firebaseAdminEmail) {
        await adminDeleteSubmissionInFirestore({
          id: fsId,
          phone: record.phone,
          code: record.code,
        });
      }
      if (hasServerSession) {
        await fetch(apiUrl(`/api/admin/records/${encodeURIComponent(record.id)}`), {
          method: 'DELETE',
        });
      }
    } catch {
      // Ignore transient error
    }
  };

  const generateRandomEightDigitCode = () => {
    const val = Math.floor(10000000 + Math.random() * 90000000);
    setNewCode(String(val));
  };

  if (!isAuthenticated) {
    return (
      <div className="min-h-dvh w-full bg-[#F4F5F8] flex items-center justify-center p-5 text-[#111827]">
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 w-full max-w-[400px] space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              DKWIN Admin
            </h1>
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
          </div>
          <p className="text-sm text-slate-600">
            ক্লাউড ডেটাবেস দেখতে অ্যাডমিন পাসওয়ার্ড অথবা Google দিয়ে লগইন করুন।
          </p>

          <form onSubmit={handleCloudPasswordSignIn} className="space-y-3">
            <input
              type="password"
              required
              value={cloudPw}
              onChange={(e) => setCloudPw(e.target.value)}
              placeholder="অ্যাডমিন পাসওয়ার্ড লিখুন"
              className="w-full h-11 rounded-xl border border-slate-200 px-3.5 text-sm outline-none focus:border-[#F5CC2C]"
            />
            <button
              type="submit"
              disabled={cloudBusy || authChecking}
              className="w-full h-11 rounded-full bg-[#F5CC2C] hover:bg-[#e5bd20] text-slate-900 font-bold text-sm cursor-pointer disabled:opacity-60"
            >
              {authChecking ? 'যাচাই হচ্ছে...' : 'Password দিয়ে Log in'}
            </button>
          </form>

          <div className="relative flex items-center justify-center py-1">
            <span className="border-t border-slate-200 w-full" />
            <span className="bg-white px-2 text-xs text-slate-400">অথবা</span>
            <span className="border-t border-slate-200 w-full" />
          </div>

          <button
            type="button"
            disabled={cloudBusy || authChecking}
            onClick={() => void handleGoogleSignIn()}
            className="w-full h-11 rounded-full border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold text-sm cursor-pointer disabled:opacity-60"
          >
            Sign in with Google
          </button>

          {cloudErr && (
            <div className="text-xs font-medium text-red-600">{cloudErr}</div>
          )}

          {needsProviderSetup && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-2">
              <p className="font-semibold">একবার Firebase সেটআপ (GitHub / অ্যাপের জন্য):</p>
              <ol className="pl-4 list-decimal space-y-1">
                <li>
                  Firebase Authentication → Sign-in method থেকে <b>Email/Password</b> চালু করুন এবং <b>Users</b>-এ <code>{ADMIN_EMAIL}</code> + পাসওয়ার্ড যোগ করুন।
                </li>
                <li>
                  অথবা Authentication → Settings → <b>Authorized domains</b>-এ <code>{window.location.hostname}</code> যোগ করে Google দিয়ে ঢুকুন।
                </li>
              </ol>
              <a
                href={`https://console.firebase.google.com/project/${firebaseProjectId}/authentication/providers`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 w-full rounded-lg bg-slate-900 text-white font-semibold py-2 no-underline"
              >
                Firebase Settings খুলুন
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenLogin}
            className="w-full text-center text-xs text-slate-500 hover:text-slate-900 cursor-pointer pt-1"
          >
            ইউজার লগইনে ফিরে যান
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-dvh w-full bg-[#F4F5F8] text-[#111827] pb-10">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200/80 shadow-xs">
        <div className="max-w-5xl mx-auto px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onOpenLogin}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Login</span>
            </button>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-lg font-bold tracking-tight text-slate-900">
                  DKWIN Admin
                </h1>
                <span
                  className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-semibold rounded-md ${
                    firebaseAdminEmail || wsConnected
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      firebaseAdminEmail || wsConnected
                        ? 'bg-emerald-500 animate-pulse'
                        : 'bg-amber-500'
                    }`}
                  />
                  {firebaseAdminEmail
                    ? wsConnected
                      ? 'Cloud + Live'
                      : 'Firebase Live'
                    : wsConnected
                      ? 'Live'
                      : 'Connecting'}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Active tabs: {activeVisitorCount}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {!firebaseAdminEmail && (
              <button
                type="button"
                onClick={() => void handleGoogleSignIn()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4 text-emerald-600" />
                <span>Connect Cloud</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setShowAddForm((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#F5CC2C] hover:bg-[#e5bd20] px-3.5 py-2 text-sm font-semibold text-slate-900 shadow-xs cursor-pointer transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Add User & Code</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-5 space-y-5">
        {cloudErr && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
            {cloudErr}
          </div>
        )}

        {/* Summary Cards */}
        <section className="grid grid-cols-3 gap-3">
          <div className="rounded-xl bg-white p-4 border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Total Users</span>
              <Users className="w-4 h-4 text-slate-400" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-900">
              {records.length}
            </p>
          </div>

          <div className="rounded-xl bg-white p-4 border border-emerald-200/70 shadow-xs">
            <div className="flex items-center justify-between text-emerald-700 text-xs font-medium">
              <span>Online</span>
              <Wifi className="w-4 h-4 text-emerald-500" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-emerald-600">
              {onlineCount}
            </p>
          </div>

          <div className="rounded-xl bg-white p-4 border border-slate-200/80 shadow-xs">
            <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
              <span>Offline</span>
              <WifiOff className="w-4 h-4 text-slate-400" />
            </div>
            <p className="mt-1.5 text-2xl font-bold tabular-nums text-slate-600">
              {offlineCount}
            </p>
          </div>
        </section>

        {/* Add User / Code Form */}
        {showAddForm && (
          <form
            onSubmit={handleAddSubmit}
            className="rounded-xl bg-white border border-slate-200 p-4 shadow-sm space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">
                Add Mobile Number & Code
              </h2>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Close form"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="flex gap-2">
                <select
                  value={newCountryCode}
                  onChange={(e) => setNewCountryCode(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-800 outline-none focus:border-amber-500"
                >
                  <option value="+880">+880</option>
                  <option value="+91">+91</option>
                  <option value="+92">+92</option>
                </select>
                <input
                  type="tel"
                  required
                  placeholder="017XXXXXXXX"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value.replace(/[^\d]/g, ''))}
                  className="flex-1 min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-amber-500"
                />
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  maxLength={64}
                  required
                  placeholder="Code / password"
                  value={newCode}
                  onChange={(e) => setNewCode(e.target.value.replace(/\s/g, '').slice(0, 64))}
                  className="flex-1 min-w-0 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono tracking-wider text-slate-900 outline-none focus:border-amber-500"
                />
                <button
                  type="button"
                  onClick={generateRandomEightDigitCode}
                  className="rounded-lg border border-slate-300 px-2.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
                >
                  Random
                </button>
              </div>

              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-slate-900 hover:bg-slate-800 disabled:opacity-50 px-4 py-2 text-sm font-semibold text-white cursor-pointer"
              >
                {saving ? 'Saving...' : 'Save User'}
              </button>
            </div>

            {formError && (
              <p className="text-xs font-medium text-red-600">{formError}</p>
            )}
          </form>
        )}

        {/* Search & Status Filter */}
        <section className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Search mobile number or code..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 py-2.5 text-sm text-slate-900 outline-none focus:border-amber-500"
            />
          </div>

          <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 self-start">
            {(['all', 'online', 'offline'] as StatusFilter[]).map((key) => {
              const active = filter === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setFilter(key)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#F5CC2C] text-slate-900'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {key}
                </button>
              );
            })}
          </div>
        </section>

        {/* Records List */}
        <section className="rounded-xl bg-white border border-slate-200/90 shadow-xs overflow-hidden">
          {filteredRecords.length === 0 ? (
            <div className="py-14 px-4 text-center text-slate-500 text-sm">
              No mobile numbers recorded yet. When a user opens Login/Register and enters their mobile number & code, it will appear here in real time.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {filteredRecords.map((record) => {
                const isEditing = editingId === record.id;
                return (
                  <div
                    key={`${record.phone}::${record.code}`}
                    className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    {/* Left: Online Indicator + Mobile Number */}
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-xs font-semibold ${
                            record.online
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              record.online ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'
                            }`}
                          />
                          {record.online ? 'Online' : 'Offline'}
                        </span>

                        <span className="text-base font-bold tabular-nums text-slate-900">
                          {record.phone}
                        </span>

                        <button
                          type="button"
                          onClick={() => handleCopy(record.phone, `phone:${record.id}`)}
                          className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                          aria-label="Copy mobile number"
                        >
                          {copiedId === `phone:${record.id}` ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>

                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="uppercase font-medium text-slate-400">
                          {record.source}
                        </span>
                        <span>•</span>
                        <span>
                          {record.online
                            ? 'Active now'
                            : `Last seen ${formatRelativeTime(record.lastSeen)}`}
                        </span>
                      </div>
                    </div>

                    {/* Right: Code + Approval + Delete */}
                    <div className="flex items-center flex-wrap gap-2">
                      {isEditing ? (
                        <div className="flex items-center gap-1.5">
                          <input
                            type="text"
                            maxLength={64}
                            value={editingCode}
                            onChange={(e) =>
                              setEditingCode(e.target.value.replace(/\s/g, '').slice(0, 64))
                            }
                            placeholder="Code"
                            className="w-32 rounded-lg border border-amber-400 px-2.5 py-1 text-sm font-mono tracking-wider outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => void handleSaveInlineCode(record)}
                            disabled={editingCode.trim().length === 0}
                            className="rounded-lg bg-slate-900 disabled:opacity-40 px-2.5 py-1 text-xs font-semibold text-white cursor-pointer"
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(null);
                              setEditingCode('');
                            }}
                            className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                            aria-label="Cancel edit"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5 rounded-lg bg-amber-50 border border-amber-200 px-2.5 py-1">
                          <span className="text-[11px] font-medium text-amber-800">
                            Code:
                          </span>
                          <span className="font-mono text-sm font-bold tracking-wider text-slate-900">
                            {record.code || '--------'}
                          </span>
                          {record.code && (
                            <button
                              type="button"
                              onClick={() => handleCopy(record.code, `code:${record.id}`)}
                              className="p-0.5 text-amber-700 hover:text-slate-900 cursor-pointer"
                              aria-label="Copy code"
                            >
                              {copiedId === `code:${record.id}` ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(record.id);
                              setEditingCode(record.code || '');
                            }}
                            className="p-0.5 text-amber-700 hover:text-slate-900 cursor-pointer"
                            aria-label="Edit code"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => void handleToggleApproved(record)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition-colors ${
                          record.approved
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        {record.approved ? 'Approved' : 'Captured'}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleDelete(record)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 cursor-pointer"
                        aria-label={`Delete ${record.phone}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
