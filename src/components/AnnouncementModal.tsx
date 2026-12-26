import React, { useState } from 'react';
import type { Lang } from './WinGoView';

interface AnnouncementModalProps {
  lang: Lang;
  onConfirm: () => void;
}

const BASE = import.meta.env.BASE_URL;
const MEGAPHONE_COLOR = `${BASE}assets/popup-megaphone-color.png`;
const RECHARGE_BONUS_IMG = `${BASE}assets/popup-recharge-bonus.jpg`;
const USDT_BONUS_IMG = `${BASE}assets/popup-usdt-bonus.jpg`;

/**
 * Exact 4-step startup announcement sequence matching user screenshots:
 * 1) Platform Name Change Announcement (b9f710ff.jpg)
 * 2) Official Imitation & VIP Gold Reward Announcement (013e7af6.jpg)
 * 3) Christmas Recharge Bonus 5% Poster (f4b2f3f7.jpg)
 * 4) Announcement USDT Bonus 2% Poster (c9148bb8.jpg + 79b0a822.jpg)
 */
export const AnnouncementModal: React.FC<AnnouncementModalProps> = ({
  onConfirm,
}) => {
  const [step, setStep] = useState<0 | 1 | 2 | 3>(0);

  const handleNext = () => {
    if (step < 3) {
      setStep((prev) => (prev + 1) as 0 | 1 | 2 | 3);
    } else {
      onConfirm();
    }
  };

  return (
    <div className="absolute inset-0 z-50 bg-black/50 flex items-center justify-center">
      <div className="w-[82.6%] max-w-[356px] rounded-[12px] bg-white overflow-hidden shadow-[0_14px_40px_rgba(0,0,0,0.28)] flex flex-col">
        {/* Step 1: Platform Name Change Announcement — exact match to b9f710ff.jpg */}
        {step === 0 && (
          <div className="flex flex-col" style={{ minHeight: 'clamp(420px, 54dvh, 476px)' }}>
            <div className="h-[46px] pl-[1px] pr-3.5 flex items-center gap-[5px] text-white shrink-0 bg-[#FA6967]">
              <img
                src={MEGAPHONE_COLOR}
                alt=""
                draggable={false}
                className="w-[24px] h-[24px] object-contain shrink-0 pointer-events-none select-none"
              />
              <span className="text-[17px] font-bold tracking-[0.005em] leading-none truncate">
                Platform Name Change Announcem...
              </span>
            </div>
            <div className="flex-1 px-[18px] pt-[18px] pb-4 text-[14px] leading-[1.45] text-[#1A1A1A] font-normal space-y-[18px]">
              <p>Dear Valued Members,</p>
              <p>
                We are pleased to inform you that, start 08 JUNE 2025, our
                PLATFORM name has changed from:
              </p>
              <div className="font-mono text-[13.5px] leading-[1.35]">
                <div className="text-[#1A1A1A]">[HGZY]</div>
                <div className="text-[#1A1A1A]">to</div>
                <div className="text-[#E02020] font-bold italic">[HGNICE]</div>
              </div>
              <p className="leading-[1.48]">
                We sincerely appreciate your attention and kind cooperation thank
                you for your understanding,
                <br />
                Sincerely{' '}
                <span className="bg-[#FFE6BE] px-0.5 font-semibold text-[#1A1A1A]">
                  HGNICE&apos;S TEAM
                </span>
              </p>
            </div>
          </div>
        )}

        {/* Step 2: Official Imitation Warning & VIP Gold Reward Announcement */}
        {step === 1 && (
          <div className="flex flex-col" style={{ minHeight: 'clamp(420px, 54dvh, 476px)' }}>
            <div className="h-[46px] px-4 flex items-center justify-center text-white shrink-0 bg-[#FA6967]">
              <span className="text-[17px] font-bold">Announcement</span>
            </div>
            <div className="flex-1 px-[18px] pt-[18px] pb-4 text-[13.5px] leading-[1.52] text-[#1A1A1A] space-y-3.5">
              <p>
                <span className="underline">Dear Valuable Member</span> ,{' '}
                <strong className="font-bold">
                  We have noticed an increase in imitation of our{' '}
                  <span className="bg-[#FFE4E4] px-0.5">
                    PLATFORM, HGNICE
                  </span>{' '}
                  . To ensure you the legitimate{' '}
                  <span className="text-[#3B3CE6]">HGNICE</span> website (
                  <span className="text-[#3B3CE6]">HGNICE</span>), please
                  verify authenticity through our official channels. Stay
                  vigilant and report any suspicious activity.
                </strong>
              </p>
              <p>
                Our upgraded new and VIP GOLD REWARD for the month of 01
                DECEMBER2026 - 31 JANUARY 2027. Get a chance to win GOLD by
                inviting a friends within 2 months, if you want to participate,
                keep inviting and make your own team for more chances of
                winning. Click the link below for more information
                <span className="text-[#3B3CE6] font-medium">HGNICE-VIP</span>
              </p>
            </div>
          </div>
        )}

        {/* Step 3: Recharge Bonus Poster */}
        {step === 2 && (
          <>
            <div className="h-[46px] px-4 flex items-center justify-center text-white shrink-0 bg-[#FA6967]">
              <span className="text-[17px] font-bold">Recharge Bonus</span>
            </div>
            <div className="p-2.5 bg-white">
              <img
                src={RECHARGE_BONUS_IMG}
                alt="Christmas Recharge Bonus 5%"
                draggable={false}
                className="w-full h-auto rounded-[6px] object-contain select-none pointer-events-none"
              />
            </div>
          </>
        )}

        {/* Step 4: Announcement USDT Bonus Poster */}
        {step === 3 && (
          <>
            <div className="h-[46px] px-4 flex items-center justify-center text-white shrink-0 bg-[#FA6967]">
              <span className="text-[16px] font-bold">
                ANNOUNCEMENT USDT BONUS
              </span>
            </div>
            <div className="px-2.5 pt-2.5 pb-1.5 bg-white max-h-[380px] overflow-y-auto">
              <img
                src={USDT_BONUS_IMG}
                alt="Recharge USDT Get 2% Bonus"
                draggable={false}
                className="w-full h-auto rounded-[6px] object-contain select-none pointer-events-none"
              />
              <p className="pt-2 text-[13px] font-medium text-[#1A1A1A]">
                USDT BONUS
              </p>
            </div>
          </>
        )}

        {/* Confirm Pill Button — exact size, weight & spacing */}
        <div className="px-[9%] pt-2 pb-[22px] shrink-0 bg-white">
          <button
            type="button"
            onClick={handleNext}
            className="w-full h-[42px] rounded-full text-white text-[16px] font-bold tracking-[0.04em] cursor-pointer active:opacity-90"
            style={{
              background: 'linear-gradient(90deg, #FA5E5E 0%, #FF8E7C 100%)',
            }}
          >
            Confirm
          </button>
        </div>
      </div>
    </div>
  );
};
