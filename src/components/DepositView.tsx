import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  Headset,
  ReceiptText,
  RotateCw,
  ThumbsUp,
  Wallet,
  X,
} from 'lucide-react';
import type { Lang } from './WinGoView';
import {
  PaymentGatewayView,
  type GatewayTemplateId,
} from './PaymentGatewayView';
import { loadGlobalUsedTrxIds } from '../lib/trxGuard';

export type PayMethodId = 'nagad' | 'bkash' | 'usdt';

export interface DepositRecord {
  id: string;
  orderNumber: string;
  method: PayMethodId;
  channel: string;
  amount: number;
  bonus?: number;
  status: 'pending' | 'complete' | 'failed' | 'review';
  createdAt: string;
  trxId?: string;
  userUid?: string;
}

interface DepositViewProps {
  lang: Lang;
  balance: number;
  withdrawableBalance?: number;
  deposits: DepositRecord[];
  todayDeposited?: number;
  dailyLimit?: number;
  initialAmount?: string;
  onCreateDeposit: (
    method: PayMethodId,
    channel: string,
    amount: number,
    bonus?: number
  ) => DepositRecord | null;
  onCompleteDeposit?: (depositId: string, trxId: string) => boolean | void;
  onBack: () => void;
  onSupport?: () => void;
  onOpenWithdraw?: () => void;
  onToast: (msg: string) => void;
}

const BASE = import.meta.env.BASE_URL;
const ICO_NAGAD = `${BASE}assets/neox/deposit/ico-nagad.png`;
const ICO_BKASH = `${BASE}assets/neox/deposit/ico-bkash.png`;
const ICO_TRC20 = `${BASE}assets/neox/deposit/ico-trc20.png`;
const EMPTY_RECORDS = `${BASE}assets/neox/neox-empty-records.png`;

const USDT_RATE = 124;
const ROTATING_TEMPLATES: GatewayTemplateId[] = [
  'tpservice',
  'ospaya',
  'payservice',
];

interface PresetOption {
  value: number;
  bonus: number;
}

interface MethodConfig {
  id: PayMethodId;
  label: string;
  channel: string;
  icon: string;
  min: number;
  max: number;
  isCrypto?: boolean;
  bonusPercentLabel: string;
  presets: PresetOption[];
}

const METHOD_CONFIGS: MethodConfig[] = [
  {
    id: 'nagad',
    label: 'Nagad',
    channel: 'Nagad',
    icon: ICO_NAGAD,
    min: 100,
    max: 50000,
    bonusPercentLabel: '+2%',
    presets: [
      { value: 100, bonus: 2 },
      { value: 500, bonus: 50 },
      { value: 1000, bonus: 100 },
      { value: 2000, bonus: 100 },
      { value: 5000, bonus: 500 },
      { value: 10000, bonus: 1000 },
      { value: 20000, bonus: 1000 },
      { value: 50000, bonus: 5000 },
    ],
  },
  {
    id: 'bkash',
    label: 'bKash',
    channel: 'bKash',
    icon: ICO_BKASH,
    min: 100,
    max: 50000,
    bonusPercentLabel: '+2%',
    presets: [
      { value: 100, bonus: 2 },
      { value: 500, bonus: 50 },
      { value: 1000, bonus: 100 },
      { value: 2000, bonus: 100 },
      { value: 5000, bonus: 500 },
      { value: 10000, bonus: 1000 },
      { value: 20000, bonus: 1000 },
      { value: 50000, bonus: 5000 },
    ],
  },
  {
    id: 'usdt',
    label: 'TRC20',
    channel: 'TRC20',
    icon: ICO_TRC20,
    min: 10,
    max: 1000000,
    isCrypto: true,
    bonusPercentLabel: '+2%',
    presets: [
      { value: 10, bonus: 100 },
      { value: 50, bonus: 500 },
      { value: 100, bonus: 1000 },
      { value: 200, bonus: 1000 },
      { value: 500, bonus: 5000 },
      { value: 1000, bonus: 5000 },
      { value: 2000, bonus: 5000 },
      { value: 3000, bonus: 5000 },
      { value: 5000, bonus: 5000 },
      { value: 10000, bonus: 5000 },
      { value: 50000, bonus: 5000 },
      { value: 100000, bonus: 5000 },
    ],
  },
];

