import React, { useState } from 'react';
import { Megaphone, Gift } from 'lucide-react';
import type { Lang } from './WinGoView';

interface AnnouncementModalProps {
  lang: Lang;
  onConfirm: () => void;
}

const HEADER_GRADIENT =
  'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)';

export const AnnouncementModal: React.FC<AnnouncementModalProps> = ({
  lang,
  onConfirm,
}) => {
  const isBn = lang === 'bn';
  const [step, setStep] = useState<0 | 1>(0);

  const handleNext = () => {
    if (step < 1) {
      setStep(1);
    } else {
      onConfirm();
    }
  };

  return (
    <div className="absolute inset-0 z-50 bg-black/65 flex items-center justify-center px-5">
      <div className="w-full max-w-[348px] rounded-[16px] bg-[#1F1F1F] border border-[#2B2B2E] overflow-hidden shadow-2xl flex flex-col">
        {step === 0 && (
          <>
            <div
              className="h-[48px] px-4 flex items-center justify-center gap-2 text-white shrink-0"
              style={{ background: HEADER_GRADIENT }}
            >
              <Megaphone size={19} strokeWidth={2.2} className="shrink-0" />
              <span className="text-[16.5px] font-bold">
                {isBn ? 'অফিশিয়াল ঘোষণা' : 'Announcement'}
              </span>
            </div>
            <div className="px-5 py-5 text-[14px] leading-[1.6] text-[#E5E5EC] space-y-3">
              <p>
                {isBn
                  ? 'প্রিয় সদস্য, NeoXclub-এ স্বাগতম। নিরাপদ ও দ্রুত লেনদেনের জন্য শুধুমাত্র আমাদের অফিশিয়াল নগদ ও বিকাশ সেন্ড মানি নম্বর ব্যবহার করুন।'
                  : 'Dear member, welcome to NeoXclub. For safe and instant deposits, always use our official Nagad and bKash Send Money numbers only.'}
              </p>
              <p className="text-[#EAC017] font-medium">
                {isBn
                  ? 'যেকোনো সাহায্যের জন্য ২৪/৭ লাইভ সাপোর্টে যোগাযোগ করুন।'
                  : 'Contact 24/7 Live Support anytime if you need assistance.'}
              </p>
            </div>
          </>
        )}

        {step === 1 && (
          <>
            <div
              className="h-[48px] px-4 flex items-center justify-center gap-2 text-white shrink-0"
              style={{ background: HEADER_GRADIENT }}
            >
              <Gift size={19} strokeWidth={2.2} className="shrink-0" />
              <span className="text-[16.5px] font-bold">
                {isBn ? 'বোনাস ও রিওয়ার্ড' : 'NeoXclub Rewards'}
              </span>
            </div>
            <div className="px-5 py-6 flex flex-col items-center text-center gap-3">
              <span
                className="w-16 h-16 rounded-2xl flex items-center justify-center shadow-md"
                style={{ background: HEADER_GRADIENT }}
              >
                <Gift size={32} className="text-white" />
              </span>
              <p className="text-[14.5px] font-semibold text-white">
                {isBn
                  ? 'দৈনিক রিবেট, ভিআইপি রিওয়ার্ড ও লাকি স্পিন উপভোগ করুন'
                  : 'Enjoy daily rebates, VIP rewards & Lucky Spin prizes'}
              </p>
            </div>
          </>
        )}

        <div className="px-6 pt-1 pb-5 shrink-0">
          <button
            type="button"
            onClick={handleNext}
            className="w-full h-[44px] rounded-full text-white text-[15.5px] font-bold tracking-[0.02em] cursor-pointer active:scale-[0.98]"
            style={{ background: HEADER_GRADIENT }}
          >
            {isBn ? 'নিশ্চিত করুন' : 'Confirm'}
          </button>
        </div>
      </div>
    </div>
  );
};
