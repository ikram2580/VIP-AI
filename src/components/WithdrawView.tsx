import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Lock,
  RefreshCw,
  ShieldCheck,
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
  onToast: (msg: string) => void;
}

const BASE = import.meta.env.BASE_URL;
const EWALLET_ICON = `${BASE}assets/ewallet-icon.png`;
const USDT_ICON = `${BASE}assets/usdt-icon.png`;
const REAL_CARD_BG = `${BASE}assets/real-balance-card-bg.jpg`;
const REAL_EWALLET_TILE = `${BASE}assets/real-ewallet-tile.jpg`;
const REAL_USDT_TILE = `${BASE}assets/real-usdt-tile.jpg`;
const REAL_EWALLET_ICON = `${BASE}assets/real-ewallet-icon.jpg`;
const REAL_USDT_ICON = `${BASE}assets/real-usdt-icon.jpg`;
const REAL_ADD_DASHED = `${BASE}assets/real-add-dashed.jpg`;
const EMPTY_IMG = `${BASE}assets/withdraw-empty.jpg`;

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

const EWALLET_TYPES: EWalletType[] = ['BKASH', 'UPAY', 'NAGAD', 'Surecash'];
const WHEEL_ITEM_HEIGHT = 44;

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
  onToast,
}) => {
  const isBn = lang === 'bn';
  const [subView, setSubView] = useState<WithdrawSubView>(initialView);
  const [tab, setTab] = useState<WithdrawTab>('ewallet');
  const [amountRaw, setAmountRaw] = useState('');
  const [refreshing, setRefreshing] = useState(false);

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
  const [pickerDraft, setPickerDraft] = useState<EWalletType>('BKASH');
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
    if (!pickerOpen) return;
    const target = (newType || 'BKASH') as EWalletType;
    const idx = Math.max(0, EWALLET_TYPES.indexOf(target));
    setPickerDraft(target);
    const el = wheelRef.current;
    if (el) {
      el.scrollTop = idx * WHEEL_ITEM_HEIGHT;
    }
  }, [pickerOpen, newType]);

  // History filters
  const [histTab, setHistTab] = useState<'all' | 'ewallet' | 'usdt'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | WithdrawStatus>('all');
  const [dateFilter, setDateFilter] = useState('');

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

  const numericAmount = Number(amountRaw) || 0;
  const effectiveFullName =
    tab === 'ewallet' && lockedEWalletName ? lockedEWalletName : fullName;
  const canWithdraw =
    !!activeMethod &&
    turnoverRequired <= 0 &&
    numericAmount >= 100 &&
    numericAmount <= 25000 &&
    numericAmount <= balance &&
    remainingTimes > 0;

  const canSaveMethod =
    tab === 'usdt'
      ? effectiveFullName.trim().length >= 2 && accountInput.trim().length >= 12
      : !!newType &&
        effectiveFullName.trim().length >= 2 &&
        accountInput.trim().length >= 8;

  const filteredHistory = useMemo(() => {
    return withdrawals.filter((item) => {
      if (histTab !== 'all' && item.channel !== histTab) return false;
      if (statusFilter !== 'all' && item.status !== statusFilter) return false;
      if (dateFilter && !item.createdAt.startsWith(dateFilter)) return false;
      return true;
    });
  }, [withdrawals, histTab, statusFilter, dateFilter]);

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

  const handleSaveMethod = () => {
    if (!canSaveMethod) {
      onToast(
        isBn
          ? 'সবগুলো ঘর সঠিকভাবে পূরণ করুন'
          : 'Please complete all required fields'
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
    setSubView('methods');
  };

  const handleWithdrawClick = () => {
    if (!activeMethod) {
      onToast(
        isBn
          ? 'প্রথমে একটি পেমেন্ট মেথড যুক্ত করুন'
          : 'Please add a withdrawal method first'
      );
      setSubView('addMethod');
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
    if (numericAmount < 100 || numericAmount > 25000) {
      onToast(
        isBn
          ? 'উইথড্র পরিমাণ ৳100.00 - ৳25,000.00 হতে হবে'
          : 'Amount must be between ৳100.00 and ৳25,000.00'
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

  // === SUBVIEW 1: E-WALLET / USDT PAYMENT METHOD LIST (2f78a4dc.jpg & d2ef8b3f.jpg) ===
  if (subView === 'methods') {
    return (
      <div className="relative w-full h-full flex flex-col bg-[#F7F8FF]">
        <div className="relative h-[48px] shrink-0 bg-white flex items-center justify-between px-3 border-b border-[#EFEFF6]">
          <button
            type="button"
            aria-label="Back"
            onClick={() => setSubView('main')}
            className="w-8 h-8 flex items-center justify-center text-[#1E2637] cursor-pointer z-10"
          >
            <ChevronLeft size={21} strokeWidth={2} />
          </button>
          <span className="absolute left-1/2 -translate-x-1/2 text-[16.5px] font-medium text-[#1E2637] whitespace-nowrap">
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

        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2.5 pb-20">
          {channelMethods.length === 0 ? (
            <button
              type="button"
              onClick={() => {
                setNewType('');
                setFullName(tab === 'ewallet' ? lockedEWalletName : '');
                setAccountInput('');
                setSubView('addMethod');
              }}
              className="w-full bg-white rounded-[10px] py-6 flex flex-col items-center justify-center gap-2.5 shadow-[0_1px_4px_rgba(30,38,55,0.03)] cursor-pointer active:bg-[#FAFAFF]"
            >
              <span className="w-[38px] h-[38px] rounded-[4px] border-[1.6px] border-dashed border-[#A6AEBF] flex items-center justify-center text-[#A6AEBF] text-[26px] font-light leading-none">
                +
              </span>
              <span className="text-[13.5px] text-[#9BA3B4] font-normal">
                {isBn ? 'পেমেন্ট মেথড যুক্ত করুন' : 'Add payment method'}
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
                  className="w-full bg-white rounded-[10px] px-3.5 py-3 text-left shadow-[0_1px_6px_rgba(30,38,55,0.04)] cursor-pointer active:bg-[#FAFAFF]"
                >
                  <div className="flex items-center justify-between pb-2.5 border-b border-[#F2F3F8]">
                    <div className="flex items-center gap-2">
                      <img
                        src={m.channel === 'usdt' ? USDT_ICON : EWALLET_ICON}
                        alt=""
                        draggable={false}
                        className="w-[20px] h-[20px] object-contain"
                      />
                      <span className="text-[14px] font-semibold text-[#1E2637]">
                        {m.type}
                      </span>
                    </div>
                    <span
                      className={`w-[20px] h-[20px] rounded-full flex items-center justify-center border ${
                        selected
                          ? 'bg-[#F95959] border-[#F95959] text-white'
                          : 'border-[#D0D5DF] bg-white'
                      }`}
                    >
                      {selected && <Check size={12} strokeWidth={3} />}
                    </span>
                  </div>
                  <div className="pt-2.5 space-y-1">
                    <div className="text-[12.5px] text-[#7A8499] font-normal">
                      {m.fullName}
                    </div>
                    <div className="text-[12.5px] text-[#7A8499] tabular-nums">
                      {maskAccountNumber(m.account)}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={() => {
            setNewType('');
            setFullName(tab === 'ewallet' ? lockedEWalletName : '');
            setAccountInput('');
            setSubView('addMethod');
          }}
          className="h-[46px] shrink-0 w-full bg-gradient-to-r from-[#F95959] to-[#FF8A7A] text-white text-[14.5px] font-semibold cursor-pointer active:opacity-90"
        >
          {isBn ? 'পেমেন্ট মেথড যুক্ত করুন' : 'Add payment method'}
        </button>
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
            <img
              src={tab === 'usdt' ? USDT_ICON : EWALLET_ICON}
              alt=""
              draggable={false}
              className="w-[24px] h-[24px] object-contain"
            />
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

  // === SUBVIEW 3: FULL WITHDRAWAL HISTORY (00974f1f.jpg) ===
  if (subView === 'history') {
    return (
      <div className="relative w-full h-full flex flex-col bg-[#F7F8FF]">
        <div className="relative h-[48px] shrink-0 bg-white flex items-center justify-between px-3 border-b border-[#EFEFF6]">
          <button
            type="button"
            aria-label="Back"
            onClick={() => setSubView('main')}
            className="w-8 h-8 flex items-center justify-center text-[#1E2637] cursor-pointer z-10"
          >
            <ChevronLeft size={21} strokeWidth={2} />
          </button>
          <span className="absolute left-1/2 -translate-x-1/2 text-[16.5px] font-medium text-[#1E2637] whitespace-nowrap">
            {isBn ? 'উইথড্র হিস্ট্রি' : 'Withdrawal history'}
          </span>
          <span className="w-8" />
        </div>

        {/* Tabs: All | E-Wallet | USDT */}
        <div className="px-3 pt-2.5 grid grid-cols-3 gap-2 shrink-0">
          {(
            [
              { id: 'all', label: isBn ? 'সব' : 'All' },
              { id: 'ewallet', label: 'E-Wallet' },
              { id: 'usdt', label: 'USDT' },
            ] as const
          ).map((t) => {
            const active = histTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setHistTab(t.id)}
                className={`h-[40px] rounded-[8px] flex items-center justify-center gap-1.5 text-[13px] font-medium cursor-pointer transition-colors ${
                  active
                    ? 'bg-gradient-to-r from-[#F95959] to-[#FF8A7A] text-white shadow-[0_2px_8px_rgba(249,89,89,0.2)]'
                    : 'bg-white text-[#6C7589] shadow-[0_1px_4px_rgba(30,38,55,0.03)]'
                }`}
              >
                {t.id === 'all' ? (
                  <span className="grid grid-cols-2 gap-[2px]">
                    <span className={`w-[5px] h-[5px] rounded-[1px] ${active ? 'bg-white' : 'bg-[#F95959]'}`} />
                    <span className={`w-[5px] h-[5px] rounded-[1px] ${active ? 'bg-white' : 'bg-[#F95959]'}`} />
                    <span className={`w-[5px] h-[5px] rounded-[1px] ${active ? 'bg-white' : 'bg-[#F95959]'}`} />
                    <span className={`w-[5px] h-[5px] rounded-[1px] ${active ? 'bg-white' : 'bg-[#F95959]'}`} />
                  </span>
                ) : (
                  <img
                    src={t.id === 'usdt' ? USDT_ICON : EWALLET_ICON}
                    alt=""
                    draggable={false}
                    className="w-[17px] h-[17px] object-contain"
                  />
                )}
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* Status & Date Filters */}
        <div className="px-3 py-2.5 grid grid-cols-2 gap-2.5 shrink-0">
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | WithdrawStatus)}
              className="w-full h-[38px] rounded-[8px] bg-white pl-3 pr-8 text-[13px] text-[#333B4A] appearance-none outline-none shadow-[0_1px_4px_rgba(30,38,55,0.03)] cursor-pointer"
            >
              <option value="all">{isBn ? 'সব স্ট্যাটাস' : 'All'}</option>
              <option value="processing">{isBn ? 'পেন্ডিং' : 'Pending'}</option>
              <option value="completed">{isBn ? 'সম্পন্ন' : 'Completed'}</option>
              <option value="rejected">{isBn ? 'বাতিল' : 'Rejected'}</option>
            </select>
            <ChevronDown
              size={15}
              className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[#8A92A6]"
            />
          </div>

          <div className="relative">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              aria-label="Choose a date"
              className="w-full h-[38px] rounded-[8px] bg-white px-3 text-[13px] text-[#333B4A] outline-none shadow-[0_1px_4px_rgba(30,38,55,0.03)]"
            />
            {!dateFilter && (
              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 bg-white pr-4 text-[13px] text-[#6C7589]">
                {isBn ? 'তারিখ বেছে নিন' : 'Choose a date'}
              </span>
            )}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-3 pb-8 space-y-2.5">
          {filteredHistory.length === 0 ? (
            <div className="pt-12 flex flex-col items-center justify-center text-center">
              <img
                src={EMPTY_IMG}
                alt=""
                draggable={false}
                className="w-[150px] h-auto object-contain"
              />
              <span className="mt-2 text-[13px] text-[#9BA3B4]">
                {isBn ? 'কোনো তথ্য নেই' : 'No data'}
              </span>
            </div>
          ) : (
            <>
              {filteredHistory.map((item) => {
                const isPending = item.status === 'processing';
                const statusColor =
                  item.status === 'completed'
                    ? 'text-[#18B660]'
                    : item.status === 'rejected'
                    ? 'text-[#F95959]'
                    : 'text-[#FA6160]';
                const statusText =
                  item.status === 'completed'
                    ? isBn
                      ? 'সম্পন্ন'
                      : 'Completed'
                    : item.status === 'rejected'
                    ? isBn
                      ? 'বাতিল'
                      : 'Rejected'
                    : isBn
                    ? 'পেন্ডিং'
                    : 'Pending';
                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-[10px] px-3.5 py-3 shadow-[0_1px_6px_rgba(30,38,55,0.04)]"
                  >
                    <div className="flex items-center justify-between pb-2.5 border-b border-[#F2F3F8]">
                      <span className="inline-flex items-center justify-center h-[26px] px-4 rounded-[5px] bg-[#FA6160] text-white text-[12.5px] font-medium">
                        {isBn ? 'উইথড্র' : 'Withdraw'}
                      </span>
                      <span className={`text-[13.5px] font-medium ${statusColor}`}>
                        {statusText}
                      </span>
                    </div>
                    <div className="pt-2.5 space-y-2 text-[13px]">
                      <div className="flex items-center justify-between">
                        <span className="text-[#8A92A6]">
                          {isBn ? 'পরিমাণ' : 'Balance'}
                        </span>
                        <span className="text-[#F5A84E] font-medium tabular-nums">
                          ৳{formatMoney(item.amount)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8A92A6]">
                          {isBn ? 'ধরন' : 'Type'}
                        </span>
                        <span className="text-[#6C7589]">
                          {item.channel === 'usdt' ? 'USDT' : 'E-Wallet'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[#8A92A6]">
                          {isBn ? 'সময়' : 'Time'}
                        </span>
                        <span className="text-[#6C7589] tabular-nums">
                          {item.createdAt}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#8A92A6] shrink-0">
                          {isBn ? 'অর্ডার নাম্বার' : 'Order number'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleCopy(item.orderNumber)}
                          className="flex items-center gap-1.5 text-[#6C7589] tabular-nums truncate cursor-pointer active:opacity-70"
                        >
                          <span className="truncate">{item.orderNumber}</span>
                          <Copy size={14} className="shrink-0 text-[#9BA3B4]" />
                        </button>
                      </div>
                      {!isPending && (
                        <div className="flex items-start justify-between gap-3 pt-0.5">
                          <span className="text-[#8A92A6] shrink-0">
                            {isBn ? 'মন্তব্য' : 'Remarks'}
                          </span>
                          <span
                            className={`text-right leading-snug ${
                              item.status === 'rejected'
                                ? 'text-[#E14A42] font-medium'
                                : 'text-[#18B660] font-medium'
                            }`}
                          >
                            {item.status === 'rejected'
                              ? (isBn ? item.rejectReasonBn : item.rejectReasonEn) ||
                                item.remarks ||
                                (isBn ? 'ওয়ালেট তথ্য যাচাই ব্যর্থ হয়েছে' : 'Wallet verification failed')
                              : item.remarks ||
                                (isBn ? 'সফলভাবে পরিশোধিত' : 'Paid successfully')}
                          </span>
                        </div>
                      )}
                      {isPending && (
                        <button
                          type="button"
                          onClick={() =>
                            onToast(
                              isBn
                                ? 'অর্ডার দ্রুত প্রসেস করার অনুরোধ পাঠানো হয়েছে'
                                : 'Urgent processing request sent'
                            )
                          }
                          className="mt-1.5 w-full h-[38px] rounded-[6px] bg-[#FA6160]/55 text-white text-[14px] font-medium cursor-pointer active:opacity-85"
                        >
                          {isBn ? 'অর্ডার দ্রুত করুন (Urge Order)' : 'Urge Order'}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              <div className="py-3 text-center text-[13px] text-[#4B5565] font-medium">
                {isBn ? 'আর কিছু নেই' : 'No more'}
              </div>
            </>
          )}
        </div>
      </div>
    );
  }

  // === MAIN WITHDRAW VIEW (eb71035c.jpg) ===
  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FF]">
      <div className="relative h-[48px] shrink-0 bg-white flex items-center justify-between px-3 border-b border-[#EFEFF6]">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-8 h-8 flex items-center justify-center text-[#1E2637] cursor-pointer z-10"
        >
          <ChevronLeft size={21} strokeWidth={2} />
        </button>
        <span className="absolute left-1/2 -translate-x-1/2 text-[17px] font-medium text-[#1E2637] whitespace-nowrap">
          {isBn ? 'উইথড্র' : 'Withdraw'}
        </span>
        <button
          type="button"
          onClick={() => setSubView('history')}
          className="text-[12px] text-[#333B4A] font-normal cursor-pointer whitespace-nowrap active:opacity-70 z-10"
        >
          {isBn ? 'উইথড্র হিস্ট্রি' : 'Withdrawal history'}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-3 space-y-3 pb-8">
        {/* Real Screenshot-Cropped Coral Balance Card (ce5b0f41.jpg) */}
        <div className="relative w-full aspect-[992/366] rounded-[10px] overflow-hidden text-white shadow-[0_4px_14px_rgba(249,89,89,0.18)]">
          <img
            src={REAL_CARD_BG}
            alt=""
            draggable={false}
            className="block w-full h-full object-fill pointer-events-none select-none"
          />
          <div className="absolute left-[4.2%] top-[33%] z-10 flex items-center gap-2.5">
            <span className="text-[clamp(22px,6vw,26px)] font-bold leading-none tabular-nums">
              ৳{formatMoney(balance)}
            </span>
            <button
              type="button"
              aria-label="Refresh balance"
              onClick={handleRefresh}
              className="text-white/95 cursor-pointer active:opacity-70"
            >
              <RefreshCw
                size={18}
                strokeWidth={2}
                className={refreshing ? 'animate-spin' : ''}
              />
            </button>
          </div>
        </div>

        {/* Real Screenshot-Cropped Channel Tiles: E-Wallet | USDT (ce5b0f41.jpg) */}
        <div className="flex gap-2.5">
          <button
            type="button"
            onClick={() => setTab('ewallet')}
            className={`w-[109px] aspect-[309/230] rounded-[10px] overflow-hidden cursor-pointer transition-all ${
              tab === 'ewallet'
                ? 'shadow-[0_3px_10px_rgba(249,89,89,0.22)]'
                : 'bg-white text-[#7A8499] shadow-[0_1px_4px_rgba(30,38,55,0.03)] flex flex-col items-center justify-center gap-1'
            }`}
          >
            {tab === 'ewallet' ? (
              <img
                src={REAL_EWALLET_TILE}
                alt="E-Wallet"
                draggable={false}
                className="block w-full h-full object-fill pointer-events-none select-none"
              />
            ) : (
              <>
                <img
                  src={EWALLET_ICON}
                  alt=""
                  draggable={false}
                  className="w-[34px] h-[34px] object-contain pointer-events-none select-none"
                />
                <span className="text-[13px] font-medium">E-Wallet</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('usdt')}
            className={`w-[109px] aspect-[309/230] rounded-[10px] overflow-hidden cursor-pointer transition-all ${
              tab === 'usdt'
                ? 'text-white shadow-[0_3px_10px_rgba(249,89,89,0.22)] flex flex-col items-center justify-center gap-1'
                : 'bg-white shadow-[0_1px_4px_rgba(30,38,55,0.03)]'
            }`}
            style={
              tab === 'usdt'
                ? { background: 'linear-gradient(180deg, #F95959 0%, #FF8B7B 100%)' }
                : undefined
            }
          >
            {tab === 'usdt' ? (
              <>
                <img
                  src={REAL_USDT_ICON}
                  alt=""
                  draggable={false}
                  className="w-[38px] h-[35px] rounded-full object-contain pointer-events-none select-none"
                />
                <span className="text-[13px] font-medium">USDT</span>
              </>
            ) : (
              <img
                src={REAL_USDT_TILE}
                alt="USDT"
                draggable={false}
                className="block w-full h-full object-fill pointer-events-none select-none"
              />
            )}
          </button>
        </div>

        {/* Selected Payment Method Card (real cropped dashed Add icon from ce5b0f41.jpg) */}
        {activeMethod ? (
          <button
            type="button"
            onClick={() => setSubView('methods')}
            className="w-full bg-white rounded-[10px] px-3.5 py-3 flex items-center justify-between shadow-[0_1px_4px_rgba(30,38,55,0.03)] cursor-pointer active:bg-[#FAFAFF]"
          >
            <div className="flex flex-col items-start gap-1">
              <div className="flex items-center gap-2">
                <img
                  src={activeMethod.channel === 'usdt' ? REAL_USDT_ICON : REAL_EWALLET_ICON}
                  alt=""
                  draggable={false}
                  className="w-[20px] h-[20px] object-contain rounded-[4px]"
                />
                <span className="text-[13.5px] font-medium text-[#1E2637]">
                  {activeMethod.type}
                </span>
              </div>
              <span className="text-[12px] text-[#7A8499] tabular-nums">
                {maskAccountNumber(activeMethod.account)}
              </span>
            </div>
            <ChevronRight size={17} className="text-[#8A92A6]" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setNewType('');
              setFullName(tab === 'ewallet' ? lockedEWalletName : '');
              setAccountInput('');
              setSubView('addMethod');
            }}
            className="w-full bg-white rounded-[10px] py-4 flex flex-col items-center justify-center gap-1.5 shadow-[0_1px_4px_rgba(30,38,55,0.03)] cursor-pointer active:bg-[#FAFAFF]"
          >
            <img
              src={REAL_ADD_DASHED}
              alt=""
              draggable={false}
              className="w-[46px] h-[43px] object-contain pointer-events-none select-none"
            />
            <span className="text-[13.5px] text-[#9BA3B4] font-normal">
              {isBn ? 'যুক্ত করুন' : 'Add'}
            </span>
          </button>
        )}

        {/* Withdrawal Amount Card */}
        <div className="bg-white rounded-[10px] p-3.5 shadow-[0_1px_6px_rgba(30,38,55,0.04)] space-y-3">
          {activeMethod && (
            <>
              <div className="flex items-center gap-2 text-[14.5px] font-semibold text-[#1E2637]">
                <span className="w-[18px] h-[18px] rounded-[4px] bg-[#F95959] text-white text-[11px] font-bold flex items-center justify-center">
                  ৳
                </span>
                <span>{isBn ? 'উইথড্র পরিমাণ' : 'Withdrawal Amount'}</span>
              </div>

              {/* Quick preset 4x2 grid */}
              <div className="grid grid-cols-4 gap-2">
                {QUICK_AMOUNTS.map((preset) => {
                  const active = numericAmount === preset.value;
                  return (
                    <button
                      key={preset.value}
                      type="button"
                      onClick={() => setAmountRaw(String(preset.value))}
                      className={`h-[32px] rounded-[6px] border text-[13px] font-medium cursor-pointer transition-colors tabular-nums ${
                        active
                          ? 'border-[#F95959] bg-[#FFF2F2] text-[#F95959]'
                          : 'border-[#EFEFF6] bg-white text-[#F95959]'
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
            </>
          )}

          {/* Amount Input Pill */}
          <div className="h-[42px] rounded-full bg-[#F7F8FC] px-4 flex items-center gap-3">
            <span className="text-[16px] font-bold text-[#F95959]">৳</span>
            <input
              type="text"
              inputMode="decimal"
              value={amountRaw}
              onChange={(e) =>
                setAmountRaw(e.target.value.replace(/[^\d.]/g, '').slice(0, 10))
              }
              placeholder="0"
              className="w-full bg-transparent text-[15px] font-semibold text-[#1E2637] placeholder:text-[#F95959]/80 outline-none tabular-nums"
            />
          </div>

          <div className="space-y-1.5 text-[12px]">
            <div className="flex items-center justify-between">
              <span
                className={
                  balance <= 0 || turnoverRequired > 0
                    ? 'text-[#F95959]'
                    : 'text-[#8A92A6]'
                }
              >
                {isBn ? 'উইথড্রযোগ্য ব্যালেন্স' : 'Withdrawable balance'}{' '}
                <span className="font-medium tabular-nums">
                  ৳{formatMoney(turnoverRequired > 0 ? 0 : balance)}
                </span>
              </span>
              <button
                type="button"
                onClick={() =>
                  setAmountRaw(
                    turnoverRequired <= 0 && balance > 0 ? balance.toFixed(2) : '0'
                  )
                }
                className="px-4 py-[2px] rounded-[4px] border border-[#F95959] text-[#F95959] text-[11px] font-medium cursor-pointer"
              >
                {isBn ? 'সব' : 'All'}
              </button>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#8A92A6]">
                {isBn ? 'প্রাপ্ত পরিমাণ' : 'Withdrawal amount received'}
              </span>
              <span className="text-[#F95959] font-medium tabular-nums">
                ৳{formatMoney(numericAmount)}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={handleWithdrawClick}
            className={`w-full h-[42px] rounded-full text-[14.5px] font-semibold cursor-pointer transition-colors ${
              canWithdraw
                ? 'bg-gradient-to-r from-[#F95959] to-[#FF8A7A] text-white shadow-[0_3px_10px_rgba(249,89,89,0.25)]'
                : 'bg-[#CCD0DA] text-[#6E778B]'
            }`}
          >
            {isBn ? 'উইথড্র করুন' : 'Withdraw'}
          </button>

          {/* Rules box matching eb71035c.jpg & ce5b0f41.jpg */}
          <div className="rounded-[8px] border border-[#EFEFF6] p-3 space-y-2 text-[11.5px] leading-[1.45] text-[#6C7589]">
            <div className="flex items-start gap-2">
              <span className="mt-[4px] w-[5px] h-[5px] rotate-45 bg-[#F95959] shrink-0" />
              <span>
                {isBn
                  ? 'উইথড্র করার জন্য বাজির প্রয়োজন '
                  : 'Need to bet '}
                <span className="text-[#F95959] font-medium tabular-nums">
                  ৳{formatMoney(Math.max(0, turnoverRequired))}
                </span>
                {isBn ? '' : ' to be able to withdraw'}
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="mt-[4px] w-[5px] h-[5px] rotate-45 bg-[#F95959] shrink-0" />
              <span>
                {isBn ? 'উইথড্র সময় ' : 'Withdraw time '}
                <span className="text-[#F95959] font-medium">00:00-23:55</span>
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="mt-[4px] w-[5px] h-[5px] rotate-45 bg-[#F95959] shrink-0" />
              <span>
                {isBn ? 'আজকে বাকি উইথড্র সংখ্যা ' : 'Inday Remaining Withdrawal Times '}
                <span className="text-[#F95959] font-medium">{remainingTimes}</span>
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="mt-[4px] w-[5px] h-[5px] rotate-45 bg-[#F95959] shrink-0" />
              <span>
                {isBn ? 'উইথড্র সীমা ' : 'Withdrawal amount range '}
                <span className="text-[#F95959] font-medium">৳100.00-৳25,000.00</span>
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="mt-[4px] w-[5px] h-[5px] rotate-45 bg-[#F95959] shrink-0" />
              <span>
                {isBn
                  ? 'উইথড্র করার আগে আপনার নিবন্ধিত পেমেন্ট তথ্য পুনরায় যাচাই করুন। ভুল তথ্য দিলে কোম্পানি দায়ী থাকবে না।'
                  : 'Please check your registered bank information again before making a withdrawal. If your registered bank information is incorrect, our company will not be responsible for any losses you may incur.'}
              </span>
            </div>
            <div className="flex items-start gap-2">
              <span className="mt-[4px] w-[5px] h-[5px] rotate-45 bg-[#F95959] shrink-0" />
              <span>
                {isBn
                  ? 'তথ্য ভুল হলে কাস্টমার সার্ভিসে যোগাযোগ করুন।'
                  : 'If your registered bank information is incorrect, please contact customer service.'}
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Withdrawal History Preview */}
        <div className="pt-1 space-y-2.5">
          <div className="flex items-center gap-2 text-[15px] font-semibold text-[#1E2637]">
            <span className="w-[18px] h-[18px] rounded-[4px] bg-[#FDECEC] text-[#F95959] flex items-center justify-center text-[11px]">
              ≡
            </span>
            <span>{isBn ? 'উইথড্র হিস্ট্রি' : 'Withdrawal history'}</span>
          </div>

          {withdrawals.length === 0 ? (
            <div className="py-5 flex flex-col items-center justify-center">
              <img
                src={EMPTY_IMG}
                alt=""
                draggable={false}
                className="w-[140px] h-auto object-contain"
              />
              <span className="mt-1.5 text-[12.5px] text-[#9BA3B4]">
                {isBn ? 'কোনো তথ্য নেই' : 'No data'}
              </span>
            </div>
          ) : (
            <div className="space-y-2.5">
              {withdrawals.slice(0, 3).map((item) => {
                const isPending = item.status === 'processing';
                return (
                  <div
                    key={item.id}
                    className="bg-white rounded-[10px] px-3.5 py-3 shadow-[0_1px_4px_rgba(30,38,55,0.03)] text-[12.5px] space-y-2"
                  >
                    <div className="flex items-center justify-between pb-2 border-b border-[#F2F3F8]">
                      <span className="inline-flex h-[25px] px-4 items-center rounded-[5px] bg-[#FA6160] text-white font-medium text-[12px]">
                        {isBn ? 'উইথড্র' : 'Withdraw'}
                      </span>
                      <span
                        className={`text-[13px] font-medium ${
                          item.status === 'completed'
                            ? 'text-[#18B660]'
                            : item.status === 'rejected'
                            ? 'text-[#F95959]'
                            : 'text-[#FA6160]'
                        }`}
                      >
                        {item.status === 'completed'
                          ? isBn
                            ? 'সম্পন্ন'
                            : 'Completed'
                          : item.status === 'rejected'
                          ? isBn
                            ? 'বাতিল'
                            : 'Rejected'
                          : isBn
                          ? 'পেন্ডিং'
                          : 'Pending'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#8A92A6]">
                        {isBn ? 'পরিমাণ' : 'Balance'}
                      </span>
                      <span className="text-[#F5A84E] font-medium tabular-nums">
                        ৳{formatMoney(item.amount)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#8A92A6]">
                        {isBn ? 'ধরন' : 'Type'}
                      </span>
                      <span className="text-[#6C7589]">
                        {item.channel === 'usdt' ? 'USDT' : 'E-Wallet'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-[#8A92A6]">
                        {isBn ? 'সময়' : 'Time'}
                      </span>
                      <span className="text-[#6C7589] tabular-nums">
                        {item.createdAt}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#8A92A6] shrink-0">
                        {isBn ? 'অর্ডার নাম্বার' : 'Order number'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleCopy(item.orderNumber)}
                        className="flex items-center gap-1.5 text-[#6C7589] tabular-nums truncate cursor-pointer active:opacity-70"
                      >
                        <span className="truncate">{item.orderNumber}</span>
                        <Copy size={13} className="shrink-0 text-[#9BA3B4]" />
                      </button>
                    </div>
                    {!isPending && (
                      <div className="flex items-start justify-between gap-3 pt-0.5">
                        <span className="text-[#8A92A6] shrink-0">
                          {isBn ? 'মন্তব্য' : 'Remarks'}
                        </span>
                        <span
                          className={`text-right leading-snug ${
                            item.status === 'rejected'
                              ? 'text-[#E14A42] font-medium'
                              : 'text-[#18B660] font-medium'
                          }`}
                        >
                          {item.status === 'rejected'
                            ? (isBn ? item.rejectReasonBn : item.rejectReasonEn) ||
                              item.remarks ||
                              (isBn ? 'ওয়ালেট তথ্য যাচাই ব্যর্থ হয়েছে' : 'Wallet verification failed')
                            : item.remarks ||
                              (isBn ? 'সফলভাবে পরিশোধিত' : 'Paid successfully')}
                        </span>
                      </div>
                    )}
                    {isPending && (
                      <button
                        type="button"
                        onClick={() =>
                          onToast(
                            isBn
                              ? 'অর্ডার দ্রুত প্রসেস করার অনুরোধ পাঠানো হয়েছে'
                              : 'Urgent processing request sent'
                          )
                        }
                        className="mt-1 w-full h-[36px] rounded-[6px] bg-[#FA6160]/55 text-white text-[13.5px] font-medium cursor-pointer active:opacity-85"
                      >
                        {isBn ? 'অর্ডার দ্রুত করুন (Urge Order)' : 'Urge Order'}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <button
            type="button"
            onClick={() => setSubView('history')}
            className="w-full h-[38px] rounded-full border border-[#F95959] text-[#F95959] text-[13.5px] font-medium bg-white cursor-pointer active:bg-[#FFF5F5]"
          >
            {isBn ? 'সব হিস্ট্রি' : 'All history'}
          </button>
        </div>
      </div>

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
                  <img
                    src={activeMethod.channel === 'usdt' ? REAL_USDT_ICON : REAL_EWALLET_ICON}
                    alt=""
                    draggable={false}
                    className="w-[36px] h-[36px] rounded-[8px] object-contain shrink-0 bg-white p-0.5 shadow-[0_1px_4px_rgba(30,38,55,0.06)]"
                  />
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
