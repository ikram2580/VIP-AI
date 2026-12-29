import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  ChevronLeft,
  HelpCircle,
  ImagePlus,
  Loader2,
  Video,
} from 'lucide-react';
import type { DepositRecord } from './DepositView';
import {
  getNextNotFoundMessage,
  isTrxAlreadyUsed,
  validateTrxId,
  verifyTrxOnGateway,
} from './DepositCashierView';
import type { Lang } from './WinGoView';

interface SubmitReceiptViewProps {
  lang: Lang;
  record: DepositRecord;
  usedTrxIds?: string[];
  onConfirm: (orderId: string, trxId: string) => void;
  onFailedTrx: (orderId: string, trxId: string, reason: string) => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

export const SubmitReceiptView: React.FC<SubmitReceiptViewProps> = ({
  lang,
  record,
  usedTrxIds = [],
  onConfirm,
  onFailedTrx,
  onBack,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const photoRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const timerRef = useRef<number | null>(null);
  const followRef = useRef<number | null>(null);

  const [trxId, setTrxId] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [videoName, setVideoName] = useState<string | null>(null);
  const [verifyState, setVerifyState] = useState<
    'idle' | 'verifying' | 'verified' | 'failed'
  >('idle');
  const [verifyMessage, setVerifyMessage] = useState('');

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearTimeout(timerRef.current);
      if (followRef.current) window.clearTimeout(followRef.current);
    };
  }, []);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      onToast(
        isBn ? 'ছবির সাইজ ১০MB এর কম হতে হবে' : 'Image size must be under 10MB'
      );
      return;
    }
    const url = URL.createObjectURL(file);
    setPhotoPreview(url);
    onToast(isBn ? 'ছবি যুক্ত করা হয়েছে' : 'Receipt photo attached');
  };

  const handleVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      onToast(
        isBn
          ? 'ভিডিও সাইজ ৫০MB এর বেশি হতে পারবে না'
          : 'Video size cannot exceed 50MB'
      );
      return;
    }
    setVideoName(file.name);
    onToast(isBn ? 'ভিডিও যুক্ত করা হয়েছে' : 'Video statement attached');
  };

  const handleSubmit = () => {
    if (verifyState !== 'idle') return;
    const res = validateTrxId(trxId, record.method);
    if (!res.ok) {
      onToast(isBn ? res.errorBn : res.errorEn);
      return;
    }
    if (isTrxAlreadyUsed(res.cleaned, usedTrxIds)) {
      const dupMsg = isBn
        ? 'ট্রানজেকশন ইতিমধ্যে ব্যবহৃত হয়েছে।'
        : 'This transaction ID has already been used.';
      onToast(dupMsg);
      return;
    }
    setVerifyState('verifying');
    setVerifyMessage(
      isBn ? 'ট্রানজ্যাকশন যাচাই করা হচ্ছে...' : 'Verifying transaction...'
    );

    timerRef.current = window.setTimeout(() => {
      if (isTrxAlreadyUsed(res.cleaned, usedTrxIds)) {
        const dupMsg = isBn
          ? 'ট্রানজেকশন ইতিমধ্যে ব্যবহৃত হয়েছে।'
          : 'This transaction ID has already been used.';
        setVerifyState('failed');
        setVerifyMessage(dupMsg);
        followRef.current = window.setTimeout(() => {
          setVerifyState('idle');
        }, 1500);
        return;
      }
      const matched = verifyTrxOnGateway(res.cleaned, usedTrxIds);
      if (matched) {
        setVerifyState('verified');
        setVerifyMessage(
          isBn ? 'ভেরিফাইড! পেমেন্ট যুক্ত হচ্ছে...' : 'Verified! Crediting balance...'
        );
        followRef.current = window.setTimeout(() => {
          onConfirm(record.id, res.cleaned);
        }, 1050);
      } else {
        const failMsg = getNextNotFoundMessage(lang);
        setVerifyState('failed');
        setVerifyMessage(failMsg);
        followRef.current = window.setTimeout(() => {
          onFailedTrx(record.id, res.cleaned, failMsg);
        }, 1450);
      }
    }, 1150);
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FF] select-none overflow-hidden">
      {/* Pure solid white header */}
      <header className="relative shrink-0 h-[50px] bg-white border-b border-[#EEF0F8] px-3 flex items-center justify-between">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-9 h-9 -ml-1 flex items-center justify-center rounded-full text-[#1E2637] active:bg-[#F3F4F9] cursor-pointer z-10"
        >
          <ChevronLeft size={24} />
        </button>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-[16.5px] font-medium text-[#1E2637] whitespace-nowrap">
          {isBn ? 'ডিপোজিট রসিদ জমা দিন' : 'Deposit Not Received'}
        </h1>
        <button
          type="button"
          aria-label="Help"
          onClick={() =>
            onToast(
              isBn
                ? 'সঠিক TRX ID ও স্পষ্ট রসিদের ছবি দিন'
                : 'Enter exact TRX ID and upload a clear receipt photo'
            )
          }
          className="w-9 h-9 -mr-1 flex items-center justify-center rounded-full text-[#2563EB] active:bg-[#EFF6FF] cursor-pointer z-10"
        >
          <HelpCircle size={22} strokeWidth={1.8} />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        <div>
          <label className="block text-[13.5px] font-medium text-[#1E2637] mb-1.5">
            {isBn ? 'ট্রানজ্যাকশন আইডি (TRX ID)' : 'Transaction ID / TRX ID'}
            <span className="text-[#F95959]">*</span>
          </label>
          <input
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder={isBn ? 'TRX ID লিখুন' : 'Enter transaction ID'}
            value={trxId}
            onChange={(e) =>
              setTrxId(e.target.value.replace(/[^A-Za-z0-9]/g, '').toUpperCase())
            }
            className="w-full h-[46px] rounded-[10px] bg-white px-4 text-[14.5px] text-[#1E2637] placeholder:text-[#B4BAC8] outline-none border border-transparent focus:border-[#F95959]/40 shadow-[0_1px_4px_rgba(30,38,55,0.03)]"
          />
        </div>

        <div>
          <label className="block text-[13.5px] font-medium text-[#8C95A6] mb-1.5">
            {isBn ? 'অর্ডার নাম্বার' : 'Order Number'}
            <span className="text-[#F95959]">*</span>
          </label>
          <div className="w-full h-[46px] rounded-[10px] bg-white px-4 flex items-center text-[14px] text-[#8C95A6] shadow-[0_1px_4px_rgba(30,38,55,0.03)] overflow-hidden text-ellipsis whitespace-nowrap tabular-nums">
            {record.orderNumber}
          </div>
        </div>

        <div>
          <label className="block text-[13.5px] font-medium text-[#8C95A6] mb-1.5">
            {isBn ? 'অর্ডারের পরিমাণ' : 'Order Amount'}
            <span className="text-[#F95959]">*</span>
          </label>
          <div className="w-full h-[46px] rounded-[10px] bg-white px-4 flex items-center text-[14.5px] text-[#8C95A6] shadow-[0_1px_4px_rgba(30,38,55,0.03)] tabular-nums">
            ৳{record.amount.toFixed(2)}
          </div>
        </div>

        <div>
          <label className="block text-[13.5px] font-medium text-[#1E2637] mb-2">
            {isBn ? 'ডিপোজিট প্রমাণের রসিদ' : 'Deposit proof receipt detail'}
            <span className="text-[#F95959]">*</span>
          </label>
          <input
            ref={photoRef}
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => photoRef.current?.click()}
            className="w-[104px] h-[104px] rounded-[10px] bg-white shadow-[0_2px_8px_rgba(30,38,55,0.06)] flex flex-col items-center justify-center gap-1.5 text-[#8C95A6] overflow-hidden cursor-pointer active:bg-[#F7F8FF]"
          >
            {photoPreview ? (
              <img
                src={photoPreview}
                alt="Receipt preview"
                className="w-full h-full object-cover"
              />
            ) : (
              <>
                <ImagePlus size={26} strokeWidth={1.7} />
                <span className="text-[12px]">{isBn ? 'ছবি' : 'photo'}</span>
              </>
            )}
          </button>

          <div className="mt-3 text-[12px] leading-relaxed text-[#4B5565] space-y-1">
            <p className="font-semibold text-[#D93025]">
              {isBn ? 'ছবি আপলোডের নির্দেশনা' : 'Image Upload Guidelines'}
            </p>
            <p>
              {isBn
                ? 'আপলোড করা ছবিতে TrxID নাম্বারটি স্পষ্টভাবে দেখা যাচ্ছে কিনা নিশ্চিত করুন।'
                : 'Please ensure the uploaded image clearly shows the TrxID number.'}
            </p>
            <p>
              {isBn
                ? 'অসম্পর্কিত বা অস্পষ্ট ছবি দিলে ভেরিফিকেশন ব্যর্থ হতে পারে।'
                : 'Uploading unrelated or inappropriate images may lead to failed deposit verification.'}
            </p>
          </div>
        </div>

        <div>
          <label className="block text-[13.5px] font-medium text-[#1E2637] mb-2">
            {isBn
              ? '১ দিনের বেশি হলে ভিডিও যুক্ত করুন'
              : 'More than 1 Day Attach video statement'}
          </label>
          <input
            ref={videoRef}
            type="file"
            accept="video/mp4,video/quicktime,video/x-msvideo,video/x-matroska,video/x-ms-wmv,video/*"
            onChange={handleVideoChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => videoRef.current?.click()}
            className="w-[104px] h-[104px] rounded-[10px] bg-white shadow-[0_2px_8px_rgba(30,38,55,0.06)] flex flex-col items-center justify-center gap-1.5 px-2 text-[#8C95A6] cursor-pointer active:bg-[#F7F8FF]"
          >
            <Video size={26} strokeWidth={1.7} />
            <span className="text-[12px] font-medium truncate max-w-full">
              {videoName ? videoName : isBn ? 'ভিডিও' : 'Video'}
            </span>
          </button>
          <p className="mt-2 text-[11.5px] text-[#5E677A]">
            {isBn
              ? 'শুধুমাত্র MP4/MOV/AVI/MKV/WMV ফরম্যাট সাপোর্টেড (সর্বোচ্চ ৫০MB)।'
              : 'Only MP4/MOV/AVI/MKV/WMV formats are supported, max 50MB.'}
          </p>
        </div>

        <button
          type="button"
          disabled={verifyState !== 'idle'}
          onClick={handleSubmit}
          className="w-full h-[46px] mt-4 rounded-full bg-gradient-to-r from-[#F95959] to-[#FF8A7A] text-white font-semibold text-[16px] shadow-[0_6px_16px_rgba(249,89,89,0.28)] active:opacity-90 cursor-pointer disabled:opacity-55"
        >
          {isBn ? 'নিশ্চিত করুন' : 'Confirm'}
        </button>
      </div>

      {/* Verification Overlay */}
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
                : verifyMessage.includes('ব্যবহৃত') || verifyMessage.includes('already been used')
                ? isBn
                  ? 'ট্রানজেকশন ইতিমধ্যে ব্যবহৃত'
                  : 'Transaction Already Used'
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
    </div>
  );
};
