import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronLeft, Loader2 } from 'lucide-react';
import type { Lang } from './WinGoView';

const DOWNLOAD_BANNER_IMG = `${import.meta.env.BASE_URL}assets/download/download-banner.jpg`;

export type DownloadButtonKind = 'quick' | 'complete';

interface DownloadPageViewProps {
  lang: Lang;
  hasDownloadedApp: boolean;
  isDownloading?: boolean;
  downloadProgress?: number;
  downloadingKind?: DownloadButtonKind | null;
  onDownloadOnce: (kind?: DownloadButtonKind) => void;
  onBack: () => void;
}

const VERSION_NOTES = [
  {
    version: 'v3.8.2',
    date: '2026-12-27',
    en: 'Added Win Go Energy Boost bonus pool, countdown beep audio, randomized withdrawal status engine, and instant cashier verification.',
    bn: 'উইন গো এনার্জি বুস্ট বোনাস পুল, কাউন্টডাউন সাউন্ড, র‍্যান্ডম উইথড্র স্ট্যাটাস এবং দ্রুত ক্যাশিয়ার ভেরিফিকেশন যুক্ত হয়েছে।',
  },
  {
    version: 'v3.7.0',
    date: '2026-12-18',
    en: 'Enhanced VIP1–VIP10 rewards, Self Service help center, and turnover waiver on lost deposits.',
    bn: 'VIP1–VIP10 বোনাস, সেলফ সার্ভিস হেল্প সেন্টার এবং লস ডিপোজিট টার্নওভার রিসেট যুক্ত হয়েছে।',
  },
  {
    version: 'v3.5.4',
    date: '2026-12-05',
    en: 'Performance improvements for faster loading, smooth scrolling, and standalone HTML support.',
    bn: 'দ্রুত লোডিং, স্মুথ স্ক্রলিং এবং সিঙ্গেল-ফাইল HTML সাপোর্ট উন্নত করা হয়েছে।',
  },
];

const BoltIcon: React.FC = () => (
  <svg
    width="15"
    height="16"
    viewBox="0 0 16 18"
    fill="none"
    aria-hidden="true"
    className="shrink-0"
  >
    <path
      d="M9.6 1L2.5 10.2H7.9L6.4 17L13.5 7.8H8.1L9.6 1Z"
      fill="#FFFFFF"
    />
  </svg>
);

const TrayDownloadIcon: React.FC = () => (
  <svg
    width="16"
    height="16"
    viewBox="0 0 20 20"
    fill="none"
    aria-hidden="true"
    className="shrink-0"
  >
    <path
      d="M10 2.5C10.55 2.5 11 2.95 11 3.5V9.1L12.75 7.35C13.14 6.96 13.77 6.96 14.16 7.35C14.55 7.74 14.55 8.37 14.16 8.76L10.71 12.21C10.32 12.6 9.68 12.6 9.29 12.21L5.84 8.76C5.45 8.37 5.45 7.74 5.84 7.35C6.23 6.96 6.86 6.96 7.25 7.35L9 9.1V3.5C9 2.95 9.45 2.5 10 2.5Z"
      fill="#FFFFFF"
    />
    <path
      d="M3.2 12.6C3.2 11.94 3.74 11.4 4.4 11.4H6.1L7.88 13.18C9.05 14.35 10.95 14.35 12.12 13.18L13.9 11.4H15.6C16.26 11.4 16.8 11.94 16.8 12.6V15.4C16.8 16.39 15.99 17.2 15 17.2H5C4.01 17.2 3.2 16.39 3.2 15.4V12.6Z"
      fill="#FFFFFF"
    />
  </svg>
);