function computeBonus(cfg: MethodConfig, amount: number): number {
  const exact = cfg.presets.find((p) => p.value === amount);
  if (exact) return exact.bonus;
  if (cfg.isCrypto) return Math.min(5000, Math.round(amount * 10));
  return Math.max(0, Math.round(amount * 0.02));
}

function fmtComma(n: number): string {
  return Math.round(n).toLocaleString('en-US');
}

function getDateRangeStrings(days: 1 | 7 | 30): { from: string; to: string; cutoffMs: number } {
  const now = new Date();
  const from = new Date(now.getTime() - days * 86400000);
  const fmt = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  return { from: fmt(from), to: fmt(now), cutoffMs: from.getTime() };
}

function shortOrderId(id: string): string {
  if (id.length <= 14) return id;
  return `${id.slice(0, 6)}...${id.slice(-6)}`;
}

export const DepositView: React.FC<DepositViewProps> = ({
  lang,
  balance,
  withdrawableBalance,
  deposits,
  todayDeposited = 0,
  dailyLimit = 100000,
  initialAmount,
  onCreateDeposit,
  onCompleteDeposit,
  onBack,
  onSupport,
  onOpenWithdraw,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const rotateIdxRef = useRef<number>(
    (() => {
      try {
        return Number(localStorage.getItem('neox_pay_tpl_idx') || '0') || 0;
      } catch {
        return 0;
      }
    })()
  );

  const [method, setMethod] = useState<PayMethodId>('nagad');
  const [amountInput, setAmountInput] = useState(initialAmount || '100');

  useEffect(() => {
    if (initialAmount && Number(initialAmount) > 0) {
      setAmountInput(initialAmount);
    }
  }, [initialAmount]);
  const [refreshing, setRefreshing] = useState(false);
  const [showHistoryPage, setShowHistoryPage] = useState(false);
  const [histRange, setHistRange] = useState<1 | 7 | 30>(1);
  const [activeGateway, setActiveGateway] = useState<{
    deposit: DepositRecord;
    template: GatewayTemplateId;
  } | null>(null);
  const [selectedRecord, setSelectedRecord] = useState<DepositRecord | null>(null);

  const activeCfg = useMemo(
    () => METHOD_CONFIGS.find((m) => m.id === method) ?? METHOD_CONFIGS[0],
    [method]
  );

  const dateRange = useMemo(() => getDateRangeStrings(histRange), [histRange]);

  const filteredDeposits = useMemo(() => {
    return deposits.filter((rec) => {
      const ts = Date.parse(rec.createdAt.replace(' ', 'T'));
      if (!Number.isFinite(ts)) return true;
      return ts >= dateRange.cutoffMs - 86400000;
    });
  }, [deposits, dateRange.cutoffMs]);

  const totalRangeAmount = useMemo(
    () => filteredDeposits.reduce((sum, r) => sum + (Number(r.amount) || 0), 0),
    [filteredDeposits]
  );

  const usedTrxIds = useMemo(
    () => loadGlobalUsedTrxIds(deposits),
    [deposits]
  );

  const parsedAmount = Number(amountInput);
  const hasInput = amountInput.trim().length > 0 && Number.isFinite(parsedAmount);
  const isBelowMin = hasInput && parsedAmount > 0 && parsedAmount < activeCfg.min;
  const isAboveMax = hasInput && parsedAmount > activeCfg.max;
  const isValidAmount =
    hasInput && parsedAmount >= activeCfg.min && parsedAmount <= activeCfg.max;

  const creditBdt = activeCfg.isCrypto ? parsedAmount * USDT_RATE : parsedAmount;
  const bonusBdt = isValidAmount ? computeBonus(activeCfg, parsedAmount) : 0;
  const remainingToday = Math.max(0, dailyLimit - todayDeposited);

  const effectiveWithdrawable =
    typeof withdrawableBalance === 'number' ? withdrawableBalance : balance;

  const nextGatewayTemplate = (): GatewayTemplateId => {
    const idx = rotateIdxRef.current % ROTATING_TEMPLATES.length;
    rotateIdxRef.current = (idx + 1) % ROTATING_TEMPLATES.length;
    try {
      localStorage.setItem('neox_pay_tpl_idx', String(rotateIdxRef.current));
    } catch {
      // ignore storage error
    }
    return ROTATING_TEMPLATES[idx];
  };

  const handleRefresh = () => {
    setRefreshing(true);
    onToast(
      isBn
        ? `ব্যালেন্স আপডেট হয়েছে: ৳${balance.toFixed(2)}`
        : `Balance refreshed: ৳${balance.toFixed(2)}`
    );
    window.setTimeout(() => setRefreshing(false), 600);
  };

  const handleSubmit = () => {
    if (!isValidAmount) {
      onToast(
        activeCfg.isCrypto
          ? isBn
            ? `সর্বনিম্ন ${activeCfg.min} থেকে সর্বোচ্চ ${activeCfg.max} লিখুন`
            : `Enter an amount between ${activeCfg.min} and ${activeCfg.max}`
          : isBn
          ? `৳${fmtComma(activeCfg.min)}-এর কম বা ৳${fmtComma(activeCfg.max)}-এর বেশি হতে পারে না`
          : `Amount must be between ৳${fmtComma(activeCfg.min)} and ৳${fmtComma(activeCfg.max)}`
      );
      return;
    }
    if (remainingToday <= 0) {
      onToast(
        isBn
          ? `আজকের সর্বোচ্চ ডিপোজিট লিমিট (৳${fmtComma(dailyLimit)}) শেষ হয়ে গেছে।`
          : `Daily deposit limit (৳${fmtComma(dailyLimit)}) reached.`
      );
      return;
    }
    if (creditBdt > remainingToday) {
      onToast(
        isBn
          ? `একদিনে সর্বোচ্চ ৳${fmtComma(dailyLimit)} ডিপোজিট করতে পারবেন। আজকে বাকি আছে: ৳${fmtComma(remainingToday)}`
          : `Daily deposit limit is ৳${fmtComma(dailyLimit)}. Remaining today: ৳${fmtComma(remainingToday)}`
      );
      return;
    }

    const created = onCreateDeposit(method, activeCfg.channel, creditBdt, bonusBdt);
    if (created) {
      const tpl = nextGatewayTemplate();
      setActiveGateway({ deposit: created, template: tpl });
    }
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-[#131313] text-white select-none">
      {/* EXACT NEOXCLUB DARK HEADER (#1F1F1F) */}
      <header className="relative shrink-0 h-[50px] bg-[#1F1F1F] px-3 flex items-center justify-between z-20">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-9 h-9 -ml-1 flex items-center justify-center rounded-full text-white active:bg-white/10 cursor-pointer z-10"
        >
          <ChevronLeft size={24} strokeWidth={2.2} />
        </button>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-[17.5px] font-semibold text-white whitespace-nowrap">
          {isBn ? 'ডিপোজিট' : 'Deposit'}
        </h1>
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
            aria-label="Deposit history"
            onClick={() => setShowHistoryPage(true)}
            className="w-7 h-7 flex items-center justify-center text-[#8C64D4] active:opacity-70 cursor-pointer"
          >
            <ReceiptText size={20} strokeWidth={2} />
          </button>
        </div>
      </header>

      {/* Scrollable Deposit Body */}
      <div className="flex-1 overflow-y-auto px-3 pt-3 pb-24 space-y-3.5">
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
                <RotateCw
                  size={15}
                  strokeWidth={2.2}
                  className={refreshing ? 'animate-spin' : ''}
                />
              </button>
            </div>
            <div className="relative z-10 mt-2 text-center text-[18px] font-bold text-[#EAC017] tabular-nums leading-none">
              ৳{Math.round(balance).toLocaleString('en-US')}
            </div>
          </div>

          <button
            type="button"
            onClick={() => onOpenWithdraw?.()}
            className="relative rounded-[10px] px-3 py-3 overflow-hidden text-left cursor-pointer active:opacity-90"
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
            <ChevronRight
              size={18}
              strokeWidth={2.2}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/90"
            />
            <div className="relative z-10 text-center text-[13px] font-medium text-white pr-2">
              {isBn ? 'উত্তোলনযোগ্য' : 'Withdrawable'}
            </div>
            <div className="relative z-10 mt-2 text-center text-[18px] font-bold text-[#EAC017] tabular-nums leading-none pr-2">
              ৳{Math.round(effectiveWithdrawable).toLocaleString('en-US')}
            </div>
          </button>
        </div>

        {/* Amount Range Label */}
        <div className="text-[13px] text-[#E5E5EC] font-normal tracking-tight">
          {activeCfg.isCrypto
            ? isBn
              ? `জমার পরিমাণ: সর্বনিম্ন: ${activeCfg.min} সর্বোচ্চ: ${activeCfg.max}`
              : `Deposit Amount: Min: ${activeCfg.min} Max: ${activeCfg.max}`
            : isBn
            ? `জমার পরিমাণ: সর্বনিম্ন: ৳${activeCfg.min} সর্বোচ্চ: ৳${fmtComma(activeCfg.max)}`
            : `Deposit Amount: Min: ৳${activeCfg.min} Max: ৳${fmtComma(activeCfg.max)}`}
        </div>

        {/* Dark Bordered Amount Input with Gold Number */}
        <div className="h-[46px] rounded-[6px] bg-[#18181A] border border-[#3A3A40] px-3.5 flex items-center gap-3">
          {!activeCfg.isCrypto && (
            <>
              <span className="text-[18px] font-medium text-[#E5E5EC] leading-none">
                ৳
              </span>
              <span className="w-px h-[18px] bg-[#4A4A52]" />
            </>
          )}
          <input
            type="number"
            inputMode="numeric"
            min={activeCfg.min}
            max={activeCfg.max}
            value={amountInput}
            onChange={(e) => setAmountInput(e.target.value)}
            placeholder={String(activeCfg.min)}
            className="flex-1 bg-transparent text-[16px] font-semibold text-[#EAC017] placeholder:text-[#5E5E66] outline-none tabular-nums"
          />
          {amountInput && (
            <button
              type="button"
              aria-label="Clear amount"
              onClick={() => setAmountInput('')}
              className="w-[22px] h-[22px] rounded-full border border-[#8E8E98] text-[#8E8E98] flex items-center justify-center cursor-pointer active:opacity-70"
            >
              <X size={13} strokeWidth={2.2} />
            </button>
          )}
        </div>

        {/* Dynamic Validation / Bonus Line */}
        <div className="min-h-[20px] -mt-1 text-[13px] font-medium">
          {isBelowMin ? (
            <span className="text-[#F04A4B]">
              {activeCfg.isCrypto ? (
                <>
                  <span className="text-[#EAC017]">{activeCfg.min}</span>
                  {isBn ? '-এর কম হতে পারে না' : ' minimum required'}
                </>
              ) : (
                <>
                  <span className="text-[#EAC017]">৳{activeCfg.min}</span>
                  {isBn ? '-এর কম হতে পারে না' : ' minimum required'}
                </>
              )}
            </span>
          ) : isAboveMax ? (
            <span className="text-[#F04A4B]">
              {isBn
                ? `সর্বোচ্চ ${activeCfg.isCrypto ? activeCfg.max : `৳${fmtComma(activeCfg.max)}`} হতে পারে`
                : `Maximum allowed is ${activeCfg.isCrypto ? activeCfg.max : `৳${fmtComma(activeCfg.max)}`}`}
            </span>
          ) : isValidAmount ? (
            <span className="text-[#F7F7F7]">
              {isBn ? 'পান ' : 'Get '}
              <span className="text-[#DDBB34] tabular-nums">
                ৳{fmtComma(creditBdt)}
              </span>
              {isBn ? ' + বোনাস ' : ' + Bonus '}
              <span className="text-[#DDBB34] tabular-nums">
                ৳{fmtComma(bonusBdt)}
              </span>
            </span>
          ) : null}
        </div>

        {/* 4-Column Preset Amount Grid */}
        <div className="grid grid-cols-4 gap-2 pt-0.5">
          {activeCfg.presets.map((p) => {
            const active = hasInput && parsedAmount === p.value;
            return (
              <button
                key={p.value}
                type="button"
                onClick={() => setAmountInput(String(p.value))}
                className={`relative h-[42px] rounded-[7px] flex items-center justify-center text-[13.5px] font-semibold tabular-nums cursor-pointer overflow-hidden transition-colors ${
                  active
                    ? 'bg-[#8C64D4] text-white'
                    : 'bg-[#1F1F1F] text-[#7E7E86] active:bg-[#2A2A2E]'
                }`}
              >
                <span
                  className={`absolute right-0 top-0 px-1.5 py-[1px] rounded-bl-[6px] text-[10px] font-semibold leading-tight tabular-nums ${
                    active
                      ? 'bg-[#E7BF24] text-white'
                      : 'bg-[#8C64D4] text-white'
                  }`}
                >
                  +{p.bonus}
                </span>
                <span className="pt-1.5">
                  {activeCfg.isCrypto ? p.value : `৳${fmtComma(p.value)}`}
                </span>
              </button>
            );
          })}
        </div>

        {/* Payment Method Section */}
        <div className="pt-1.5 space-y-2.5">
          <div className="text-[13.5px] font-medium text-white">
            {isBn ? 'পেমেন্টের পদ্ধতি ' : 'Payment Method '}
            <span className="text-[#F04A4B]">*</span>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            {METHOD_CONFIGS.map((m) => {
              const active = method === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setMethod(m.id);
                    const nextVal = Number(amountInput);
                    if (!Number.isFinite(nextVal) || nextVal < m.min || nextVal > m.max) {
                      setAmountInput(String(m.presets[0].value));
                    } else if (m.isCrypto !== activeCfg.isCrypto) {
                      setAmountInput(String(m.presets[0].value));
                    }
                  }}
                  className={`relative h-[54px] rounded-[8px] flex items-center justify-between px-2 cursor-pointer transition-all ${
                    active
                      ? 'border-[1.5px] border-[#EAB308] shadow-[0_4px_14px_rgba(172,75,221,0.35)]'
                      : 'bg-[#1F1F1F] border border-transparent active:bg-[#28282D]'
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

                  <span
                    className={`absolute right-0 top-0 px-1.5 py-[1px] rounded-tr-[6px] rounded-bl-[6px] text-[10px] font-bold leading-tight ${
                      active
                        ? 'bg-[#E7AB39] text-white'
                        : 'bg-[#8C64D4] text-white'
                    }`}
                  >
                    {m.bonusPercentLabel}
                  </span>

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

                  <img
                    src={m.icon}
                    alt={m.label}
                    draggable={false}
                    className="w-[34px] h-[34px] object-contain shrink-0 pointer-events-none select-none"
                  />
                  <span
                    className={`text-[12.5px] font-semibold pr-1 truncate ${
                      active ? 'text-white' : 'text-[#8E8E93]'
                    }`}
                  >
                    {m.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Deposit Tips (exact clean 2-tip layout matching 4c875175.jpg) */}
        <div className="pt-2 space-y-2 text-[12.5px] leading-[1.55] text-[#D8D8DF]">
          <div className="text-[13px] font-semibold text-white">
            {isBn ? 'জমার টিপস:' : 'Deposit Tips:'}
          </div>
          <p>
            {isBn
              ? '1. প্রতিটি জমা ১–৫ মিনিটের মধ্যে ক্রেডিট হবে। শুধুমাত্র পেমেন্ট পেজে দেখানো অফিসিয়াল নাম্বারে সেন্ড মানি করুন।'
              : '1. Each deposit will be credited within 1–5 minutes. Please use Send Money only to the official number shown on the payment page.'}
          </p>
          <p>
            {isBn
              ? '2. আপনার জমা ৩০ মিনিটের মধ্যে না পৌঁছালে, অনুগ্রহ করে সঠিক TrxID সহ কাস্টমার সার্ভিসে যোগাযোগ করুন।'
              : '2. If your deposit does not arrive within 30 minutes, please contact customer service with your exact TrxID.'}
          </p>
        </div>

        {/* Pay Now Gradient Pill CTA */}
        <div className="pt-3">
          <button
            type="button"
            onClick={handleSubmit}
            className={`w-full h-[46px] rounded-full text-[15px] font-semibold transition-all cursor-pointer ${
              isValidAmount
                ? 'text-white shadow-[0_6px_18px_rgba(196,61,236,0.35)] active:opacity-90'
                : 'bg-[#343438] text-[#8A8A93]'
            }`}
            style={
              isValidAmount
                ? {
                    background:
                      'linear-gradient(180deg, #EA9EFA 0%, #D761F2 36%, #9E4CED 72%, #5F5FE8 100%)',
                  }
                : undefined
            }
          >
            {isBn ? 'এখনই পরিশোধ করুন' : 'Pay now'}
          </button>
        </div>
      </div>

      {/* EXACT DARK DEPOSIT HISTORY (জমার ইতিহাস) MATCHING 84bfe685.jpg */}
      {showHistoryPage && (
        <div className="absolute inset-0 z-40 flex flex-col bg-[#131313] text-white">
          <header className="relative shrink-0 h-[50px] bg-[#1F1F1F] px-3 flex items-center justify-between">
            <button
              type="button"
              aria-label="Back"
              onClick={() => setShowHistoryPage(false)}
              className="w-9 h-9 -ml-1 flex items-center justify-center rounded-full text-white active:bg-white/10 cursor-pointer z-10"
            >
              <ChevronLeft size={24} strokeWidth={2.2} />
            </button>
            <h1 className="absolute left-1/2 -translate-x-1/2 text-[17.5px] font-semibold text-white">
              {isBn ? 'জমার ইতিহাস' : 'Deposit history'}
            </h1>
            <span className="w-9" />
          </header>

          {/* 3 Date Tabs (১ দিন | ৭ দিন | ৩০ দিন) */}
          <div className="shrink-0 grid grid-cols-3 border-b border-[#2B2B2E] bg-[#131313]">
            {([1, 7, 30] as const).map((d) => {
              const active = histRange === d;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => setHistRange(d)}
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

          {/* Date Range + Total */}
          <div className="shrink-0 px-3.5 py-2.5 flex items-center justify-between text-[13px] tabular-nums">
            <span className="text-[#E5E5EC]">
              {dateRange.from} {isBn ? 'থেকে' : 'to'} {dateRange.to}
            </span>
            <span className="font-semibold">
              <span className="text-white">{isBn ? 'মোট:' : 'Total:'}</span>
              <span className="text-[#EAC017]">
                ৳{totalRangeAmount.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </span>
            </span>
          </div>

          <div className="flex-1 overflow-y-auto px-3 pb-8 space-y-3">
            {filteredDeposits.length === 0 ? (
              <div className="pt-16 flex flex-col items-center justify-center text-center">
                <div className="relative">
                  <img
                    src={EMPTY_RECORDS}
                    alt=""
                    draggable={false}
                    className="w-[100px] h-auto object-contain opacity-90 pointer-events-none select-none"
                  />
                  <img
                    src={EMPTY_RECORDS}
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
                <p className="-mt-8 text-[13px] text-[#9E9EA8]">
                  {isBn ? 'কোনো রেকর্ড নেই' : 'No records'}
                </p>
              </div>
            ) : (
              filteredDeposits.map((rec) => {
                const isPending = rec.status === 'pending';
                const isComplete = rec.status === 'complete';
                return (
                  <div
                    key={rec.id}
                    onClick={() => setSelectedRecord(rec)}
                    className="bg-[#1F1F1F] rounded-[12px] p-3.5 space-y-3 cursor-pointer active:bg-[#252529]"
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`mt-3 w-[34px] h-[34px] rounded-full flex items-center justify-center shrink-0 text-white ${
                          isComplete
                            ? 'bg-[#18B661]'
                            : isPending
                            ? 'bg-[#E57348]'
                            : 'bg-[#F04A4B]'
                        }`}
                      >
                        {isComplete ? (
                          <Check size={18} strokeWidth={2.8} />
                        ) : (
                          <Clock size={18} strokeWidth={2.4} />
                        )}
                      </div>

                      <div className="flex-1 min-w-0 space-y-1 text-[12.5px]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#8C64D4] font-medium tabular-nums truncate">
                            {rec.createdAt}
                          </span>
                          <span className="text-[#EAC017] font-semibold tabular-nums shrink-0">
                            {isBn ? 'ব্যালান্স: +' : 'Balance: +'} {fmtComma(rec.amount)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <button
                            type="button"
                            onClick={async (e) => {
                              e.stopPropagation();
                              try {
                                await navigator.clipboard.writeText(rec.orderNumber);
                              } catch {
                                // ignore clipboard error
                              }
                              onToast(isBn ? 'অর্ডার আইডি কপি হয়েছে' : 'Order ID copied');
                            }}
                            className="inline-flex items-center gap-1 text-[#C8C8D2] cursor-pointer active:opacity-70"
                          >
                            <span className="tabular-nums truncate">
                              {isBn ? 'অর্ডার আইডি: ' : 'Order ID: '}
                              {shortOrderId(rec.orderNumber)}
                            </span>
                            <Copy size={13} className="text-[#8C64D4] shrink-0" />
                          </button>
                          <span className="text-[#8C64D4] font-medium tabular-nums shrink-0">
                            {isBn ? 'বোনাস:' : 'Bonus:'} {rec.bonus ?? 0}
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[#E5E5EC]">
                            {isBn ? `পদ্ধতি ${rec.channel}` : `Method ${rec.channel}`}
                          </span>
                          <span
                            className={`font-medium ${
                              isComplete
                                ? 'text-[#18B661]'
                                : isPending
                                ? 'text-[#E5E5EC]'
                                : 'text-[#F04A4B]'
                            }`}
                          >
                            {isComplete
                              ? isBn
                                ? 'সম্পন্ন'
                                : 'Completed'
                              : isPending
                              ? isBn
                                ? 'পরিশোধ করতে হবে'
                                : 'To Be Paid'
                              : isBn
                              ? 'ব্যর্থ'
                              : 'Failed'}
                          </span>
                        </div>
                      </div>
                    </div>

                    {isPending && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const tpl = nextGatewayTemplate();
                          setActiveGateway({ deposit: rec, template: tpl });
                        }}
                        className="w-full h-[40px] rounded-full text-white text-[14px] font-semibold cursor-pointer active:opacity-90"
                        style={{
                          background:
                            'linear-gradient(180deg, #EA9EFA 0%, #D761F2 36%, #9E4CED 72%, #5F5FE8 100%)',
                        }}
                      >
                        {isBn ? 'রসিদ জমা দিন' : 'Submit Receipt'}
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Rotating Nagad / bKash / TRC20 Send Money Gateway */}
      {activeGateway && (
        <PaymentGatewayView
          deposit={activeGateway.deposit}
          template={activeGateway.template}
          usedTrxIds={usedTrxIds}
          onSubmitTrxId={(depId, trx) => {
            const ok = onCompleteDeposit?.(depId, trx);
            if (ok === false) return;
            setActiveGateway(null);
            setAmountInput('');
            setShowHistoryPage(true);
          }}
          onClose={() => {
            setActiveGateway(null);
            setShowHistoryPage(true);
          }}
          onToast={onToast}
        />
      )}

      {/* Dark Order Detail Modal */}
      {selectedRecord && (
        <div
          onClick={() => setSelectedRecord(null)}
          className="absolute inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[330px] rounded-[14px] bg-[#1F1F1F] border border-[#2E2E35] overflow-hidden shadow-2xl"
          >
            <div
              className="px-4 py-3 flex items-center justify-between text-white"
              style={{
                background:
                  'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
              }}
            >
              <span className="text-[15px] font-semibold">
                {isBn ? 'ডিপোজিট বিস্তারিত' : 'Deposit details'}
              </span>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setSelectedRecord(null)}
                className="w-7 h-7 rounded-full flex items-center justify-center active:bg-white/20 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="px-4 py-4 space-y-3 text-[13px]">
              <div className="flex flex-col items-center pb-3 border-b border-[#2E2E35]">
                <span
                  className={`px-3 py-1 rounded-full text-[12px] font-semibold ${
                    selectedRecord.status === 'complete'
                      ? 'bg-[#18B661]/20 text-[#18B661]'
                      : selectedRecord.status === 'pending'
                      ? 'bg-[#E57348]/20 text-[#E57348]'
                      : 'bg-[#F04A4B]/20 text-[#F04A4B]'
                  }`}
                >
                  {selectedRecord.status === 'complete'
                    ? isBn
                      ? 'সম্পন্ন'
                      : 'Complete'
                    : selectedRecord.status === 'pending'
                    ? isBn
                      ? 'পরিশোধ করতে হবে'
                      : 'To Be Paid'
                    : isBn
                    ? 'ব্যর্থ'
                    : 'Failed'}
                </span>
                <span className="mt-2 text-[26px] font-bold text-[#EAC017] tabular-nums">
                  ৳{selectedRecord.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9E9EA8]">{isBn ? 'পদ্ধতি' : 'Method'}</span>
                <span className="text-white font-medium">{selectedRecord.channel}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#9E9EA8]">{isBn ? 'সময়' : 'Time'}</span>
                <span className="text-[#B8B8C4] tabular-nums">{selectedRecord.createdAt}</span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-[#9E9EA8] shrink-0">{isBn ? 'অর্ডার আইডি' : 'Order ID'}</span>
                <span className="text-white tabular-nums truncate">{selectedRecord.orderNumber}</span>
              </div>
              {selectedRecord.trxId && (
                <div className="flex justify-between">
                  <span className="text-[#9E9EA8]">TrxID</span>
                  <span className="text-[#18B661] font-medium tabular-nums">
                    {selectedRecord.trxId}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setSelectedRecord(null)}
                className="mt-2 w-full h-[40px] rounded-full bg-[#2C2C32] text-[#E5E5EC] font-semibold text-[14px] cursor-pointer"
              >
                {isBn ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
