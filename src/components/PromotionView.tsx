import React, { useMemo, useState } from 'react';
import { ChevronRight, Copy, X } from 'lucide-react';
import type { Lang } from './WinGoView';
import { HgniceBottomNav, type NavTabId } from './HgniceBottomNav';

export interface ReferralStats {
  inviteCode: string;
  yesterdayCommission: number;
  thisWeekCommission: number;
  totalCommission: number;
  directRegister: number;
  directDepositCount: number;
  directDepositAmount: number;
  directFirstDepositCount: number;
  teamRegister: number;
  teamDepositCount: number;
  teamDepositAmount: number;
  teamFirstDepositCount: number;
  teamTotalSubordinates: number;
  subordinates: Array<{
    uid: string;
    nickname: string;
    phoneMasked: string;
    level: number;
    depositAmount: number;
    commission: number;
  }>;
}

interface PromotionViewProps {
  lang: Lang;
  stats: ReferralStats;
  onSupport: () => void;
  onBottomNav: (tab: NavTabId) => void;
  onToast: (msg: string) => void;
}

type InfoSheetId =
  | null
  | 'partner'
  | 'subordinates'
  | 'commission'
  | 'rules'
  | 'rebate';

const BASE = import.meta.env.BASE_URL;
const TOP_FILTER_ICON = `${BASE}assets/agency-top-icon.jpg`;
const ICON_PARTNER = `${BASE}assets/agency-partner.jpg`;
const ICON_COPY = `${BASE}assets/agency-copy.jpg`;
const ICON_SUBDATA = `${BASE}assets/agency-subdata.jpg`;
const ICON_COMM = `${BASE}assets/agency-comm.jpg`;
const ICON_RULES = `${BASE}assets/agency-rules.jpg`;
const ICON_SERVICE = `${BASE}assets/agency-service.jpg`;
const ICON_REBATE = `${BASE}assets/agency-rebate.jpg`;
const ICON_PROMO_DATA = `${BASE}assets/agency-promodata-icon.jpg`;
const REAL_CARD_BG = `${BASE}assets/real-balance-card-deposit-bg.jpg`;

function fmtIntOrDec(v: number): string {
  if (Math.abs(v) < 0.005) return '0';
  if (Math.abs(v - Math.round(v)) < 0.005) return String(Math.round(v));
  return v.toFixed(2);
}

const INVITE_RULES = [
  { level: 'L1', betRebate: '0.6%', depositBonus: '5%', minTeam: 0 },
  { level: 'L2', betRebate: '0.7%', depositBonus: '5%', minTeam: 5 },
  { level: 'L3', betRebate: '0.8%', depositBonus: '6%', minTeam: 15 },
  { level: 'L4', betRebate: '1.0%', depositBonus: '7%', minTeam: 30 },
  { level: 'L5', betRebate: '1.2%', depositBonus: '8%', minTeam: 60 },
];