export const DownloadPageView: React.FC<DownloadPageViewProps> = ({
  lang,
  hasDownloadedApp,
  isDownloading = false,
  downloadProgress = 0,
  downloadingKind = null,
  onDownloadOnce,
  onBack,
}) => {
  const isBn = lang === 'bn';
  const [historyOpen, setHistoryOpen] = useState(false);
  const isStandaloneHtml =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as Record<string, unknown>).__HGNICE_IS_STANDALONE__);
  const isDownloadLocked = hasDownloadedApp || isStandaloneHtml;

  const progressLabel = (fallbackEn: string, fallbackBn: string, active: boolean) => {
    if (!active) return isBn ? fallbackBn : fallbackEn;
    const pct = downloadProgress > 0 && downloadProgress <= 100 ? ` ${downloadProgress}%` : '';
    return isBn ? `ডাউনলোড হচ্ছে...${pct}` : `Downloading...${pct}`;
  };

  return (
    <div className="relative w-full h-full bg-[#F7F8FA] flex flex-col overflow-hidden select-none">
      {/* Pure white top bar matching screenshot */}
      <header className="relative shrink-0 h-[50px] bg-white flex items-center justify-center px-3 border-b border-[#EFEFEF]">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full text-[#222834] active:bg-black/5 cursor-pointer"
        >
          <ChevronLeft size={23} strokeWidth={1.9} />
        </button>
        <h1 className="text-[18px] font-normal text-[#1E232E] tracking-[0.005em]">
          {isBn ? 'ডাউনলোড পেজ' : 'Download page'}
        </h1>
      </header>

      {/* Main content area */}
      <div className="flex-1 w-full overflow-y-auto px-3 pt-3 pb-24 bg-[#F7F8FA] smooth-scroll">
        {/* Blue games trophy banner */}
        <div className="w-full rounded-[12px] overflow-hidden bg-[#2F5EF7] shadow-[0_2px_10px_rgba(47,94,247,0.12)]">
          <img
            src={DOWNLOAD_BANNER_IMG}
            alt="Download popular app games"
            draggable={false}
            decoding="sync"
            className="block w-full h-auto object-cover pointer-events-none select-none"
          />
        </div>

        {/* Exact pill buttons stacked cleanly */}
        <div className="mt-7 flex flex-col items-center gap-[18px] px-[26px]">
          {!isDownloadLocked ? (
            <>
              {/* 1. Quick installation — warm gold pill */}
              <button
                type="button"
                disabled={isDownloading}
                onClick={() => onDownloadOnce('quick')}
                className={`relative w-full h-[46px] rounded-full bg-[#F7BC14] text-white font-medium text-[15.5px] flex items-center justify-center gap-2 transition-transform overflow-hidden ${
                  isDownloading
                    ? downloadingKind === 'quick'
                      ? 'opacity-95 cursor-wait'
                      : 'opacity-55 cursor-not-allowed'
                    : 'active:scale-[0.98] cursor-pointer shadow-[0_3px_10px_rgba(247,188,20,0.22)]'
                }`}
              >
                {isDownloading && downloadingKind === 'quick' && downloadProgress > 0 && (
                  <span
                    className="absolute inset-y-0 left-0 bg-black/10 transition-[width] duration-150"
                    style={{ width: `${Math.min(100, downloadProgress)}%` }}
                  />
                )}
                <span className="relative z-10 flex items-center gap-2">
                  {isDownloading && downloadingKind === 'quick' ? (
                    <Loader2 size={17} className="animate-spin text-white" />
                  ) : (
                    <BoltIcon />
                  )}
                  <span>
                    {progressLabel(
                      'Quick installation',
                      'দ্রুত ইনস্টলেশন',
                      isDownloading && downloadingKind === 'quick'
                    )}
                  </span>
                </span>
              </button>

              {/* 2. Complete Installation — coral-red pill */}
              <button
                type="button"
                disabled={isDownloading}
                onClick={() => onDownloadOnce('complete')}
                className={`relative w-full h-[46px] rounded-full bg-[#FB5E5E] text-white font-medium text-[15.5px] flex items-center justify-center gap-2 transition-transform overflow-hidden ${
                  isDownloading
                    ? downloadingKind === 'complete'
                      ? 'opacity-95 cursor-wait'
                      : 'opacity-55 cursor-not-allowed'
                    : 'active:scale-[0.98] cursor-pointer shadow-[0_3px_10px_rgba(251,94,94,0.22)]'
                }`}
              >
                {isDownloading && downloadingKind === 'complete' && downloadProgress > 0 && (
                  <span
                    className="absolute inset-y-0 left-0 bg-black/10 transition-[width] duration-150"
                    style={{ width: `${Math.min(100, downloadProgress)}%` }}
                  />
                )}
                <span className="relative z-10 flex items-center gap-2">
                  {isDownloading && downloadingKind === 'complete' ? (
                    <Loader2 size={17} className="animate-spin text-white" />
                  ) : (
                    <TrayDownloadIcon />
                  )}
                  <span>
                    {progressLabel(
                      'Complete Installation',
                      'সম্পূর্ণ ইনস্টলেশন',
                      isDownloading && downloadingKind === 'complete'
                    )}
                  </span>
                </span>
              </button>
            </>
          ) : (
            <div className="w-full rounded-[14px] bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3.5 flex items-start gap-2.5 text-[#065F46]">
              <CheckCircle2 size={20} className="text-[#10B981] shrink-0 mt-0.5" />
              <div className="text-[12.5px] leading-snug">
                <div className="font-semibold text-[#065F46]">
                  {isBn
                    ? 'একবার ডাউনলোড সম্পন্ন হয়েছে'
                    : 'One-time download completed'}
                </div>
                <p className="mt-0.5 text-[#047857]">
                  {isStandaloneHtml
                    ? isBn
                      ? 'এই অফলাইন অ্যাপ ফাইল থেকে পুনরায় ডাউনলোড করা যাবে না।'
                      : 'Downloads are disabled inside the exported offline app file.'
                    : isBn
                    ? 'আপনি ইতিমধ্যে এই প্রিভিউ থেকে একবার ডাউনলোড করেছেন। দ্বিতীয়বার ডাউনলোড বন্ধ রাখা হয়েছে।'
                    : 'This preview allows only one HTML download. Repeat downloads are disabled.'}
                </p>
              </div>
            </div>
          )}

          {/* 3. Version history — sky-blue expandable pill */}
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className="w-full h-[46px] rounded-full bg-[#53B4FC] text-white font-medium text-[15.5px] flex items-center justify-center gap-2 shadow-[0_3px_10px_rgba(83,180,252,0.22)] active:scale-[0.98] transition-transform cursor-pointer"
          >
            <TrayDownloadIcon />
            <span>{isBn ? 'ভার্সন হিস্ট্রি' : 'Version history'}</span>
            <ChevronDown
              size={16}
              strokeWidth={2.2}
              className={`transition-transform duration-200 -ml-0.5 ${
                historyOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {historyOpen && (
            <div className="w-full rounded-[14px] border border-[#E5E7EB] bg-white p-3.5 flex flex-col gap-3 shadow-[0_2px_8px_rgba(15,23,42,0.04)]">
              {VERSION_NOTES.map((item) => (
                <div
                  key={item.version}
                  className="border-b border-[#F1F5F9] last:border-b-0 pb-2.5 last:pb-0"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-bold text-[#1E293B]">
                      {item.version}
                    </span>
                    <span className="text-[11px] text-[#64748B]">{item.date}</span>
                  </div>
                  <p className="mt-1 text-[12px] text-[#475569] leading-relaxed">
                    {isBn ? item.bn : item.en}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

