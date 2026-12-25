import React from 'react';
import type { Lang } from './WinGoView';

interface AnnouncementModalProps {
  lang: Lang;
  onConfirm: () => void;
}

const BASE = import.meta.env.BASE_URL;
const MEGAPHONE_PNG = `${BASE}assets/notif-megaphone.png`;

/**
 * Exact Platform Name Change Announcement popup matching 3533bc9d.jpg.
 */
export const AnnouncementModal: React.FC<AnnouncementModalProps> = ({
  lang,
  onConfirm,
}) => {
  const isBn = lang === 'bn';

  return (
    <div className="absolute inset-0 z-50 bg-black/55 flex items-center justify-center px-6">
      <div className="w-full max-w-[330px] rounded-[12px] bg-white overflow-hidden shadow-[0_12px_36px_rgba(0,0,0,0.28)]">
        {/* Coral Header */}
        <div
          className="h-[46px] px-3.5 flex items-center gap-2 text-white"
          style={{
            background: 'linear-gradient(90deg, #FA5F5E 0%, #FB7973 55%, #FF9387 100%)',
          }}
        >
          <img
            src={MEGAPHONE_PNG}
            alt=""
            draggable={false}
            className="w-[22px] h-[21px] object-contain brightness-0 invert shrink-0 pointer-events-none select-none"
          />
          <span className="text-[16px] font-semibold truncate">
            {isBn ? 'প্ল্যাটফর্মের নাম পরিবর্তন ঘোষণা...' : 'Platform Name Change Announcem...'}
          </span>
        </div>

        {/* Body */}
        <div className="px-4 pt-4 pb-5 text-[13.5px] leading-[1.52] text-[#1E2637] space-y-3 min-h-[260px]">
          <p>{isBn ? 'প্রিয় সদস্যবৃন্দ,' : 'Dear Valued Members,'}</p>
          <p>
            {isBn
              ? 'আমরা আনন্দের সাথে জানাচ্ছি যে, ০৮ জুন ২০২৫ থেকে আমাদের প্ল্যাটফর্মের নাম পরিবর্তন করা হয়েছে:'
              : 'We are pleased to inform you that, start 08 JUNE 2025, our PLATFORM name has changed from:'}
          </p>
          <div className="font-mono text-[13.5px] leading-[1.45]">
            <div className="text-[#1E2637]">[HGZY]</div>
            <div className="text-[#1E2637]">to</div>
            <div className="text-[#E02020] font-bold italic">[HGNICE]</div>
          </div>
          <p>
            We sincerely appreciate your attention and kind cooperation thank you
            for your understanding, Sincerely{' '}
            <span className="bg-[#FFE8C8] px-1 font-semibold text-[#1E2637]">
              HGNICE&apos;S TEAM
            </span>
          </p>
        </div>

        {/* Confirm Pill Button */}
        <div className="px-7 pb-5">
          <button
            type="button"
            onClick={onConfirm}
            className="w-full h-[40px] rounded-full text-white text-[15.5px] font-semibold cursor-pointer active:opacity-90"
            style={{
              background: 'linear-gradient(90deg, #FA5E5E 0%, #FF8E7C 100%)',
            }}
          >
            {isBn ? 'নিশ্চিত করুন' : 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
};
