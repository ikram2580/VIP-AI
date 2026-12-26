import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, Copy, Info, X } from 'lucide-react';
import type { DepositRecord, PayMethodId } from './DepositView';
import type { Lang } from './WinGoView';

export const NAGAD_NUMBER = '01937357328';
export const BKASH_NUMBER = '01850116352';
const USDT_TRC20_ADDRESS = 'TQx9P7vM2kL8rH4nW6yF1dJ3sA5cE9gB2';

const BASE = import.meta.env.BASE_URL;
const PAY_NAGAD_IMG = `${BASE}assets/pay-nagad-clean.png`;
const PAY_BKASH_IMG = `${BASE}assets/pay-bkash-clean.png`;
const PAY_USDT_IMG = `${BASE}assets/pay-usdt-clean.png`;
const NAGAD_SEND_IMG = `${BASE}assets/nagad-send-money.png`;
const NAGAD_CASHOUT_NO_IMG = `${BASE}assets/nagad-cash-out-no.png`;

/**
 * Validates real-world Bangladeshi MFS / USDT transaction IDs.
 * Rejects Bengali script, emojis, spaces, symbols, and wrong length/patterns.
 */
export function validateTrxId(
  raw: string,
  method: PayMethodId
): { ok: true; cleaned: string } | { ok: false; errorBn: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ok: false,
      errorBn: 'অনুগ্রহ করে সঠিক TrxID নাম্বার লিখুন!',
    };
  }
  // Reject any non-ASCII English letter or digit immediately (blocks Bengali, emojis, symbols, spaces)
  if (!/^[A-Za-z0-9]+$/.test(trimmed)) {
    return {
      ok: false,
      errorBn:
        'ভুল ফরম্যাট! শুধুমাত্র ইংরেজি অক্ষর (A-Z) ও সংখ্যা (0-9) ব্যবহার করুন (বাংলা, ইমোজি বা স্পেস গ্রহণযোগ্য নয়)।',
    };
  }
  const upper = trimmed.toUpperCase();

  if (method === 'bkash') {
    if (!/^[A-Z0-9]{10}$/.test(upper)) {
      return {
        ok: false,
        errorBn:
          'বিকাশ TrxID অবশ্যই ১০ অক্ষরের হতে হবে (যেমন: CL59A7B2C1)।',
      };
    }
    if (!/[A-Z]/.test(upper) || !/[0-9]/.test(upper)) {
      return {
        ok: false,
        errorBn:
          'বিকাশ TrxID-তে ইংরেজি অক্ষর ও সংখ্যা উভয়ই থাকতে হবে (যেমন: CL59A7B2C1)।',
      };
    }
    return { ok: true, cleaned: upper };
  }

  if (method === 'nagad') {
    if (!/^[A-Z0-9]{8}$/.test(upper)) {
      return {
        ok: false,
        errorBn:
          'নগদ TrxID অবশ্যই ৮ অক্ষরের হতে হবে (যেমন: 72B1K9A4)।',
      };
    }
    if (!/[A-Z]/.test(upper) || !/[0-9]/.test(upper)) {
      return {
        ok: false,
        errorBn:
          'নগদ TrxID-তে ইংরেজি অক্ষর ও সংখ্যা উভয়ই থাকতে হবে (যেমন: 72B1K9A4)।',
      };
    }
    return { ok: true, cleaned: upper };
  }

  // USDT TxHash
  if (!/^[A-Za-z0-9]{20,64}$/.test(trimmed)) {
    return {
      ok: false,
      errorBn:
        'USDT TxID/Hash অবশ্যই ২০ থেকে ৬৪ অক্ষরের ইংরেজি অক্ষর ও সংখ্যা হতে হবে।',
    };
  }
  return { ok: true, cleaned: trimmed };
}