export const PromotionView: React.FC<PromotionViewProps> = ({
  lang,
  stats,
  onSupport,
  onBottomNav,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const [sheet, setSheet] = useState<InfoSheetId>(null);

  const inviteUrl = useMemo(() => {
    const origin =
      typeof window !== 'undefined' ? window.location.origin : 'https://hgnice.vip';
    return `${origin}/?invite=${stats.inviteCode}`;
  }, [stats.inviteCode]);

  const copyText = async (val: string, okMsg: string) => {
    try {
      await navigator.clipboard.writeText(val);
    } catch {
      // clipboard fallback ignored
    }
    onToast(okMsg);
  };

  const menuRows: Array<{
    id: string;
    icon: string;
    label: string;
    onClick: () => void;
    right?: React.ReactNode;
  }> = [
    {
      id: 'partner',
      icon: ICON_PARTNER,
      label: isBn ? 'পার্টনার রিওয়ার্ডস' : 'Partner rewards',
      onClick: () => setSheet('partner'),
    },
    {
      id: 'copy',
      icon: ICON_COPY,
      label: isBn ? 'ইনভিটেশন কোড কপি করুন' : 'Copy invitation code',
      onClick: () =>
        copyText(
          stats.inviteCode,
          isBn
            ? `ইনভিটেশন কোড কপি হয়েছে: ${stats.inviteCode}`
            : `Invitation code copied: ${stats.inviteCode}`
        ),
      right: (
        <span className="flex items-center gap-2 text-[14px] text-[#7A8499] tabular-nums">
          <span>{stats.inviteCode}</span>
          <Copy size={17} strokeWidth={1.7} className="text-[#7A8499]" />
        </span>
      ),
    },
    {
      id: 'subdata',
      icon: ICON_SUBDATA,
      label: isBn ? 'সাবঅর্ডিনেট ডেটা' : 'Subordinate data',
      onClick: () => setSheet('subordinates'),
    },
    {
      id: 'comm',
      icon: ICON_COMM,
      label: isBn ? 'কমিশন বিস্তারিত' : 'Commission detail',
      onClick: () => setSheet('commission'),
    },
    {
      id: 'rules',
      icon: ICON_RULES,
      label: isBn ? 'ইনভিটেশন নিয়মাবলী' : 'Invitation rules',
      onClick: () => setSheet('rules'),
    },
    {
      id: 'service',
      icon: ICON_SERVICE,
      label: isBn
        ? 'এজেন্ট লাইন কাস্টমার সার্ভিস'
        : 'Agent line customer service',
      onClick: onSupport,
    },
    {
      id: 'rebate',
      icon: ICON_REBATE,
      label: isBn ? 'রিবেট অনুপাত' : 'Rebate ratio',
      onClick: () => setSheet('rebate'),
    },
  ];

  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FF] overflow-hidden">
      {/* Sticky Agency Header matching 85aaa965.jpg / 59996033.jpg / e6f8a079.jpg */}
      <div className="relative h-[48px] shrink-0 bg-white flex items-center justify-between px-3 border-b border-[#F2F3F8] z-20">
        <span className="w-8" />
        <span className="absolute left-1/2 -translate-x-1/2 text-[18px] font-normal text-[#1E2637] whitespace-nowrap">
          {isBn ? 'এজেন্সি' : 'Agency'}
        </span>
        <button
          type="button"
          aria-label="Subordinate filter"
          onClick={() => setSheet('subordinates')}
          className="w-8 h-8 flex items-center justify-center cursor-pointer active:opacity-75 z-10"
        >
          <img
            src={TOP_FILTER_ICON}
            alt=""
            draggable={false}
            className="w-[24px] h-[24px] object-contain pointer-events-none select-none"
          />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto bg-[#F7F8FF] pb-[100px] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {/* Coral Swoosh Hero + Floating Direct / Team Subordinates Card */}
        <div className="relative">
          {/* Real cropped coral swoosh backdrop (using clean right swoosh side to avoid any baked text) */}
          <div className="relative h-[228px] overflow-hidden text-center text-white">
            <img
              src={REAL_CARD_BG}
              alt=""
              draggable={false}
              className="absolute inset-0 w-full h-full object-cover object-right scale-[1.15] pointer-events-none select-none"
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background:
                  'linear-gradient(180deg, rgba(250,95,94,0.22) 0%, rgba(255,142,124,0.18) 100%)',
              }}
            />

            <div className="relative z-10 pt-5 px-4">
              <div className="text-[28px] font-normal leading-tight text-white tabular-nums">
                {fmtIntOrDec(stats.yesterdayCommission)}
              </div>
              <div className="mt-2 flex justify-center">
                <span className="inline-flex items-center px-4 h-[28px] rounded-full bg-white text-[#F95959] text-[13.5px] font-normal shadow-[0_2px_8px_rgba(0,0,0,0.06)]">
                  {isBn
                    ? 'গতকালের মোট কমিশন'
                    : "Yesterday's total commission"}
                </span>
              </div>
              <div className="mt-2 text-[12px] text-white/95 font-normal">
                {isBn
                  ? 'কমিশন আয় বাড়াতে লেভেল আপগ্রেড করুন'
                  : 'Upgrade the level to increase commission income'}
              </div>
            </div>
          </div>

          {/* Floating Direct / Team subordinates card */}
          <div className="relative z-10 mx-3 -mt-[114px] rounded-[10px] overflow-hidden bg-white shadow-[0_4px_14px_rgba(30,38,55,0.05)]">
            <div className="grid grid-cols-2 h-[42px] bg-[#FA5D5D] text-white text-[13.5px] font-normal">
              <div className="flex items-center justify-center border-r border-white/15">
                {isBn ? 'সরাসরি সদস্য' : 'Direct subordinates'}
              </div>
              <div className="flex items-center justify-center">
                {isBn ? 'টিম সদস্য' : 'Team subordinates'}
              </div>
            </div>

            <div className="grid grid-cols-2 divide-x divide-[#F2F3F8] py-3.5 text-center">
              {/* Left: Direct subordinates */}
              <div className="px-2 space-y-2.5">
                <div>
                  <div className="text-[14px] font-medium text-[#1E2637] tabular-nums">
                    {stats.directRegister}
                  </div>
                  <div className="text-[11.5px] text-[#6E778B] leading-tight">
                    {isBn ? 'রেজিস্ট্রেশন সংখ্যা' : 'Number of register'}
                  </div>
                </div>
                <div>
                  <div className="text-[14px] font-medium text-[#14B866] tabular-nums">
                    {stats.directDepositCount}
                  </div>
                  <div className="text-[11.5px] text-[#6E778B] leading-tight">
                    {isBn ? 'ডিপোজিট সংখ্যা' : 'Deposit number'}
                  </div>
                </div>
                <div>
                  <div className="text-[14px] font-medium text-[#F59E0B] tabular-nums">
                    {fmtIntOrDec(stats.directDepositAmount)}
                  </div>
                  <div className="text-[11.5px] text-[#6E778B] leading-tight">
                    {isBn ? 'ডিপোজিট পরিমাণ' : 'Deposit amount'}
                  </div>
                </div>
                <div>
                  <div className="text-[14px] font-medium text-[#1E2637] tabular-nums">
                    {stats.directFirstDepositCount}
                  </div>
                  <div className="text-[11.5px] text-[#6E778B] leading-tight">
                    {isBn
                      ? 'প্রথম ডিপোজিটকারীর সংখ্যা'
                      : 'Number of people making first deposit'}
                  </div>
                </div>
              </div>

              {/* Right: Team subordinates */}
              <div className="px-2 space-y-2.5">
                <div>
                  <div className="text-[14px] font-medium text-[#1E2637] tabular-nums">
                    {stats.teamRegister}
                  </div>
                  <div className="text-[11.5px] text-[#6E778B] leading-tight">
                    {isBn ? 'রেজিস্ট্রেশন সংখ্যা' : 'Number of register'}
                  </div>
                </div>
                <div>
                  <div className="text-[14px] font-medium text-[#14B866] tabular-nums">
                    {stats.teamDepositCount}
                  </div>
                  <div className="text-[11.5px] text-[#6E778B] leading-tight">
                    {isBn ? 'ডিপোজিট সংখ্যা' : 'Deposit number'}
                  </div>
                </div>
                <div>
                  <div className="text-[14px] font-medium text-[#F59E0B] tabular-nums">
                    {fmtIntOrDec(stats.teamDepositAmount)}
                  </div>
                  <div className="text-[11.5px] text-[#6E778B] leading-tight">
                    {isBn ? 'ডিপোজিট পরিমাণ' : 'Deposit amount'}
                  </div>
                </div>
                <div>
                  <div className="text-[14px] font-medium text-[#1E2637] tabular-nums">
                    {stats.teamFirstDepositCount}
                  </div>
                  <div className="text-[11.5px] text-[#6E778B] leading-tight">
                    {isBn
                      ? 'প্রথম ডিপোজিটকারীর সংখ্যা'
                      : 'Number of people making first deposit'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* INVITATION LINK Pill Button */}
        <div className="mx-6 mt-4">
          <button
            type="button"
            onClick={() =>
              copyText(
                inviteUrl,
                isBn
                  ? 'ইনভিটেশন লিংক কপি হয়েছে!'
                  : 'Invitation link copied!'
              )
            }
            className="w-full h-[42px] rounded-full text-white text-[15.5px] font-semibold tracking-[0.02em] shadow-[0_4px_12px_rgba(249,89,89,0.22)] cursor-pointer active:opacity-90"
            style={{
              background: 'linear-gradient(90deg, #FA5E5E 0%, #FF8E7C 100%)',
            }}
          >
            {isBn ? 'ইনভিটেশন লিংক' : 'INVITATION LINK'}
          </button>
        </div>

        {/* 7 Menu Row Cards with real screenshot icons */}
        <div className="mx-3 mt-3.5 space-y-2.5">
          {menuRows.map((row) => (
            <button
              key={row.id}
              type="button"
              onClick={row.onClick}
              className="w-full h-[58px] rounded-[10px] bg-white px-4 flex items-center justify-between shadow-[0_1px_5px_rgba(30,38,55,0.03)] cursor-pointer active:bg-[#FAFAFF]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={row.icon}
                  alt=""
                  draggable={false}
                  className="w-[30px] h-[30px] object-contain shrink-0 pointer-events-none select-none"
                />
                <span className="text-[14.5px] font-normal text-[#1E2637] truncate">
                  {row.label}
                </span>
              </div>
              {row.right ?? (
                <ChevronRight
                  size={20}
                  strokeWidth={1.6}
                  className="text-[#4B5565] shrink-0"
                />
              )}
            </button>
          ))}
        </div>

        {/* Promotion data Card matching e6f8a079.jpg */}
        <div className="mx-3 mt-3 rounded-[10px] bg-white px-4 py-4 shadow-[0_1px_5px_rgba(30,38,55,0.03)]">
          <div className="flex items-center gap-2">
            <img
              src={ICON_PROMO_DATA}
              alt=""
              draggable={false}
              className="w-[24px] h-[21px] object-contain shrink-0 pointer-events-none select-none"
            />
            <span className="text-[15.5px] font-semibold text-[#1E2637]">
              {isBn ? 'প্রমোশন ডেটা' : 'Promotion data'}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-2 divide-x divide-[#EFEFF6] text-center">
            <div className="pr-2 space-y-5">
              <div>
                <div className="text-[15.5px] font-medium text-[#1E2637] tabular-nums">
                  {stats.thisWeekCommission.toFixed(2)}
                </div>
                <div className="mt-0.5 text-[12.5px] text-[#7A8499]">
                  {isBn ? 'এই সপ্তাহে' : 'This Week'}
                </div>
              </div>
              <div>
                <div className="text-[15.5px] font-medium text-[#1E2637] tabular-nums">
                  {stats.directRegister}
                </div>
                <div className="mt-0.5 text-[12.5px] text-[#7A8499]">
                  {isBn ? 'সরাসরি সদস্য' : 'Direct Subordinate'}
                </div>
              </div>
            </div>

            <div className="pl-2 space-y-5">
              <div>
                <div className="text-[15.5px] font-medium text-[#1E2637] tabular-nums">
                  {stats.totalCommission.toFixed(2)}
                </div>
                <div className="mt-0.5 text-[12.5px] text-[#7A8499]">
                  {isBn ? 'মোট কমিশন' : 'Total commission'}
                </div>
              </div>
              <div>
                <div className="text-[15.5px] font-medium text-[#1E2637] tabular-nums">
                  {stats.teamTotalSubordinates}
                </div>
                <div className="mt-0.5 text-[12.5px] text-[#7A8499] leading-tight">
                  {isBn
                    ? 'টিমে মোট সদস্য সংখ্যা'
                    : 'Total number of subordinates in the team'}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Detail Sheet */}
      {sheet && (
        <div
          className="absolute inset-0 z-40 bg-black/45 flex items-end"
          onClick={() => setSheet(null)}
        >
          <div
            className="w-full max-h-[72%] bg-white rounded-t-[16px] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-[48px] px-4 flex items-center justify-between border-b border-[#EFEFF6] shrink-0">
              <span className="text-[15.5px] font-semibold text-[#1E2637]">
                {sheet === 'partner' &&
                  (isBn ? 'পার্টনার রিওয়ার্ডস' : 'Partner rewards')}
                {sheet === 'subordinates' &&
                  (isBn ? 'সাবঅর্ডিনেট ডেটা' : 'Subordinate data')}
                {sheet === 'commission' &&
                  (isBn ? 'কমিশন বিস্তারিত' : 'Commission detail')}
                {sheet === 'rules' &&
                  (isBn ? 'ইনভিটেশন নিয়মাবলী' : 'Invitation rules')}
                {sheet === 'rebate' &&
                  (isBn ? 'রিবেট অনুপাত' : 'Rebate ratio')}
              </span>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setSheet(null)}
                className="w-8 h-8 flex items-center justify-center text-[#7A8499] cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 text-[13px] text-[#4B5565] space-y-3">
              {sheet === 'subordinates' && (
                <>
                  {stats.subordinates.length === 0 ? (
                    <div className="py-10 text-center text-[#9BA3B4]">
                      {isBn
                        ? 'এখনো কোনো রেফার করা সদস্য নেই'
                        : 'No referred subordinates yet'}
                    </div>
                  ) : (
                    stats.subordinates.map((sub) => (
                      <div
                        key={sub.uid}
                        className="rounded-[10px] border border-[#EFEFF6] p-3 flex items-center justify-between"
                      >
                        <div>
                          <div className="font-semibold text-[#1E2637]">
                            {sub.nickname} (L{sub.level})
                          </div>
                          <div className="text-[11.5px] text-[#8A92A6] tabular-nums">
                            UID: {sub.uid} · {sub.phoneMasked}
                          </div>
                        </div>
                        <div className="text-right tabular-nums">
                          <div className="font-semibold text-[#F59E0B]">
                            ৳{sub.depositAmount.toFixed(2)}
                          </div>
                          <div className="text-[11.5px] text-[#14B866]">
                            +৳{sub.commission.toFixed(2)}
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </>
              )}

              {(sheet === 'partner' || sheet === 'commission') && (
                <div className="space-y-2.5">
                  <div className="rounded-[10px] bg-[#FFF5F5] border border-[#FFDADA] p-3 flex justify-between">
                    <span>{isBn ? 'এই সপ্তাহের কমিশন' : 'This Week'}</span>
                    <span className="font-semibold text-[#F95959] tabular-nums">
                      ৳{stats.thisWeekCommission.toFixed(2)}
                    </span>
                  </div>
                  <div className="rounded-[10px] bg-[#F7F8FF] p-3 flex justify-between">
                    <span>{isBn ? 'মোট কমিশন' : 'Total commission'}</span>
                    <span className="font-semibold text-[#1E2637] tabular-nums">
                      ৳{stats.totalCommission.toFixed(2)}
                    </span>
                  </div>
                  <div className="rounded-[10px] bg-[#F7F8FF] p-3 flex justify-between">
                    <span>{isBn ? 'মোট টিম ডিপোজিট' : 'Team deposit amount'}</span>
                    <span className="font-semibold text-[#F59E0B] tabular-nums">
                      ৳{stats.teamDepositAmount.toFixed(2)}
                    </span>
                  </div>
                  <p className="pt-1 text-[12px] text-[#7A8499] leading-relaxed">
                    {isBn
                      ? 'আপনার ইনভিটেশন লিংক বা কোড দিয়ে কেউ রেজিস্ট্রেশন ও ডিপোজিট করলে কমিশন স্বয়ংক্রিয়ভাবে এখানে যোগ হবে।'
                      : 'When friends register and deposit using your invitation link or code, commissions are automatically calculated here.'}
                  </p>
                </div>
              )}

              {(sheet === 'rules' || sheet === 'rebate') && (
                <div className="space-y-2">
                  <div className="grid grid-cols-4 text-[12px] font-semibold text-[#1E2637] bg-[#F7F8FF] rounded-[8px] px-3 py-2">
                    <span>{isBn ? 'লেভেল' : 'Level'}</span>
                    <span className="text-center">{isBn ? 'রিবেট' : 'Rebate'}</span>
                    <span className="text-center">{isBn ? 'বোনাস' : 'Bonus'}</span>
                    <span className="text-right">{isBn ? 'টিম' : 'Min Team'}</span>
                  </div>
                  {INVITE_RULES.map((r) => (
                    <div
                      key={r.level}
                      className="grid grid-cols-4 text-[12.5px] px-3 py-2 border-b border-[#F2F3F8] tabular-nums"
                    >
                      <span className="font-semibold text-[#F95959]">{r.level}</span>
                      <span className="text-center text-[#14B866] font-medium">
                        {r.betRebate}
                      </span>
                      <span className="text-center text-[#F59E0B] font-medium">
                        {r.depositBonus}
                      </span>
                      <span className="text-right text-[#4B5565]">{r.minTeam}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Shared Bottom Navigation Bar with Promotion highlighted */}
      <HgniceBottomNav active="promotion" lang={lang} onSelect={onBottomNav} />
    </div>
  );
};
