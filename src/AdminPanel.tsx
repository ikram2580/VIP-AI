import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  Plus,
  Search,
  Trash2,
  Users,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import type { AdminSyncPayload, UserRecord } from './types';

interface AdminPanelProps {
  onOpenLogin: () => void;
}

type StatusFilter = 'all' | 'online' | 'offline';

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

export default function AdminPanel({ onOpenLogin }: AdminPanelProps) {
  const [records, setRecords] = useState<UserRecord[]>([]);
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

  // Periodic tick to keep "last seen" labels fresh without extra network traffic
  const [, setTick] = useState(0);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    const interval = window.setInterval(() => setTick((t) => t + 1), 15000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    let active = true;
    let reconnectTimer: number | null = null;

    const loadInitial = async () => {
      try {
        const res = await fetch('/api/admin/records');
        if (res.ok && active) {
          const data = (await res.json()) as AdminSyncPayload;
          setRecords(data.records || []);
          setActiveVisitorCount(data.activeVisitorCount || 0);
        }
      } catch {
        // Initial fetch failure handled on WS reconnect
      }
    };

    const connectWs = () => {
      if (!active) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws?role=admin`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (active) setWsConnected(true);
      };

      ws.onmessage = (event) => {
        if (!active) return;
        try {
          const payload = JSON.parse(String(event.data)) as AdminSyncPayload;
          if (payload.type === 'state:sync') {
            setRecords(payload.records || []);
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

    loadInitial();
    connectWs();

    return () => {
      active = false;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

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

  const handleAddSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const trimmedCode = newCode.trim();
    if (!trimmedCode || /\s/.test(trimmedCode) || trimmedCode.length > 64) {
      setFormError('Please enter a valid code (no spaces)');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/admin/records', {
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
      if (!res.ok || !data.ok) {
        setFormError(data.error || 'Invalid mobile number or code');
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
    try {
      await fetch(`/api/admin/records/${encodeURIComponent(record.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approved: !record.approved }),
      });
    } catch {
      // Ignore transient error
    }
  };

  const handleSaveInlineCode = async (recordId: string) => {
    const trimmed = editingCode.trim();
    if (!trimmed || /\s/.test(trimmed) || trimmed.length > 64) return;
    try {
      const res = await fetch(`/api/admin/records/${encodeURIComponent(recordId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: trimmed, approved: true }),
      });
      if (res.ok) {
        setEditingId(null);
        setEditingCode('');
      }
    } catch {
      // Ignore transient error
    }
  };

  const handleDelete = async (recordId: string) => {
    try {
      await fetch(`/api/admin/records/${encodeURIComponent(recordId)}`, {
        method: 'DELETE',
      });
    } catch {
      // Ignore transient error
    }
  };

  const generateRandomEightDigitCode = () => {
    const val = Math.floor(10000000 + Math.random() * 90000000);
    setNewCode(String(val));
  };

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
                    wsConnected
                      ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      : 'bg-amber-50 text-amber-700 border border-amber-200'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      wsConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500'
                    }`}
                  />
                  {wsConnected ? 'Live' : 'Connecting'}
                </span>
              </div>
              <p className="text-xs text-slate-500">
                Active tabs: {activeVisitorCount}
              </p>
            </div>
          </div>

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
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-5 space-y-5">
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
                    key={record.id}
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
                            onClick={() => handleSaveInlineCode(record.id)}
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
                        onClick={() => handleToggleApproved(record)}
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
                        onClick={() => handleDelete(record.id)}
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
