import React, { useState } from 'react';
import { CheckCircle2, ChevronDown, ChevronLeft, Download, Zap } from 'lucide-react';
import type { Lang } from './WinGoView';

const DOWNLOAD_BANNER_IMG = `${import.meta.env.BASE_URL}assets/download/download-banner.jpg`;

interface DownloadPageViewProps {
  lang: Lang;
  hasDownloadedApp: boolean;
  onDownloadOnce: () => void;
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

export const DownloadPageView: React.FC<DownloadPageViewProps> = ({
  lang,
  hasDownloadedApp,
  onDownloadOnce,
  onBack,
}) => {
  const isBn = lang === 'bn';
  const [historyOpen, setHistoryOpen] = useState(false);
  const isStandaloneHtml =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as Record<string, unknown>).__HGNICE_IS_STANDALONE__);
  const isDownloadLocked = hasDownloadedApp || isStandaloneHtml;

  return (
    <div className="relative w-full h-full bg-[#FFFFFF] flex flex-col overflow-hidden select-none">
      {/* Pure white header matching c42dc543.jpg */}
      <header className="relative shrink-0 h-[50px] bg-white flex items-center justify-center px-3 border-b border-[#F3F4F6]">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full text-[#1F2937] active:bg-black/5 cursor-pointer"
        >
          <ChevronLeft size={24} strokeWidth={2} />
        </button>
        <h1 className="text-[18px] font-medium text-[#181D27] tracking-[0.01em]">
          {isBn ? 'ডাউনলোড পেজ' : 'Download page'}
        </h1>
      </header>

      {/* Main content */}
      <div className="flex-1 w-full overflow-y-auto px-3 pt-3 pb-24 bg-white">
        {/* Exact cropped blue hero banner from c42dc543.jpg */}
        <div className="w-full rounded-[12px] overflow-hidden">
          <img
            src={DOWNLOAD_BANNER_IMG}
            alt="Download popular app games"
            draggable={false}
            className="block w-full h-auto object-cover pointer-events-none select-none"
          />
        </div>

        {/* 3 exact pill buttons — strict single-use HTML download lock */}
        <div className="mt-7 flex flex-col items-center gap-[18px] px-7">
          {!isDownloadLocked ? (
            <>
              {/* 1. Quick installation — yellow-gold pill */}
              <button
                type="button"
                onClick={onDownloadOnce}
                className="w-full h-[46px] rounded-full bg-gradient-to-r from-[#F9B916] to-[#F5AF19] text-white font-semibold text-[15.5px] flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(245,175,25,0.28)] active:scale-[0.98] transition-transform cursor-pointer"
              >
                <Zap size={17} strokeWidth={2.4} fill="white" className="text-white" />
                <span>{isBn ? 'দ্রুত ইনস্টলেশন (HTML)' : 'Quick installation'}</span>
              </button>

              {/* 2. Complete Installation — coral-red pill */}
              <button
                type="button"
                onClick={onDownloadOnce}
                className="w-full h-[46px] rounded-full bg-gradient-to-r from-[#F95959] to-[#FB6868] text-white font-semibold text-[15.5px] flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(249,89,89,0.28)] active:scale-[0.98] transition-transform cursor-pointer"
              >
                <Download size={17} strokeWidth={2.4} />
                <span>{isBn ? 'সম্পূর্ণ HTML ডাউনলোড' : 'Complete Installation'}</span>
              </button>
            </>
          ) : (
            <div className="w-full rounded-[12px] bg-[#ECFDF5] border border-[#A7F3D0] px-4 py-3.5 flex items-start gap-2.5 text-[#065F46]">
              <CheckCircle2 size={20} className="text-[#10B981] shrink-0 mt-0.5" />
              <div className="text-[12.5px] leading-snug">
                <div className="font-semibold text-[#065F46]">
                  {isBn
                    ? 'একবার ডাউনলোড সম্পন্ন হয়েছে'
                    : 'One-time download completed'}
                </div>
                <p className="mt-0.5 text-[#047857]">
                  {isBn
                    ? 'টেস্ট ডাউনলোড লিমিট শেষ হয়েছে। এখান থেকে আর দ্বিতীয়বার ডাউনলোড করা যাবে না।'
                    : 'This preview allows only one HTML download. Repeat downloads are disabled.'}
                </p>
              </div>
            </div>
          )}

          {/* 3. Version history — sky-blue expandable pill */}
          <button
            type="button"
            onClick={() => setHistoryOpen((v) => !v)}
            className="w-full h-[46px] rounded-full bg-gradient-to-r from-[#4FB2FD] to-[#57B8FF] text-white font-semibold text-[15.5px] flex items-center justify-center gap-2 shadow-[0_4px_14px_rgba(79,178,253,0.28)] active:scale-[0.98] transition-transform cursor-pointer"
          >
            <Download size={17} strokeWidth={2.4} />
            <span>{isBn ? 'ভার্সন হিস্ট্রি' : 'Version history'}</span>
            <ChevronDown
              size={18}
              strokeWidth={2.4}
              className={`transition-transform duration-200 ${
                historyOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {historyOpen && (
            <div className="w-full rounded-[14px] border border-[#E5E7EB] bg-[#F8FAFC] p-3.5 flex flex-col gap-3">
              {VERSION_NOTES.map((item) => (
                <div
                  key={item.version}
                  className="border-b border-[#E5E7EB] last:border-b-0 pb-2.5 last:pb-0"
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
