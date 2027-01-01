import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  CreditCard,
  Eye,
  EyeOff,
  Headset,
  Lock,
  Plus,
  ReceiptText,
  RefreshCw,
  ShieldCheck,
  ThumbsUp,
  User,
  Wallet,
  X,
} from 'lucide-react';
import type { Lang } from './WinGoView';

export type EWalletType = 'BKASH' | 'UPAY' | 'NAGAD' | 'Surecash';
export type WithdrawTab = 'ewallet' | 'usdt';
export type WithdrawStatus = 'processing' | 'completed' | 'rejected';
export type WithdrawSubView = 'main' | 'methods' | 'addMethod' | 'history';

export interface SavedWithdrawMethod {
  id: string;
  channel: 'ewallet' | 'usdt';
  type: EWalletType | 'TRC20';
  fullName: string;
  account: string;
  createdAt: string;
}

export interface WithdrawRecord {
  id: string;
  orderNumber: string;
  channel: 'ewallet' | 'usdt';
  methodType: string;
  accountMasked: string;
  amount: number;
  status: WithdrawStatus;
  createdAt: string;
  remarks?: string;
  scheduledResolveAt?: number;
  scheduledOutcome?: 'completed' | 'rejected';
  rejectReasonEn?: string;
  rejectReasonBn?: string;
}

interface WithdrawViewProps {
  lang: Lang;
  balance: number;
  turnoverRequired: number;
  methods: SavedWithdrawMethod[];
  withdrawals: WithdrawRecord[];
  initialView?: WithdrawSubView;
  onAddMethod: (method: Omit<SavedWithdrawMethod, 'id' | 'createdAt'>) => SavedWithdrawMethod;
  onSubmitWithdraw: (method: SavedWithdrawMethod, amount: number) => void;
  onVerifyPassword: (password: string) => boolean;
  onBack: () => void;
  onSupport?: () => void;
  onToast: (msg: string) => void;
}

const BASE = import.meta.env.BASE_URL;
const NEOX_USDT_ICON = `${BASE}assets/neox/deposit/ico-trc20.png`;
const NEOX_EMPTY_IMG = `${BASE}assets/neox/neox-empty-records.png`;

const QUICK_AMOUNTS: Array<{ label: string; value: number }> = [
  { label: '100', value: 100 },
  { label: '500', value: 500 },
  { label: '2K', value: 2000 },
  { label: '5K', value: 5000 },
  { label: '10K', value: 10000 },
  { label: '15K', value: 15000 },
  { label: '20K', value: 20000 },
  { label: '25K', value: 25000 },
];

const EWALLET_TYPES: EWalletType[] = ['NAGAD', 'BKASH', 'UPAY', 'Surecash'];
const WHEEL_ITEM_HEIGHT = 44;
const USDT_WITHDRAW_RATE = 127;

export function maskAccountNumber(raw: string): string {
  const s = raw.trim();
  if (s.length <= 6) return s;
  return `${s.slice(0, 3)}****${s.slice(-3)}`;
}