interface DepositCashierViewProps {
  lang: Lang;
  record: DepositRecord;
  onConfirmTrx: (orderId: string, trxId: string) => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

function formatExpiry(date: Date): string {
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const dd = String(date.getDate()).padStart(2, '0');
  const yyyy = date.getFullYear();
  let hh = date.getHours();
  const min = String(date.getMinutes()).padStart(2, '0');
  const sec = String(date.getSeconds()).padStart(2, '0');
  const ampm = hh >= 12 ? 'PM' : 'AM';
  hh = hh % 12 || 12;
  return `${mm}/${dd}/${yyyy}, ${String(hh).padStart(2, '0')}:${min}:${sec} ${ampm}`;
}

export const DepositCashierView: React.FC<DepositCashierViewProps> = ({
  record,
  onConfirmTrx,
  onBack,
  onToast,
}) => {
  const [trxId, setTrxId] = useState(record.trxId ?? '');
  const [copied, setCopied] = useState(false);
  const [showTrxHelp, setShowTrxHelp] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const expiryTime = useMemo(() => {
    const parsed = Date.parse(record.createdAt.replace(' ', 'T'));
    const baseMs = Number.isFinite(parsed) ? parsed : Date.now();
    return new Date(baseMs + 10 * 60 * 1000);
  }, [record.id, record.createdAt]);

  const [remainingSec, setRemainingSec] = useState(() =>
    Math.max(0, Math.floor((expiryTime.getTime() - Date.now()) / 1000))
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setRemainingSec(
        Math.max(0, Math.floor((expiryTime.getTime() - Date.now()) / 1000))
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [expiryTime]);

  const isNagad = record.method === 'nagad';
  const isBkash = record.method === 'bkash';
  const providerBn = isNagad ? 'নগদ' : isBkash ? 'বিকাশ' : 'USDT';
  const providerEn = isNagad ? 'NAGAD' : isBkash ? 'BKASH' : 'USDT';

  const walletNumber = isNagad
    ? NAGAD_NUMBER
    : isBkash
    ? BKASH_NUMBER
    : USDT_TRC20_ADDRESS;

  const formattedAmount = record.amount.toFixed(2);
  const expiryText = formatExpiry(expiryTime);
  const mins = String(Math.floor(remainingSec / 60)).padStart(2, '0');
  const secs = String(remainingSec % 60).padStart(2, '0');

  const handleCopyNumber = async () => {
    try {
      await navigator.clipboard.writeText(walletNumber);
    } catch {
      // ignore clipboard errors inside iframe
    }
    setCopied(true);
    onToast(`${providerBn} নাম্বার কপি হয়েছে`);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleTrxChange = (rawValue: string) => {
    // Allow user to type so we can explicitly inform them if they paste Bengali/emoji/symbols
    const maxLen = isBkash ? 10 : isNagad ? 8 : 64;
    if (rawValue && !/^[A-Za-z0-9]+$/.test(rawValue)) {
      setErrorMsg(
        'শুধুমাত্র ইংরেজি অক্ষর (A-Z) ও সংখ্যা (0-9) গ্রহণযোগ্য।'
      );
      setTrxId(rawValue.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, maxLen));
      return;
    }
    const cleaned = (isBkash || isNagad ? rawValue.toUpperCase() : rawValue).slice(
      0,
      maxLen
    );
    setTrxId(cleaned);
    if (errorMsg) setErrorMsg('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = validateTrxId(trxId, record.method);
    if (!res.ok) {
      setErrorMsg(res.errorBn);
      return;
    }
    setErrorMsg('');
    onConfirmTrx(record.id, res.cleaned);
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-white overflow-hidden select-none">
      {/* Top utility bar */}
      <div className="shrink-0 bg-white px-3 h-[44px] flex items-center justify-between border-b border-[#EFEFEF]">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="flex items-center gap-0.5 text-[#1E2637] text-[13.5px] font-medium cursor-pointer active:opacity-70"
        >
          <ChevronLeft size={21} strokeWidth={2.2} />
          <span>ফিরে যান</span>
        </button>

        <span className="text-[11.5px] text-[#6B7280] tabular-nums">
          সময় বাকি: {mins}:{secs}
        </span>
      </div>

      {/* Scrollable Checkout Body */}
      <div className="flex-1 overflow-y-auto pb-8">
        {/* Deep Green PAY SERVICE Header */}
        <div className="bg-[#086943] px-4 py-3.5 text-white flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[22px] font-bold leading-tight tracking-tight tabular-nums">
              {isNagad || isBkash ? `BDT ${formattedAmount}` : `৳${formattedAmount}`}
            </div>
            <div className="mt-1 text-[13px] font-semibold text-white/95 leading-snug">
              {isNagad || isBkash
                ? 'কম বা বেশি সেন্ড মানি করবেন না'
                : 'সঠিক পরিমাণ ট্রান্সফার করুন'}
            </div>
          </div>

          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-[5px] bg-white text-[#086943] font-extrabold text-[12px] tracking-tight">
                PAY
              </span>
              <span className="text-[13px] font-medium tracking-[0.14em] text-white/95">
                SERVICE
              </span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="px-4 pt-4 space-y-3.5">
          {/* Red Amount Warning Notice */}
          <p className="text-[#EE2F2F] text-[14.5px] font-semibold leading-[1.45]">
            আপনি যদি টাকার পরিমাণ পরিবর্তন করেন (BDT {formattedAmount}), আপনি ক্রেডিট পেতে সক্ষম হবেন না।
          </p>

          {/* bKash Pink Banner ABOVE Wallet No */}
          {isBkash && (
            <div className="w-full rounded-[12px] bg-[#D9008D] px-4 py-3 flex items-center gap-3.5 shadow-[0_4px_12px_rgba(217,0,141,0.22)]">
              <div className="w-[54px] h-[54px] rounded-full bg-white flex items-center justify-center shrink-0 p-1.5 shadow-sm">
                <img
                  src={PAY_BKASH_IMG}
                  alt="bKash"
                  draggable={false}
                  className="w-full h-full object-contain pointer-events-none"
                />
              </div>
              <span className="text-white text-[18px] font-semibold tracking-tight">
                বিকাশ ডিপোজিট (সেন্ড মানি)
              </span>
            </div>
          )}

          {/* Wallet Number Block */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1 text-[14.5px] font-bold text-[#141A24]">
              <span>ওয়ালেট নং</span>
              <span className="text-[#D9008D] font-bold">*</span>
            </div>

            <p className="text-[13.5px] font-medium text-[#1F242E] leading-snug">
              {isNagad || isBkash ? (
                <>
                  এই {providerBn} নাম্বারে শুধুমাত্র{' '}
                  <span className="text-[#EE2F2F] font-bold">সেন্ড মানি</span>{' '}
                  গ্রহণ করা হয়।
                </>
              ) : (
                'এই USDT (TRC20) অ্যাড্রেসে সঠিক পরিমাণ পাঠান।'
              )}
            </p>

            {/* Copyable Number Box */}
            <div className="mt-2 rounded-[10px] bg-[#F3F5FA] px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-[20px] font-bold text-[#141A24] tracking-wide tabular-nums truncate">
                {walletNumber}
              </span>
              <button
                type="button"
                aria-label="Copy wallet number"
                onClick={handleCopyNumber}
                className="w-9 h-9 rounded-[8px] flex items-center justify-center text-[#0A8A54] active:bg-[#E2EFE8] cursor-pointer shrink-0"
              >
                {copied ? (
                  <Check size={22} strokeWidth={2.5} />
                ) : (
                  <Copy size={22} strokeWidth={2.1} />
                )}
              </button>
            </div>
          </div>

          {/* Send Money (OK) vs Cash Out (X) Visual Guide for BOTH bKash and Nagad */}
          {(isNagad || isBkash) && (
            <div className="grid grid-cols-2 gap-4 pt-1 pb-0.5 px-3">
              <div className="flex flex-col items-center">
                <img
                  src={NAGAD_SEND_IMG}
                  alt="সেন্ড মানি"
                  draggable={false}
                  className="w-[74px] h-[68px] object-contain pointer-events-none select-none"
                />
                <span className="mt-1 text-[14.5px] font-bold text-[#086943]">
                  ✓ সেন্ড মানি করুন
                </span>
              </div>
              <div className="flex flex-col items-center">
                <img
                  src={NAGAD_CASHOUT_NO_IMG}
                  alt="ক্যাশ আউট নয়"
                  draggable={false}
                  className="w-[78px] h-[68px] object-contain pointer-events-none select-none"
                />
                <span className="mt-1 text-[14.5px] font-bold text-[#E11D25]">
                  ✕ ক্যাশ আউট নয়
                </span>
              </div>
            </div>
          )}

          {/* Nagad Coral Brand Banner */}
          {isNagad && (
            <div className="space-y-1.5">
              <div className="text-[14px] font-bold text-[#141A24]">
                ওয়ালেট প্রদানকারী
              </div>
              <div className="w-full rounded-[12px] bg-[#F25544] px-4 py-3 flex items-center gap-4 shadow-[0_4px_12px_rgba(242,85,68,0.22)]">
                <div className="w-[56px] h-[56px] rounded-full bg-white flex items-center justify-center shrink-0 p-1 shadow-sm">
                  <img
                    src={PAY_NAGAD_IMG}
                    alt="Nagad"
                    draggable={false}
                    className="w-full h-full object-contain pointer-events-none"
                  />
                </div>
                <span className="text-white text-[18px] font-bold tracking-tight">
                  নগদ ডিপোজিট (সেন্ড মানি)
                </span>
              </div>
            </div>
          )}

          {/* USDT Banner */}
          {!isNagad && !isBkash && (
            <div className="w-full rounded-[12px] bg-[#16A377] px-4 py-3 flex items-center gap-3.5">
              <div className="w-[50px] h-[50px] rounded-full bg-white flex items-center justify-center shrink-0 p-1">
                <img
                  src={PAY_USDT_IMG}
                  alt="USDT"
                  draggable={false}
                  className="w-full h-full object-contain pointer-events-none"
                />
              </div>
              <span className="text-white text-[17px] font-bold">
                USDT ডিপোজিট ({record.channel})
              </span>
            </div>
          )}

          {/* TrxID Input Section */}
          <div className="pt-1 space-y-2">
            <label
              htmlFor="cashier-trx-input"
              className="block text-[14.5px] font-bold text-[#141A24]"
            >
              {isNagad || isBkash ? (
                <>
                  সেন্ড মানি TrxID নাম্বারটি লিখুন{' '}
                  <span className="text-[#EE2F2F]">* (প্রয়োজন)</span>
                </>
              ) : (
                <>
                  ট্রানজেকশন Hash/TxID লিখুন{' '}
                  <span className="text-[#EE2F2F]">(প্রয়োজন)</span>
                </>
              )}
            </label>

            {(isNagad || isBkash) && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setShowTrxHelp(true)}
                  className="text-[13px] font-semibold text-[#119C96] cursor-pointer active:opacity-75"
                >
                  কিভাবে {providerBn} TrxID পাবেন তা দেখতে ক্লিক করুন
                </button>
              </div>
            )}

            <input
              id="cashier-trx-input"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder={
                isBkash
                  ? '১০ অক্ষরের ইংরেজি TrxID (যেমন: CL59A7B2C1)'
                  : isNagad
                  ? '৮ অক্ষরের ইংরেজি TrxID (যেমন: 72B1K9A4)'
                  : 'USDT TxID / Hash লিখুন'
              }
              value={trxId}
              onChange={(e) => handleTrxChange(e.target.value)}
              className="w-full h-[46px] rounded-[8px] border-[1.6px] border-[#D93832] px-3.5 text-center text-[15px] font-medium tracking-wider text-[#1E2637] placeholder:text-[#9CA3AF] placeholder:font-normal placeholder:tracking-normal placeholder:text-[13px] outline-none focus:ring-2 focus:ring-[#EE2F2F]/20"
            />
            {errorMsg && (
              <p className="text-[12px] text-[#EE2F2F] font-medium text-center leading-snug">
                {errorMsg}
              </p>
            )}
          </div>

          {/* Expiry Row */}
          <div className="flex items-center gap-2 text-[13.5px] pt-0.5">
            <span className="font-bold text-[#141A24]">মেয়াদ শেষঃ</span>
            <span className="font-bold text-[#EE2F2F] tabular-nums">
              {expiryText}
            </span>
          </div>

          {/* Outlined Confirm Button */}
          <div className="pt-2 flex justify-center">
            <button
              type="submit"
              className="min-w-[140px] h-[42px] px-7 rounded-[8px] border border-[#5B6472] bg-white text-[#141A24] text-[15.5px] font-semibold cursor-pointer active:bg-[#F3F4F6] transition-colors"
            >
              নিশ্চিত
            </button>
          </div>

          {/* Caution Warning Block */}
          <div className="pt-3 space-y-2 text-[13px]">
            <div className="font-bold text-[#141A24] text-[14px]">সতর্কতাঃ</div>
            <p className="pl-5 text-[#EE2F2F] font-bold leading-snug">
              লেনদেন আইডি সঠিকভাবে ইংরেজি অক্ষর ও সংখ্যায় পূরণ করতে হবে, অন্যথায় অর্ডার ব্যর্থ হবে!
            </p>
            <p className="text-[#8E95A2] leading-[1.5]">
              {isNagad || isBkash
                ? `অনুগ্রহ করে নিশ্চিত হয়ে নিন যে আপনি উপরের ${providerEn} ওয়ালেট নাম্বারে শুধুমাত্র সেন্ড মানি করছেন। অন্য কোনো নাম্বারে পাঠালে বা ক্যাশ আউট করলে টাকা যুক্ত হবে না।`
                : 'অনুগ্রহ করে নিশ্চিত হয়ে নিন যে আপনি সঠিক নেটওয়ার্কে সঠিক পরিমাণ USDT পাঠিয়েছেন।'}
            </p>
          </div>
        </form>
      </div>

      {/* TrxID Help Modal */}
      {showTrxHelp && (
        <div
          onClick={() => setShowTrxHelp(false)}
          className="absolute inset-0 z-50 bg-black/55 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[320px] rounded-[14px] bg-white overflow-hidden shadow-2xl"
          >
            <div className="bg-[#086943] text-white px-4 py-3 flex items-center justify-between">
              <div className="flex items-center gap-2 text-[14.5px] font-semibold">
                <Info size={17} />
                <span>TrxID কোথায় পাবেন?</span>
              </div>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowTrxHelp(false)}
                className="w-7 h-7 rounded-full flex items-center justify-center active:bg-white/20 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            <div className="p-4 space-y-2.5 text-[13px] text-[#333B4A] leading-relaxed">
              <p>১. আপনার {providerBn} অ্যাপ খুলে &quot;সেন্ড মানি&quot; অপশনে যান।</p>
              <p>
                ২. উপরের নাম্বারে ({walletNumber}) ঠিক BDT {formattedAmount} সেন্ড মানি করুন।
              </p>
              <p>
                ৩. পেমেন্ট সফল হলে কনফার্মেশন পেজ বা SMS থেকে ইংরেজি অক্ষর ও সংখ্যার{' '}
                {isBkash ? '১০' : '৮'} অক্ষরের TrxID কপি করে এখানে পেস্ট করুন এবং &quot;নিশ্চিত&quot; বাটনে ক্লিক করুন।
              </p>
              <button
                type="button"
                onClick={() => setShowTrxHelp(false)}
                className="mt-2 w-full h-[38px] rounded-[8px] bg-[#086943] text-white font-semibold cursor-pointer"
              >
                বুঝেছি
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
