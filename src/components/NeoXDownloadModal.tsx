import React from 'react';
import { Headphones, Loader2, X } from 'lucide-react';
import type { Lang } from './WinGoView';
import type { DownloadButtonKind } from './DownloadPageView';

const APP_ICON = `${import.meta.env.BASE_URL}assets/neox/neox-app-icon.png`;

interface NeoXDownloadModalProps {
  lang: Lang;
  hasDownloadedApp: boolean;
  isDownloading?: boolean;
  downloadProgress?: number;
  onDownloadOnce: (kind?: DownloadButtonKind) => void;
  onSupport: () => void;
  onClose: () => void;
}

export const NeoXDownloadModal: React.FC<NeoXDownloadModalProps> = ({
  lang,
  hasDownloadedApp,
  isDownloading = false,
  downloadProgress = 0,
  onDownloadOnce,
  onSupport,
  onClose,
}) => {
  const isBn = lang === 'bn';
  const isStandaloneHtml =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as Record<string, unknown>).__HGNICE_IS_STANDALONE__);
  const isDownloadLocked = hasDownloadedApp || isStandaloneHtml;

  const buttonLabel = isDownloading
    ? isBn
      ? `ইনস্টল হচ্ছে...${downloadProgress > 0 ? ` ${downloadProgress}%` : ''}`
      : `Installing...${downloadProgress > 0 ? ` ${downloadProgress}%` : ''}`
    : isBn
    ? 'এখনই ইনস্টল করুন'
    : 'Install Now';

  return (
    <div
      className="fixed md:absolute inset-0 z-[65] bg-black/65 flex flex-col justify-end select-none"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={isBn ? 'নতুন একটি সংস্করণ দেখুন' : 'Discover a new version'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-h-[92%] overflow-y-auto rounded-t-[20px] bg-[#19191B] border-t border-[#2E2E32] px-5 pt-4 pb-7 text-white shadow-[0_-12px_40px_rgba(0,0,0,0.65)]"
      >
        {/* Header */}
        <div className="relative flex items-center justify-center pb-4">
          <h2 className="text-[19px] font-medium tracking-[0.005em] text-white">
            {isBn ? 'নতুন একটি সংস্করণ দেখুন' : 'Check out a new version'}
          </h2>
          <button
            type="button"
            aria-label={isBn ? 'বন্ধ করুন' : 'Close'}
            onClick={onClose}
            className="absolute right-0 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center text-[#E5E5E7] active:bg-white/10 cursor-pointer"
          >
            <X size={21} strokeWidth={2} />
          </button>
        </div>

        {/* Bonus promo description */}
        <p className="text-[14.5px] leading-[1.6] text-[#B8B8BE]">
          {isBn ? (
            <>
              NEOXCLUB App ইনস্টল করুন, লগ ইন করে{' '}
              <span className="text-[#EA9A3E] font-medium">৳500.00</span> বা তার বেশি
              ডিপোজিট করুন এবং{' '}
              <span className="text-[#EA9A3E] font-medium">৳10.00</span> বোনাস পান।
            </>
          ) : (
            <>
              Install the NEOXCLUB App, log in, deposit{' '}
              <span className="text-[#EA9A3E] font-medium">৳500.00</span> or more and
              get a <span className="text-[#EA9A3E] font-medium">৳10.00</span> bonus.
            </>
          )}
        </p>

        {/* App info card */}
        <div className="mt-4 rounded-[12px] bg-[#28282B] px-4 py-3.5 flex items-center gap-3.5">
          <img
            src={APP_ICON}
            alt="NeoXclub"
            draggable={false}
            className="w-[58px] h-[58px] rounded-[13px] object-cover shrink-0 select-none pointer-events-none"
          />
          <div className="min-w-0">
            <div className="text-[17.5px] font-semibold text-white leading-tight">
              NeoXclub
            </div>
            <div className="mt-1 text-[14.5px] text-[#9E9EA6] leading-tight truncate">
              neoxclub1.com
            </div>
          </div>
        </div>

        {/* Install button + Support icon button */}
        <div className="mt-5 flex items-center gap-3">
          <button
            type="button"
            disabled={isDownloading}
            onClick={() => {
              if (isDownloadLocked) return;
              onDownloadOnce('complete');
            }}
            className={`relative flex-1 h-[48px] rounded-full overflow-hidden flex items-center justify-center gap-2 text-[16.5px] font-medium text-white shadow-[0_6px_22px_rgba(147,76,245,0.42)] transition-transform ${
              isDownloading
                ? 'opacity-95 cursor-wait'
                : 'active:scale-[0.985] cursor-pointer'
            }`}
            style={{
              background:
                'linear-gradient(90deg, #E85DF2 0%, #B455FA 48%, #5F68F8 100%)',
            }}
          >
            {isDownloading && downloadProgress > 0 && (
              <span
                className="absolute inset-y-0 left-0 bg-white/15 transition-[width] duration-150"
                style={{ width: `${Math.min(100, downloadProgress)}%` }}
              />
            )}
            <span className="relative z-10 flex items-center gap-2">
              {isDownloading && <Loader2 size={18} className="animate-spin" />}
              <span>{buttonLabel}</span>
            </span>
          </button>

          <button
            type="button"
            aria-label={isBn ? 'কাস্টমার সাপোর্ট' : 'Customer Support'}
            onClick={() => {
              onClose();
              onSupport();
            }}
            className="w-[48px] h-[48px] rounded-full border-[1.5px] border-[#9B6CF6] flex items-center justify-center text-[#A882FA] shrink-0 active:bg-[#9B6CF6]/15 cursor-pointer"
          >
            <Headphones size={22} strokeWidth={1.9} />
          </button>
        </div>

        {/* Android install instructions */}
        <h3 className="mt-6 text-[15px] font-semibold text-white">
          {isBn ? 'অ্যান্ড্রয়েডে ইনস্টল হচ্ছে:' : 'Installing on Android:'}
        </h3>

        <ol className="mt-3.5 space-y-3.5">
          {[
            {
              num: 1,
              text: isBn ? 'উপরের বোতামে ট্যাপ করুন।' : 'Tap the button above.',
            },
            {
              num: 2,
              text: isBn
                ? 'প্রম্পট এলে, অজানা উৎস থেকে ইনস্টলেশন অনুমতি দিন।'
                : 'When prompted, allow installation from unknown sources.',
            },
            {
              num: 3,
              text: isBn
                ? 'সম্পূর্ণ করতে স্ক্রিনের নির্দেশনা অনুসরণ করুন।'
                : 'Follow the on-screen instructions to complete.',
            },
          ].map((step) => (
            <li key={step.num} className="flex items-start gap-3">
              <span
                className="w-[26px] h-[26px] rounded-full flex items-center justify-center text-[13.5px] font-bold text-white shrink-0 mt-0.5"
                style={{
                  background:
                    'linear-gradient(180deg, #9C7CF8 0%, #5F6AF6 100%)',
                }}
              >
                {step.num}
              </span>
              <span className="text-[14.5px] leading-[1.45] text-[#D2D2D8]">
                {step.text}
              </span>
            </li>
          ))}

          <li className="flex items-center gap-3">
            <span
              className="w-[26px] h-[26px] rounded-full flex items-center justify-center text-[13.5px] font-bold text-white shrink-0"
              style={{
                background: 'linear-gradient(180deg, #9C7CF8 0%, #5F6AF6 100%)',
              }}
            >
              4
            </span>
            <span className="text-[14.5px] leading-[1.45] text-[#D2D2D8] flex items-center flex-wrap gap-1.5">
              <span>{isBn ? 'হোম স্ক্রিন থেকে সরাসরি' : 'Access directly from home screen'}</span>
              <img
                src={APP_ICON}
                alt="NeoXclub"
                draggable={false}
                className="inline-block w-[22px] h-[22px] rounded-[5px] object-cover select-none pointer-events-none"
              />
              <span>{isBn ? 'অ্যাক্সেস করুন।' : '.'}</span>
            </span>
          </li>
        </ol>

        {/* Friendly reminder box */}
        <div className="mt-5 rounded-[12px] border border-[#323236] px-4 py-3.5 bg-[#1B1B1D]">
          <div className="text-[14.5px] font-medium text-[#A8A8B0]">
            {isBn ? 'বন্ধুসুলভ স্মরণিকা' : 'Friendly Reminder'}
          </div>
          <p className="mt-2 text-[14.5px] leading-[1.55] text-[#B8B8C0]">
            {isBn
              ? 'এই অ্যাপটি Google Play-এর নিরাপত্তা সনদ পেয়েছে, তাই নিশ্চিন্তে ইনস্টল করুন।'
              : 'This app has received Google Play security certification, so install it with confidence.'}
          </p>
        </div>
      </div>
    </div>
  );
};
