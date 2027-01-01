import React, { useMemo, useState } from 'react';
import {
  ChevronLeft,
  History,
  LayoutGrid,
  ShieldCheck,
  Crown,
  ClipboardList,
  Wallet,
  X,
  Tv,
  Spade,
  Coins,
  Gift,
} from 'lucide-react';
import type { Lang } from './WinGoView';

const BASE = import.meta.env.BASE_URL;
const AWARD_BANNER = `${BASE}assets/neox/activity/mem-4-tasks.jpg`;
const JACKPOT_BANNER = `${BASE}assets/neox/activity/mem-5-jackpot.jpg`;
const JACKPOT_EMPTY = `${BASE}assets/neox/neox-empty-records.png`;
const FIRST_GIFT_BANNER = `${BASE}assets/neox/activity/mem-2-nextdep.jpg`;

export interface MissionDef {
  id: string;
  period: 'daily' | 'weekly';
  titleEn: string;
  titleBn: string;
  target: number;
  reward: number;
}

export const MISSION_DEFS: MissionDef[] = [
  {
    id: 'daily-1000',
    period: 'daily',
    titleEn: 'Daily betting bonus',
    titleBn: 'দৈনিক বেটিং বোনাস',
    target: 1000,
    reward: 10,
  },
  {
    id: 'daily-10000',
    period: 'daily',
    titleEn: 'Daily betting bonus',
    titleBn: 'দৈনিক বেটিং বোনাস',
    target: 10000,
    reward: 50,
  },
  {
    id: 'daily-100000',
    period: 'daily',
    titleEn: 'Daily betting bonus',
    titleBn: 'দৈনিক বেটিং বোনাস',
    target: 100000,
    reward: 500,
  },
  {
    id: 'weekly-5000',
    period: 'weekly',
    titleEn: 'Weekly betting bonus',
    titleBn: 'সাপ্তাহিক বেটিং বোনাস',
    target: 5000,
    reward: 30,
  },
  {
    id: 'weekly-50000',
    period: 'weekly',
    titleEn: 'Weekly betting bonus',
    titleBn: 'সাপ্তাহিক বেটিং বোনাস',
    target: 50000,
    reward: 200,
  },
  {
    id: 'weekly-200000',
    period: 'weekly',
    titleEn: 'Weekly betting bonus',
    titleBn: 'সাপ্তাহিক বেটিং বোনাস',
    target: 200000,
    reward: 800,
  },
];

export interface AwardClaimRecord {
  id: string;
  missionId: string;
  titleEn: string;
  titleBn: string;
  reward: number;
  time: string;
}

export interface RebateRecord {
  id: string;
  category: 'Lottery' | 'Casino' | 'Rummy';
  betAmount: number;
  ratePct: number;
  rebateAmount: number;
  time: string;
}

/* ────────────────────── 1. ACTIVITY AWARD VIEW ────────────────────── */
interface ActivityAwardViewProps {
  lang: Lang;
  dailyWagered: number;
  weeklyWagered: number;
  claimedMissionIds: string[];
  claimRecords: AwardClaimRecord[];
  onClaimMission: (mission: MissionDef) => void;
  onGoBet: () => void;
  onBack: () => void;
}

