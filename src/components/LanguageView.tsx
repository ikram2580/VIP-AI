import { ChevronLeft, Check } from 'lucide-react';
import type { Lang } from './WinGoView';

interface LanguageViewProps {
  lang: Lang;
  onSelect: (next: Lang) => void;
  onBack: () => void;
}

const BASE = import.meta.env.BASE_URL;
const EN_FLAG = `${BASE}assets/neox/neox-flag-en.png`;
const BN_FLAG = `${BASE}assets/neox/neox-flag-bn.png`;

const OPTIONS: { code: Lang; name: string; flag: string }[] = [
  { code: 'en', name: 'ENGLISH', flag: EN_FLAG },
  { code: 'bn', name: 'বাংলা', flag: BN_FLAG },
];

export function LanguageView({ lang, onSelect, onBack }: LanguageViewProps) {
  const isBn = lang === 'bn';

  return (
    <div className="w-full h-full flex flex-col bg-[#131313] select-none">
      {/* Exact Dark NeoXclub Header */}
      <header className="relative bg-[#1F1F1F] px-3 h-[54px] flex items-center justify-between shrink-0">
        <button
          type="button"
          aria-label={isBn ? 'ফিরে যান' : 'Back'}
          onClick={onBack}
          className="w-9 h-9 -ml-1 flex items-center justify-center text-white rounded-full active:bg-white/10 cursor-pointer z-10"
        >
          <ChevronLeft size={26} strokeWidth={2.2} />
        </button>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-[18.5px] font-bold text-white whitespace-nowrap">
          {isBn ? 'ভাষা' : 'Language'}
        </h1>
        <span className="w-9" />
      </header>

      {/* Exact Single #1F1F1F Rounded Card */}
      <div className="px-[14px] pt-[16px]">
        <div className="bg-[#1F1F1F] rounded-[12px] divide-y divide-[#2B2B2E] overflow-hidden">
          {OPTIONS.map((opt) => {
            const active = lang === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                onClick={() => onSelect(opt.code)}
                className="w-full h-[56px] px-[14px] flex items-center justify-between cursor-pointer active:bg-white/[0.04] transition-colors"
              >
                <div className="flex items-center gap-[12px]">
                  <img
                    src={opt.flag}
                    alt=""
                    draggable={false}
                    className="w-[28px] h-[28px] rounded-full object-cover shrink-0 pointer-events-none select-none"
                  />
                  <span className="text-[15.5px] font-medium text-white tracking-[0.02em]">
                    {opt.name}
                  </span>
                </div>
                {active && (
                  <Check size={20} strokeWidth={2.3} className="text-white shrink-0" />
                )}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
