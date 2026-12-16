import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Lock, ShieldCheck } from 'lucide-react';
import { apiUrl, isRemoteCloudHost, wsUrl } from './apiConfig';
import type { SubmissionStatus, UserRecord } from './types';

interface AdminPanelProps {
  onOpenLogin: () => void;
}

interface SetupStatusResponse {
  ok?: boolean;
  configuredByEnv?: boolean;
  claimed?: boolean;
  setupRequired?: boolean;
}

const STATUS_LABEL: Record<SubmissionStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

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
  // Signed session Bearer token held strictly in React JS memory (never localStorage or sessionStorage)
  const [adminToken, setAdminToken] = useState<string | null>(null);
  const [checkingServer, setCheckingServer] = useState(true);
  const [serverReachable, setServerReachable] = useState(true);
  const [setupRequired, setSetupRequired] = useState(false);

  // Password-only form state (no Gmail/Google login required)
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginErr, setLoginErr] = useState('');

  // Panel state
  const [tab, setTab] = useState<SubmissionStatus>('pending');
  const [searchQuery, setSearchQuery] = useState('');
  const [records, setRecords] = useState<UserRecord[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string>('');
  const toastTimerRef = useRef<number | null>(null);
  const firstSyncRef = useRef<boolean>(true);
  const prevPendingRef = useRef<number>(0);

  const isAuthenticated = Boolean(adminToken);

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

  // Check cloud backend setup status on mount
  useEffect(() => {
    let active = true;
    void fetch(apiUrl('/api/admin/setup-status'))
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) {
          setServerReachable(false);
          return;
        }
        const data = (await res.json()) as SetupStatusResponse;
        if (data && data.ok) {
          setServerReachable(true);
          setSetupRequired(Boolean(data.setupRequired));
        } else {
          setServerReachable(false);
        }
      })
      .catch(() => {
        if (active) setServerReachable(false);
      })
      .finally(() => {
        if (active) setCheckingServer(false);
      });
    return () => {
      active = false;
    };
  }, []);

  // Live WebSocket + REST sync once authenticated with Admin Password
  useEffect(() => {
    if (!adminToken) {
      setRecords([]);
      return;
    }

    let active = true;
    let ws: WebSocket | null = null;
    let reconnectTimer: number | null = null;
    firstSyncRef.current = true;
    prevPendingRef.current = 0;

    const applyRecords = (nextList: UserRecord[]) => {
      const sorted = [...nextList].sort((a, b) => {
        if (a.online !== b.online) return a.online ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
      const nowPending = sorted.filter((item) => item.status === 'pending').length;
      if (!firstSyncRef.current && nowPending > prevPendingRef.current) {
        showToast('নতুন রিকোয়েস্ট এসেছে');
      }
      firstSyncRef.current = false;
      prevPendingRef.current = nowPending;
      setRecords(sorted);
    };

    const fetchRecords = () => {
      void fetch(apiUrl('/api/admin/records'), {
        headers: { Authorization: `Bearer ${adminToken}` },
      })
        .then(async (res) => {
          if (!active) return;
          if (res.status === 401) {
            setAdminToken(null);
            return;
          }
          if (!res.ok) return;
          const payload = (await res.json()) as { records?: UserRecord[] };
          if (Array.isArray(payload.records)) {
            applyRecords(payload.records);
          }
        })
        .catch(() => {});
    };

    const connectWs = () => {
      if (!active) return;
      ws = new WebSocket(wsUrl('/ws?role=admin'));

      ws.onopen = () => {
        if (!active || !ws) return;
        ws.send(JSON.stringify({ type: 'admin:auth', token: adminToken }));
      };

      ws.onmessage = (event) => {
        if (!active) return;
        try {
          const payload = JSON.parse(String(event.data || '')) as {
            type?: string;
            records?: UserRecord[];
          };
          if (payload.type === 'state:sync' && Array.isArray(payload.records)) {
            applyRecords(payload.records);
          }
        } catch {
          // Ignore malformed frame
        }
      };

      ws.onclose = (event) => {
        if (!active) return;
        if (event.code === 1008) {
          setAdminToken(null);
          return;
        }
        reconnectTimer = window.setTimeout(connectWs, 4000);
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    fetchRecords();
    connectWs();
    const interval = window.setInterval(fetchRecords, 15000);

    return () => {
      active = false;
      window.clearInterval(interval);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (ws) ws.close();
    };
  }, [adminToken]);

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
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (res.ok && data.ok && data.token) {
        setAdminToken(data.token);
        setSetupRequired(false);
        setPassword('');
        setConfirmPassword('');
      } else {
        setLoginErr('সেটআপ সম্পন্ন হয়নি।');
      }
    } catch {
      setLoginErr('ক্লাউড সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।');
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginBusy(true);
    setLoginErr('');
    try {
      const res = await fetch(apiUrl('/api/admin/login'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: password.trim() }),
      });
      const data = (await res.json()) as { ok?: boolean; token?: string; error?: string };
      if (res.ok && data.ok && data.token) {
        setAdminToken(data.token);
        setPassword('');
      } else if (data.error === 'TOO_MANY_REQUESTS') {
        setLoginErr('অনেকবার ভুল চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।');
      } else if (data.error === 'SETUP_REQUIRED') {
        setSetupRequired(true);
        setLoginErr('প্রথমবার অ্যাডমিন পাসওয়ার্ড সেট করুন।');
      } else {
        setLoginErr('অ্যাডমিন পাসওয়ার্ড ভুল।');
      }
    } catch {
      setLoginErr(
        isRemoteCloudHost()
          ? 'ক্লাউড সার্ভার এখনো পাবলিশ হয়নি। AI Studio থেকে Publish বাটনে ক্লিক করুন।'
          : 'ক্লাউড সার্ভারের সাথে সংযোগ ব্যর্থ হয়েছে।',
      );
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = () => {
    setAdminToken(null);
    setRecords([]);
  };

  const handleSetStatus = async (record: UserRecord, nextStatus: SubmissionStatus) => {
    if (!adminToken) return;
    setBusyId(record.id);
    try {
      const res = await fetch(apiUrl(`/api/admin/records/${encodeURIComponent(record.id)}`), {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (!res.ok) throw new Error('Failed');
      setRecords((prev) =>
        prev.map((item) =>
          item.id === record.id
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
    if (!adminToken) return;
    setBusyId(record.id);
    try {
      const res = await fetch(apiUrl(`/api/admin/records/${encodeURIComponent(record.id)}`), {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        setAdminToken(null);
        return;
      }
      if (!res.ok) throw new Error('Failed');
      setRecords((prev) => prev.filter((item) => item.id !== record.id));
      setConfirmDeleteId(null);
      showToast('Deleted');
    } catch {
      showToast('ব্যর্থ হয়েছে');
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
              : 'শুধুমাত্র অ্যাডমিন পাসওয়ার্ড দিয়ে প্রবেশ করুন'}
          </p>

          {!checkingServer && !serverReachable && (
            <div className="mb-4 rounded-[12px] border border-[#f2d675] bg-[#fffbeb] p-3 text-[13px] text-[#7a5c00] flex items-start gap-2">
              <Lock className="w-4 h-4 shrink-0 mt-0.5" />
              <span>
                ক্লাউড সার্ভার সংযোগ করতে AI Studio থেকে <b>Publish</b> করে Cloud অ্যাপটি চালু রাখুন।
              </span>
            </div>
          )}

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
              disabled={loginBusy || checkingServer}
              className="h-[46px] rounded-full bg-[linear-gradient(90deg,#f5cc2c,#f2ca33)] text-white font-bold text-[16px] w-full mt-5 cursor-pointer disabled:opacity-60"
            >
              {checkingServer
                ? 'সংযোগ যাচাই হচ্ছে...'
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
          Cloud Connected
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
            onClick={handleLogout}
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
