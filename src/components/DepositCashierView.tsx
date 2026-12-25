import React, { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, Copy, Info, X, ZoomIn } from 'lucide-react';
import type { DepositRecord } from './DepositView';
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
const BKASH_GUIDE_IMG = `${BASE}assets/bkash-cashout-guide.jpg`;

interface DepositCashierViewProps {
  lang: Lang;
  record: DepositRecord;
  onConfirmTrx: (orderId: string, trxId: string) => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

function toBnDigits(input: string | number): string {
  const map = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];
  return String(input).replace(/\d/g, (d) => map[Number(d)]);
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
  lang,
  record,
  onConfirmTrx,
  onBack,
  onToast,
}) => {
  const [pageLang, setPageLang] = useState<'bn' | 'en'>(lang === 'en' ? 'en' : 'bn');
  const [trxId, setTrxId] = useState(record.trxId ?? '');
  const [copied, setCopied] = useState(false);
  const [showTrxHelp, setShowTrxHelp] = useState(false);
  const [showGuideZoom, setShowGuideZoom] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Fixed 10-minute expiry window computed once per order open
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

  const isBn = pageLang === 'bn';
  const isNagad = record.method === 'nagad';
  const isBkash = record.method === 'bkash';

  const walletNumber = isNagad
    ? NAGAD_NUMBER
    : isBkash
    ? BKASH_NUMBER
    : USDT_TRC20_ADDRESS;

  const formattedAmount = isNagad
    ? record.amount.toFixed(2)
    : Number.isInteger(record.amount)
    ? String(record.amount)
    : record.amount.toFixed(2);
  const displayAmount = isBn && isBkash ? toBnDigits(formattedAmount) : formattedAmount;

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
      isBn
        ? `${isNagad ? 'নগদ' : isBkash ? 'বিকাশ' : 'USDT'} নাম্বার কপি হয়েছে`
        : `${isNagad ? 'Nagad' : isBkash ? 'bKash' : 'USDT'} number copied`
    );
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trxId.trim().toUpperCase();
    if (!cleaned || cleaned.length < 6) {
      setErrorMsg(
        isBn
          ? 'অনুগ্রহ করে সঠিক TrxID নাম্বার লিখুন (কমপক্ষে ৬ অক্ষর)'
          : 'Please enter a valid TrxID (at least 6 characters)'
      );
      return;
    }
    setErrorMsg('');
    onConfirmTrx(record.id, cleaned);
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-white overflow-hidden select-none">
      {/* Top utility bar matching bKash & Nagad cashier screenshots */}
      <div className="shrink-0 bg-white px-3 h-[44px] flex items-center justify-between border-b border-[#EFEFEF]">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="flex items-center gap-0.5 text-[#1E2637] text-[13.5px] font-medium cursor-pointer active:opacity-70"
        >
          <ChevronLeft size={21} strokeWidth={2.2} />
          <span>{isBn ? 'ফিরে যান' : 'Back'}</span>
        </button>

        {isBkash ? (
          <button
            type="button"
            onClick={() =>
              onToast(
                isBn
                  ? `স্ট্যাটাস: পেমেন্টের অপেক্ষায় (${mins}:${secs})`
                  : `Status: Waiting for payment (${mins}:${secs})`
              )
            }
            className="h-[30px] px-3 rounded-[4px] border border-[#E2E4EA] bg-white text-[12px] font-medium text-[#333B4A] cursor-pointer active:bg-[#F5F6FA]"
          >
            {isBn ? 'স্ট্যাটাস রিফ্রেশ করুন' : 'Refresh status'}
          </button>
        ) : (
          <span className="text-[11.5px] text-[#6B7280] tabular-nums">
            {isBn ? `সময় বাকি: ${mins}:${secs}` : `Time left: ${mins}:${secs}`}
          </span>
        )}
      </div>

      {/* Scrollable Checkout Body */}
      <div className="flex-1 overflow-y-auto pb-8">
        {/* Deep Green PAY SERVICE Header matching 32f63d0d.jpg & 78ca2e8e.jpg */}
        <div className="bg-[#086943] px-4 py-3.5 text-white flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[22px] font-bold leading-tight tracking-tight tabular-nums">
              {isNagad || isBkash ? `BDT ${displayAmount}` : `৳${formattedAmount}`}
            </div>
            <div className="mt-1 text-[13px] font-semibold text-white/95 leading-snug">
              {isNagad
                ? isBn
                  ? 'কম বা বেশি সেন্ড মানি করবেন না'
                  : 'Do not send more or less'
                : isBkash
                ? isBn
                  ? 'কম বা বেশি ক্যাশআউট করবেন না'
                  : 'Do not cash out more or less'
                : isBn
                ? 'সঠিক পরিমাণ ট্রান্সফার করুন'
                : 'Transfer exact amount'}
            </div>
          </div>

          <div className="flex flex-col items-end gap-2 shrink-0">
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-[5px] bg-white text-[#086943] font-extrabold text-[12px] tracking-tight">
                PAY
              </span>
              <span className="text-[13px] font-medium tracking-[0.14em] text-white/95">
                SERVICE
              </span>
            </div>

            {isNagad && (
              <div className="inline-flex rounded-[5px] overflow-hidden border border-white/25 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setPageLang('en')}
                  className={`px-2 py-0.5 cursor-pointer ${
                    !isBn ? 'bg-white text-[#086943]' : 'bg-white/20 text-white'
                  }`}
                >
                  EN
                </button>
                <button
                  type="button"
                  onClick={() => setPageLang('bn')}
                  className={`px-2 py-0.5 cursor-pointer ${
                    isBn ? 'bg-white text-[#086943]' : 'bg-white/20 text-white'
                  }`}
                >
                  ভাষা
                </button>
              </div>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="px-4 pt-4 space-y-3.5">
          {/* Red Amount Warning Notice */}
          <p className="text-[#EE2F2F] text-[15px] font-semibold leading-[1.45]">
            {isBn
              ? isNagad
                ? `আপনি যদি টাকার পরিমাণ পরিবর্তন করেন ( BDT ${displayAmount} ), আপনি ক্রেডিট পেতে সক্ষম হবেন না।`
                : `আপনি যদি টাকার পরিমাণ পরিবর্তন করেন (BDT ${displayAmount}), আপনি ক্রেডিট পেতে সক্ষম হবেন না।`
              : `If you change the amount (BDT ${formattedAmount}), you will not be able to receive credit.`}
          </p>

          {/* bKash: Pink Brand Banner comes ABOVE Wallet No (exact match to 78ca2e8e.jpg) */}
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
                BKASH Deposit
              </span>
            </div>
          )}

          {/* Wallet Number Block */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1 text-[14.5px] font-bold text-[#141A24]">
              <span>{isBkash ? 'Wallet No' : isBn ? 'ওয়ালেট নং' : 'Wallet No'}</span>
              <span className="text-[#D9008D] font-bold">*</span>
            </div>

            <p className="text-[13.5px] font-medium text-[#1F242E] leading-snug">
              {isNagad ? (
                isBn ? (
                  'এই NAGAD নাম্বারে শুধুমাত্র সেন্ড মানি গ্রহণ করা হয়'
                ) : (
                  'Only Send Money is accepted on this NAGAD number'
                )
              ) : isBkash ? (
                isBn ? (
                  <>
                    এই বিকাশ এজেন্ট অ্যাকাউন্টে অর্থ প্রদান করতে{' '}
                    <span className="text-[#EE2F2F] font-bold">ক্যাশ আউট</span>{' '}
                    ব্যবহার করুন
                  </>
                ) : (
                  <>
                    Use <span className="text-[#EE2F2F] font-bold">Cash Out</span>{' '}
                    to pay this bKash agent account
                  </>
                )
              ) : isBn ? (
                'এই USDT (TRC20) অ্যাড্রেসে সঠিক পরিমাণ পাঠান'
              ) : (
                'Send the exact amount to this USDT (TRC20) address'
              )}
            </p>

            {/* Copyable Number Box with exact user-provided Nagad / bKash number */}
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

          {/* Nagad Visual Guide: Send Money (OK) vs Cash Out (X) + Coral Brand Banner (32f63d0d.jpg) */}
          {isNagad && (
            <>
              <div className="grid grid-cols-2 gap-4 pt-1 pb-0.5 px-3">
                <div className="flex flex-col items-center">
                  <img
                    src={NAGAD_SEND_IMG}
                    alt="Send Money"
                    draggable={false}
                    className="w-[74px] h-[68px] object-contain pointer-events-none select-none"
                  />
                  <span className="mt-1 text-[14.5px] font-bold text-[#E11D25]">
                    {isBn ? 'সেন্ড মানি' : 'Send Money'}
                  </span>
                </div>
                <div className="flex flex-col items-center">
                  <img
                    src={NAGAD_CASHOUT_NO_IMG}
                    alt="Do not Cash Out"
                    draggable={false}
                    className="w-[78px] h-[68px] object-contain pointer-events-none select-none"
                  />
                  <span className="mt-1 text-[14.5px] font-bold text-[#086943]">
                    {isBn ? 'ক্যাশ আউট' : 'Cash Out'}
                  </span>
                </div>
              </div>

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
                  <span className="text-white text-[18px] font-bold tracking-tight">
                    NAGAD Deposit
                  </span>
                </div>
              </div>
            </>
          )}

          {/* bKash Visual Guide: Real Screenshot-Cropped 8-Icon Menu with Red Box on Cash Out (78ca2e8e.jpg) */}
          {isBkash && (
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => setShowGuideZoom(true)}
                className="relative w-full rounded-[12px] border border-[#EDF0F6] overflow-hidden bg-white p-1.5 cursor-pointer active:opacity-90"
              >
                <img
                  src={BKASH_GUIDE_IMG}
                  alt="Select Cash Out in bKash"
                  draggable={false}
                  className="w-full h-auto rounded-[8px] object-contain pointer-events-none select-none"
                />
                <span className="absolute right-3 bottom-3 w-7 h-7 rounded-full bg-black/55 text-white flex items-center justify-center">
                  <ZoomIn size={15} />
                </span>
              </button>
              <div className="text-right">
                <button
                  type="button"
                  onClick={() => setShowGuideZoom(true)}
                  className="text-[11.5px] text-[#7A8499] cursor-pointer active:opacity-75"
                >
                  {isBn ? 'ছবিতে ট্যাপ করে বড় করুন' : 'Tap image to zoom'}
                </button>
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
                USDT Deposit ({record.channel})
              </span>
            </div>
          )}

          {/* TrxID Input Section */}
          <div className="pt-1 space-y-2">
            <label
              htmlFor="cashier-trx-input"
              className="block text-[14.5px] font-bold text-[#141A24]"
            >
              {isNagad ? (
                isBn ? (
                  <>
                    সেন্ড মানি TrxID নাম্বারটি লিখুন{' '}
                    <span className="text-[#EE2F2F]">* (প্রয়োজন)</span>
                  </>
                ) : (
                  <>
                    Enter Send Money TrxID{' '}
                    <span className="text-[#EE2F2F]">* (Required)</span>
                  </>
                )
              ) : isBkash ? (
                isBn ? (
                  <>
                    ক্যাশআউটের TrxID নাম্বারটি লিখুন{' '}
                    <span className="text-[#EE2F2F]">(প্রয়োজন)</span>
                  </>
                ) : (
                  <>
                    Enter Cash Out TrxID{' '}
                    <span className="text-[#EE2F2F]">(Required)</span>
                  </>
                )
              ) : isBn ? (
                <>
                  ট্রানজেকশন Hash/TxID লিখুন{' '}
                  <span className="text-[#EE2F2F]">(প্রয়োজন)</span>
                </>
              ) : (
                <>
                  Enter TxHash / TrxID{' '}
                  <span className="text-[#EE2F2F]">(Required)</span>
                </>
              )}
            </label>

            {isNagad && (
              <div className="text-center">
                <button
                  type="button"
                  onClick={() => setShowTrxHelp(true)}
                  className="text-[13.5px] font-semibold text-[#119C96] cursor-pointer active:opacity-75"
                >
                  {isBn
                    ? 'কিভাবে TrxID পেতে হয় তা দেখতে ক্লিক করুন'
                    : 'Click here to see how to get TrxID'}
                </button>
              </div>
            )}

            <input
              id="cashier-trx-input"
              type="text"
              autoComplete="off"
              placeholder={
                isBn ? 'TrxID অবশ্যই পূরণ করতে হবে!' : 'TrxID is required!'
              }
              value={trxId}
              onChange={(e) => {
                setTrxId(e.target.value);
                if (errorMsg) setErrorMsg('');
              }}
              className="w-full h-[46px] rounded-[8px] border-[1.6px] border-[#D93832] px-3.5 text-center text-[15px] font-medium text-[#1E2637] placeholder:text-[#9CA3AF] placeholder:font-normal outline-none focus:ring-2 focus:ring-[#EE2F2F]/20"
            />
            {errorMsg && (
              <p className="text-[12px] text-[#EE2F2F] font-medium text-center">
                {errorMsg}
              </p>
            )}
          </div>

          {/* Expiry Row matching 71b8a0ff.jpg */}
          {isNagad && (
            <div className="flex items-center gap-2 text-[13.5px] pt-0.5">
              <span className="font-bold text-[#141A24]">
                {isBn ? 'মেয়াদ শেষঃ' : 'Expires at:'}
              </span>
              <span className="font-bold text-[#EE2F2F] tabular-nums">
                {expiryText}
              </span>
            </div>
          )}

          {/* Outlined Confirm Button matching 71b8a0ff.jpg & 12ac10b8.jpg */}
          <div className="pt-2 flex justify-center">
            <button
              type="submit"
              className="min-w-[132px] h-[42px] px-7 rounded-[8px] border border-[#5B6472] bg-white text-[#141A24] text-[15.5px] font-semibold cursor-pointer active:bg-[#F3F4F6] transition-colors"
            >
              {isBn ? 'নিশ্চিত' : 'Confirm'}
            </button>
          </div>

          {/* Caution Warning Block matching 71b8a0ff.jpg & 12ac10b8.jpg */}
          <div className="pt-3 space-y-2 text-[13px]">
            <div className="font-bold text-[#141A24] text-[14px]">
              {isBn ? 'সতর্কতাঃ' : 'Warning:'}
            </div>
            <p className="pl-5 text-[#EE2F2F] font-bold leading-snug">
              {isBn
                ? 'লেনদেন আইডি সঠিকভাবে পূরণ করতে হবে, অন্যথায় স্কোর ব্যর্থ হবে!'
                : 'Transaction ID must be filled in correctly, otherwise the order will fail!'}
            </p>
            <p className="text-[#8E95A2] leading-[1.5]">
              {isNagad
                ? isBn
                  ? 'অনুগ্রহ করে নিশ্চিত হয়ে নিন যে আপনি NAGAD deposit ওয়ালেট নাম্বারে সেন্ড মানি করছেন। এই নাম্বারের অন্য কোনো ওয়ালেট থেকে সেন্ড মানি করলে সেই টাকা পাওয়ার কোনো সম্ভাবনা নাই।'
                  : 'Please make sure you are sending money to the NAGAD deposit wallet number shown above. Transfers sent to any other number cannot be credited.'
                : isBkash
                ? isBn
                  ? 'অনুগ্রহ করে নিশ্চিত হয়ে নিন যে আপনি BKASH deposit ওয়ালেট নাম্বারে ক্যাশ আউট করছেন। এই নাম্বারের অন্য কোনো ওয়ালেট থেকে ক্যাশ আউট করলে সেই টাকা পাওয়ার কোনো সম্ভাবনা নাই।'
                  : 'Please make sure you are cashing out to the BKASH deposit agent number shown above. Transfers sent to any other number cannot be credited.'
                : isBn
                ? 'অনুগ্রহ করে নিশ্চিত হয়ে নিন যে আপনি সঠিক নেটওয়ার্কে সঠিক পরিমাণ USDT পাঠিয়েছেন।'
                : 'Please make sure you transferred the exact USDT amount on the selected network.'}
            </p>
          </div>
        </form>
      </div>

      {/* TrxID Help Modal (Nagad) */}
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
                <span>{isBn ? 'TrxID কোথায় পাবেন?' : 'How to find TrxID'}</span>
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
              <p>
                {isBn
                  ? `১. আপনার নগদ অ্যাপ খুলে "সেন্ড মানি" অপশনে যান।`
                  : '1. Open your Nagad app and select "Send Money".'}
              </p>
              <p>
                {isBn
                  ? `২. উপরের নাম্বারে (${NAGAD_NUMBER}) ঠিক BDT ${formattedAmount} পাঠান।`
                  : `2. Send exact BDT ${formattedAmount} to ${NAGAD_NUMBER}.`}
              </p>
              <p>
                {isBn
                  ? '৩. পেমেন্ট সফল হলে কনফার্মেশন পেজ বা SMS থেকে TrxID কপি করে এখানে পেস্ট করুন এবং "নিশ্চিত" বাটনে ক্লিক করুন।'
                  : '3. Copy the TrxID from the confirmation screen or SMS, paste it above, and tap "Confirm".'}
              </p>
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

      {/* bKash Cash Out Guide Zoom Lightbox */}
      {showGuideZoom && (
        <div
          onClick={() => setShowGuideZoom(false)}
          className="absolute inset-0 z-50 bg-black/80 flex flex-col items-center justify-center p-4"
        >
          <img
            src={BKASH_GUIDE_IMG}
            alt="bKash Cash Out Guide"
            className="w-full max-w-[380px] rounded-[12px] bg-white p-2 shadow-2xl"
          />
          <button
            type="button"
            onClick={() => setShowGuideZoom(false)}
            className="mt-4 w-9 h-9 rounded-full border-2 border-white text-white flex items-center justify-center cursor-pointer"
          >
            <X size={20} />
          </button>
        </div>
      )}
    </div>
  );
};
