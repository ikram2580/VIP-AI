import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Check, ChevronLeft, Copy, Info, Loader2, X } from 'lucide-react';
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

const NOT_FOUND_MESSAGES_BN = [
  'ট্রানজ্যাকশন পাওয়া যায়নি। দয়া করে সঠিক TrxID যাচাই করুন।',
  'পেমেন্টটি এখনো কনফার্ম হয়নি। ডিপোজিট হিস্ট্রি থেকে আবার চেষ্টা করুন।',
  'প্রদত্ত ট্রানজ্যাকশন আইডি মিলেনি, অনুগ্রহ করে পুনরায় জমা দিন।',
  'ভেরিফিকেশন ব্যর্থ হয়েছে — সঠিক TrxID দিয়ে আবার সাবমিট করুন।',
  'সার্ভারে এই লেনদেনের কোনো তথ্য পাওয়া যায়নি।',
];

const NOT_FOUND_MESSAGES_EN = [
  'Transaction not found. Please verify your TrxID.',
  'Payment could not be confirmed yet. Please retry from Deposit History.',
  'The submitted transaction ID does not match our records.',
  'Verification failed — please resubmit the correct TrxID.',
  'No matching payment record found on the gateway.',
];

let notFoundCounter = 0;

export function getNextNotFoundMessage(lang: Lang): string {
  const pool = lang === 'bn' ? NOT_FOUND_MESSAGES_BN : NOT_FOUND_MESSAGES_EN;
  const msg = pool[notFoundCounter % pool.length];
  notFoundCounter += 1;
  return msg;
}

/**
 * Validates real-world Bangladeshi MFS / USDT transaction IDs strictly.
 * Rejects Bengali script, emojis, spaces, symbols, and wrong length/patterns.
 * Contains NO example TrxIDs in any error message.
 */
export function validateTrxId(
  raw: string,
  method: PayMethodId
): { ok: true; cleaned: string } | { ok: false; errorBn: string; errorEn: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return {
      ok: false,
      errorBn: 'অনুগ্রহ করে সঠিক TrxID নাম্বার লিখুন।',
      errorEn: 'Please enter a valid TrxID.',
    };
  }
  if (!/^[A-Za-z0-9]+$/.test(trimmed)) {
    return {
      ok: false,
      errorBn:
        'ভুল ফরম্যাট! শুধুমাত্র ইংরেজি অক্ষর (A-Z) ও সংখ্যা (0-9) ব্যবহার করুন।',
      errorEn: 'Invalid format! Use English letters (A-Z) and digits (0-9) only.',
    };
  }
  const upper = trimmed.toUpperCase();

  if (method === 'bkash') {
    if (!/^[A-Z0-9]{10}$/.test(upper)) {
      return {
        ok: false,
        errorBn: 'বিকাশ TrxID অবশ্যই ১০ অক্ষরের ইংরেজি অক্ষর ও সংখ্যা হতে হবে।',
        errorEn: 'bKash TrxID must be exactly 10 alphanumeric characters.',
      };
    }
    if (!/[A-Z]/.test(upper) || !/[0-9]/.test(upper)) {
      return {
        ok: false,
        errorBn: 'বিকাশ TrxID-তে ইংরেজি অক্ষর ও সংখ্যা উভয়ই থাকতে হবে।',
        errorEn: 'bKash TrxID must contain both letters and numbers.',
      };
    }
    return { ok: true, cleaned: upper };
  }

  if (method === 'nagad') {
    if (!/^[A-Z0-9]{8}$/.test(upper)) {
      return {
        ok: false,
        errorBn: 'নগদ TrxID অবশ্যই ৮ অক্ষরের ইংরেজি অক্ষর ও সংখ্যা হতে হবে।',
        errorEn: 'Nagad TrxID must be exactly 8 alphanumeric characters.',
      };
    }
    if (!/[A-Z]/.test(upper) || !/[0-9]/.test(upper)) {
      return {
        ok: false,
        errorBn: 'নগদ TrxID-তে ইংরেজি অক্ষর ও সংখ্যা উভয়ই থাকতে হবে।',
        errorEn: 'Nagad TrxID must contain both letters and numbers.',
      };
    }
    return { ok: true, cleaned: upper };
  }

  if (!/^[A-Za-z0-9]{20,64}$/.test(trimmed)) {
    return {
      ok: false,
      errorBn:
        'USDT TxID/Hash অবশ্যই ২০ থেকে ৬৪ অক্ষরের ইংরেজি অক্ষর ও সংখ্যা হতে হবে।',
      errorEn: 'USDT TxID/Hash must be 20–64 alphanumeric characters.',
    };
  }
  return { ok: true, cleaned: trimmed };
}

