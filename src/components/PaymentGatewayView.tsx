import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  Clock,
  Copy,
  ShieldCheck,
  TriangleAlert,
  X,
  ZoomIn,
} from 'lucide-react';
import type { DepositRecord, PayMethodId } from './DepositView';

export type GatewayTemplateId = 'tpservice' | 'ospaya' | 'payservice';

interface PaymentGatewayViewProps {
  deposit: DepositRecord;
  template: GatewayTemplateId;
  usedTrxIds?: string[];
  onSubmitTrxId: (depositId: string, trxId: string) => void;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const BASE = import.meta.env.BASE_URL;
const ICO_NAGAD = `${BASE}assets/neox/deposit/ico-nagad.png`;
const ICO_BKASH = `${BASE}assets/neox/deposit/ico-bkash.png`;
const ICO_TRC20 = `${BASE}assets/neox/deposit/ico-trc20.png`;

// User's official Send Money numbers (Send Money ONLY — no Cash Out)
const SEND_NUMBERS: Record<'nagad' | 'bkash', Record<GatewayTemplateId, string>> = {
  nagad: {
    tpservice: '01937357328',
    ospaya: '01937357328',
    payservice: '01937357328',
  },
  bkash: {
    tpservice: '01850116352',
    ospaya: '01850116352',
    payservice: '01850116352',
  },
};

const TRC20_ADDRESS = 'TXs9NeoXClubPay88Trc20WalletAddr9K2';

function fmtCountdown(sec: number): string {
  const s = Math.max(0, sec);
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

async function copyText(val: string, msg: string, onToast: (m: string) => void) {
  try {
    await navigator.clipboard.writeText(val);
  } catch {
    // ignore clipboard fallback
  }
  onToast(msg);
}

/** Clean Send Money app icons guide (ZERO baked phone numbers, NO Cash Out) */
const SendMoneyMiniGrid: React.FC<{
  brand: 'nagad' | 'bkash';
  large?: boolean;
}> = ({ brand, large }) => {
  const accent = brand === 'nagad' ? '#EF5A29' : '#E2136E';
  const softBg = brand === 'nagad' ? '#FFF3ED' : '#FDF2F7';
  const items = [
    { label: 'সেন্ড মানি', active: true, glyph: '➤' },
    { label: 'মোবাইল রিচার্জ', active: false, glyph: '▣' },
    { label: 'পেমেন্ট', active: false, glyph: '▤' },
    { label: 'অ্যাড মানি', active: false, glyph: '+' },
    { label: 'পে বিল', active: false, glyph: '⚡' },
    { label: 'সেভিংস', active: false, glyph: '◇' },
    { label: 'ডোনেশন', active: false, glyph: '♡' },
    { label: 'অন্যান্য', active: false, glyph: '•••' },
  ];
  return (
    <div className="w-full space-y-2">
      {large && (
        <div
          className="rounded-[8px] px-3 py-1.5 text-center text-[11.5px] font-bold"
          style={{ backgroundColor: softBg, color: accent }}
        >
          {brand === 'nagad'
            ? 'Nagad অ্যাপ থেকে শুধুমাত্র সেন্ড মানি (Send Money) নির্বাচন করুন'
            : 'bKash অ্যাপ থেকে শুধুমাত্র সেন্ড মানি (Send Money) নির্বাচন করুন'}
        </div>
      )}
      <div className={`grid grid-cols-4 ${large ? 'gap-2.5' : 'gap-1.5'}`}>
        {items.map((it) => (
          <div
            key={it.label}
            className={`relative flex flex-col items-center justify-center rounded-[8px] ${
              large ? 'py-2.5 px-1' : 'py-1.5 px-0.5'
            } ${it.active ? 'ring-2' : 'opacity-65'}`}
            style={{
              backgroundColor: it.active ? softBg : '#FAFAFA',
              borderColor: it.active ? accent : 'transparent',
              boxShadow: it.active ? `0 0 0 1.5px ${accent}` : undefined,
            }}
          >
            {it.active && (
              <span
                className={`${
                  large ? 'w-4 h-4 -top-1.5 -right-1.5' : 'w-3 h-3 -top-1 -right-1'
                } absolute rounded-full text-white flex items-center justify-center`}
                style={{ backgroundColor: accent }}
              >
                <Check size={large ? 10 : 8} strokeWidth={3.5} />
              </span>
            )}
            <span
              className={`${
                large ? 'w-9 h-9 text-[16px]' : 'w-6 h-6 text-[11px]'
              } rounded-full flex items-center justify-center font-bold`}
              style={{
                backgroundColor: it.active ? '#FFFFFF' : '#F2F2F2',
                color: it.active ? accent : '#9CA3AF',
              }}
            >
              {it.glyph}
            </span>
            <span
              className={`${large ? 'text-[10.5px] mt-1' : 'text-[7px] mt-0.5'} font-semibold text-center leading-tight`}
              style={{ color: it.active ? accent : '#6B7280' }}
            >
              {it.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const PaymentGatewayView: React.FC<PaymentGatewayViewProps> = ({
  deposit,
  template,
  usedTrxIds = [],
  onSubmitTrxId,
  onClose,
  onToast,
}) => {
  const [gwLang, setGwLang] = useState<'bn' | 'en'>('bn');
  const [trxId, setTrxId] = useState('');
  const [trxError, setTrxError] = useState('');
  const [timeLeft, setTimeLeft] = useState(596); // 00:09:56
  const [zoomOpen, setZoomOpen] = useState(false);

  const isBn = gwLang === 'bn';
  const method: PayMethodId = deposit.method;
  const brand: 'nagad' | 'bkash' = method === 'bkash' ? 'bkash' : 'nagad';
  const isNagad = brand === 'nagad';
  const isCrypto = method === 'usdt';
  const payNumber = isCrypto ? TRC20_ADDRESS : SEND_NUMBERS[brand][template];
  const amountFormatted = deposit.amount.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  useEffect(() => {
    const id = window.setInterval(() => {
      setTimeLeft((t) => (t > 0 ? t - 1 : 0));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleSubmit = () => {
    const cleaned = trxId.trim().toUpperCase();
    const validPattern = isCrypto ? /^[A-Z0-9]{8,80}$/ : /^[A-Z0-9]{6,32}$/;
    if (!validPattern.test(cleaned)) {
      setTrxError(
        isCrypto
          ? isBn
            ? 'সঠিক TxID হ্যাশ (কমপক্ষে ৮টি ইংরেজি অক্ষর বা সংখ্যা) লিখুন'
            : 'Enter a valid TxID hash (min 8 alphanumeric characters)'
          : isBn
          ? 'সঠিক Transaction ID (কমপক্ষে ৬টি ইংরেজি অক্ষর বা সংখ্যা) লিখুন'
          : 'Enter a valid Transaction ID (min 6 alphanumeric characters)'
      );
      return;
    }
    const isDuplicate = usedTrxIds.some(
      (id) => id.trim().toUpperCase() === cleaned
    );
    if (isDuplicate) {
      const msg = isBn
        ? 'এই Transaction ID ইতিমধ্যে ব্যবহার করা হয়েছে! অনুগ্রহ করে নতুন সঠিক TrxID দিন।'
        : 'This Transaction ID has already been used! Please enter a new valid TrxID.';
      setTrxError(msg);
      onToast(msg);
      return;
    }
    setTrxError('');
    onSubmitTrxId(deposit.id, cleaned);
  };

  // Crypto TRC20 dark send page
  if (isCrypto) {
    return (
      <div className="absolute inset-0 z-50 flex flex-col bg-[#131313] text-white select-none">
        <header className="shrink-0 h-[50px] bg-[#1F1F1F] px-3 flex items-center justify-between">
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-full active:bg-white/10 cursor-pointer"
          >
            <ChevronLeft size={24} />
          </button>
          <span className="text-[17px] font-semibold">USDT (TRC20)</span>
          <span className="w-9" />
        </header>
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          <div className="rounded-[14px] bg-[#1F1F1F] border border-[#2E2E35] p-4 text-center space-y-1.5">
            <img src={ICO_TRC20} alt="TRC20" className="w-12 h-12 mx-auto" />
            <div className="text-[13px] text-[#9E9EA8]">
              {isBn ? 'মোট পরিমাণ (BDT সমমূল্য)' : 'Total amount (BDT equiv.)'}
            </div>
            <div className="text-[26px] font-bold text-[#EAC017] tabular-nums">
              BDT {amountFormatted}
            </div>
            <div className="text-[12px] text-[#18B661] font-medium inline-flex items-center gap-1">
              <Clock size={13} /> {fmtCountdown(timeLeft)}
            </div>
          </div>

          <div className="rounded-[12px] bg-[#1F1F1F] border border-[#2E2E35] p-4 space-y-2">
            <div className="text-[12.5px] text-[#9E9EA8]">
              {isBn ? 'TRC20 ওয়ালেট ঠিকানা' : 'TRC20 Wallet Address'}
            </div>
            <div className="flex items-center justify-between gap-2 bg-[#131313] border border-[#34343C] rounded-[8px] px-3 py-2.5">
              <span className="text-[12.5px] text-white font-mono break-all">
                {TRC20_ADDRESS}
              </span>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    TRC20_ADDRESS,
                    isBn ? 'ঠিকানা কপি হয়েছে' : 'Address copied',
                    onToast
                  )
                }
                className="shrink-0 px-2.5 py-1 rounded-[6px] bg-[#8C64D4] text-white text-[12px] font-semibold cursor-pointer"
              >
                {isBn ? 'কপি' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="rounded-[12px] bg-[#1F1F1F] border border-[#2E2E35] p-4 space-y-2.5">
            <label className="text-[13px] font-semibold text-white">
              {isBn ? 'ট্রানজ্যাকশন হ্যাশ / TxID' : 'Transaction Hash / TxID'}
            </label>
            <input
              type="text"
              value={trxId}
              onChange={(e) => {
                setTrxId(e.target.value);
                if (trxError) setTrxError('');
              }}
              placeholder="e.g. TX98F42A..."
              className="w-full h-[44px] rounded-[8px] bg-[#131313] border border-[#3A3A44] px-3 text-[14px] text-white outline-none focus:border-[#8C64D4]"
            />
            {trxError && <p className="text-[12px] text-[#F04A4B]">{trxError}</p>}
            <button
              type="button"
              onClick={handleSubmit}
              className="w-full h-[44px] rounded-full text-white font-semibold text-[15px] cursor-pointer active:opacity-90"
              style={{
                background:
                  'linear-gradient(180deg, #EA9EFA 0%, #D761F2 36%, #9E4CED 72%, #5F5FE8 100%)',
              }}
            >
              {isBn ? 'জমা দিন' : 'Submit'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  /* =====================================================================
   * TEMPLATE 1: bd.tpservice.vip (f572d0cc / c495176f / 4e9ae7b1 / f3c86d4e)
   * Vibrant Orange (Nagad) or Bright Pink (bKash) curved hero
   * ===================================================================== */
  if (template === 'tpservice') {
    const heroBg = isNagad
      ? 'linear-gradient(180deg, #F5721C 0%, #F15A1C 100%)'
      : 'linear-gradient(180deg, #E2136E 0%, #D61165 100%)';
    const accent = isNagad ? '#F15A1C' : '#E2136E';
    const softBg = isNagad ? '#FFF5EF' : '#FDF2F7';

    return (
      <div className="absolute inset-0 z-50 flex flex-col bg-[#F5F5F5] text-[#1E2637] select-none">
        <div className="flex-1 overflow-y-auto pb-8">
          {/* Curved Hero Header */}
          <div
            className="relative px-4 pt-3 pb-7 text-white rounded-b-[28px]"
            style={{ background: heroBg }}
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                aria-label="Back"
                onClick={onClose}
                className="w-8 h-8 rounded-full flex items-center justify-center active:bg-white/20 cursor-pointer"
              >
                <ChevronLeft size={22} />
              </button>
              <div className="flex items-center rounded-full border border-white/60 p-0.5 text-[12px] font-semibold">
                <button
                  type="button"
                  onClick={() => setGwLang('bn')}
                  className={`px-3 py-0.5 rounded-full cursor-pointer ${
                    isBn ? 'bg-white' : 'text-white'
                  }`}
                  style={isBn ? { color: accent } : undefined}
                >
                  বাং
                </button>
                <button
                  type="button"
                  onClick={() => setGwLang('en')}
                  className={`px-3 py-0.5 rounded-full cursor-pointer ${
                    !isBn ? 'bg-white' : 'text-white'
                  }`}
                  style={!isBn ? { color: accent } : undefined}
                >
                  EN
                </button>
              </div>
            </div>

            <div className="mt-3 text-center text-[13px] text-white/95">
              {isBn ? 'পেমেন্টের পরিমাণ' : 'Payment Amount'}
            </div>
            <div className="mt-1 flex items-center justify-center gap-2.5">
              <span className="text-[34px] font-bold tracking-tight tabular-nums leading-none">
                BDT {amountFormatted}
              </span>
              <button
                type="button"
                aria-label="Copy amount"
                onClick={() =>
                  copyText(
                    String(deposit.amount),
                    isBn ? 'পরিমাণ কপি হয়েছে' : 'Amount copied',
                    onToast
                  )
                }
                className="w-8 h-8 rounded-[8px] bg-white/20 flex items-center justify-center active:bg-white/30 cursor-pointer"
              >
                <Copy size={16} />
              </button>
            </div>
            <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[13.5px] font-medium tabular-nums">
              <Clock size={14} />
              <span>
                {isBn ? 'বাকি সময়' : 'Time remaining'} {fmtCountdown(timeLeft)}
              </span>
            </div>
          </div>

          <div className="px-3.5 -mt-4 space-y-3.5">
            {/* Recipient Card */}
            <div
              className="rounded-[14px] px-3.5 py-3.5 flex items-center justify-between gap-2 shadow-sm"
              style={{ backgroundColor: softBg }}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-[46px] h-[46px] flex flex-col items-center justify-center shrink-0">
                  <img
                    src={isNagad ? ICO_NAGAD : ICO_BKASH}
                    alt={brand}
                    className="w-9 h-9 object-contain"
                  />
                  <span
                    className="text-[9.5px] font-bold leading-none mt-0.5"
                    style={{ color: accent }}
                  >
                    {isNagad ? 'নগদ' : 'bKash'}
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="text-[12px] text-[#6B7280]">
                    {isBn
                      ? `প্রাপক · ${isNagad ? 'Nagad' : 'bKash'} পার্সোনাল`
                      : `Recipient · ${isNagad ? 'Nagad' : 'bKash'} Personal`}
                  </div>
                  <div className="text-[20px] font-bold text-[#111827] tracking-wide tabular-nums leading-tight">
                    {payNumber}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  copyText(
                    payNumber,
                    isBn ? 'নাম্বার কপি হয়েছে' : 'Number copied',
                    onToast
                  )
                }
                className="shrink-0 h-[34px] px-3.5 rounded-full bg-white border flex items-center gap-1 text-[13px] font-semibold cursor-pointer active:opacity-75"
                style={{ borderColor: accent, color: accent }}
              >
                <Copy size={14} />
                <span>{isBn ? 'কপি' : 'Copy'}</span>
              </button>
            </div>

            {/* Method Selector Strip (Send Money ALWAYS active!) */}
            <div className="space-y-2.5">
              <div className="text-[13.5px] font-semibold text-[#1F2937]">
                {isBn
                  ? `${isNagad ? 'Nagad' : 'bKash'}-এ পেমেন্ট মেথড নির্বাচন করুন`
                  : `Select payment method in ${isNagad ? 'Nagad' : 'bKash'}`}
              </div>
              <div className="flex items-center gap-3 rounded-[14px] border-[2px] px-3.5 py-3" style={{ borderColor: accent, backgroundColor: softBg }}>
                <div
                  className="relative w-[54px] h-[54px] rounded-[14px] bg-white flex items-center justify-center shrink-0"
                  style={{ border: `1.5px solid ${accent}` }}
                >
                  <span className="text-[24px] font-bold" style={{ color: accent }}>
                    ➤
                  </span>
                  <span
                    className="absolute -right-1 -bottom-1 w-5 h-5 rounded-full border-2 border-white flex items-center justify-center text-white"
                    style={{ backgroundColor: accent }}
                  >
                    <Check size={11} strokeWidth={3.5} />
                  </span>
                </div>
                <div className="min-w-0">
                  <div className="text-[14.5px] font-bold text-[#111827]">
                    {isBn ? 'শুধুমাত্র সেন্ড মানি (Send Money)' : 'Send Money Only'}
                  </div>
                  <div className="text-[11.5px] text-[#4B5563] leading-snug mt-0.5">
                    {isBn
                      ? `এই ${isNagad ? 'নগদ' : 'বিকাশ'} নাম্বারে শুধুমাত্র সেন্ড মানি করুন।`
                      : `Please use Send Money only to this ${isNagad ? 'Nagad' : 'bKash'} number.`}
                  </div>
                </div>
              </div>
            </div>

            {/* Alert Pill */}
            <div
              className="rounded-[10px] px-3.5 py-2.5 flex items-center gap-2.5 text-[13px]"
              style={{ backgroundColor: softBg }}
            >
              <AlertCircle size={18} style={{ color: accent }} className="shrink-0" />
              <span className="text-[#1F2937]">
                {isBn ? 'অনুগ্রহ করে ' : 'Please use '}
                <strong style={{ color: accent }}>
                  {isBn ? 'সেন্ড মানি' : 'Send Money'}
                </strong>
                {isBn ? ' ব্যবহার করে টাকা পাঠান।' : ' to transfer money.'}
              </span>
            </div>

            {/* TrxID Input Card */}
            <div className="bg-white rounded-[14px] p-4 shadow-sm space-y-3">
              <div className="text-[14px] font-bold text-[#1F2937]">
                {isBn ? 'লেনদেন আইডি' : 'Transaction ID'}
              </div>
              <input
                type="text"
                value={trxId}
                onChange={(e) => {
                  setTrxId(e.target.value);
                  if (trxError) setTrxError('');
                }}
                placeholder={
                  isNagad
                    ? isBn
                      ? 'লেনদেন আইডি (যেমন 73V36DXK)'
                      : 'Transaction ID (e.g. 73V36DXK)'
                    : isBn
                    ? 'লেনদেন আইডি (যেমন CCV33ODHSN)'
                    : 'Transaction ID (e.g. CCV33ODHSN)'
                }
                className="w-full h-[46px] rounded-[10px] border border-[#E5E7EB] px-3.5 text-[14.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none focus:border-[#9CA3AF]"
              />
              {trxError && <p className="text-[12px] text-[#DC2626]">{trxError}</p>}
              <button
                type="button"
                onClick={handleSubmit}
                className="w-full h-[46px] rounded-[10px] text-white text-[15.5px] font-bold flex items-center justify-center gap-2 cursor-pointer active:opacity-90"
                style={{ backgroundColor: accent }}
              >
                <Check size={18} strokeWidth={2.8} />
                <span>{isBn ? 'জমা দিন' : 'Submit'}</span>
              </button>
            </div>

            <div className="flex items-center justify-center gap-1.5 text-[13px] font-semibold" style={{ color: accent }}>
              <ShieldCheck size={16} />
              <span>{isBn ? '১০০% নিরাপদ পেমেন্ট' : '100% Secure Payment'}</span>
            </div>

            {/* Yellow Important Box */}
            <div className="rounded-[12px] bg-[#FFFCEB] border border-[#FDE68A] p-3.5 space-y-1.5 text-[12.5px] leading-relaxed text-[#78350F]">
              <div className="flex items-center gap-1.5 font-bold text-[#B45309]">
                <TriangleAlert size={15} />
                <span>{isBn ? 'গুরুত্বপূর্ণ' : 'Important'}</span>
              </div>
              <p>
                <strong>{isBn ? 'ভুল লেনদেন আইডি দেবেন না।' : 'Do not enter wrong TrxID.'}</strong>{' '}
                {isBn
                  ? `${isNagad ? 'Nagad' : 'bKash'}-এ টাকা পাঠানো সম্পন্ন হলে একটি লেনদেন নম্বর তৈরি হয়। এটি হুবহু কপি করে দিন — অন্যথায় সিস্টেম স্বয়ংক্রিয়ভাবে আপনার পেমেন্ট মেলাতে পারবে না।`
                  : `Copy the exact Transaction ID generated after completing your ${isNagad ? 'Nagad' : 'bKash'} Send Money transfer.`}
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* =====================================================================
   * TEMPLATE 2: ospayabd.com (f2a07b7b / 7e3f14a6 / 1620e9de)
   * Deep Maroon/Crimson header + 2-step guide + zoom modal + safe badge
   * ===================================================================== */
  if (template === 'ospaya') {
    const hdrColor = isNagad ? '#5A0E16' : '#6A0E38';
    const accent = isNagad ? '#991B3A' : '#BE185D';

    return (
      <div className="absolute inset-0 z-50 flex flex-col bg-[#F6F6F7] text-[#1E2637] select-none">
        <header
          className="relative shrink-0 h-[48px] px-3 flex items-center justify-between text-white"
          style={{ backgroundColor: hdrColor }}
        >
          <button
            type="button"
            aria-label="Back"
            onClick={onClose}
            className="w-8 h-8 rounded-full flex items-center justify-center active:bg-white/15 cursor-pointer"
          >
            <ChevronLeft size={22} />
          </button>
          <span className="text-[16.5px] font-semibold">
            {isBn ? 'জমা' : 'Deposit'}
          </span>
          <span className="w-8" />
        </header>

        <div className="flex-1 overflow-y-auto px-3.5 py-4 space-y-3.5 pb-10">
          {/* Big Amount Header */}
          <div className="flex items-center justify-center gap-2.5">
            <span className="text-[31px] font-extrabold tracking-tight text-[#111827] tabular-nums">
              BDT {amountFormatted}
            </span>
            <button
              type="button"
              aria-label="Copy amount"
              onClick={() =>
                copyText(
                  String(deposit.amount),
                  isBn ? 'পরিমাণ কপি হয়েছে' : 'Amount copied',
                  onToast
                )
              }
              className="w-9 h-9 rounded-[10px] bg-white border border-[#E5E7EB] flex items-center justify-center cursor-pointer active:bg-[#F3F4F6]"
              style={{ color: accent }}
            >
              <Copy size={16} />
            </button>
          </div>

          {/* Recipient Number Card */}
          <div className="bg-white rounded-[16px] p-3.5 shadow-sm flex items-center justify-between gap-2 border border-[#F0F0F2]">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-[48px] h-[48px] rounded-[12px] bg-[#FFF5F5] flex items-center justify-center shrink-0">
                <img
                  src={isNagad ? ICO_NAGAD : ICO_BKASH}
                  alt={brand}
                  className="w-9 h-9 object-contain"
                />
              </div>
              <div className="min-w-0">
                <div className="text-[11.5px] text-[#6B7280]">
                  {isBn
                    ? `যাকে পেমেন্ট করবেন · ${isNagad ? 'Nagad' : 'bKash'}`
                    : `Pay to · ${isNagad ? 'Nagad' : 'bKash'}`}
                </div>
                <div
                  className="text-[20px] font-bold tracking-wide tabular-nums leading-tight"
                  style={{ color: hdrColor }}
                >
                  {payNumber}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() =>
                copyText(
                  payNumber,
                  isBn ? 'নাম্বার কপি হয়েছে' : 'Number copied',
                  onToast
                )
              }
              className="shrink-0 h-[36px] px-3 rounded-[10px] border border-[#E5E7EB] bg-white flex items-center gap-1.5 text-[12.5px] font-semibold text-[#374151] cursor-pointer active:bg-[#F3F4F6]"
            >
              <Copy size={14} />
              <span>{isBn ? 'কপি করুন' : 'Copy'}</span>
            </button>
          </div>

          {/* 2-Step Send Money Card */}
          <div className="bg-white rounded-[16px] p-4 shadow-sm space-y-3 border border-[#F0F0F2]">
            <div>
              <div className="text-[15.5px] font-bold text-[#111827]">
                {isBn
                  ? `${isNagad ? 'Nagad' : 'bKash'}-এ শুধুমাত্র Send Money দিয়ে ট্রান্সফার করুন`
                  : `Transfer only via Send Money in ${isNagad ? 'Nagad' : 'bKash'}`}
              </div>
              <div className="text-[12px] text-[#6B7280] mt-0.5">
                {isBn
                  ? 'নিচের ধাপগুলো অনুসরণ করে ট্রান্সফার সম্পন্ন করুন।'
                  : 'Follow the steps below to complete your transfer.'}
              </div>
            </div>

            <div
              className="rounded-[10px] py-2 px-3 flex items-center justify-center gap-2 text-[13px] font-bold"
              style={{ backgroundColor: '#FCEBF0', color: accent }}
            >
              <span
                className="w-5 h-5 rounded-full text-white flex items-center justify-center"
                style={{ backgroundColor: accent }}
              >
                <Check size={12} strokeWidth={3} />
              </span>
              <span>{isBn ? 'শুধুমাত্র Send Money / সেন্ড মানি' : 'Send Money Only'}</span>
            </div>

            {/* 2 Mini Guide Boxes (Tap to zoom!) */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                className="rounded-[12px] border border-[#EAEAEF] bg-[#FAFAFB] p-2.5 text-left cursor-pointer active:opacity-80"
              >
                <SendMoneyMiniGrid brand={brand} />
                <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-bold text-[#1F2937]">
                  <span
                    className="w-[18px] h-[18px] rounded-full text-white text-[10px] flex items-center justify-center shrink-0"
                    style={{ backgroundColor: accent }}
                  >
                    1
                  </span>
                  <span className="truncate">
                    {isBn ? 'সেন্ড মানি নির্বাচন করুন' : 'Select Send Money'}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                className="rounded-[12px] border border-[#EAEAEF] bg-[#FAFAFB] p-2.5 text-left flex flex-col justify-between cursor-pointer active:opacity-80"
              >
                <div className="rounded-[8px] border border-[#EAEAEF] bg-white p-2 space-y-1.5">
                  <div className="text-[8.5px] font-semibold text-[#6B7280]">
                    {isBn ? 'পেমেন্ট সম্পন্ন' : 'Payment Done'}
                  </div>
                  <div className="h-[6px] w-full rounded bg-[#EBEBEF]" />
                  <div className="h-[6px] w-3/4 rounded bg-[#EBEBEF]" />
                  <div
                    className="mt-1 rounded-[5px] border px-1.5 py-1 text-[8px] font-bold text-center"
                    style={{ borderColor: accent, color: accent }}
                  >
                    Transaction ID / TrxID
                  </div>
                </div>
                <div className="mt-2.5 flex items-center gap-1.5 text-[11px] font-bold text-[#1F2937]">
                  <span
                    className="w-[18px] h-[18px] rounded-full text-white text-[10px] flex items-center justify-center shrink-0"
                    style={{ backgroundColor: accent }}
                  >
                    2
                  </span>
                  <span className="truncate">
                    {isBn ? 'Transaction ID কপি করুন' : 'Copy Transaction ID'}
                  </span>
                </div>
              </button>
            </div>
            <div className="text-right text-[11px] text-[#9CA3AF]">
              <button
                type="button"
                onClick={() => setZoomOpen(true)}
                className="cursor-pointer underline decoration-dotted"
              >
                {isBn ? 'ছবিতে ট্যাপ করে বড় করুন' : 'Tap image to enlarge'}
              </button>
            </div>

            <div className="rounded-[10px] bg-[#FEF2F2] border-l-[3.5px] border-[#DC2626] px-3 py-2.5 flex items-start gap-2 text-[12px] text-[#7F1D1D]">
              <AlertCircle size={16} className="shrink-0 mt-0.5 text-[#DC2626]" />
              <span>
                {isBn
                  ? 'ভুল পদ্ধতি ব্যবহার করলে জমা হতে দেরি হতে পারে। শুধুমাত্র সেন্ড মানি ব্যবহার করুন।'
                  : 'Wrong method may delay credit. Use Send Money only.'}
              </span>
            </div>
          </div>

          {/* TrxID Submit Card */}
          <div className="bg-white rounded-[16px] p-4 shadow-sm space-y-3 border border-[#F0F0F2]">
            <div className="text-[13.5px] font-bold text-[#1F2937]">
              {isBn ? 'ট্রানজ্যাকশন আইডি' : 'Transaction ID'}
            </div>
            <input
              type="text"
              value={trxId}
              onChange={(e) => {
                setTrxId(e.target.value);
                if (trxError) setTrxError('');
              }}
              placeholder={isBn ? 'ট্রানজ্যাকশন আইডি লিখুন' : 'Enter Transaction ID'}
              className="w-full h-[46px] rounded-[10px] border border-[#E5E7EB] px-3.5 text-[14.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none"
            />
            {trxError && <p className="text-[12px] text-[#DC2626]">{trxError}</p>}
            <button
              type="button"
              onClick={handleSubmit}
              className={`w-full h-[46px] rounded-[12px] text-white text-[15px] font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                trxId.trim().length >= 6 ? 'bg-[#0D7A57]' : 'bg-[#86B8A6]'
              }`}
            >
              <Check size={18} strokeWidth={2.8} />
              <span>{isBn ? 'জমা দিন' : 'Submit'}</span>
            </button>
          </div>

          <div className="flex items-center justify-center gap-1.5 text-[12.5px] text-[#4B5563]">
            <ShieldCheck size={15} className="text-[#0D7A57]" />
            <span>{isBn ? 'নিরাপদ পেমেন্ট' : 'Secure Payment'}</span>
          </div>

          {/* Payment Instructions */}
          <div className="bg-white rounded-[16px] p-4 shadow-sm space-y-2 border border-[#F0F0F2] text-[12px] leading-relaxed text-[#4B5563]">
            <div className="text-[13.5px] font-bold text-[#111827]">
              {isBn ? 'পেমেন্ট নির্দেশনা' : 'Payment Instructions'}
            </div>
            <div className="text-[12.5px] font-bold text-[#DC2626]">
              {isBn
                ? 'TrxID সঠিকভাবে পূরণ করতে হবে, নাহলে জমা হবে না'
                : 'TrxID must be filled accurately'}
            </div>
            <ul className="list-disc pl-4 space-y-1">
              <li>
                {isBn
                  ? `প্রাপক ${isNagad ? 'Nagad' : 'bKash'} Deposit কিনা নিশ্চিত করুন এবং নিজের ওয়ালেট থেকে পেমেন্ট করুন`
                  : `Ensure recipient is ${isNagad ? 'Nagad' : 'bKash'} Deposit and pay from your wallet`}
              </li>
              <li>
                {isBn
                  ? 'পরিমাণ অর্ডারের সাথে মিলতে হবে; বেশি/কম দিলে স্বয়ংক্রিয় জমা হবে না'
                  : 'Amount must match the order exactly'}
              </li>
              <li>
                {isBn
                  ? `উপরে দেখানো অফিসিয়াল ${isNagad ? 'Nagad' : 'bKash'} নাম্বারে (${payNumber}) শুধুমাত্র সেন্ড মানি করুন`
                  : `Use Send Money only to the official ${isNagad ? 'Nagad' : 'bKash'} number shown above (${payNumber})`}
              </li>
            </ul>
          </div>
        </div>

        {/* Zoomed Send Money Modal (matches f2a07b7b!) */}
        {zoomOpen && (
          <div
            onClick={() => setZoomOpen(false)}
            className="absolute inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-[360px] bg-white rounded-[16px] p-4 shadow-2xl"
            >
              <button
                type="button"
                aria-label="Close"
                onClick={() => setZoomOpen(false)}
                className="w-7 h-7 rounded-[6px] border-2 border-[#111827] bg-white text-[#111827] flex items-center justify-center absolute -top-3 -right-2 cursor-pointer"
              >
                <X size={16} strokeWidth={2.5} />
              </button>
              <SendMoneyMiniGrid brand={brand} large />
            </div>
          </div>
        )}
      </div>
    );
  }

  /* =====================================================================
   * TEMPLATE 3: PAY SERVICE (0523c5a4 / 8eb908bb / 56c4094f / 93d6a963 / ed3f70e0)
   * Dark green PAY SERVICE header + banner + Send Money highlighted grid
   * ===================================================================== */
  const bannerColor = isNagad ? '#E85C41' : '#C700A3';

  return (
    <div className="absolute inset-0 z-50 flex flex-col bg-white text-[#1E2637] select-none">
      {/* Dark Green Header */}
      <header className="shrink-0 bg-[#0B6F38] text-white px-3.5 py-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            aria-label="Back"
            onClick={onClose}
            className="w-7 h-7 rounded-full flex items-center justify-center active:bg-white/20 cursor-pointer shrink-0 -ml-1"
          >
            <ChevronLeft size={21} />
          </button>
          <div className="min-w-0">
            <div className="text-[17px] font-bold tabular-nums leading-tight">
              BDT {amountFormatted}
            </div>
            <div className="text-[11px] font-medium text-white/95 truncate">
              {isBn
                ? 'কম বা বেশি টাকা পাঠাবেন না'
                : 'Do not send more or less amount'}
            </div>
          </div>
        </div>
        <div className="shrink-0 flex flex-col items-end gap-1.5">
          <div className="flex items-center gap-1 text-[13px] font-bold tracking-wider">
            <span className="bg-white text-[#0B6F38] px-1.5 py-0.5 rounded-[4px] leading-none">
              PAY
            </span>
            <span>SERVICE</span>
          </div>
          <div className="flex rounded-[4px] overflow-hidden border border-white/40 text-[10.5px] font-semibold">
            <button
              type="button"
              onClick={() => setGwLang('en')}
              className={`px-2 py-0.5 cursor-pointer ${
                !isBn ? 'bg-[#D1D5DB] text-[#111827]' : 'bg-white text-[#111827]'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setGwLang('bn')}
              className={`px-2 py-0.5 cursor-pointer ${
                isBn ? 'bg-[#D1D5DB] text-[#111827]' : 'bg-white text-[#111827]'
              }`}
            >
              বাং
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-3.5 space-y-3 pb-10">
        {/* Red Warning */}
        <p className="text-[14.5px] font-bold text-[#DC2626] leading-snug">
          {isBn
            ? `আপনি যদি টাকার পরিমাণ পরিবর্তন করেন (BDT ${amountFormatted}), আপনি ক্রেডিট পেতে সক্ষম হবেন না।`
            : `If you change the amount (BDT ${amountFormatted}), you will not receive credit.`}
        </p>

        {/* Brand Banner */}
        <div
          className="rounded-[10px] px-4 py-2.5 flex items-center gap-3 text-white"
          style={{ backgroundColor: bannerColor }}
        >
          <div className="w-[46px] h-[46px] rounded-full bg-white flex flex-col items-center justify-center shrink-0">
            <img
              src={isNagad ? ICO_NAGAD : ICO_BKASH}
              alt={brand}
              className="w-7 h-7 object-contain"
            />
            <span
              className="text-[8.5px] font-bold leading-none"
              style={{ color: bannerColor }}
            >
              {isNagad ? 'নগদ' : 'bKash'}
            </span>
          </div>
          <span className="text-[18px] font-bold tracking-wide">
            {isNagad ? 'NAGAD Deposit' : 'BKASH Deposit'}
          </span>
        </div>

        {/* Wallet No Card */}
        <div className="space-y-1.5">
          <div className="text-[14.5px] font-bold text-[#111827]">
            Wallet No <span className="text-[#8B5CF6]">*</span>
          </div>
          <div className="text-[13.5px] text-[#1F2937] font-medium">
            {isBn ? (
              <>
                এই {isNagad ? 'NAGAD' : 'BKASH'} নাম্বারে শুধুমাত্র{' '}
                <strong className="text-[#DC2626]">সেন্ড মানি</strong> গ্রহণ করা হয়
              </>
            ) : (
              <>
                Only <strong className="text-[#DC2626]">Send Money</strong> is accepted on this{' '}
                {isNagad ? 'NAGAD' : 'BKASH'} number
              </>
            )}
          </div>
          <div className="bg-[#F3F4F6] rounded-[8px] px-4 py-3 flex items-center justify-between gap-2">
            <span className="text-[18px] font-bold text-[#111827] tracking-wide tabular-nums">
              {payNumber}
            </span>
            <button
              type="button"
              aria-label="Copy wallet number"
              onClick={() =>
                copyText(
                  payNumber,
                  isBn ? 'নাম্বার কপি হয়েছে' : 'Number copied',
                  onToast
                )
              }
              className="w-8 h-8 flex items-center justify-center text-[#0B6F38] cursor-pointer active:opacity-70"
            >
              <Copy size={20} strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* Clean Send Money Guide Grid (Zero baked phone numbers, NO Cash Out) */}
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setZoomOpen(true)}
            className="relative w-full rounded-[12px] border border-[#E5E7EB] bg-white p-3 overflow-hidden cursor-pointer active:opacity-90"
          >
            <SendMoneyMiniGrid brand={brand} large />
            <span className="absolute right-2.5 bottom-2.5 w-7 h-7 rounded-full bg-[#4B5563]/80 text-white flex items-center justify-center">
              <ZoomIn size={14} />
            </span>
          </button>
          <div className="text-right text-[11px] text-[#6B7280]">
            {isBn ? 'ছবিতে ট্যাপ করে বড় করুন' : 'Tap image to enlarge'}
          </div>
        </div>

        {/* TrxID Input */}
        <div className="space-y-2 pt-1">
          <div className="text-[14.5px] font-bold text-[#111827]">
            {isBn ? 'সেন্ড মানির TrxID নাম্বারটি লিখুন ' : 'Enter Send Money TrxID '}
            <span className="text-[#DC2626]">{isBn ? '(প্রয়োজন)' : '(Required)'}</span>
          </div>
          <input
            type="text"
            value={trxId}
            onChange={(e) => {
              setTrxId(e.target.value);
              if (trxError) setTrxError('');
            }}
            placeholder={isBn ? 'TrxID অবশ্যই পূরণ করতে হবে!' : 'TrxID is required!'}
            className="w-full h-[46px] rounded-[8px] border-[1.5px] border-[#DC2626] px-3.5 text-[14.5px] text-[#111827] placeholder:text-[#9CA3AF] outline-none"
          />
          {trxError && <p className="text-[12px] text-[#DC2626]">{trxError}</p>}
          <div className="flex justify-center pt-1">
            <button
              type="button"
              onClick={handleSubmit}
              className="min-w-[140px] h-[42px] px-8 rounded-[8px] border border-[#9CA3AF] bg-white text-[#111827] text-[15px] font-semibold cursor-pointer active:bg-[#F3F4F6]"
            >
              {isBn ? 'নিশ্চিত' : 'Confirm'}
            </button>
          </div>
        </div>

        {/* Warning */}
        <div className="pt-2 space-y-1.5 text-[12px] leading-relaxed">
          <div className="font-bold text-[#111827]">{isBn ? 'সতর্কতাঃ' : 'Warning:'}</div>
          <div className="font-bold text-[#DC2626] text-center">
            {isBn
              ? 'লেনদেন আইডি সঠিকভাবে পূরণ করতে হবে, অন্যথায় স্কোর ব্যর্থ হবে!'
              : 'Transaction ID must be accurate, otherwise credit will fail!'}
          </div>
          <p className="text-[#6B7280] text-center">
            {isBn
              ? `অনুগ্রহ করে নিশ্চিত হয়ে নিন যে আপনি ${isNagad ? 'NAGAD' : 'BKASH'} deposit ওয়ালেট নাম্বারে সেন্ড মানি করেছেন।`
              : `Please make sure you used Send Money to this ${isNagad ? 'NAGAD' : 'BKASH'} deposit wallet number.`}
          </p>
        </div>
      </div>

      {/* Zoom Modal */}
      {zoomOpen && (
        <div
          onClick={() => setZoomOpen(false)}
          className="absolute inset-0 z-50 bg-black/65 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-[360px] bg-white rounded-[14px] p-3"
          >
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              className="w-7 h-7 rounded-full bg-[#111827] text-white flex items-center justify-center absolute -top-2.5 -right-2.5 cursor-pointer"
            >
              <X size={15} />
            </button>
            <SendMoneyMiniGrid brand={brand} large />
          </div>
        </div>
      )}
    </div>
  );
};