function formatMoney(v: number): string {
  return v.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export const WithdrawView: React.FC<WithdrawViewProps> = ({
  lang,
  balance,
  turnoverRequired,
  methods,
  withdrawals,
  initialView = 'main',
  onAddMethod,
  onSubmitWithdraw,
  onVerifyPassword,
  onBack,
  onSupport,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const [subView, setSubView] = useState<WithdrawSubView>(
    initialView === 'addMethod' ? 'main' : initialView
  );
  const [tab, setTab] = useState<WithdrawTab>('ewallet');
  const [usdtInputTab, setUsdtInputTab] = useState<'amount' | 'usdt'>('amount');
  const [amountRaw, setAmountRaw] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  // Dark Add E-Wallet / USDT Payment method modal state (44fff340.jpg / 82b67633.jpg)
  const [addModalOpen, setAddModalOpen] = useState(initialView === 'addMethod');
  const [walletDropdownOpen, setWalletDropdownOpen] = useState(false);
  const [otpInput, setOtpInput] = useState('');
  const [generatedOtp, setGeneratedOtp] = useState('');
  const [otpCooldown, setOtpCooldown] = useState(0);

  // Login password confirmation modal state before entering Pending
  const [pwdModalOpen, setPwdModalOpen] = useState(false);
  const [confirmPwd, setConfirmPwd] = useState('');
  const [showConfirmPwd, setShowConfirmPwd] = useState(false);
  const [pwdError, setPwdError] = useState('');
  const [pwdVerifying, setPwdVerifying] = useState(false);

  // Locked payout full name from the first saved E-Wallet account
  const lockedEWalletName = useMemo(
    () => methods.find((m) => m.channel === 'ewallet')?.fullName ?? '',
    [methods]
  );

  // Selected saved method per channel
  const channelMethods = useMemo(
    () => methods.filter((m) => m.channel === tab),
    [methods, tab]
  );
  const [selectedIds, setSelectedIds] = useState<Record<WithdrawTab, string>>({
    ewallet: methods.find((m) => m.channel === 'ewallet')?.id ?? '',
    usdt: methods.find((m) => m.channel === 'usdt')?.id ?? '',
  });
  const activeMethod = useMemo(() => {
    const id = selectedIds[tab];
    return channelMethods.find((m) => m.id === id) ?? channelMethods[0] ?? null;
  }, [channelMethods, selectedIds, tab]);

  // Add method form state
  const [newType, setNewType] = useState<EWalletType | ''>('');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerDraft, setPickerDraft] = useState<EWalletType>('NAGAD');
  const [wheelDragging, setWheelDragging] = useState(false);
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const wheelDragRef = useRef<{
    active: boolean;
    pointerId: number | null;
    startY: number;
    startScrollTop: number;
  }>({ active: false, pointerId: null, startY: 0, startScrollTop: 0 });
  const [fullName, setFullName] = useState(lockedEWalletName);
  const [accountInput, setAccountInput] = useState('');

  useEffect(() => {
    if (otpCooldown <= 0) return;
    const t = window.setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearTimeout(t);
  }, [otpCooldown]);

  useEffect(() => {
    if (!pickerOpen) return;
    const target = (newType || 'NAGAD') as EWalletType;
    const idx = Math.max(0, EWALLET_TYPES.indexOf(target));
    setPickerDraft(target);
    const el = wheelRef.current;
    if (el) {
      el.scrollTop = idx * WHEEL_ITEM_HEIGHT;
    }
  }, [pickerOpen, newType]);

  // History filters (1 / 7 / 30 days matching 8585651a.jpg)
  const [histRange, setHistRange] = useState<1 | 7 | 30>(1);
  const [histTab, setHistTab] = useState<'all' | 'ewallet' | 'usdt'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | WithdrawStatus>('all');
  const [dateFilter, setDateFilter] = useState('');

  const histDateRange = useMemo(() => {
    const now = new Date();
    const from = new Date(now.getTime() - histRange * 86400000);
    const fmt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    return { from: fmt(from), to: fmt(now), cutoffMs: from.getTime() };
  }, [histRange]);

  const todayStr = useMemo(() => {
    const d = new Date();
    const p = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }, []);
  const usedToday = useMemo(
    () => withdrawals.filter((w) => w.createdAt.startsWith(todayStr)).length,
    [withdrawals, todayStr]
  );
  const remainingTimes = Math.max(0, 3 - usedToday);

  const minWithdraw = tab === 'usdt' ? 1270 : 200;
  const maxWithdraw = tab === 'usdt' ? 6350000 : 30000;
  const rawInputNumber = Number(amountRaw) || 0;
  const numericAmount =
    tab === 'usdt' && usdtInputTab === 'usdt'
      ? Math.round(rawInputNumber * USDT_WITHDRAW_RATE)
      : rawInputNumber;
  const estimatedUsdt =
    numericAmount > 0 ? (numericAmount / USDT_WITHDRAW_RATE).toFixed(2) : '';

  const effectiveFullName =
    tab === 'ewallet' && lockedEWalletName ? lockedEWalletName : fullName;
  const canWithdraw =
    !!activeMethod &&
    turnoverRequired <= 0 &&
    numericAmount >= minWithdraw &&
    numericAmount <= maxWithdraw &&
    numericAmount <= balance &&
    remainingTimes > 0;

  const canSaveMethod =
    tab === 'usdt'
      ? effectiveFullName.trim().length >= 2 && accountInput.trim().length >= 12
      : !!newType &&
        effectiveFullName.trim().length >= 2 &&
        accountInput.trim().length >= 8 &&
        otpInput.trim().length >= 4;

  const filteredHistory = useMemo(() => {
    return withdrawals.filter((item) => {
      if (histTab !== 'all' && item.channel !== histTab) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (dateFilter && !item.createdAt.startsWith(dateFilter)) return false;
      const ts = Date.parse(item.createdAt.replace(' ', 'T'));
      if (Number.isFinite(ts) && ts < histDateRange.cutoffMs - 86400000) {
        return false;
      }
      return true;
    });
  }, [withdrawals, histTab, statusFilter, dateFilter, histDateRange.cutoffMs]);

  const handleCopy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      // clipboard fallback ignored
    }
    onToast(isBn ? 'কপি করা হয়েছে' : 'Copied to clipboard');
  };

  const handleRefresh = () => {
    setRefreshing(true);
    window.setTimeout(() => setRefreshing(false), 500);
  };

  const openAddModal = () => {
    setNewType('');
    setWalletDropdownOpen(false);
    setFullName(tab === 'ewallet' ? lockedEWalletName : '');
    setAccountInput('');
    setOtpInput('');
    setGeneratedOtp('');
    setAddModalOpen(true);
  };

  const handleSendOtp = () => {
    if (otpCooldown > 0) return;
    if (accountInput.trim().length < 8) {
      onToast(
        isBn
          ? 'প্রথমে সঠিক ওয়ালেট নম্বর লিখুন'
          : 'Please enter a valid wallet number first'
      );
      return;
    }
    const code = String(Math.floor(100000 + Math.random() * 900000));
    setGeneratedOtp(code);
    setOtpCooldown(60);
    onToast(
      isBn
        ? `আপনার কনফার্মেশন কোড: ${code}`
        : `Your confirmation code: ${code}`
    );
  };

  const handleSaveMethod = () => {
    if (!canSaveMethod) {
      onToast(
        isBn
          ? 'সবগুলো ঘর ও কনফার্মেশন কোড সঠিকভাবে পূরণ করুন'
          : 'Please complete all required fields and confirmation code'
      );
      return;
    }
    if (tab === 'ewallet' && generatedOtp && otpInput.trim() !== generatedOtp) {
      onToast(
        isBn
          ? 'কনফার্মেশন কোড সঠিক নয়। অনুগ্রহ করে আবার দেখুন।'
          : 'Incorrect confirmation code. Please check again.'
      );
      return;
    }
    const created = onAddMethod({
      channel: tab,
      type: tab === 'usdt' ? 'TRC20' : (newType as EWalletType),
      fullName: effectiveFullName.trim().toUpperCase(),
      account: accountInput.trim(),
    });
    setSelectedIds((prev) => ({ ...prev, [tab]: created.id }));
    setNewType('');
    setFullName(tab === 'ewallet' ? effectiveFullName.trim().toUpperCase() : '');
    setAccountInput('');
    setOtpInput('');
    setGeneratedOtp('');
    setWalletDropdownOpen(false);
    setAddModalOpen(false);
    setSubView('main');
  };

  const handleWithdrawClick = () => {
    if (!activeMethod) {
      onToast(
        isBn
          ? 'প্রথমে একটি পেমেন্ট মেথড যুক্ত করুন'
          : 'Please add a withdrawal method first'
      );
      openAddModal();
      return;
    }
    if (turnoverRequired > 0) {
      onToast(
        isBn
          ? `উইথড্র করার আগে আরও ৳${formatMoney(turnoverRequired)} বেট (টার্নওভার) পূরণ করতে হবে`
          : `Need to bet ৳${formatMoney(turnoverRequired)} more to withdraw`
      );
      return;
    }
    if (remainingTimes <= 0) {
      onToast(
        isBn
          ? 'আজকের উইথড্র সীমা শেষ হয়েছে'
          : 'Daily withdrawal limit reached'
      );
      return;
    }
    if (numericAmount < minWithdraw || numericAmount > maxWithdraw) {
      onToast(
        isBn
          ? `উইথড্র পরিমাণ ৳${minWithdraw.toLocaleString('en-US')} - ৳${maxWithdraw.toLocaleString('en-US')} হতে হবে`
          : `Amount must be between ৳${minWithdraw.toLocaleString('en-US')} and ৳${maxWithdraw.toLocaleString('en-US')}`
      );
      return;
    }
    if (numericAmount > balance) {
      onToast(isBn ? 'পর্যাপ্ত ব্যালেন্স নেই' : 'Insufficient balance');
      return;
    }
    setConfirmPwd('');
    setPwdError('');
    setShowConfirmPwd(false);
    setPwdModalOpen(true);
  };

  const closePwdModal = () => {
    if (pwdVerifying) return;
    setPwdModalOpen(false);
    setConfirmPwd('');
    setPwdError('');
    setShowConfirmPwd(false);
  };

  const handleConfirmWithdrawPassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeMethod || pwdVerifying) return;
    if (!confirmPwd) {
      setPwdError(
        isBn
          ? 'উইথড্র সম্পন্ন করতে আপনার লগইন পাসওয়ার্ড দিন'
          : 'Please enter your login password to authorize payout'
      );
      return;
    }
    setPwdError('');
    setPwdVerifying(true);
    window.setTimeout(() => {
      const ok = onVerifyPassword(confirmPwd);
      setPwdVerifying(false);
      if (!ok) {
        setPwdError(
          isBn
            ? 'লগইন পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে আবার চেষ্টা করুন।'
            : 'Incorrect login password. Please try again.'
        );
        return;
      }
      setPwdModalOpen(false);
      setConfirmPwd('');
      setPwdError('');
      setShowConfirmPwd(false);
      onSubmitWithdraw(activeMethod, numericAmount);
      setAmountRaw('');
    }, 320);
  };

  // === SUBVIEW 1: DARK E-WALLET / USDT PAYMENT METHOD LIST ===
  if (subView === 'methods') {
    return (
      <div className="relative w-full h-full flex flex-col bg-[#131313] text-white select-none">
        <div className="relative h-[50px] shrink-0 bg-[#1F1F1F] flex items-center justify-between px-3">
          <button
            type="button"
            aria-label="Back"
            onClick={() => setSubView('main')}
            className="w-9 h-9 -ml-1 flex items-center justify-center rounded-full text-white cursor-pointer z-10 active:bg-white/10"
          >
            <ChevronLeft size={24} strokeWidth={2.2} />
          </button>
          <span className="absolute left-1/2 -translate-x-1/2 text-[17px] font-semibold text-white whitespace-nowrap">
            {tab === 'usdt'
              ? isBn
                ? 'USDT পেমেন্ট মেথড'
                : 'USDT Payment Method'
              : isBn
              ? 'ই-ওয়ালেট পেমেন্ট মেথড'
              : 'E-Wallet Payment Method'}
          </span>
          <span className="w-9" />
        </div>

        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 pb-20">
          {channelMethods.length === 0 ? (
            <button
              type="button"
              onClick={() => {
                setSubView('main');
                openAddModal();
              }}
              className="w-full h-[52px] bg-[#1F1F22] border border-[#2F2F36] rounded-[10px] px-4 flex items-center justify-center gap-2.5 cursor-pointer active:bg-[#28282D]"
            >
              <span className="w-[22px] h-[22px] rounded-full bg-[#8C64D4] text-white flex items-center justify-center">
                <Plus size={14} strokeWidth={3} />
              </span>
              <span className="text-[14px] font-medium text-[#E5E5EC]">
                {isBn ? 'উত্তোলনের একাউন্ট যুক্ত করুন' : 'Add Withdrawal Account'}
              </span>
            </button>
          ) : (
            channelMethods.map((m) => {
              const selected = activeMethod?.id === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setSelectedIds((prev) => ({ ...prev, [tab]: m.id }));
                    setSubView('main');
                  }}
                  className={`w-full bg-[#1F1F1F] rounded-[12px] px-3.5 py-3 text-left border transition-colors cursor-pointer active:bg-[#26262C] ${
                    selected ? 'border-[#9E4CED]' : 'border-[#2E2E35]'
                  }`}
                >
                  <div className="flex items-center justify-between pb-2.5 border-b border-[#2E2E35]">
                    <div className="flex items-center gap-2.5">
                      {m.channel === 'usdt' ? (
                        <img
                          src={NEOX_USDT_ICON}
                          alt=""
                          draggable={false}
                          className="w-[22px] h-[22px] object-contain"
                        />
                      ) : (
                        <Wallet size={20} className="text-[#8C64D4]" />
                      )}
                      <span className="text-[14px] font-semibold text-white">
                        {m.type}
                      </span>
                    </div>
                    <span
                      className={`w-[20px] h-[20px] rounded-full flex items-center justify-center border ${
                        selected
                          ? 'bg-[#9E4CED] border-[#9E4CED] text-white'
                          : 'border-[#52525E] bg-transparent'
                      }`}
                    >
                      {selected && <Check size={12} strokeWidth={3} />}
                    </span>
                  </div>
                  <div className="pt-2.5 space-y-1">
                    <div className="text-[12.5px] text-[#C8C8D2] font-medium">
                      {m.fullName}
                    </div>
                    <div className="text-[13px] text-[#EAC017] tabular-nums">
                      {maskAccountNumber(m.account)}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="px-3 pb-4 pt-2 bg-[#131313] shrink-0">
          <button
            type="button"
            onClick={() => {
              setSubView('main');
              openAddModal();
            }}
            className="h-[46px] rounded-full w-full text-white text-[14.5px] font-semibold cursor-pointer active:opacity-90"
            style={{
              background:
                'linear-gradient(180deg, #EA9EFA 0%, #D761F2 36%, #9E4CED 72%, #5F5FE8 100%)',
            }}
          >
            {isBn ? 'পেমেন্ট মেথড যুক্ত করুন' : 'Add payment method'}
          </button>
        </div>
      </div>
    );
  }

  // === SUBVIEW 2: ADD E-WALLET / USDT METHOD FORM (eeb67057.jpg, a34a1b63.jpg) ===
  if (subView === 'addMethod') {
    const activeWheelIdx = Math.max(0, EWALLET_TYPES.indexOf(pickerDraft));
    return (
      <div className="relative w-full h-full flex flex-col bg-[#F7F8FF]">
        <div className="relative h-[48px] shrink-0 bg-white flex items-center justify-between px-3 border-b border-[#EFEFF6]">
          <button
            type="button"
            aria-label="Back"
            onClick={() => setSubView('methods')}
            className="w-8 h-8 flex items-center justify-center text-[#1E2637] cursor-pointer z-10"
          >
            <ChevronLeft size={22} strokeWidth={1.9} />
          </button>
          <span className="absolute left-1/2 -translate-x-1/2 text-[17px] font-normal text-[#1E2637] whitespace-nowrap">
            {tab === 'usdt'
              ? isBn
                ? 'USDT পেমেন্ট মেথড'
                : 'USDT Payment Method'
              : isBn
              ? 'ই-ওয়ালেট পেমেন্ট মেথড'
              : 'E-Wallet Payment Method'}
          </span>
          <span className="w-8" />
        </div>

        <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-4">
          <div className="flex items-center gap-2.5">
            {tab === 'usdt' ? (
              <img
                src={NEOX_USDT_ICON}
                alt=""
                draggable={false}
                className="w-[24px] h-[24px] object-contain"
              />
            ) : (
              <span className="w-[24px] h-[24px] rounded-[6px] bg-gradient-to-br from-[#F17AEF] via-[#9F67FA] to-[#4A7CFF] flex items-center justify-center shrink-0">
                <Wallet size={14} className="text-white" />
              </span>
            )}
            <span className="text-[17px] font-semibold text-[#1E2637]">
              {tab === 'usdt' ? 'USDT (TRC20)' : 'E-Wallet'}
            </span>
          </div>

          {tab === 'ewallet' && (
            <div className="space-y-1.5">
              <label className="block text-[14.5px] font-semibold text-[#1E2637]">
                {isBn ? 'টাইপ নির্বাচন করুন' : 'Choose type'}
              </label>
              <button
                type="button"
                onClick={() => {
                  setPickerDraft((newType || 'BKASH') as EWalletType);
                  setPickerOpen(true);
                }}
                className="w-full h-[44px] rounded-[6px] bg-white px-3.5 flex items-center justify-between text-[14px] shadow-[0_1px_4px_rgba(30,38,55,0.03)] cursor-pointer"
              >
                <span className={newType ? 'text-[#1E2637] font-medium' : 'text-[#AAB1C0]'}>
                  {newType || (isBn ? 'নির্বাচন করুন' : 'Please choose')}
                </span>
                <ChevronDown size={16} className="text-[#8A92A6]" />
              </button>
            </div>
          )}

          <div className="space-y-1.5">
            <label className="block text-[14.5px] font-semibold text-[#1E2637]">
              {isBn ? 'পূর্ণ নাম' : 'Full name'}
            </label>
            <input
              type="text"
              readOnly={tab === 'ewallet' && !!lockedEWalletName}
              value={effectiveFullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder={isBn ? 'পূর্ণ নাম লিখুন' : 'Please enter Full name'}
              className={`w-full h-[44px] rounded-[6px] px-3.5 text-[14px] text-[#1E2637] placeholder:text-[#AAB1C0] outline-none shadow-[0_1px_4px_rgba(30,38,55,0.03)] ${
                tab === 'ewallet' && lockedEWalletName
                  ? 'bg-[#F1F3F8] text-[#4B5565]'
                  : 'bg-white'
              }`}
            />
            {tab === 'ewallet' && !lockedEWalletName && (
              <p className="pt-0.5 text-[12px] leading-[1.42] text-[#E04545]">
                {isBn
                  ? '✓ এটি আপনার প্রথম পেমেন্ট অ্যাকাউন্ট। সংরক্ষণ করলে নাম লক হয়ে যাবে এবং ভবিষ্যতের সব উইথড্র মেথডে একই নাম ব্যবহার করতে হবে।'
                  : '✓ This is your first payout account. The name will be locked once saved, and all future withdrawal methods must use the same name.'}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-[14.5px] font-semibold text-[#1E2637]">
              {tab === 'usdt'
                ? isBn
                  ? 'USDT অ্যাড্রেস (TRC20)'
                  : 'USDT Address (TRC20)'
                : isBn
                ? 'অ্যাকাউন্ট নাম্বার'
                : 'Account'}
            </label>
            <input
              type={tab === 'usdt' ? 'text' : 'tel'}
              value={accountInput}
              onChange={(e) =>
                setAccountInput(
                  tab === 'usdt'
                    ? e.target.value.trim()
                    : e.target.value.replace(/\D/g, '').slice(0, 15)
                )
              }
              placeholder={
                tab === 'usdt'
                  ? isBn
                    ? 'TRC20 অ্যাড্রেস লিখুন'
                    : 'Please enter TRC20 address'
                  : isBn
                  ? 'বিকাশ / নগদ নাম্বার লিখুন'
                  : 'Please enter Account'
              }
              className="w-full h-[44px] rounded-[6px] bg-white px-3.5 text-[14px] text-[#1E2637] placeholder:text-[#AAB1C0] outline-none shadow-[0_1px_4px_rgba(30,38,55,0.03)] tabular-nums"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={handleSaveMethod}
          className={`h-[48px] shrink-0 w-full text-[15px] font-semibold cursor-pointer transition-colors ${
            canSaveMethod
              ? 'bg-gradient-to-r from-[#F95959] to-[#FF8A7A] text-white active:opacity-90'
              : 'bg-[#CFD3DB] text-[#1E2637]'
          }`}
        >
          {isBn ? 'সংরক্ষণ করুন' : 'Save'}
        </button>

        {/* Scroll-wheel drum picker for E-Wallet types (no click-to-jump; scroll up/down then Confirm) */}
        {pickerOpen && (
          <div
            className="absolute inset-0 z-40 bg-black/50 flex items-end"
            onClick={() => setPickerOpen(false)}
          >
            <div
              className="w-full bg-white rounded-t-[16px] overflow-hidden pb-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="h-[48px] px-4 flex items-center justify-between border-b border-[#EFEFF6]">
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  className="text-[15px] text-[#9BA3B4] font-normal cursor-pointer active:opacity-70"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const el = wheelRef.current;
                    const finalIdx = el
                      ? Math.max(
                          0,
                          Math.min(
                            EWALLET_TYPES.length - 1,
                            Math.round(el.scrollTop / WHEEL_ITEM_HEIGHT)
                          )
                        )
                      : Math.max(0, EWALLET_TYPES.indexOf(pickerDraft));
                    setNewType(EWALLET_TYPES[finalIdx]);
                    setPickerOpen(false);
                  }}
                  className="text-[15px] font-medium text-[#F95959] cursor-pointer active:opacity-70"
                >
                  {isBn ? 'নিশ্চিত করুন' : 'Confirm'}
                </button>
              </div>

              <div className="relative h-[220px] select-none">
                {/* Center guide lines */}
                <div className="pointer-events-none absolute inset-x-0 top-[88px] h-[44px] border-y border-[#EFEFF6]/90 z-10" />
                {/* Top & bottom fade masks */}
                <div className="pointer-events-none absolute inset-x-0 top-0 h-[84px] bg-gradient-to-b from-white via-white/80 to-transparent z-10" />
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[84px] bg-gradient-to-t from-white via-white/80 to-transparent z-10" />

                <div
                  ref={wheelRef}
                  role="listbox"
                  aria-label="Choose E-Wallet type"
                  onScroll={(e) => {
                    const el = e.currentTarget;
                    const idx = Math.max(
                      0,
                      Math.min(
                        EWALLET_TYPES.length - 1,
                        Math.round(el.scrollTop / WHEEL_ITEM_HEIGHT)
                      )
                    );
                    const next = EWALLET_TYPES[idx];
                    if (next && next !== pickerDraft) {
                      setPickerDraft(next);
                    }
                  }}
                  onPointerDown={(e) => {
                    if (e.pointerType !== 'mouse') return;
                    const el = e.currentTarget;
                    wheelDragRef.current = {
                      active: true,
                      pointerId: e.pointerId,
                      startY: e.clientY,
                      startScrollTop: el.scrollTop,
                    };
                    setWheelDragging(true);
                    el.setPointerCapture(e.pointerId);
                  }}
                  onPointerMove={(e) => {
                    if (
                      !wheelDragRef.current.active ||
                      e.pointerId !== wheelDragRef.current.pointerId
                    ) {
                      return;
                    }
                    const dy = e.clientY - wheelDragRef.current.startY;
                    e.currentTarget.scrollTop = wheelDragRef.current.startScrollTop - dy;
                  }}
                  onPointerUp={(e) => {
                    if (!wheelDragRef.current.active) return;
                    const el = e.currentTarget;
                    wheelDragRef.current.active = false;
                    setWheelDragging(false);
                    if (wheelDragRef.current.pointerId !== null) {
                      try {
                        el.releasePointerCapture(wheelDragRef.current.pointerId);
                      } catch {
                        // ignore if already released
                      }
                    }
                    wheelDragRef.current.pointerId = null;
                    const snapIdx = Math.max(
                      0,
                      Math.min(
                        EWALLET_TYPES.length - 1,
                        Math.round(el.scrollTop / WHEEL_ITEM_HEIGHT)
                      )
                    );
                    el.scrollTo({ top: snapIdx * WHEEL_ITEM_HEIGHT, behavior: 'smooth' });
                    setPickerDraft(EWALLET_TYPES[snapIdx]);
                  }}
                  onPointerCancel={() => {
                    wheelDragRef.current.active = false;
                    wheelDragRef.current.pointerId = null;
                    setWheelDragging(false);
                  }}
                  className={`h-[220px] overflow-y-auto py-[88px] touch-pan-y [scrollbar-width:none] [&::-webkit-scrollbar]:hidden cursor-grab active:cursor-grabbing ${
                    wheelDragging ? '' : 'snap-y snap-mandatory'
                  }`}
                >
                  {EWALLET_TYPES.map((opt, idx) => {
                    const dist = Math.abs(idx - activeWheelIdx);
                    return (
                      <div
                        key={opt}
                        role="option"
                        aria-selected={dist === 0}
                        className={`h-[44px] snap-center flex items-center justify-center transition-colors ${
                          dist === 0
                            ? 'text-[#1E2637] font-medium text-[16px]'
                            : dist === 1
                            ? 'text-[#8C95A8] font-normal text-[15.5px]'
                            : 'text-[#C5CBD6] font-normal text-[15px]'
                        }`}
                      >
                        {opt}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // === SUBVIEW 3: EXACT NEOXCLUB DARK WITHDRAWAL HISTORY (8585651a.jpg) ===
  if (subView === 'history') {
    return (
      <div className="relative w-full h-full flex flex-col bg-[#131313] text-white select-none">
        <div className="relative h-[50px] shrink-0 bg-[#1F1F1F] flex items-center justify-between px-3">
          <button
            type="button"
            aria-label="Back"
            onClick={() => setSubView('main')}
            className="w-9 h-9 -ml-1 flex items-center justify-center rounded-full text-white cursor-pointer z-10 active:bg-white/10"
          >
            <ChevronLeft size={24} strokeWidth={2.2} />
          </button>
          <span className="absolute left-1/2 -translate-x-1/2 text-[17.5px] font-semibold text-white whitespace-nowrap">
            {isBn ? 'উত্তোলনের ইতিহাস' : 'Withdrawal history'}
          </span>
          <span className="w-9" />
        </div>

        {/* 3 Date Tabs (১ দিন | ৭ দিন | ৩০ দিন) */}
        <div className="shrink-0 grid grid-cols-3 border-b border-[#2B2B2E] bg-[#131313]">
          {([1, 7, 30] as const).map((d) => {
            const active = histRange === d;
            return (
              <button
                key={d}
                type="button"
                onClick={() => {
                  setHistRange(d);
                  setHistTab('all');
                  setStatusFilter('all');
                  setDateFilter('');
                }}
                className={`relative py-3 text-[13.5px] cursor-pointer transition-colors ${
                  active ? 'text-[#8C64D4] font-semibold' : 'text-[#9E9EA8] font-normal'
                }`}
              >
                {isBn
                  ? d === 1
                    ? '১ দিন'
                    : d === 7
                    ? '৭ দিন'
                    : '৩০ দিন'
                  : d === 1
                  ? '1 Day'
                  : `${d} Days`}
                {active && (
                  <span className="absolute left-1/2 -translate-x-1/2 bottom-0 w-10 h-[2.5px] rounded-full bg-[#8C64D4]" />
                )}
              </button>
            );
          })}
        </div>

        <div className="shrink-0 px-3.5 py-2.5 text-[13px] text-[#E5E5EC] tabular-nums">
          {histDateRange.from} {isBn ? 'থেকে' : 'to'} {histDateRange.to}
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-8 space-y-3">
          {filteredHistory.length === 0 ? (
            <div className="pt-16 flex flex-col items-center justify-center text-center">
              <div className="relative">
                <img
                  src={NEOX_EMPTY_IMG}
                  alt=""
                  draggable={false}
                  className="w-[100px] h-auto object-contain opacity-90 pointer-events-none select-none"
                />
                <img
                  src={NEOX_EMPTY_IMG}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="w-[100px] h-auto object-contain -scale-y-100 opacity-15 pointer-events-none select-none -mt-1"
                  style={{
                    WebkitMaskImage:
                      'linear-gradient(to bottom, rgba(0,0,0,0.45), rgba(0,0,0,0) 65%)',
                  }}
                />
              </div>
              <span className="-mt-8 text-[13px] text-[#9E9EA8]">
                {isBn ? 'কোনো রেকর্ড নেই' : 'No records'}
              </span>
            </div>
          ) : (
            filteredHistory.map((item) => {
              const isDone = item.status === 'completed';
              const isRejected = item.status === 'rejected';
              return (
                <div
                  key={item.id}
                  className="bg-[#1F1F1F] rounded-[12px] p-3.5 space-y-2.5 text-[12.5px]"
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`mt-2 w-[34px] h-[34px] rounded-full flex items-center justify-center shrink-0 text-white ${
                        isDone ? 'bg-[#18B661]' : isRejected ? 'bg-[#F04A4B]' : 'bg-[#E57348]'
                      }`}
                    >
                      {isDone ? (
                        <Check size={18} strokeWidth={2.8} />
                      ) : isRejected ? (
                        <X size={18} strokeWidth={2.6} />
                      ) : (
                        <Clock size={18} strokeWidth={2.3} />
                      )}
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#8C64D4] font-medium tabular-nums truncate">
                          {item.createdAt}
                        </span>
                        <span className="text-[#EAC017] font-semibold tabular-nums shrink-0">
                          ৳{formatMoney(item.amount)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => handleCopy(item.orderNumber)}
                          className="inline-flex items-center gap-1 text-[#C8C8D2] cursor-pointer active:opacity-70"
                        >
                          <span className="tabular-nums truncate">
                            {isBn ? 'অর্ডার: ' : 'Order: '}
                            {item.orderNumber}
                          </span>
                          <Copy size={13} className="text-[#8C64D4] shrink-0" />
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#E5E5EC]">
                          {item.methodType} · {item.accountMasked}
                        </span>
                        <span
                          className={`font-medium ${
                            isDone
                              ? 'text-[#18B661]'
                              : isRejected
                              ? 'text-[#F04A4B]'
                              : 'text-[#E5E5EC]'
                          }`}
                        >
                          {isDone
                            ? isBn
                              ? 'সম্পন্ন'
                              : 'Completed'
                            : isRejected
                            ? isBn
                              ? 'বাতিল'
                              : 'Rejected'
                            : isBn
                            ? 'প্রসেসিং'
                            : 'Pending'}
                        </span>
                      </div>
                    </div>
                  </div>
                  {isRejected && (
                    <div className="rounded-[8px] bg-[#28282E] px-3 py-2 text-[12px] text-[#B8B8C4] leading-[1.45]">
                      {(isBn ? item.rejectReasonBn : item.rejectReasonEn) ||
                        item.remarks ||
                        (isBn
                          ? 'উত্তোলনের আগে আপনার মোট বাজি সম্পন্ন করুন।'
                          : 'Please complete your wagering requirement first.')}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    );
  }

  // === MAIN NEOXCLUB DARK WITHDRAW VIEW (3e50aeb9 & 91ca98e2) ===
  return (
    <div className="relative w-full h-full flex flex-col bg-[#131313] text-white select-none">
      {/* Dark Header (#1F1F1F) */}
      <div className="relative h-[50px] shrink-0 bg-[#1F1F1F] flex items-center justify-between px-3">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-9 h-9 -ml-1 flex items-center justify-center rounded-full text-white cursor-pointer z-10 active:bg-white/10"
        >
          <ChevronLeft size={24} strokeWidth={2.2} />
        </button>
        <span className="absolute left-1/2 -translate-x-1/2 text-[17.5px] font-semibold text-white whitespace-nowrap">
          {isBn ? 'উত্তোলন' : 'Withdraw'}
        </span>
        <div className="flex items-center gap-3 z-10">
          <button
            type="button"
            aria-label="Support"
            onClick={() => onSupport?.()}
            className="w-7 h-7 flex items-center justify-center text-[#8C64D4] active:opacity-70 cursor-pointer"
          >
            <Headset size={20} strokeWidth={2} />
          </button>
          <button
            type="button"
            aria-label="Withdrawal history"
            onClick={() => setSubView('history')}
            className="w-7 h-7 flex items-center justify-center text-[#8C64D4] active:opacity-70 cursor-pointer"
          >
            <ReceiptText size={20} strokeWidth={2} />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pt-3 pb-10 space-y-3.5">
        {/* Top Two Balance Cards */}
        <div className="grid grid-cols-2 gap-2.5">
          <div
            className="relative rounded-[10px] px-3 py-3 overflow-hidden"
            style={{
              background:
                'linear-gradient(180deg, #323232 0%, #242426 55%, #1E1E20 100%)',
            }}
          >
            <Wallet
              size={44}
              strokeWidth={1.6}
              className="absolute -left-2 -bottom-2 text-white/[0.11] pointer-events-none"
            />
            <div className="relative z-10 flex items-center justify-center gap-1.5 text-[13px] font-medium text-white">
              <span>{isBn ? 'নগদ ব্যালেন্স' : 'Cash Balance'}</span>
              <button
                type="button"
                aria-label="Refresh balance"
                onClick={handleRefresh}
                className="inline-flex items-center justify-center text-white active:opacity-70 cursor-pointer"
              >
                <RefreshCw
                  size={14}
                  strokeWidth={2.2}
                  className={refreshing ? 'animate-spin' : ''}
                />
              </button>
            </div>
            <div className="relative z-10 mt-2 text-center text-[18px] font-bold text-[#EAC017] tabular-nums leading-none">
              ৳{Math.round(balance).toLocaleString('en-US')}
            </div>
          </div>

          <div
            className="relative rounded-[10px] px-3 py-3 overflow-hidden"
            style={{
              background:
                'linear-gradient(180deg, #323232 0%, #242426 55%, #1E1E20 100%)',
            }}
          >
            <Wallet
              size={44}
              strokeWidth={1.6}
              className="absolute -left-2 -bottom-2 text-white/[0.11] pointer-events-none"
            />
            <div className="relative z-10 text-center text-[13px] font-medium text-white">
              {isBn ? 'উত্তোলনযোগ্য' : 'Withdrawable'}
            </div>
            <div className="relative z-10 mt-2 text-center text-[18px] font-bold text-[#EAC017] tabular-nums leading-none">
              ৳{Math.round(turnoverRequired > 0 ? 0 : balance).toLocaleString('en-US')}
            </div>
          </div>
        </div>

        {/* Amount Range Label */}
        <div className="text-[13px] text-[#E5E5EC] font-normal">
          {tab === 'usdt'
            ? isBn
              ? 'উত্তোলনের পরিমাণ: সর্বনিম্ন ৳1,270 সর্বোচ্চ ৳6,350,000'
              : 'Withdrawal amount: Min: ৳1,270 Max: ৳6,350,000'
            : isBn
            ? 'উত্তোলনের পরিমাণ: সর্বনিম্ন ৳200 সর্বোচ্চ ৳30,000'
            : 'Withdrawal amount: Min: ৳200 Max: ৳30,000'}
        </div>

        {/* USDT Sub-tabs (Amount | USDT) matching f1877943.jpg */}
        {tab === 'usdt' && (
          <div className="grid grid-cols-2 rounded-[8px] bg-[#1F1F22] p-1 gap-1">
            {(['amount', 'usdt'] as const).map((sub) => {
              const active = usdtInputTab === sub;
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => {
                    setUsdtInputTab(sub);
                    setAmountRaw('');
                  }}
                  className={`h-[34px] rounded-[6px] text-[13px] font-semibold cursor-pointer transition-all ${
                    active ? 'text-white' : 'text-[#8E8E98]'
                  }`}
                  style={
                    active
                      ? {
                          background:
                            'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
                        }
                      : undefined
                  }
                >
                  {sub === 'amount' ? (isBn ? 'পরিমাণ' : 'Amount') : 'USDT'}
                </button>
              );
            })}
          </div>
        )}

        {/* Dark Amount Input with | সব */}
        <div className="h-[46px] rounded-[6px] bg-[#18181A] border border-[#3A3A40] px-3.5 flex items-center gap-3">
          <span className="text-[17px] font-medium text-[#E5E5EC] leading-none">
            {tab === 'usdt' && usdtInputTab === 'usdt' ? '$' : '৳'}
          </span>
          <span className="w-px h-[18px] bg-[#4A4A52]" />
          <input
            type="text"
            inputMode="decimal"
            value={amountRaw}
            onChange={(e) =>
              setAmountRaw(e.target.value.replace(/[^\d.]/g, '').slice(0, 10))
            }
            placeholder={
              tab === 'usdt' && usdtInputTab === 'usdt'
                ? isBn
                  ? 'USDT লিখুন'
                  : 'Enter USDT'
                : isBn
                ? 'পরিমাণ লিখুন'
                : 'Enter amount'
            }
            className="flex-1 bg-transparent text-[15px] font-medium text-[#EAC017] placeholder:text-[#7E7E86] outline-none tabular-nums"
          />
          <span className="w-px h-[18px] bg-[#4A4A52]" />
          <button
            type="button"
            onClick={() => {
              if (turnoverRequired > 0 || balance <= 0) {
                setAmountRaw('');
                return;
              }
              setAmountRaw(
                tab === 'usdt' && usdtInputTab === 'usdt'
                  ? (balance / USDT_WITHDRAW_RATE).toFixed(2)
                  : balance.toFixed(0)
              );
            }}
            className="text-[14px] font-semibold text-[#8C64D4] cursor-pointer active:opacity-75 shrink-0"
          >
            {isBn ? 'সব' : 'All'}
          </button>
        </div>

        {/* Estimated to Receive (USDT tab) */}
        {tab === 'usdt' && (
          <div className="flex items-center justify-between text-[12.5px] -mt-1 px-0.5">
            <span className="text-[#9E9EA8]">
              {isBn ? 'আনুমানিক প্রাপ্তি:' : 'Estimated to Receive:'}
            </span>
            <span className="text-[#EAC017] font-semibold tabular-nums">
              {estimatedUsdt ? `${estimatedUsdt} USDT` : '-- USDT'}
            </span>
          </div>
        )}

        {/* Bound Account Card (REAL saved account or exact + Add Withdrawal Account button matching 939a4010.jpg — ZERO fake numbers) */}
        {activeMethod ? (
          <button
            type="button"
            onClick={() => setSubView('methods')}
            className="w-full bg-[#1F1F1F] rounded-[10px] px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer active:bg-[#25252A]"
          >
            <div className="flex items-center gap-4 min-w-0">
              <div className="flex flex-col items-center justify-center shrink-0 min-w-[54px]">
                {activeMethod.channel === 'usdt' ? (
                  <img
                    src={NEOX_USDT_ICON}
                    alt="USDT"
                    className="w-[26px] h-[26px] object-contain"
                  />
                ) : (
                  <Wallet
                    size={28}
                    strokeWidth={2}
                    className="text-[#6366F1]"
                  />
                )}
                <span className="mt-1 text-[11.5px] font-semibold text-white uppercase tracking-wide">
                  {activeMethod.type}
                </span>
              </div>
              <span className="w-px h-[42px] bg-[#36363E]" />
              <span className="text-[16px] font-medium text-[#E5E5EC] tabular-nums truncate">
                {maskAccountNumber(activeMethod.account)}
              </span>
            </div>
            <ChevronRight size={20} className="text-white/80 shrink-0" />
          </button>
        ) : (
          <button
            type="button"
            onClick={openAddModal}
            className="w-full h-[54px] bg-[#1F1F22] border border-[#2F2F36] rounded-[10px] px-4 flex items-center justify-center gap-2.5 cursor-pointer active:bg-[#28282D]"
          >
            <span className="w-[22px] h-[22px] rounded-full bg-[#8C64D4] text-white flex items-center justify-center shrink-0">
              <Plus size={14} strokeWidth={3} />
            </span>
            <span className="text-[14px] font-medium text-[#E5E5EC]">
              {tab === 'usdt'
                ? isBn
                  ? 'USDT উত্তোলন একাউন্ট যুক্ত করুন'
                  : 'Add Withdrawal Account'
                : isBn
                ? 'উত্তোলন একাউন্ট যুক্ত করুন'
                : 'Add Withdrawal Account'}
            </span>
          </button>
        )}

        {/* Payment Method Selector (E-Wallet | USDT) */}
        <div className="pt-1 space-y-2.5">
          <div className="text-[13.5px] font-medium text-white">
            {isBn ? 'পেমেন্টের পদ্ধতি ' : 'Payment methods '}
            <span className="text-[#F04A4B]">*</span>
          </div>

          <div className="grid grid-cols-2 gap-3 max-w-[290px]">
            {(
              [
                { id: 'ewallet', label: 'E-Wallet' },
                { id: 'usdt', label: 'USDT' },
              ] as const
            ).map((opt) => {
              const active = tab === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setTab(opt.id);
                    setAmountRaw('');
                  }}
                  className={`relative h-[50px] rounded-[8px] flex items-center justify-center gap-2 cursor-pointer transition-all ${
                    active
                      ? 'border-[1.5px] border-[#EAB308] text-white shadow-[0_4px_14px_rgba(172,75,221,0.32)]'
                      : 'bg-[#1F1F1F] text-[#8E8E93] border border-transparent'
                  }`}
                  style={
                    active
                      ? {
                          background:
                            'linear-gradient(180deg, #F093FB 0%, #D65FF0 42%, #AC4BDD 72%, #5B66ED 100%)',
                        }
                      : undefined
                  }
                >
                  {active && (
                    <span className="absolute -left-[6px] -top-[6px] w-[19px] h-[19px] rounded-full bg-[#E44446] border-[1.5px] border-white flex items-center justify-center shadow">
                      <ThumbsUp
                        size={9.5}
                        strokeWidth={2.4}
                        className="text-white fill-white"
                      />
                    </span>
                  )}
                  {active && (
                    <span
                      aria-hidden="true"
                      className="absolute right-0 bottom-0 w-[20px] h-[18px] bg-[#E7AB39] rounded-br-[6px] flex items-end justify-end pr-[2px] pb-[1px]"
                      style={{
                        clipPath: 'polygon(100% 0, 100% 100%, 0 100%)',
                      }}
                    >
                      <Check size={9} strokeWidth={3.5} className="text-white" />
                    </span>
                  )}
                  {opt.id === 'ewallet' ? (
                    <Wallet
                      size={22}
                      strokeWidth={2}
                      className={active ? 'text-[#5B8DEF]' : 'text-[#8C64D4]'}
                    />
                  ) : (
                    <img
                      src={NEOX_USDT_ICON}
                      alt="USDT"
                      className="w-[24px] h-[24px] object-contain"
                    />
                  )}
                  <span className="text-[14.5px] font-semibold">{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Remaining Withdrawal Limits + Wager Required to Withdraw */}
        <div className="pt-2 space-y-2.5">
          <div className="rounded-[8px] bg-[#1C1C1F] px-3.5 py-2.5 flex items-center justify-between text-[13px]">
            <span className="text-[#8E8E98]">
              {isBn ? 'অবশিষ্ট উত্তোলন সীমা:' : 'Remaining Withdrawal Limit:'}
            </span>
            <span className="text-white font-semibold tabular-nums">
              {tab === 'usdt' ? '৳6,350,000.00' : '৳30,000.00'}
            </span>
          </div>
          <div className="rounded-[8px] bg-[#1C1C1F] px-3.5 py-2.5 flex items-center justify-between text-[13px]">
            <span className="text-[#8E8E98]">
              {isBn ? 'দৈনিক উত্তোলন সীমা:' : 'Withdrawal Daily Limit:'}
            </span>
            <span className="text-white font-semibold tabular-nums">
              {remainingTimes}
            </span>
          </div>
          <div className="rounded-[8px] bg-[#1C1C1F] px-3.5 py-2.5 flex items-center justify-between text-[13px]">
            <span className="text-[#8E8E98]">
              {isBn ? 'উত্তোলনের জন্য প্রয়োজনীয় বেট:' : 'Wager Required to Withdraw:'}
            </span>
            <span className="text-[#EAC017] font-semibold tabular-nums">
              ৳{formatMoney(Math.max(0, turnoverRequired))}
            </span>
          </div>
        </div>

        {/* Note */}
        <div className="pt-1 space-y-1.5 text-[12.5px] leading-[1.5]">
          <div className="font-semibold text-white">
            {isBn ? 'উত্তোলনের বিজ্ঞপ্তি:' : 'Remaining Withdrawal Limit:'}
          </div>
          <p className="text-[#C8C8D2]">
            {isBn ? (
              <>
                স্বাভাবিক অবস্থায়, উত্তোলনের অর্থ প্রায়{' '}
                <span className="text-[#EAC017] font-medium">24 hours</span> এর মধ্যে আপনার অ্যাকাউন্টে পৌঁছাবে।
              </>
            ) : (
              <>
                Under normal circumstances, the withdrawal amount will arrive in your account in about{' '}
                <span className="text-[#EAC017] font-medium">24 hours</span>.
              </>
            )}
          </p>
        </div>

        {/* Pill Withdraw Button */}
        <div className="pt-3">
          <button
            type="button"
            onClick={handleWithdrawClick}
            className={`w-full h-[46px] rounded-full text-[15px] font-semibold cursor-pointer transition-all ${
              canWithdraw
                ? 'text-white shadow-[0_6px_18px_rgba(196,61,236,0.35)] active:opacity-90'
                : 'bg-[#343438] text-[#8A8A93]'
            }`}
            style={
              canWithdraw
                ? {
                    background:
                      'linear-gradient(180deg, #EA9EFA 0%, #D761F2 36%, #9E4CED 72%, #5F5FE8 100%)',
                  }
                : undefined
            }
          >
            {isBn ? 'উত্তোলন' : 'Withdraw'}
          </button>
        </div>
      </div>

      {/* EXACT DARK ADD E-WALLET / USDT PAYMENT METHOD MODAL (44fff340.jpg / 82b67633.jpg) */}
      {addModalOpen && (
        <div
          className="absolute inset-0 z-50 bg-black/70 backdrop-blur-[2px] flex flex-col items-center justify-center px-5"
          onClick={() => {
            setWalletDropdownOpen(false);
            setAddModalOpen(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={
              tab === 'usdt'
                ? 'Add USDT Payment method'
                : 'Add E-Wallet Payment method'
            }
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[340px] rounded-[16px] bg-[#1F1F22] border border-[#2F2F36] shadow-[0_18px_50px_rgba(0,0,0,0.65)] overflow-visible"
          >
            <div className="px-5 pt-5 pb-3.5 text-center border-b border-white/10">
              <h3 className="text-[18px] font-bold text-white tracking-tight">
                {tab === 'usdt'
                  ? isBn
                    ? 'USDT পেমেন্ট মেথড যুক্ত করুন'
                    : 'Add USDT Payment method'
                  : isBn
                  ? 'ই-ওয়ালেট পেমেন্ট মেথড যুক্ত করুন'
                  : 'Add E-Wallet Payment method'}
              </h3>
            </div>

            <div className="px-5 pt-4 pb-5 space-y-3.5">
              {/* Field 1: Wallet Type Dropdown (E-Wallet only) */}
              {tab === 'ewallet' && (
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setWalletDropdownOpen((o) => !o)}
                    className="w-full h-[46px] rounded-[8px] border border-white/15 bg-transparent px-3.5 flex items-center gap-2.5 text-left cursor-pointer"
                  >
                    <Building2 size={18} className="text-[#8E8E98] shrink-0" />
                    <span
                      className={`flex-1 text-[14px] truncate ${
                        newType ? 'text-white font-medium' : 'text-[#7C7C86]'
                      }`}
                    >
                      {newType ||
                        (isBn
                          ? 'ওয়ালেটের ধরন নির্বাচন করুন'
                          : 'Please select a wallet type')}
                    </span>
                    <ChevronDown
                      size={18}
                      className={`text-[#8E8E98] transition-transform ${
                        walletDropdownOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  {walletDropdownOpen && (
                    <div className="absolute left-0 right-0 top-[50px] z-20 rounded-[10px] bg-[#28282E] border border-white/15 overflow-hidden shadow-xl">
                      {EWALLET_TYPES.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => {
                            setNewType(t);
                            setWalletDropdownOpen(false);
                          }}
                          className={`w-full px-4 py-2.5 flex items-center justify-between text-[14px] cursor-pointer transition-colors ${
                            newType === t
                              ? 'bg-[#8C64D4]/25 text-white font-semibold'
                              : 'text-[#D8D8DF] hover:bg-white/5'
                          }`}
                        >
                          <span>{t}</span>
                          {newType === t && (
                            <Check size={15} className="text-[#E879F9]" />
                          )}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Field 2: Recipient Name */}
              <div className="h-[46px] rounded-[8px] border border-white/15 bg-transparent px-3.5 flex items-center gap-2.5">
                <User size={18} className="text-[#8E8E98] shrink-0" />
                <input
                  type="text"
                  value={effectiveFullName}
                  readOnly={tab === 'ewallet' && !!lockedEWalletName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder={
                    isBn
                      ? 'প্রাপকের নাম লিখুন'
                      : "Please enter the recipient's name"
                  }
                  className="flex-1 min-w-0 bg-transparent text-[14px] text-white placeholder:text-[#7C7C86] outline-none"
                />
              </div>

              {/* Field 3: Wallet / Bank Account Number or TRC20 Address */}
              <div className="h-[46px] rounded-[8px] border border-white/15 bg-transparent px-3.5 flex items-center gap-2.5">
                <CreditCard size={18} className="text-[#8E8E98] shrink-0" />
                <input
                  type="text"
                  inputMode={tab === 'ewallet' ? 'tel' : 'text'}
                  value={accountInput}
                  onChange={(e) =>
                    setAccountInput(
                      tab === 'ewallet'
                        ? e.target.value.replace(/[^\d]/g, '').slice(0, 15)
                        : e.target.value.trim().slice(0, 48)
                    )
                  }
                  placeholder={
                    tab === 'usdt'
                      ? isBn
                        ? 'TRC20 ওয়ালেট ঠিকানা লিখুন'
                        : 'Please enter TRC20 address'
                      : isBn
                      ? 'ওয়ালেট / ব্যাংক অ্যাকাউন্ট নম্বর'
                      : 'Please enter your bank account ...'
                  }
                  className="flex-1 min-w-0 bg-transparent text-[14px] text-white placeholder:text-[#7C7C86] outline-none tabular-nums"
                />
              </div>

              {/* Field 4: Confirmation Code + Send Pill (E-Wallet matching 44fff340.jpg) */}
              {tab === 'ewallet' && (
                <div className="h-[46px] rounded-[8px] border border-white/15 bg-transparent pl-3.5 pr-1.5 flex items-center gap-2">
                  <ShieldCheck size={18} className="text-[#8E8E98] shrink-0" />
                  <input
                    type="text"
                    inputMode="numeric"
                    value={otpInput}
                    onChange={(e) =>
                      setOtpInput(e.target.value.replace(/[^\d]/g, '').slice(0, 6))
                    }
                    placeholder={
                      isBn ? 'কনফার্মেশন কোড লিখুন' : 'Enter confirmation code'
                    }
                    className="flex-1 min-w-0 bg-transparent text-[14px] text-white placeholder:text-[#7C7C86] outline-none tabular-nums"
                  />
                  <button
                    type="button"
                    disabled={otpCooldown > 0}
                    onClick={handleSendOtp}
                    className={`h-[32px] px-4 rounded-full text-[13px] font-semibold text-white shrink-0 cursor-pointer transition-opacity ${
                      otpCooldown > 0 ? 'opacity-60' : 'active:opacity-85'
                    }`}
                    style={{
                      background:
                        'linear-gradient(180deg, #EA9EFA 0%, #D761F2 36%, #9E4CED 72%, #5F5FE8 100%)',
                    }}
                  >
                    {otpCooldown > 0
                      ? `${otpCooldown}s`
                      : isBn
                      ? 'পাঠান'
                      : 'Send'}
                  </button>
                </div>
              )}

              {/* Red Safety Warning */}
              <div className="flex items-start gap-2 pt-0.5 text-[12.5px] leading-[1.4] text-[#EF4444]">
                <AlertCircle size={16} className="shrink-0 mt-[1px]" />
                <span>
                  {isBn
                    ? 'আপনার অর্থের নিরাপত্তার জন্য, অনুগ্রহ করে আপনার অ্যাকাউন্ট বাইন্ড করুন'
                    : 'To ensure the safety of your funds, please bind your account'}
                </span>
              </div>

              {/* Save Gradient Pill CTA */}
              <button
                type="button"
                onClick={handleSaveMethod}
                className={`mt-1 w-full h-[46px] rounded-full text-[15.5px] font-semibold text-white cursor-pointer transition-all ${
                  canSaveMethod
                    ? 'shadow-[0_6px_18px_rgba(196,61,236,0.38)] active:opacity-90'
                    : 'opacity-85'
                }`}
                style={{
                  background:
                    'linear-gradient(180deg, #EA9EFA 0%, #D761F2 36%, #9E4CED 72%, #5F5FE8 100%)',
                }}
              >
                {isBn ? 'সংরক্ষণ করুন' : 'Save'}
              </button>
            </div>
          </div>

          {/* White Outlined Circular Close X Below Card */}
          <button
            type="button"
            aria-label="Close"
            onClick={() => {
              setWalletDropdownOpen(false);
              setAddModalOpen(false);
            }}
            className="mt-5 w-[36px] h-[36px] rounded-full border-2 border-white text-white flex items-center justify-center cursor-pointer active:bg-white/15"
          >
            <X size={20} strokeWidth={2.4} />
          </button>
        </div>
      )}

      {/* Professional Security Verification Sheet before Withdrawal enters Pending */}
      {pwdModalOpen && activeMethod && (
        <div
          className="absolute inset-0 z-50 bg-black/55 backdrop-blur-[2px] flex items-end justify-center"
          onClick={closePwdModal}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isBn ? 'নিরাপত্তা যাচাই' : 'Security Verification'}
            onClick={(e) => e.stopPropagation()}
            className="w-full bg-white rounded-t-[20px] shadow-[0_-10px_36px_rgba(18,24,42,0.24)] overflow-hidden"
          >
            {/* Top drag handle */}
            <div className="pt-2.5 pb-1 flex justify-center">
              <span className="w-[38px] h-[4px] rounded-full bg-[#E1E4EE]" />
            </div>

            {/* Header */}
            <div className="relative px-4 pt-1 pb-3 flex items-center justify-between border-b border-[#F2F3F8]">
              <div className="flex items-center gap-2.5">
                <span className="w-[36px] h-[36px] rounded-full bg-gradient-to-br from-[#FA6160] to-[#FF8E7E] flex items-center justify-center shrink-0 shadow-[0_3px_10px_rgba(250,97,96,0.28)]">
                  <ShieldCheck size={18} strokeWidth={2.2} className="text-white" />
                </span>
                <div>
                  <h3 className="text-[15.5px] font-semibold text-[#1E2637] leading-tight">
                    {isBn ? 'নিরাপত্তা যাচাই' : 'Security Verification'}
                  </h3>
                  <p className="text-[11px] text-[#7A8499] leading-tight mt-0.5">
                    {isBn
                      ? 'উইথড্র অনুমোদনের জন্য লগইন পাসওয়ার্ড দিন'
                      : 'Authorize payout with your login password'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={closePwdModal}
                disabled={pwdVerifying}
                className="w-8 h-8 rounded-full bg-[#F5F6FA] flex items-center justify-center text-[#6C7589] cursor-pointer active:bg-[#EBEDF5] disabled:opacity-50"
              >
                <X size={16} strokeWidth={2.2} />
              </button>
            </div>

            <form
              onSubmit={handleConfirmWithdrawPassword}
              className="px-4 pt-3.5 pb-6 space-y-4"
            >
              {/* Payout Summary Card */}
              <div className="rounded-[12px] bg-[#FFF7F6] border border-[#FCDAD8] px-3.5 py-3 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  {activeMethod.channel === 'usdt' ? (
                    <img
                      src={NEOX_USDT_ICON}
                      alt=""
                      draggable={false}
                      className="w-[36px] h-[36px] rounded-[8px] object-contain shrink-0 bg-white p-0.5 shadow-[0_1px_4px_rgba(30,38,55,0.06)]"
                    />
                  ) : (
                    <span className="w-[36px] h-[36px] rounded-[8px] bg-gradient-to-br from-[#F17AEF] via-[#9F67FA] to-[#4A7CFF] flex items-center justify-center shrink-0 shadow-[0_1px_4px_rgba(30,38,55,0.06)]">
                      <Wallet size={18} className="text-white" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <div className="text-[13px] font-semibold text-[#1E2637] leading-tight">
                      {activeMethod.type}
                    </div>
                    <div className="text-[11.5px] text-[#7A8499] tabular-nums truncate mt-0.5">
                      {maskAccountNumber(activeMethod.account)}
                    </div>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="text-[10.5px] text-[#8A92A6] leading-tight">
                    {isBn ? 'উত্তোলন পরিমাণ' : 'Withdraw amount'}
                  </div>
                  <div className="text-[19px] font-bold text-[#F5A84E] tabular-nums leading-tight mt-0.5">
                    ৳{formatMoney(numericAmount)}
                  </div>
                </div>
              </div>

              {/* Password Field */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-[13px] font-medium text-[#1E2637]">
                    {isBn ? 'লগইন পাসওয়ার্ড' : 'Login password'}
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      onToast(
                        isBn
                          ? 'পাসওয়ার্ড ভুলে গেলে কাস্টমার সার্ভিসে যোগাযোগ করুন'
                          : 'Please contact Customer Service to reset password'
                      )
                    }
                    className="text-[11.5px] font-medium text-[#FA6B68] cursor-pointer active:opacity-70"
                  >
                    {isBn ? 'পাসওয়ার্ড ভুলে গেছেন?' : 'Forgot password?'}
                  </button>
                </div>

                <div
                  className={`flex items-center h-[48px] rounded-[10px] border bg-[#F9FAFD] px-3.5 transition-all ${
                    pwdError
                      ? 'border-[#FA6160] bg-[#FFF8F8] ring-2 ring-[#FA6160]/15'
                      : 'border-[#E3E7F0] focus-within:border-[#FA6B68] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#FA6B68]/15'
                  }`}
                >
                  <Lock size={16} className="text-[#8A92A6] shrink-0 mr-2.5" />
                  <input
                    type={showConfirmPwd ? 'text' : 'password'}
                    autoFocus
                    autoComplete="current-password"
                    value={confirmPwd}
                    onChange={(e) => {
                      setConfirmPwd(e.target.value);
                      if (pwdError) setPwdError('');
                    }}
                    placeholder={
                      isBn ? 'আপনার লগইন পাসওয়ার্ড লিখুন' : 'Enter your login password'
                    }
                    className="flex-1 min-w-0 bg-transparent text-[14.5px] text-[#1E2637] placeholder:text-[#AAB1C0] outline-none"
                  />
                  <button
                    type="button"
                    aria-label={showConfirmPwd ? 'Hide password' : 'Show password'}
                    onClick={() => setShowConfirmPwd((p) => !p)}
                    className="text-[#8A92A6] cursor-pointer ml-2 p-1 active:text-[#4B5565]"
                  >
                    {showConfirmPwd ? <Eye size={18} /> : <EyeOff size={18} />}
                  </button>
                </div>

                {pwdError ? (
                  <div className="mt-2 flex items-start gap-1.5 text-[12px] text-[#E8524F] font-medium">
                    <AlertCircle size={14} className="shrink-0 mt-[1px]" />
                    <span>{pwdError}</span>
                  </div>
                ) : (
                  <p className="mt-2 text-[11px] text-[#8A92A6] flex items-center gap-1.5">
                    <Lock size={11} className="shrink-0 text-[#F5A84E]" />
                    <span>
                      {isBn
                        ? 'আপনার তথ্য সম্পূর্ণ এনক্রিপ্টেড ও সুরক্ষিত রাখা হয়।'
                        : 'Your authorization is securely encrypted and protected.'}
                    </span>
                  </p>
                )}
              </div>

              {/* Action Buttons */}
              <div className="grid grid-cols-5 gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={pwdVerifying}
                  onClick={closePwdModal}
                  className="col-span-2 h-[46px] rounded-full border border-[#DDE2EC] bg-white text-[#5E677A] text-[14px] font-medium cursor-pointer active:bg-[#F5F6FA] disabled:opacity-50"
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={pwdVerifying || confirmPwd.length === 0}
                  className={`col-span-3 h-[46px] rounded-full text-white text-[14.5px] font-semibold flex items-center justify-center gap-2 transition-all bg-gradient-to-r from-[#FA6160] to-[#FF8E7E] ${
                    pwdVerifying || confirmPwd.length === 0
                      ? 'opacity-60 cursor-not-allowed'
                      : 'cursor-pointer shadow-[0_4px_14px_rgba(250,97,96,0.28)] active:opacity-90'
                  }`}
                >
                  {pwdVerifying && (
                    <span className="w-4 h-4 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                  )}
                  <span>
                    {pwdVerifying
                      ? isBn
                        ? 'যাচাই হচ্ছে...'
                        : 'Verifying...'
                      : isBn
                      ? 'উইথড্র নিশ্চিত করুন'
                      : 'Confirm Withdrawal'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