/**
 * Checks whether a syntactically valid TrxID passes simulated gateway verification.
 * Flags duplicate TrxIDs, obvious fake/dummy/sequential patterns as "not found".
 */
export function verifyTrxOnGateway(
  cleanedTrx: string,
  usedTrxIds: string[] = []
): boolean {
  const upper = cleanedTrx.toUpperCase();
  if (usedTrxIds.map((t) => t.toUpperCase()).includes(upper)) return false;
  const uniqueChars = new Set(upper.split('')).size;
  if (uniqueChars < 4) return false;
  if (/(01234|12345|23456|34567|45678|56789|ABCDE|QWERT|ASDFG|ZXCVB|TEST|FAKE|DEMO|NULL|NONE)/.test(upper)) {
    return false;
  }
  if (/([A-Z0-9])\1{3,}/.test(upper)) return false;
  return true;
}

interface DepositCashierViewProps {
  lang: Lang;
  record: DepositRecord;
  usedTrxIds?: string[];
  onConfirmTrx: (orderId: string, trxId: string) => void;
  onFailedTrx: (orderId: string, trxId: string, reason: string) => void;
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
  usedTrxIds = [],
  onConfirmTrx,
  onFailedTrx,
  onBack,
  onToast,
}) => {
  // Always opens in Bengali immediately per user requirement; user can toggle to English anytime
  const [cashierLang, setCashierLang] = useState<Lang>('bn');
  const isBn = cashierLang === 'bn';

  const [trxId, setTrxId] = useState(record.trxId ?? '');
  const [copied, setCopied] = useState(false);
  const [showTrxHelp, setShowTrxHelp] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [verifyState, setVerifyState] = useState<
    'idle' | 'verifying' | 'verified' | 'failed'
  >('idle');
  const [verifyMessage, setVerifyMessage] = useState('');
  const timerRef = useRef<number | null>(null);
  const followTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setCashierLang('bn');
  }, [record.id]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (followTimerRef.current) window.clearTimeout(followTimerRef.current);
    };
  }, []);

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
  const providerEn = isNagad ? 'Nagad' : isBkash ? 'bKash' : 'USDT';
  const providerLabel = isBn ? providerBn : providerEn;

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
    onToast(
      isBn ? `${providerBn} নাম্বার কপি হয়েছে` : `${providerEn} number copied`
    );
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleTrxChange = (rawValue: string) => {
    const maxLen = isBkash ? 10 : isNagad ? 8 : 64;
    if (rawValue && !/^[A-Za-z0-9]+$/.test(rawValue)) {
      setErrorMsg(
        isBn
          ? 'শুধুমাত্র ইংরেজি অক্ষর (A-Z) ও সংখ্যা (0-9) গ্রহণযোগ্য।'
          : 'Only English letters (A-Z) and digits (0-9) are allowed.'
      );
      setTrxId(
        rawValue.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, maxLen)
      );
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
    if (verifyState !== 'idle') return;
    const res = validateTrxId(trxId, record.method);
    if (!res.ok) {
      setErrorMsg(isBn ? res.errorBn : res.errorEn);
      return;
    }
    setErrorMsg('');
    setVerifyState('verifying');
    setVerifyMessage(
      isBn ? 'ট্রানজ্যাকশন যাচাই করা হচ্ছে...' : 'Verifying transaction...'
    );

    timerRef.current = window.setTimeout(() => {
      const matched = verifyTrxOnGateway(res.cleaned, usedTrxIds);
      if (matched) {
        setVerifyState('verified');
        setVerifyMessage(
          isBn ? 'ভেরিফাইড! পেমেন্ট যুক্ত হচ্ছে...' : 'Verified! Crediting balance...'
        );
        followTimerRef.current = window.setTimeout(() => {
          onConfirmTrx(record.id, res.cleaned);
        }, 1050);
      } else {
        const failMsg = getNextNotFoundMessage(cashierLang);
        setVerifyState('failed');
        setVerifyMessage(failMsg);
        followTimerRef.current = window.setTimeout(() => {
          onFailedTrx(record.id, res.cleaned, failMsg);
        }, 1450);
      }
    }, 1150);
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-white overflow-hidden select-none">
      {/* Top utility bar with built-in BN/EN toggle */}
      <div className="shrink-0 bg-white px-3 h-[46px] flex items-center justify-between border-b border-[#EFEFEF]">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          disabled={verifyState !== 'idle'}
          className="flex items-center gap-0.5 text-[#1E2637] text-[13.5px] font-medium cursor-pointer active:opacity-70 disabled:opacity-40"
        >
          <ChevronLeft size={21} strokeWidth={2.2} />
          <span>{isBn ? 'ফিরে যান' : 'Back'}</span>
        </button>

        <div className="flex items-center gap-2.5">
          <span className="text-[11.5px] text-[#6B7280] tabular-nums">
            {isBn ? `সময়: ${mins}:${secs}` : `Time: ${mins}:${secs}`}
          </span>
          <button
            type="button"
            onClick={() => setCashierLang((prev) => (prev === 'bn' ? 'en' : 'bn'))}
            className="h-[26px] px-2.5 rounded-full border border-[#086943]/35 bg-[#F0FAF5] text-[#086943] text-[11.5px] font-semibold cursor-pointer active:opacity-80"
          >
            {isBn ? 'English' : 'বাংলা'}
          </button>
        </div>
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
              {isBn
                ? isNagad || isBkash
                  ? 'কম বা বেশি সেন্ড মানি করবেন না'
                  : 'সঠিক পরিমাণ ট্রান্সফার করুন'
                : isNagad || isBkash
                ? 'Do not send less or more'
                : 'Transfer the exact amount'}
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
          <p className="text-[#EE2F2F] text-[14px] font-semibold leading-[1.45]">
            {isBn
              ? `আপনি যদি টাকার পরিমাণ পরিবর্তন করেন (BDT ${formattedAmount}), আপনি ক্রেডিট পেতে সক্ষম হবেন না।`
              : `If you change the transfer amount (BDT ${formattedAmount}), your balance will not be credited.`}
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
              <span className="text-white text-[17.5px] font-semibold tracking-tight">
                {isBn ? 'বিকাশ ডিপোজিট (সেন্ড মানি)' : 'bKash Deposit (Send Money)'}
              </span>
            </div>
          )}

          {/* Wallet Number Block */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1 text-[14.5px] font-bold text-[#141A24]">
              <span>{isBn ? 'ওয়ালেট নং' : 'Wallet No'}</span>
              <span className="text-[#D9008D] font-bold">*</span>
            </div>

            <p className="text-[13.5px] font-medium text-[#1F242E] leading-snug">
              {isNagad || isBkash ? (
                isBn ? (
                  <>
                    এই {providerBn} নাম্বারে শুধুমাত্র{' '}
                    <span className="text-[#EE2F2F] font-bold">সেন্ড মানি</span>{' '}
                    গ্রহণ করা হয়।
                  </>
                ) : (
                  <>
                    Only{' '}
                    <span className="text-[#EE2F2F] font-bold">Send Money</span>{' '}
                    is accepted to this {providerEn} number.
                  </>
                )
              ) : isBn ? (
                'এই USDT (TRC20) অ্যাড্রেসে সঠিক পরিমাণ পাঠান।'
              ) : (
                'Send the exact amount to this USDT (TRC20) address.'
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
                  alt="Send Money"
                  draggable={false}
                  className="w-[74px] h-[68px] object-contain pointer-events-none select-none"
                />
                <span className="mt-1 text-[14px] font-bold text-[#086943]">
                  {isBn ? '✓ সেন্ড মানি করুন' : '✓ Send Money'}
                </span>
              </div>
              <div className="flex flex-col items-center">
                <img
                  src={NAGAD_CASHOUT_NO_IMG}
                  alt="No Cash Out"
                  draggable={false}
                  className="w-[78px] h-[68px] object-contain pointer-events-none select-none"
                />
                <span className="mt-1 text-[14px] font-bold text-[#E11D25]">
                  {isBn ? '✕ ক্যাশ আউট নয়' : '✕ No Cash Out'}
                </span>
              </div>
            </div>
          )}

          {/* Nagad Coral Brand Banner */}
          {isNagad && (
            <div className="space-y-1.5">
              <div className="text-[14px] font-bold text-[#141A24]">
                {isBn ? 'ওয়ালেট প্রদানকারী' : 'Wallet Provider'}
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
                <span className="text-white text-[17.5px] font-bold tracking-tight">
                  {isBn ? 'নগদ ডিপোজিট (সেন্ড মানি)' : 'Nagad Deposit (Send Money)'}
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
                {isBn
                  ? `USDT ডিপোজিট (${record.channel})`
                  : `USDT Deposit (${record.channel})`}
              </span>
            </div>
          )}

          {/* TrxID Input Section — ZERO example TrxIDs */}
          <div className="pt-1 space-y-2">
            <label
              htmlFor="cashier-trx-input"
              className="block text-[14.5px] font-bold text-[#141A24]"
            >
              {isNagad || isBkash ? (
                <>
                  {isBn
                    ? 'সেন্ড মানি TrxID নাম্বারটি লিখুন '
                    : 'Enter Send Money TrxID '}
                  <span className="text-[#EE2F2F]">
                    {isBn ? '* (প্রয়োজন)' : '* (Required)'}
                  </span>
                </>
              ) : (
                <>
                  {isBn ? 'ট্রানজেকশন Hash/TxID লিখুন ' : 'Enter Transaction Hash/TxID '}
                  <span className="text-[#EE2F2F]">
                    {isBn ? '(প্রয়োজন)' : '(Required)'}
                  </span>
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
                  {isBn
                    ? `কিভাবে ${providerBn} TrxID পাবেন তা দেখতে ক্লিক করুন`
                    : `Click to see how to find ${providerEn} TrxID`}
                </button>
              </div>
            )}

            <input
              id="cashier-trx-input"
              type="text"
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              disabled={verifyState !== 'idle'}
              placeholder={
                isBn
                  ? 'আপনার ট্রানজ্যাকশন আইডি লিখুন'
                  : 'Enter your transaction ID'
              }
              value={trxId}
              onChange={(e) => handleTrxChange(e.target.value)}
              className="w-full h-[46px] rounded-[8px] border-[1.6px] border-[#D93832] px-3.5 text-center text-[15px] font-medium tracking-wider text-[#1E2637] placeholder:text-[#9CA3AF] placeholder:font-normal placeholder:tracking-normal placeholder:text-[13.5px] outline-none focus:ring-2 focus:ring-[#EE2F2F]/20 disabled:bg-[#F7F8FC]"
            />
            {errorMsg && (
              <p className="text-[12px] text-[#EE2F2F] font-medium text-center leading-snug">
                {errorMsg}
              </p>
            )}
          </div>

          {/* Expiry Row */}
          <div className="flex items-center gap-2 text-[13.5px] pt-0.5">
            <span className="font-bold text-[#141A24]">
              {isBn ? 'মেয়াদ শেষঃ' : 'Expires:'}
            </span>
            <span className="font-bold text-[#EE2F2F] tabular-nums">
              {expiryText}
            </span>
          </div>

          {/* Outlined Confirm Button */}
          <div className="pt-2 flex justify-center">
            <button
              type="submit"
              disabled={verifyState !== 'idle'}
              className="min-w-[144px] h-[42px] px-7 rounded-[8px] border border-[#5B6472] bg-white text-[#141A24] text-[15.5px] font-semibold cursor-pointer active:bg-[#F3F4F6] transition-colors disabled:opacity-50"
            >
              {isBn ? 'নিশ্চিত' : 'Confirm'}
            </button>
          </div>

          {/* Caution Warning Block */}
          <div className="pt-3 space-y-2 text-[13px]">
            <div className="font-bold text-[#141A24] text-[14px]">
              {isBn ? 'সতর্কতাঃ' : 'Caution:'}
            </div>
            <p className="pl-5 text-[#EE2F2F] font-bold leading-snug">
              {isBn
                ? 'লেনদেন আইডি সঠিকভাবে ইংরেজি অক্ষর ও সংখ্যায় পূরণ করতে হবে, অন্যথায় অর্ডার ব্যর্থ হবে!'
                : 'Transaction ID must contain exact English letters and digits, otherwise the order will fail.'}
            </p>
            <p className="text-[#8E95A2] leading-[1.5]">
              {isNagad || isBkash
                ? isBn
                  ? `অনুগ্রহ করে নিশ্চিত হয়ে নিন যে আপনি উপরের ${providerBn} ওয়ালেট নাম্বারে শুধুমাত্র সেন্ড মানি করছেন। অন্য কোনো নাম্বারে পাঠালে বা ক্যাশ আউট করলে টাকা যুক্ত হবে না।`
                  : `Please ensure you only send money to the ${providerEn} number above. Transfers to wrong numbers or cash-outs will not be credited.`
                : isBn
                ? 'অনুগ্রহ করে নিশ্চিত হয়ে নিন যে আপনি সঠিক নেটওয়ার্কে সঠিক পরিমাণ USDT পাঠিয়েছেন।'
                : 'Please ensure you sent the exact USDT amount on the correct network.'}
            </p>
          </div>
        </form>
      </div>

      {/* Professional Verification Status Overlay (Loading -> Green Checkmark OR Not Found) */}
      {verifyState !== 'idle' && (
        <div className="absolute inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-6">
          <div className="w-full max-w-[270px] rounded-[16px] bg-white px-6 py-7 flex flex-col items-center text-center shadow-[0_14px_38px_rgba(0,0,0,0.24)]">
            {verifyState === 'verifying' && (
              <div className="w-[56px] h-[56px] rounded-full bg-[#EFFAF5] flex items-center justify-center text-[#086943]">
                <Loader2 size={30} strokeWidth={2.4} className="animate-spin" />
              </div>
            )}
            {verifyState === 'verified' && (
              <div className="w-[56px] h-[56px] rounded-full bg-[#16A34A] flex items-center justify-center text-white shadow-[0_6px_18px_rgba(22,163,74,0.34)]">
                <Check size={32} strokeWidth={3} />
              </div>
            )}
            {verifyState === 'failed' && (
              <div className="w-[56px] h-[56px] rounded-full bg-[#FFF0F0] flex items-center justify-center text-[#E53E3E]">
                <AlertCircle size={32} strokeWidth={2.3} />
              </div>
            )}

            <h3 className="mt-4 text-[16px] font-bold text-[#1E2637]">
              {verifyState === 'verifying'
                ? isBn
                  ? 'যাচাই চলছে'
                  : 'Verifying'
                : verifyState === 'verified'
                ? isBn
                  ? 'পেমেন্ট ভেরিফাইড'
                  : 'Payment Verified'
                : isBn
                ? 'ট্রানজ্যাকশন পাওয়া যায়নি'
                : 'Transaction Not Found'}
            </h3>
            <p className="mt-1.5 text-[12.5px] text-[#6C7589] leading-[1.45]">
              {verifyMessage}
            </p>
          </div>
        </div>
      )}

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
                <span>{isBn ? 'TrxID কোথায় পাবেন?' : 'Where to find TrxID?'}</span>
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
              {isBn ? (
                <>
                  <p>১. আপনার {providerLabel} অ্যাপ খুলে &quot;সেন্ড মানি&quot; অপশনে যান।</p>
                  <p>
                    ২. উপরের নাম্বারে ({walletNumber}) ঠিক BDT {formattedAmount} সেন্ড মানি করুন।
                  </p>
                  <p>
                    ৩. পেমেন্ট সফল হলে SMS বা কনফার্মেশন পেজ থেকে ইংরেজি অক্ষর ও সংখ্যার TrxID কপি করে এখানে পেস্ট করুন এবং &quot;নিশ্চিত&quot; বাটনে ক্লিক করুন।
                  </p>
                </>
              ) : (
                <>
                  <p>1. Open your {providerLabel} app and select &quot;Send Money&quot;.</p>
                  <p>
                    2. Send exactly BDT {formattedAmount} to {walletNumber}.
                  </p>
                  <p>
                    3. Copy the alphanumeric TrxID from the SMS or confirmation screen, paste it here, and tap Confirm.
                  </p>
                </>
              )}
              <button
                type="button"
                onClick={() => setShowTrxHelp(false)}
                className="mt-2 w-full h-[38px] rounded-[8px] bg-[#086943] text-white font-semibold cursor-pointer"
              >
                {isBn ? 'বুঝেছি' : 'Got it'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
