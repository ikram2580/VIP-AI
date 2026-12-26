import React, { useState } from 'react';
import type { Lang } from './WinGoView';

interface AnnouncementModalProps {
  lang: Lang;
  onConfirm: () => void;
}

const BASE = import.meta.env.BASE_URL;
const MEGAPHONE_PNG = `${BASE}assets/notif-megaphone.png`;
const RECHARGE_BONUS_IMG = `${BASE}assets/popup-recharge-bonus.jpg`;
const USDT_BONUS_IMG = `${BASE}assets/popup-usdt-bonus.jpg`;

/**
 * Exact 4-step startup announcement sequence matching user screenshots:
 * 1) Platform Name Change Announcement (b1c819c6.jpg)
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
    <div className="absolute inset-0 z-50 bg-black/55 flex items-center justify-center px-6">
      <div className="w-full max-w-[336px] rounded-[12px] bg-white overflow-hidden shadow-[0_12px_36px_rgba(0,0,0,0.28)] flex flex-col">
        {/* Step 1: Platform Name Change Announcement */}
        {step === 0 && (
          <>
            <div
              className="h-[46px] px-3.5 flex items-center gap-2 text-white shrink-0"
              style={{
                background:
                  'linear-gradient(90deg, #FA5F5E 0%, #FB7973 55%, #FF9387 100%)',
              }}
            >
              <img
                src={MEGAPHONE_PNG}
                alt=""
                draggable={false}
                className="w-[22px] h-[21px] object-contain brightness-0 invert shrink-0 pointer-events-none select-none"
              />
              <span className="text-[16px] font-semibold truncate">
                Platform Name Change Announcem...
              </span>
            </div>
            <div className="px-4 pt-4 pb-5 text-[13.5px] leading-[1.52] text-[#1E2637] space-y-3 min-h-[268px]">
              <p>Dear Valued Members,</p>
              <p>
                We are pleased to inform you that, start 08 JUNE 2025, our
                PLATFORM name has changed from:
              </p>
              <div className="font-mono text-[13.5px] leading-[1.45]">
                <div className="text-[#1E2637]">[HGZY]</div>
                <div className="text-[#1E2637]">to</div>
                <div className="text-[#E02020] font-bold italic">[HGNICE]</div>
              </div>
              <p>
                We sincerely appreciate your attention and kind cooperation thank
                you for your understanding, Sincerely{' '}
                <span className="bg-[#FFE8C8] px-1 font-semibold text-[#1E2637]">
                  HGNICE&apos;S TEAM
                </span>
              </p>
            </div>
          </>
        )}

        {/* Step 2: Official Imitation Warning & VIP Gold Reward Announcement */}
        {step === 1 && (
          <>
            <div
              className="h-[46px] px-3.5 flex items-center justify-center text-white shrink-0"
              style={{
                background:
                  'linear-gradient(90deg, #FA5F5E 0%, #FB7973 55%, #FF9387 100%)',
              }}
            >
              <span className="text-[17px] font-semibold">Announcement</span>
            </div>
            <div className="px-4 pt-4 pb-5 text-[13.5px] leading-[1.52] text-[#1E2637] space-y-3.5 min-h-[280px]">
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
          </>
        )}

        {/* Step 3: Recharge Bonus Poster */}
        {step === 2 && (
          <>
            <div
              className="h-[46px] px-3.5 flex items-center justify-center text-white shrink-0"
              style={{
                background:
                  'linear-gradient(90deg, #FA5F5E 0%, #FB7973 55%, #FF9387 100%)',
              }}
            >
              <span className="text-[17px] font-semibold">Recharge Bonus</span>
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
            <div
              className="h-[46px] px-3.5 flex items-center justify-center text-white shrink-0"
              style={{
                background:
                  'linear-gradient(90deg, #FA5F5E 0%, #FB7973 55%, #FF9387 100%)',
              }}
            >
              <span className="text-[16px] font-semibold">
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
              <p className="pt-2 text-[13px] font-medium text-[#1E2637]">
                USDT BONUS
              </p>
            </div>
          </>
        )}

        {/* Confirm Pill Button */}
        <div className="px-7 pt-2 pb-5 shrink-0 bg-white">
          <button
            type="button"
            onClick={handleNext}
            className="w-full h-[40px] rounded-full text-white text-[15.5px] font-semibold cursor-pointer active:opacity-90"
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