export const ActivityAwardView: React.FC<ActivityAwardViewProps> = ({
  lang,
  dailyWagered,
  weeklyWagered,
  claimedMissionIds,
  claimRecords,
  onClaimMission,
  onGoBet,
  onBack,
}) => {
  const isBn = lang === 'bn';
  const [period, setPeriod] = useState<'daily' | 'weekly'>('daily');
  const [showRecords, setShowRecords] = useState(false);

  const visibleMissions = useMemo(
    () => MISSION_DEFS.filter((m) => m.period === period),
    [period]
  );

  if (showRecords) {
    return (
      <div className="relative w-full h-full flex flex-col bg-[#F7F8FF] select-none overflow-hidden">
        <header className="relative shrink-0 h-[50px] bg-white flex items-center justify-center px-3 border-b border-[#F1F3F9]">
          <button
            type="button"
            aria-label="Back"
            onClick={() => setShowRecords(false)}
            className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full text-[#1E2637] active:bg-black/5 cursor-pointer"
          >
            <ChevronLeft size={23} strokeWidth={2} />
          </button>
          <h1 className="text-[17.5px] font-medium text-[#1E2637]">
            {isBn ? 'সংগ্রহের রেকর্ড' : 'Collection record'}
          </h1>
        </header>

        <div className="flex-1 overflow-y-auto px-3 pt-3 pb-20 space-y-2.5">
          {claimRecords.length === 0 ? (
            <div className="bg-white rounded-[12px] py-12 px-4 flex flex-col items-center justify-center shadow-[0_2px_8px_rgba(30,38,55,0.04)]">
              <img
                src={JACKPOT_EMPTY}
                alt="No records"
                draggable={false}
                className="w-[175px] h-auto object-contain opacity-90"
              />
              <p className="mt-2 text-[13.5px] text-[#7A8499]">
                {isBn ? 'এখনো কোনো বোনাস সংগ্রহ করা হয়নি' : 'No collection records yet'}
              </p>
            </div>
          ) : (
            claimRecords.map((rec) => (
              <div
                key={rec.id}
                className="bg-white rounded-[10px] p-3.5 shadow-[0_2px_8px_rgba(30,38,55,0.04)] flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-[14.5px] font-semibold text-[#1E2637] truncate">
                    {isBn ? rec.titleBn : rec.titleEn}
                  </div>
                  <div className="mt-1 text-[12px] text-[#7C859A] tabular-nums">
                    {rec.time}
                  </div>
                </div>
                <div className="text-[16px] font-bold text-[#18B660] tabular-nums shrink-0">
                  +৳{rec.reward.toFixed(2)}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FF] select-none overflow-hidden">
      {/* Header matching 59152f71.jpg */}
      <header className="relative shrink-0 h-[50px] bg-white flex items-center justify-between px-2 border-b border-[#F1F3F9]">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-9 h-9 flex items-center justify-center rounded-full text-[#1E2637] active:bg-black/5 cursor-pointer"
        >
          <ChevronLeft size={23} strokeWidth={2} />
        </button>
        <button
          type="button"
          onClick={() => setShowRecords(true)}
          className="flex items-center gap-1.5 pr-2 text-[13.5px] font-medium text-[#1E2637] cursor-pointer active:opacity-75"
        >
          <History size={20} strokeWidth={1.8} className="text-[#374151]" />
          <span>{isBn ? 'সংগ্রহের রেকর্ড' : 'Collection record'}</span>
        </button>
      </header>

      <div className="flex-1 overflow-y-auto pb-20">
        {/* Cropped orange mystery-box hero banner */}
        <img
          src={AWARD_BANNER}
          alt="Activity Award"
          draggable={false}
          className="block w-full h-auto object-cover"
        />

        {/* Pill tabs: Daily mission | Weekly tasks */}
        <div className="px-3 pt-3.5 pb-2 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setPeriod('daily')}
            className={`px-5 h-[36px] rounded-full text-[13.5px] font-semibold transition-all cursor-pointer ${
              period === 'daily'
                ? 'text-white shadow-[0_4px_12px_rgba(249,89,89,0.28)]'
                : 'bg-white text-[#6C7589] shadow-[0_2px_6px_rgba(30,38,55,0.04)]'
            }`}
            style={
              period === 'daily'
                ? {
                    background:
                      'linear-gradient(90deg, #F95959 0%, #FB7D70 100%)',
                  }
                : undefined
            }
          >
            {isBn ? 'ডেইলি মিশন' : 'Daily mission'}
          </button>
          <button
            type="button"
            onClick={() => setPeriod('weekly')}
            className={`px-5 h-[36px] rounded-full text-[13.5px] font-semibold transition-all cursor-pointer ${
              period === 'weekly'
                ? 'text-white shadow-[0_4px_12px_rgba(249,89,89,0.28)]'
                : 'bg-white text-[#6C7589] shadow-[0_2px_6px_rgba(30,38,55,0.04)]'
            }`}
            style={
              period === 'weekly'
                ? {
                    background:
                      'linear-gradient(90deg, #F95959 0%, #FB7D70 100%)',
                  }
                : undefined
            }
          >
            {isBn ? 'সাপ্তাহিক টাস্ক' : 'Weekly tasks'}
          </button>
        </div>

        {/* Mission Cards matching 59152f71.jpg & ebec2fe5.jpg */}
        <div className="px-3 pt-1.5 space-y-3">
          {visibleMissions.map((mission) => {
            const currentRaw =
              mission.period === 'daily' ? dailyWagered : weeklyWagered;
            const current = Math.floor(currentRaw);
            const isClaimed = claimedMissionIds.includes(mission.id);
            const canClaim = !isClaimed && current >= mission.target;
            const pct = Math.min(100, Math.round((currentRaw / mission.target) * 100));

            return (
              <div
                key={mission.id}
                className="bg-white rounded-[12px] overflow-hidden shadow-[0_2px_10px_rgba(30,38,55,0.05)]"
              >
                {/* Green top strip + status */}
                <div className="flex items-center justify-between border-b border-[#F3F4F8] pr-3.5">
                  <div className="bg-[#18B660] text-white text-[13.5px] font-semibold px-4 py-1.5 rounded-br-[14px]">
                    {mission.period === 'daily'
                      ? isBn
                        ? 'ডেইলি মিশন'
                        : 'Daily mission'
                      : isBn
                      ? 'সাপ্তাহিক টাস্ক'
                      : 'Weekly tasks'}
                  </div>
                  <span
                    className={`text-[13.5px] font-medium ${
                      isClaimed
                        ? 'text-[#18B660]'
                        : canClaim
                        ? 'text-[#F95959]'
                        : 'text-[#7A8499]'
                    }`}
                  >
                    {isClaimed
                      ? isBn
                        ? 'সংগ্রহ করা হয়েছে'
                        : 'Completed'
                      : canClaim
                      ? isBn
                        ? 'সংগ্রহযোগ্য'
                        : 'Claimable'
                      : isBn
                      ? 'অসম্পূর্ণ'
                      : 'Unfinished'}
                  </span>
                </div>

                {/* Body */}
                <div className="px-3.5 pt-3 pb-3.5">
                  <div className="flex items-center gap-2 text-[13.5px]">
                    <span className="w-[24px] h-[24px] rounded-full bg-[#F95959] text-white font-black text-[12px] flex items-center justify-center shrink-0">
                      8
                    </span>
                    <span className="text-[#4B5565] font-medium">
                      {isBn ? mission.titleBn : mission.titleEn}
                    </span>
                    <span className="text-[#F95959] font-semibold tabular-nums">
                      {Math.min(current, mission.target)}/{mission.target}
                    </span>
                  </div>

                  {/* Grey bar with subtle live progress fill */}
                  <div className="relative mt-2.5 h-[36px] rounded-[6px] bg-[#F3F4F8] overflow-hidden flex items-center px-3">
                    {pct > 0 && (
                      <div
                        className="absolute inset-y-0 left-0 bg-[#18B660]/15 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    )}
                    <span className="relative text-[12.5px] text-[#6C7589]">
                      {isBn ? mission.titleBn : mission.titleEn}
                    </span>
                  </div>

                  <div className="mt-3 pb-2.5 border-b border-[#F3F4F8] flex items-center justify-between">
                    <span className="text-[13px] text-[#7A8499]">
                      {isBn ? 'পুরস্কারের পরিমাণ' : 'Award amount'}
                    </span>
                    <span className="flex items-center gap-1.5 text-[14.5px] font-bold text-[#F59E0B] tabular-nums">
                      <Wallet size={15} className="text-[#FBBF24]" />
                      ৳{mission.reward.toFixed(2)}
                    </span>
                  </div>

                  <div className="mt-3">
                    {isClaimed ? (
                      <button
                        type="button"
                        disabled
                        className="w-full h-[38px] rounded-full bg-[#E5E7EB] text-[#9CA3AF] text-[14px] font-semibold"
                      >
                        {isBn ? 'সংগৃহীত' : 'Collected'}
                      </button>
                    ) : canClaim ? (
                      <button
                        type="button"
                        onClick={() => onClaimMission(mission)}
                        className="w-full h-[38px] rounded-full text-white text-[14.5px] font-semibold shadow-[0_4px_12px_rgba(249,89,89,0.28)] cursor-pointer active:scale-[0.98] transition-transform"
                        style={{
                          background:
                            'linear-gradient(90deg, #F95959 0%, #FB7D70 100%)',
                        }}
                      >
                        {isBn
                          ? `সংগ্রহ করুন ৳${mission.reward.toFixed(2)}`
                          : `Claim ৳${mission.reward.toFixed(2)}`}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onGoBet}
                        className="w-full h-[38px] rounded-full border border-[#F95959] text-[#F95959] bg-white text-[14.5px] font-semibold cursor-pointer active:bg-[#FFF5F5]"
                      >
                        {isBn ? 'সম্পন্ন করতে খেলুন' : 'to complete'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ────────────────────── 2. REBATE VIEW ────────────────────── */
interface RebateViewProps {
  lang: Lang;
  vipLevel: number;
  rebateRatePct: number;
  unclaimedRebate: number;
  todayRebate: number;
  totalRebate: number;
  rebateHistory: RebateRecord[];
  onClaimRebate: () => void;
  onBack: () => void;
}

type RebateTab = 'All' | 'Lottery' | 'Casino' | 'Rummy';

export const RebateView: React.FC<RebateViewProps> = ({
  lang,
  vipLevel,
  rebateRatePct,
  unclaimedRebate,
  todayRebate,
  totalRebate,
  rebateHistory,
  onClaimRebate,
  onBack,
}) => {
  const isBn = lang === 'bn';
  const [tab, setTab] = useState<RebateTab>('All');

  const tabs: { id: RebateTab; label: string; icon: React.ReactNode }[] = [
    { id: 'All', label: isBn ? 'সব' : 'All', icon: <LayoutGrid size={19} /> },
    {
      id: 'Lottery',
      label: isBn ? 'লটারি' : 'Lottery',
      icon: (
        <span className="w-[19px] h-[19px] rounded-full border-[1.7px] border-current text-[10px] font-black flex items-center justify-center">
          8
        </span>
      ),
    },
    { id: 'Casino', label: isBn ? 'ক্যাসিনো' : 'Casino', icon: <Tv size={19} /> },
    { id: 'Rummy', label: isBn ? 'রামি' : 'Rummy', icon: <Spade size={19} /> },
  ];

  const filteredHistory = useMemo(() => {
    if (tab === 'All') return rebateHistory;
    return rebateHistory.filter((r) => r.category === tab);
  }, [rebateHistory, tab]);

  const canClaim = unclaimedRebate >= 0.01;

  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FF] select-none overflow-hidden">
      <header className="relative shrink-0 h-[50px] bg-white flex items-center justify-center px-3 border-b border-[#F1F3F9]">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full text-[#1E2637] active:bg-black/5 cursor-pointer"
        >
          <ChevronLeft size={23} strokeWidth={2} />
        </button>
        <h1 className="text-[17.5px] font-medium text-[#1E2637]">
          {isBn ? 'রিবেট' : 'Rebate'}
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto px-3 pt-2.5 pb-20 space-y-3">
        {/* Horizontal category tabs matching db54b6d3.jpg */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
          {tabs.map((item) => {
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`shrink-0 min-w-[92px] h-[58px] rounded-[8px] px-3 flex flex-col items-center justify-center gap-0.5 text-[12px] font-medium transition-all cursor-pointer ${
                  active
                    ? 'text-white shadow-[0_3px_10px_rgba(249,89,89,0.25)]'
                    : 'bg-white text-[#7A8499] shadow-[0_2px_6px_rgba(30,38,55,0.04)]'
                }`}
                style={
                  active
                    ? {
                        background:
                          'linear-gradient(135deg, #F95959 0%, #FB7D70 100%)',
                      }
                    : undefined
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* All-Total betting rebate summary card */}
        <div className="bg-white rounded-[12px] p-3.5 shadow-[0_2px_10px_rgba(30,38,55,0.05)]">
          <div className="text-[15px] font-medium text-[#1E2637]">
            {isBn ? 'সকল-মোট বেটিং রিবেট' : 'All-Total betting rebate'}
          </div>

          <div className="mt-2 inline-flex items-center gap-1.5 rounded-[5px] border border-[#F95959]/45 px-2.5 py-1 text-[11.5px] font-medium text-[#F95959]">
            <ShieldCheck size={14} className="text-[#F95959]" />
            <span>{isBn ? 'রিয়েল-টাইম গণনা' : 'Real-time count'}</span>
          </div>

          <div className="mt-2.5 flex items-center gap-2">
            <span className="w-[26px] h-[26px] rounded-full bg-[#FFF1F1] flex items-center justify-center text-[#F95959] font-bold text-[14px]">
              ৳
            </span>
            <span className="text-[22px] font-bold text-[#1E2637] tabular-nums">
              {unclaimedRebate.toFixed(2)}
            </span>
          </div>

          <div className="mt-2.5 rounded-[6px] bg-[#F5F6FA] px-3 py-2 text-[12px] text-[#6C7589] flex items-center justify-between">
            <span>
              {isBn
                ? 'রিবেট হার বাড়াতে VIP লেভেল আপগ্রেড করুন'
                : 'Upgrade VIP level to increase rebate rate'}
            </span>
            <span className="text-[#F95959] font-semibold shrink-0 ml-2">
              VIP{vipLevel} · {rebateRatePct.toFixed(2)}%
            </span>
          </div>

          <div className="mt-2.5 grid grid-cols-2 gap-2.5">
            <div className="rounded-[6px] bg-[#F5F6FA] px-3 py-2.5">
              <div className="text-[12px] text-[#7A8499]">
                {isBn ? 'আজকের রিবেট' : 'Today rebate'}
              </div>
              <div className="mt-1 text-[16px] font-bold text-[#F59E0B] tabular-nums">
                {todayRebate > 0 ? todayRebate.toFixed(2) : '0'}
              </div>
            </div>
            <div className="rounded-[6px] bg-[#F5F6FA] px-3 py-2.5">
              <div className="text-[12px] text-[#7A8499]">
                {isBn ? 'মোট রিবেট' : 'Total rebate'}
              </div>
              <div className="mt-1 text-[16px] font-bold text-[#F59E0B] tabular-nums">
                {totalRebate.toFixed(2)}
              </div>
            </div>
          </div>

          <p className="mt-2.5 text-[11.5px] text-[#7A8499]">
            {isBn
              ? 'প্রতিদিন রাত ০১:০০:০০ টায় স্বয়ংক্রিয় কোড ওয়াশিং হয়'
              : 'Automatic code washing at 01:00:00 every morning'}
          </p>

          <button
            type="button"
            disabled={!canClaim}
            onClick={onClaimRebate}
            className={`mt-3 w-full h-[40px] rounded-full text-[14.5px] font-semibold transition-all ${
              canClaim
                ? 'text-white shadow-[0_4px_12px_rgba(249,89,89,0.28)] cursor-pointer active:scale-[0.98]'
                : 'bg-[#D6D8E0] text-[#5B6478] cursor-not-allowed'
            }`}
            style={
              canClaim
                ? {
                    background:
                      'linear-gradient(90deg, #F95959 0%, #FB7D70 100%)',
                  }
                : undefined
            }
          >
            {isBn ? 'ওয়ান-ক্লিক রিবেট' : 'One-Click Rebate'}
          </button>
        </div>

        {/* Rebate history section matching 6f6d7754.jpg */}
        <div className="pt-1">
          <div className="flex items-center gap-2 mb-2.5">
            <span className="w-[3px] h-[16px] rounded-full bg-[#F95959]" />
            <h2 className="text-[17px] font-bold text-[#1E2637]">
              {isBn ? 'রিবেট হিস্ট্রি' : 'Rebate history'}
            </h2>
          </div>

          {filteredHistory.length === 0 ? (
            <div className="bg-white rounded-[12px] py-8 px-4 flex flex-col items-center justify-center shadow-[0_2px_8px_rgba(30,38,55,0.04)]">
              <img
                src={JACKPOT_EMPTY}
                alt="No rebate history"
                draggable={false}
                className="w-[155px] h-auto object-contain opacity-90"
              />
              <p className="mt-1.5 text-[13px] text-[#7A8499]">
                {isBn ? 'এখনো কোনো রিবেট রেকর্ড নেই' : 'No rebate records yet'}
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredHistory.map((rec) => (
                <div
                  key={rec.id}
                  className="bg-white rounded-[10px] p-3.5 shadow-[0_2px_8px_rgba(30,38,55,0.04)]"
                >
                  <div className="flex items-start justify-between pb-2.5 border-b border-[#F3F4F8]">
                    <div>
                      <div className="text-[15.5px] font-bold text-[#1E2637]">
                        {rec.category}
                      </div>
                      <div className="mt-0.5 text-[11.5px] text-[#9CA3AF] tabular-nums">
                        {rec.time}
                      </div>
                    </div>
                    <span className="text-[13.5px] font-medium text-[#18B660]">
                      {isBn ? 'সম্পন্ন' : 'Completed'}
                    </span>
                  </div>

                  {/* Orange dot timeline matching 6f6d7754.jpg */}
                  <div className="mt-3 relative pl-5 space-y-2.5">
                    <span
                      aria-hidden="true"
                      className="absolute left-[5px] top-[9px] bottom-[9px] border-l border-dashed border-[#FB7185]"
                    />
                    <div className="relative flex items-center justify-between text-[13px]">
                      <span className="absolute -left-5 w-[11px] h-[11px] rounded-full border-2 border-[#F95959] bg-white flex items-center justify-center">
                        <span className="w-[5px] h-[5px] rounded-full bg-[#F95959]" />
                      </span>
                      <span className="text-[#7A8499]">
                        {isBn ? 'বেটিং রিবেট' : 'Betting rebate'}
                      </span>
                      <span className="text-[#1E2637] font-medium tabular-nums">
                        {Math.round(rec.betAmount)}
                      </span>
                    </div>
                    <div className="relative flex items-center justify-between text-[13px]">
                      <span className="absolute -left-5 w-[11px] h-[11px] rounded-full border-2 border-[#FB923C] bg-white flex items-center justify-center">
                        <span className="w-[5px] h-[5px] rounded-full bg-[#FB923C]" />
                      </span>
                      <span className="text-[#7A8499]">
                        {isBn ? 'রিবেট হার' : 'Rebate rate'}
                      </span>
                      <span className="text-[#F95959] font-medium tabular-nums">
                        {rec.ratePct.toFixed(1)}%
                      </span>
                    </div>
                    <div className="relative flex items-center justify-between text-[13px]">
                      <span className="absolute -left-5 w-[11px] h-[11px] rounded-full border-2 border-[#FB923C] bg-white flex items-center justify-center">
                        <span className="w-[5px] h-[5px] rounded-full bg-[#FB923C]" />
                      </span>
                      <span className="text-[#7A8499]">
                        {isBn ? 'রিবেট পরিমাণ' : 'Rebate amount'}
                      </span>
                      <span className="text-[#F59E0B] font-semibold tabular-nums">
                        {rec.rebateAmount.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ────────────────────── 3. SUPER JACKPOT VIEW ────────────────────── */
interface SuperJackpotViewProps {
  lang: Lang;
  onGoBet: () => void;
  onBack: () => void;
}

export const SuperJackpotView: React.FC<SuperJackpotViewProps> = ({
  lang,
  onGoBet,
  onBack,
}) => {
  const isBn = lang === 'bn';
  const [modal, setModal] = useState<'rule' | 'star' | null>(null);

  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FF] select-none overflow-hidden">
      <header className="relative shrink-0 h-[50px] bg-white flex items-center justify-center px-3 border-b border-[#F1F3F9]">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full text-[#1E2637] active:bg-black/5 cursor-pointer"
        >
          <ChevronLeft size={23} strokeWidth={2} />
        </button>
        <h1 className="text-[17.5px] font-medium text-[#1E2637]">
          {isBn ? 'সুপার জ্যাকপট' : 'Super Jackpot'}
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto pb-20">
        <img
          src={JACKPOT_BANNER}
          alt="Super Jackpot"
          draggable={false}
          className="block w-full h-auto object-cover"
        />

        <div className="px-3 pt-3 space-y-3">
          {/* Disabled Receive in batches pill */}
          <button
            type="button"
            disabled
            className="w-full h-[40px] rounded-full bg-[#CBD0DF] text-white text-[14px] font-semibold flex items-center justify-center gap-2"
          >
            <span className="w-[22px] h-[22px] rounded-full bg-white text-[#CBD0DF] flex items-center justify-center">
              <LayoutGrid size={13} />
            </span>
            <span>{isBn ? 'একসাথে সংগ্রহ করুন' : 'Receive in batches'}</span>
          </button>

          {/* Rule | Winning star */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => setModal('rule')}
              className="h-[46px] bg-white rounded-[8px] flex items-center justify-center gap-2 shadow-[0_2px_8px_rgba(30,38,55,0.04)] text-[14px] font-medium text-[#1E2637] cursor-pointer active:bg-[#F9FAFB]"
            >
              <ClipboardList size={20} className="text-[#F95959]" />
              <span>{isBn ? 'নিয়মাবলি' : 'Rule'}</span>
            </button>
            <button
              type="button"
              onClick={() => setModal('star')}
              className="h-[46px] bg-white rounded-[8px] flex items-center justify-center gap-2 shadow-[0_2px_8px_rgba(30,38,55,0.04)] text-[14px] font-medium text-[#1E2637] cursor-pointer active:bg-[#F9FAFB]"
            >
              <span className="w-[22px] h-[22px] rounded-full bg-[#F95959] text-white flex items-center justify-center">
                <Crown size={13} />
              </span>
              <span>{isBn ? 'উইনিং স্টার' : 'Winning star'}</span>
            </button>
          </div>

          {/* Empty state card matching 7c745f5c.jpg */}
          <div className="bg-white rounded-[12px] py-8 px-4 flex flex-col items-center justify-center shadow-[0_2px_8px_rgba(30,38,55,0.04)]">
            <img
              src={JACKPOT_EMPTY}
              alt="No jackpot"
              draggable={false}
              className="w-[220px] h-auto object-contain"
            />
            <p className="mt-2 text-[14px] text-[#7A8499] text-center">
              {isBn
                ? 'আপনার এখনো কোনো বড় জ্যাকপট নেই, চলুন খেলি'
                : "You don't have a big jackpot yet, let's bet"}
            </p>
          </div>

          <button
            type="button"
            onClick={onGoBet}
            className="w-full h-[42px] rounded-full text-white text-[15px] font-semibold shadow-[0_4px_14px_rgba(249,89,89,0.28)] cursor-pointer active:scale-[0.98] transition-transform"
            style={{
              background:
                'linear-gradient(90deg, #F95959 0%, #FB7B6F 55%, #FF9688 100%)',
            }}
          >
            {isBn ? 'খেলতে যান' : 'Go bet'}
          </button>
        </div>
      </div>

      {/* Info Modal */}
      {modal && (
        <div
          className="absolute inset-0 z-50 bg-black/50 flex items-center justify-center px-6"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-[330px] bg-white rounded-[14px] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-4 py-3 text-white font-semibold text-[15.5px] flex items-center justify-between"
              style={{
                background: 'linear-gradient(90deg, #F95959 0%, #FB7D70 100%)',
              }}
            >
              <span>
                {modal === 'rule'
                  ? isBn
                    ? 'সুপার জ্যাকপট নিয়মাবলি'
                    : 'Super Jackpot Rules'
                  : isBn
                  ? 'উইনিং স্টার'
                  : 'Winning star'}
              </span>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <div className="p-4 text-[13.5px] text-[#4B5565] leading-relaxed">
              {modal === 'rule'
                ? isBn
                  ? 'স্লট বা বড় মাল্টিপ্লায়ার গেমে সুপার জ্যাকপট জিতলে অতিরিক্ত বোনাস পাবেন। প্রতিটি জ্যাকপট পুরস্কার ৩০ দিন পর্যন্ত বৈধ থাকবে।'
                  : 'Win a qualifying multiplier in Slots games to receive 1 additional Super Jackpot bonus. Each reward stays valid for 30 days before expiry.'
                : isBn
                ? 'এই মুহূর্তে কোনো নতুন উইনিং স্টার নেই। খেলতে থাকুন এবং আপনার জ্যাকপট জয় এখানে দেখুন।'
                : 'No recent winning star records right now. Keep playing to appear on the Super Jackpot board!'}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

/* ────────────────────── 4. FIRST GIFT / ACTIVITY DETAILS VIEW ────────────────────── */
interface FirstGiftViewProps {
  lang: Lang;
  onBack: () => void;
}

export const FirstGiftView: React.FC<FirstGiftViewProps> = ({ lang, onBack }) => {
  const isBn = lang === 'bn';

  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FF] select-none overflow-hidden">
      <header className="relative shrink-0 h-[50px] bg-white flex items-center justify-center px-3 border-b border-[#F1F3F9]">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full text-[#1E2637] active:bg-black/5 cursor-pointer"
        >
          <ChevronLeft size={23} strokeWidth={2} />
        </button>
        <h1 className="text-[17.5px] font-medium text-[#1E2637]">
          {isBn ? 'অ্যাক্টিভিটি বিস্তারিত' : 'Activity details'}
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto pb-20">
        <img
          src={FIRST_GIFT_BANNER}
          alt="First gift"
          draggable={false}
          className="block w-full h-auto object-cover"
        />

        <div className="px-3 pt-3 space-y-3">
          {/* Event start time card matching bf87ef02.jpg */}
          <div className="bg-white rounded-[10px] overflow-hidden shadow-[0_2px_8px_rgba(30,38,55,0.04)] text-center pb-4">
            <div className="flex justify-center">
              <div
                className="px-9 py-1.5 text-white text-[14.5px] font-semibold rounded-b-[18px]"
                style={{
                  background: 'linear-gradient(90deg, #F95959 0%, #FB7D70 100%)',
                }}
              >
                {isBn ? 'ইভেন্ট শুরুর সময়' : 'Event start time'}
              </div>
            </div>
            <div className="mt-3 text-[15px] font-semibold text-[#F95959]">
              {isBn ? 'ইভেন্টটি এখনো শুরু হয়নি' : 'The event has not started'}
            </div>
          </div>

          {/* 3-column Compensation Table matching bf87ef02.jpg */}
          <div className="bg-white rounded-[10px] overflow-hidden shadow-[0_2px_8px_rgba(30,38,55,0.04)]">
            <div
              className="grid grid-cols-3 text-center text-white text-[12.5px] font-semibold leading-tight"
              style={{
                background: 'linear-gradient(90deg, #F95959 0%, #FB746A 100%)',
              }}
            >
              <div className="py-3 px-2 flex items-center justify-center">
                {isBn ? 'অংশগ্রহণের শর্ত' : 'Conditions of participation'}
              </div>
              <div className="py-3 px-2 flex items-center justify-center">
                {isBn ? 'ক্ষতিপূরণ বোনাস পান' : 'Get Compensation Bonus'}
              </div>
              <div className="py-3 px-2 flex items-center justify-center">
                {isBn ? 'বোনাস সীমা' : 'Bonus limit'}
              </div>
            </div>

            <div className="grid grid-cols-3 text-center divide-x divide-[#F1F3F9] min-h-[78px]">
              <div className="py-3.5 px-2 text-[12.5px] text-[#374151] flex items-center justify-center leading-snug">
                {isBn ? 'নতুন ইউজারের প্রথম ডিপোজিট' : 'First deposit for new users'}
              </div>
              <div className="py-3.5 px-2 text-[12.5px] text-[#374151] flex items-center justify-center leading-snug">
                <span>
                  {isBn ? 'মোট ' : 'Total '}
                  <span className="text-[#F95959] font-semibold">0%</span>
                  {isBn
                    ? ' ক্ষতিপূরণ প্রথম ডিপোজিট থেকে'
                    : ' compensation from First Deposit Amount'}
                </span>
              </div>
              <div className="py-3.5 px-2 text-[13.5px] font-semibold text-[#F95959] flex items-center justify-center tabular-nums">
                ৳0.00
              </div>
            </div>
          </div>

          <div className="h-[34px] rounded-full bg-[#D1D5DF]" />
        </div>
      </div>
    </div>
  );
};

/* ────────────────────── 5. ATTENDANCE BONUS VIEW (64731113.jpg) ────────────────────── */
export interface AttendanceRecord {
  id: string;
  day: number;
  amount: number;
  dateKey: string;
  time: string;
}

export const ATTENDANCE_TIERS = [
  { day: 1, reward: 4 },
  { day: 2, reward: 20 },
  { day: 3, reward: 65 },
  { day: 4, reward: 180 },
  { day: 5, reward: 450 },
  { day: 6, reward: 2200 },
  { day: 7, reward: 6000 },
];

const ATTENDANCE_ART = `${BASE}assets/neox/activity/mem-8-pass7.jpg`;

interface AttendanceViewProps {
  lang: Lang;
  consecutiveDays: number;
  accumulatedBonus: number;
  claimedToday: boolean;
  history: AttendanceRecord[];
  onClaimToday: () => void;
  onBack: () => void;
}

export const AttendanceView: React.FC<AttendanceViewProps> = ({
  lang,
  consecutiveDays,
  accumulatedBonus,
  claimedToday,
  history,
  onClaimToday,
  onBack,
}) => {
  const isBn = lang === 'bn';
  const [modal, setModal] = useState<'rules' | 'history' | null>(null);
  const nextDay = Math.min(7, consecutiveDays + (claimedToday ? 0 : 1));

  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FF] select-none overflow-hidden">
      {/* Exact white header matching 64731113.jpg */}
      <header className="relative shrink-0 h-[50px] bg-white flex items-center justify-center px-3 border-b border-[#F1F3F9]">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="absolute left-2 top-1/2 -translate-y-1/2 w-9 h-9 flex items-center justify-center rounded-full text-[#1E2637] active:bg-black/5 cursor-pointer"
        >
          <ChevronLeft size={23} strokeWidth={2} />
        </button>
        <h1 className="text-[17.5px] font-medium text-[#1E2637]">
          {isBn ? 'অ্যাটেন্ডেন্স' : 'Attendance'}
        </h1>
      </header>

      <div className="flex-1 overflow-y-auto pb-16">
        {/* Coral Hero Banner with live consecutive days & accumulated total */}
        <section
          className="relative px-4 pt-4 pb-5 text-white overflow-hidden"
          style={{
            background:
              'linear-gradient(135deg, #F94B4B 0%, #FB6258 58%, #FF786B 100%)',
          }}
        >
          {/* Subtle notebook-and-pencil art on right matching 64731113.jpg */}
          <img
            src={ATTENDANCE_ART}
            alt=""
            aria-hidden="true"
            draggable={false}
            className="pointer-events-none select-none absolute -right-6 bottom-0 w-[190px] h-auto object-contain opacity-95 rounded-tl-[24px]"
            style={{
              WebkitMaskImage:
                'linear-gradient(90deg, transparent 0%, black 28%, black 100%)',
              maskImage:
                'linear-gradient(90deg, transparent 0%, black 28%, black 100%)',
            }}
          />

          <div className="relative z-10">
            <h2 className="text-[22px] font-bold leading-tight">
              {isBn ? 'অ্যাটেন্ডেন্স বোনাস' : 'Attendance bonus'}
            </h2>
            <p className="mt-1 text-[13px] text-white/95 max-w-[66%] leading-snug">
              {isBn
                ? 'টানা লগইন করে প্রতিদিন পুরস্কার সংগ্রহ করুন'
                : 'Get rewards based on consecutive login days'}
            </p>

            {/* White ribbon pill: Attended consecutively X Day */}
            <div className="mt-3.5 inline-flex items-center bg-white text-[#F95252] text-[12.5px] font-medium px-3 py-1.5 shadow-sm rounded-l-[4px] pr-5 [clip-path:polygon(0_0,100%_0,93%_50%,100%_100%,0_100%)]">
              <span>{isBn ? 'টানা উপস্থিতি' : 'Attended consecutively'}</span>
              <span className="mx-1.5 text-[16px] font-extrabold tabular-nums">
                {consecutiveDays}
              </span>
              <span>{isBn ? 'দিন' : 'Day'}</span>
            </div>

            <div className="mt-3 text-[13px] text-white/95">
              {isBn ? 'মোট অর্জিত' : 'Accumulated'}
            </div>
            <div className="mt-0.5 text-[22px] font-extrabold tabular-nums leading-tight">
              ৳{accumulatedBonus.toFixed(2)}
            </div>

            {/* Two gold pill buttons: Game Rules | Attendance history */}
            <div className="mt-4 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setModal('rules')}
                className="h-[34px] px-6 rounded-full text-white text-[13px] font-semibold shadow-[0_3px_10px_rgba(0,0,0,0.14)] cursor-pointer active:scale-95 transition-transform"
                style={{
                  background:
                    'linear-gradient(180deg, #FFC954 0%, #FA9830 100%)',
                }}
              >
                {isBn ? 'গেম নিয়ম' : 'Game Rules'}
              </button>
              <button
                type="button"
                onClick={() => setModal('history')}
                className="h-[34px] px-5 rounded-full text-white text-[13px] font-semibold shadow-[0_3px_10px_rgba(0,0,0,0.14)] cursor-pointer active:scale-95 transition-transform"
                style={{
                  background:
                    'linear-gradient(180deg, #FFC954 0%, #FA9830 100%)',
                }}
              >
                {isBn ? 'উপস্থিতির হিস্ট্রি' : 'Attendance history'}
              </button>
            </div>
          </div>
        </section>

        {/* 6 Daily Cards (3×2 grid) */}
        <div className="px-3 pt-3 grid grid-cols-3 gap-2.5">
          {ATTENDANCE_TIERS.slice(0, 6).map((tier) => {
            const done = tier.day <= consecutiveDays;
            const isTodayTarget = !claimedToday && tier.day === nextDay;
            return (
              <div
                key={tier.day}
                className={`rounded-[10px] py-3.5 px-2 flex flex-col items-center justify-center shadow-[0_2px_8px_rgba(30,38,55,0.04)] border transition-colors ${
                  done
                    ? 'bg-[#FFF5F5] border-[#F95959]/40'
                    : isTodayTarget
                    ? 'bg-white border-[#FBBF24] ring-1 ring-[#FBBF24]/40'
                    : 'bg-white border-transparent'
                }`}
              >
                <span className="text-[15px] font-semibold text-[#1E2637] tabular-nums">
                  ৳{tier.reward.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                </span>
                <span className="my-2.5 w-[44px] h-[44px] rounded-full bg-gradient-to-br from-[#FCD34D] to-[#F59E0B] flex items-center justify-center shadow-[0_3px_10px_rgba(245,158,11,0.35)]">
                  <Coins size={22} className="text-white" strokeWidth={2} />
                </span>
                <span
                  className={`text-[12.5px] font-medium ${
                    done ? 'text-[#18B660]' : 'text-[#6C7589]'
                  }`}
                >
                  {done
                    ? isBn
                      ? 'সংগৃহীত'
                      : 'Claimed'
                    : isBn
                    ? `${tier.day} দিন`
                    : `${tier.day} Day`}
                </span>
              </div>
            );
          })}
        </div>

        {/* Full-width Day 7 Gift Card matching 64731113.jpg */}
        <div className="px-3 pt-2.5">
          <div
            className={`rounded-[10px] px-4 py-4 flex items-center justify-between shadow-[0_2px_8px_rgba(30,38,55,0.04)] border ${
              consecutiveDays >= 7
                ? 'bg-[#FFF5F5] border-[#F95959]/40'
                : !claimedToday && nextDay === 7
                ? 'bg-white border-[#FBBF24]'
                : 'bg-white border-transparent'
            }`}
          >
            <span className="w-[74px] h-[74px] rounded-[16px] bg-gradient-to-br from-[#F17AEF] via-[#9F67FA] to-[#4A7CFF] flex items-center justify-center shrink-0 shadow-[0_6px_16px_rgba(159,103,250,0.3)]">
              <Gift size={36} className="text-white" strokeWidth={1.8} />
            </span>
            <div className="flex-1 flex flex-col items-center justify-center pr-2">
              <div className="flex items-center gap-3 w-full justify-center">
                <span className="h-[1px] flex-1 max-w-[24px] bg-[#E5E7EB]" />
                <span className="text-[17px] font-semibold text-[#1E2637] tabular-nums">
                  ৳6,000.00
                </span>
                <span className="h-[1px] flex-1 max-w-[24px] bg-[#E5E7EB]" />
              </div>
              <span
                className={`mt-2 text-[13.5px] font-medium ${
                  consecutiveDays >= 7 ? 'text-[#18B660]' : 'text-[#6C7589]'
                }`}
              >
                {consecutiveDays >= 7
                  ? isBn
                    ? 'সংগৃহীত'
                    : 'Claimed'
                  : isBn
                  ? '৭ দিন'
                  : '7 Day'}
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Coral Attendance Action Button */}
        <div className="px-10 pt-8 pb-4">
          <button
            type="button"
            disabled={claimedToday}
            onClick={onClaimToday}
            className={`w-full h-[44px] rounded-full text-white text-[15.5px] font-semibold transition-all ${
              claimedToday
                ? 'bg-[#CBD0DF] cursor-not-allowed'
                : 'shadow-[0_6px_16px_rgba(249,89,89,0.28)] cursor-pointer active:scale-[0.98]'
            }`}
            style={
              claimedToday
                ? undefined
                : {
                    background:
                      'linear-gradient(90deg, #F95959 0%, #FB7A70 55%, #FF9688 100%)',
                  }
            }
          >
            {claimedToday
              ? isBn
                ? 'আজকের চেক-ইন সম্পন্ন'
                : 'Checked in today'
              : isBn
              ? 'অ্যাটেন্ডেন্স'
              : 'Attendance'}
          </button>
        </div>
      </div>

      {/* Rules / History Modal */}
      {modal && (
        <div
          className="absolute inset-0 z-50 bg-black/50 flex items-center justify-center px-5"
          onClick={() => setModal(null)}
        >
          <div
            className="w-full max-w-[330px] bg-white rounded-[14px] overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="px-4 py-3 text-white font-semibold text-[15.5px] flex items-center justify-between"
              style={{
                background: 'linear-gradient(90deg, #F95959 0%, #FB7D70 100%)',
              }}
            >
              <span>
                {modal === 'rules'
                  ? isBn
                    ? 'অ্যাটেন্ডেন্স নিয়মাবলি'
                    : 'Attendance Rules'
                  : isBn
                  ? 'উপস্থিতির হিস্ট্রি'
                  : 'Attendance history'}
              </span>
              <button
                type="button"
                onClick={() => setModal(null)}
                className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <X size={15} />
              </button>
            </div>
            <div className="p-4 max-h-[55vh] overflow-y-auto text-[13px] text-[#4B5565] leading-relaxed">
              {modal === 'rules' ? (
                <ul className="space-y-2 list-disc pl-4">
                  <li>
                    {isBn
                      ? 'প্রতিদিন একবার লগইন করে অ্যাটেন্ডেন্স বোনাস সংগ্রহ করা যাবে।'
                      : 'Sign in once per day to claim your consecutive Attendance bonus.'}
                  </li>
                  <li>
                    {isBn
                      ? 'টানা ৭ দিন উপস্থিত থাকলে বোনাস ক্রমান্বয়ে বাড়তে থাকবে (সর্বোচ্চ ৳৬,০০০.০০)।'
                      : 'Rewards increase each consecutive day up to Day 7 (৳6,000.00).'}
                  </li>
                  <li>
                    {isBn
                      ? 'একদিন মিস করলে ধাপ আবার ১ম দিন থেকে শুরু হবে।'
                      : 'Missing a day resets the consecutive streak back to Day 1.'}
                  </li>
                </ul>
              ) : history.length === 0 ? (
                <p className="py-6 text-center text-[#7A8499]">
                  {isBn
                    ? 'এখনো কোনো অ্যাটেন্ডেন্স রেকর্ড নেই'
                    : 'No attendance records yet'}
                </p>
              ) : (
                <div className="space-y-2">
                  {history.map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-[8px] bg-[#F7F8FC] px-3 py-2.5 flex items-center justify-between"
                    >
                      <div>
                        <div className="font-semibold text-[#1E2637]">
                          {isBn ? `দিন ${rec.day}` : `Day ${rec.day}`}
                        </div>
                        <div className="text-[11.5px] text-[#7A8499] tabular-nums">
                          {rec.time}
                        </div>
                      </div>
                      <span className="text-[14.5px] font-bold text-[#18B660] tabular-nums">
                        +৳{rec.amount.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
