import React from 'react';
import { ChevronLeft, Check } from 'lucide-react';
import type { Lang } from './WinGoView';

interface LanguageViewProps {
  lang: Lang;
  onSelect: (next: Lang) => void;
  onBack: () => void;
}

const BASE = import.meta.env.BASE_URL;
const US_FLAG = `${BASE}assets/lang-us-flag.jpg`;
const BD_FLAG = `${BASE}assets/lang-bd-flag.jpg`;

const OPTIONS: { code: Lang; name: string; flag: string }[] = [
  { code: 'en', name: 'English', flag: US_FLAG },
  { code: 'bn', name: 'বাংলা', flag: BD_FLAG },
];

export function LanguageView({ lang, onSelect, onBack }: LanguageViewProps) {
  const isBn = lang === 'bn';

  return (
    <div className="w-full h-full flex flex-col bg-[#F7F8FF] select-none">
      {/* Centered Header matching b6f32604.jpg */}
      <header className="relative bg-white px-3 h-[50px] flex items-center justify-between border-b border-[#EFEFF6] shrink-0">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-9 h-9 -ml-1 flex items-center justify-center text-[#1E2637] rounded-full active:bg-[#F3F4F9] cursor-pointer z-10"
        >
          <ChevronLeft size={23} strokeWidth={1.9} />
        </button>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-[17.5px] font-normal text-[#1E2637] whitespace-nowrap">
          {isBn ? 'ভাষা' : 'Language'}
        </h1>
        <span className="w-9" />
      </header>

      <div className="px-3 pt-4 space-y-2">
        {OPTIONS.map((opt) => {
          const active = lang === opt.code;
          return (
            <button
              key={opt.code}
              type="button"
              onClick={() => onSelect(opt.code)}
              className={`w-full h-[56px] rounded-[8px] px-4 flex items-center justify-between cursor-pointer transition-colors ${
                active
                  ? 'bg-white shadow-[0_1px_5px_rgba(30,38,55,0.04)]'
                  : 'bg-transparent active:bg-white/60'
              }`}
            >
              <div className="flex items-center gap-3">
                <img
                  src={opt.flag}
                  alt=""
                  draggable={false}
                  className="w-[30px] h-[30px] rounded-full object-cover shrink-0 pointer-events-none select-none"
                />
                <span className="text-[15.5px] font-normal text-[#1E2637]">
                  {opt.name}
                </span>
              </div>
              <span
                className={`w-[22px] h-[22px] rounded-full flex items-center justify-center transition-colors ${
                  active
                    ? 'bg-[#FA5D5D] text-white'
                    : 'border border-[#D5D9E2] bg-white'
                }`}
              >
                {active && <Check size={13} strokeWidth={3} />}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
