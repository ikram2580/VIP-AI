import React, { useRef, useState } from 'react';
import { ChevronLeft, HelpCircle, ImagePlus, Video } from 'lucide-react';
import type { DepositRecord } from './DepositView';
import type { Lang } from './WinGoView';

interface SubmitReceiptViewProps {
  lang: Lang;
  record: DepositRecord;
  onConfirm: (orderId: string, trxId: string) => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

export const SubmitReceiptView: React.FC<SubmitReceiptViewProps> = ({
  lang,
  record,
  onConfirm,
  onBack,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const photoRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLInputElement>(null);

  const [trxId, setTrxId] = useState('');
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [videoName, setVideoName] = useState<string | null>(null);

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
    const cleanTrx = trxId.trim();
    if (!cleanTrx) {
      onToast(
        isBn
          ? 'অনুগ্রহ করে Transaction ID / TRX ID লিখুন'
          : 'Please enter Transaction ID / TRX ID'
      );
      return;
    }
    onConfirm(record.id, cleanTrx);
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#F7F8FF] select-none">
      {/* Pure solid white header */}
      <header className="shrink-0 h-[50px] bg-white border-b border-[#EEF0F8] px-3 flex items-center justify-between">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-9 h-9 -ml-1 flex items-center justify-center rounded-full text-[#1E2637] active:bg-[#F3F4F9] cursor-pointer"
        >
          <ChevronLeft size={24} />
        </button>
        <h1 className="text-[16.5px] font-medium text-[#1E2637]">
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
          className="w-9 h-9 -mr-1 flex items-center justify-center rounded-full text-[#2563EB] active:bg-[#EFF6FF] cursor-pointer"
        >
          <HelpCircle size={22} strokeWidth={1.8} />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
        <div>
          <label className="block text-[13.5px] font-medium text-[#1E2637] mb-1.5">
            Transaction ID / TRX ID<span className="text-[#F95959]">*</span>
          </label>
          <input
            type="text"
            placeholder={
              isBn ? 'TRX ID লিখুন' : 'Please enter content'
            }
            value={trxId}
            onChange={(e) => setTrxId(e.target.value)}
            className="w-full h-[46px] rounded-[10px] bg-white px-4 text-[14.5px] text-[#1E2637] placeholder:text-[#B4BAC8] outline-none border border-transparent focus:border-[#F95959]/40 shadow-[0_1px_4px_rgba(30,38,55,0.03)]"
          />
        </div>

        <div>
          <label className="block text-[13.5px] font-medium text-[#8C95A6] mb-1.5">
            Order Number<span className="text-[#F95959]">*</span>
          </label>
          <div className="w-full h-[46px] rounded-[10px] bg-white px-4 flex items-center text-[14px] text-[#8C95A6] shadow-[0_1px_4px_rgba(30,38,55,0.03)] overflow-hidden text-ellipsis whitespace-nowrap">
            {record.orderNumber}
          </div>
        </div>

        <div>
          <label className="block text-[13.5px] font-medium text-[#8C95A6] mb-1.5">
            Order Amount<span className="text-[#F95959]">*</span>
          </label>
          <div className="w-full h-[46px] rounded-[10px] bg-white px-4 flex items-center text-[14.5px] text-[#8C95A6] shadow-[0_1px_4px_rgba(30,38,55,0.03)]">
            {record.amount}
          </div>
        </div>

        <div>
          <label className="block text-[13.5px] font-medium text-[#1E2637] mb-2">
            Deposit proof receipt detail<span className="text-[#F95959]">*</span>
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
                <span className="text-[12px]">photo</span>
              </>
            )}
          </button>

          <div className="mt-3 text-[12px] leading-relaxed text-[#4B5565] space-y-1">
            <p className="font-semibold text-[#D93025]">
              Image Upload Guidelines
            </p>
            <p>
              Please ensure the uploaded image clearly shows the TrxID number.
            </p>
            <p>
              Uploading unrelated or inappropriate images may lead to failed
              deposit verification.
            </p>
          </div>
        </div>

        <div>
          <label className="block text-[13.5px] font-medium text-[#1E2637] mb-2">
            More than 1 Day Attach video statement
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
              {videoName ? videoName : 'Video'}
            </span>
          </button>
          <p className="mt-2 text-[11.5px] text-[#5E677A]">
            Only MP4/MOV/AVI/MKV/WMV formats are supported, and the file size
            cannot exceed 50MB.
          </p>
        </div>

        <button
          type="button"
          onClick={handleSubmit}
          className="w-full h-[46px] mt-4 rounded-full bg-gradient-to-r from-[#F95959] to-[#FF8A7A] text-white font-semibold text-[16px] shadow-[0_6px_16px_rgba(249,89,89,0.28)] active:opacity-90 cursor-pointer"
        >
          {isBn ? 'নিশ্চিত করুন' : 'Confirm'}
        </button>
      </div>
    </div>
  );
};
