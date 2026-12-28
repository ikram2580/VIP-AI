import React, { useEffect, useMemo, useState } from 'react';

const BASE = import.meta.env.BASE_URL;
const WINGO_THUMB = `${BASE}assets/exact-avatars/wingo-thumb.jpg`;

const AVATARS = [
  `${BASE}assets/exact-avatars/av-hrw.jpg`,
  `${BASE}assets/exact-avatars/av-jih.jpg`,
  `${BASE}assets/exact-avatars/av-dsm.jpg`,
  `${BASE}assets/exact-avatars/av-mrj.jpg`,
  `${BASE}assets/exact-avatars/av-girl.jpg`,
  `${BASE}assets/exact-avatars/av-hat.jpg`,
  `${BASE}assets/exact-avatars/av-no1.jpg`,
];

const WINNING_IDS = [
  'Rah***4K9',
  'Tan***8M2',
  'Sak***7P1',
  'Nus***3Q5',
  'Fah***9X6',
  'Ari***2D4',
  'Jih***5B8',
  'Sab***1R7',
  'Mez***6N3',
  'Sha***0L2',
  'Has***4V9',
  'Riy***8T5',
  'Imr***3C1',
  'Fai***7W4',
  'Naz***2H6',
  'Sum***5Y8',
  'Kam***9G3',
  'Raf***1J7',
  'Tas***6Z2',
  'Mah***4E8',
];

const WINNING_AMOUNTS = [
  19.6, 39.2, 44.1, 98.0, 176.4, 196.0, 392.0, 588.0, 882.0, 1176.0, 1960.0,
  2940.0, 3920.0, 4900.0,
];

const LEADER_NAMES = [
  'VIC***VAI',
  'LRC***EAM',
  'BDT***O2K',
  'Si***am',
  'Rah***M9K',
  'Sak***7X2',
  'Tan***P4Q',
  'Ari***8N1',
  'Fai***3L5',
  'Naz***6R0',
  'Mez***2W9',
  'Rak***5C4',
  'Sum***1V8',
  'Sha***0T3',
  'Has***4B7',
  'Nus***9D6',
  'Imr***6J2',
  'Jih***Xyz',
  'Sab***2K8',
  'Raf***7Q4',
];

function formatBDT(value: number): string {
  return value.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function getDailySeed(): number {
  const d = new Date();
  return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
}

export const RECENT_WINS_KEY = 'hgnice_recent_wins_v1';

export interface UserWinItem {
  uid: string;
  name: string;
  avatar: string;
  amount: number;
}

interface WinnerRow {
  uid: string;
  name: string;
  avatar: string;
  amount: number;
  isFresh?: boolean;
}

function makeWinner(seed: number, existingNames: string[] = []): WinnerRow {
  const rand = seededRand(seed);
  const candidates = WINNING_IDS.filter((n) => !existingNames.includes(n));
  const pool = candidates.length > 0 ? candidates : WINNING_IDS;
  const name = pool[Math.floor(rand() * pool.length)];
  const avatar = AVATARS[Math.floor(rand() * AVATARS.length)];
  const amount =
    WINNING_AMOUNTS[Math.floor(rand() * WINNING_AMOUNTS.length)];
  return { uid: `${seed}`, name, avatar, amount, isFresh: true };
}

interface ExactWinningInfoProps {
  /** Top offset % relative to parent scrollable image (overlay mode) */
  topPercent?: string;
  /** Height % relative to parent scrollable image (overlay mode) */
  heightPercent?: string;
  /** Render as a normal-flow section with | Winning information heading */
  inline?: boolean;
  /** Optional real user wins to push immediately to the top of the live feed */
  latestUserWin?: UserWinItem | null;
}

/**
 * Pixel-exact live auto-rotating Winning information strip matching the user's
 * exact card height (172/1080), tiny avatar size (114/1080), and typography.
 */
export const ExactWinningInfo: React.FC<ExactWinningInfoProps> = ({
  topPercent,
  heightPercent,
  inline = false,
  latestUserWin,
}) => {
  const [rows, setRows] = useState<WinnerRow[]>(() => {
    const base: WinnerRow[] = [
      { uid: 'w-0', name: 'Rah***4K9', avatar: AVATARS[0], amount: 19.6 },
      { uid: 'w-1', name: 'Tan***8M2', avatar: AVATARS[1], amount: 1960.0 },
      { uid: 'w-2', name: 'Nus***3Q5', avatar: AVATARS[2], amount: 44.1 },
      { uid: 'w-3', name: 'Sak***7P1', avatar: AVATARS[3], amount: 39.2 },
    ];
    try {
      const raw = localStorage.getItem(RECENT_WINS_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as UserWinItem[];
        if (Array.isArray(saved) && saved.length > 0) {
          return [...saved.slice(0, 4), ...base].slice(0, 4);
        }
      }
    } catch {
      // ignore invalid saved wins
    }
    return base;
  });

  // Immediately push real user wins straight to the top of the feed
  useEffect(() => {
    if (!latestUserWin) return;
    setRows((prev) => {
      if (prev[0]?.uid === latestUserWin.uid) return prev;
      return [{ ...latestUserWin, isFresh: true }, ...prev.slice(0, 3)];
    });
  }, [latestUserWin]);

  useEffect(() => {
    let counter = Math.floor(Date.now() / 1000);
    const id = window.setInterval(() => {
      if (document.hidden) return;
      counter += 7;
      setRows((prev) => {
        const next = makeWinner(
          counter,
          prev.map((r) => r.name)
        );
        return [next, ...prev.slice(0, 3)];
      });
    }, 3200);
    return () => window.clearInterval(id);
  }, []);

  const cards = rows.map((item) => (
    <div
      key={item.uid}
      className={`w-full ${
        inline ? 'h-[62px]' : 'h-[22.2%]'
      } bg-white rounded-[8px] px-[2.4%] flex items-center justify-between shadow-[0_1px_4px_rgba(30,38,55,0.03)] ${
        item.isFresh ? 'animate-winner-in' : ''
      }`}
    >
      {/* Left: exact tiny circular avatar + masked ID */}
      <div className="flex items-center gap-[8px] min-w-0 w-[40%]">
        <img
          src={item.avatar}
          alt=""
          draggable={false}
          decoding="async"
          className="w-[clamp(30px,9.6vw,41px)] h-[clamp(30px,9.6vw,41px)] rounded-full object-cover shrink-0"
        />
        <span className="text-[clamp(11px,3.1vw,13.5px)] font-medium text-[#1E2637] truncate">
          {item.name}
        </span>
      </div>

      {/* Center: exact Win Go ball thumbnail */}
      <img
        src={WINGO_THUMB}
        alt=""
        draggable={false}
        decoding="async"
        className={`w-[19.8%] ${
          inline ? 'h-[42px]' : 'h-[68%]'
        } rounded-[6px] object-cover shrink-0`}
      />

      {/* Right: exact Receive amount + subtitle */}
      <div className="w-[34%] flex flex-col items-start justify-center leading-tight pl-2.5">
        <span className="text-[clamp(11px,3.15vw,13.5px)] font-bold text-[#1E2637] whitespace-nowrap">
          Receive ৳{formatBDT(item.amount)}
        </span>
        <span className="text-[clamp(9.5px,2.5vw,11px)] text-[#8A92A6] whitespace-nowrap mt-[2px]">
          Winning amount
        </span>
      </div>
    </div>
  ));

  if (inline) {
    return (
      <section className="w-full bg-[#F7F7FF] px-[3.15%] pt-3 pb-2 select-none pointer-events-none">
        <div className="flex items-center gap-2 pb-2.5">
          <span
            aria-hidden="true"
            className="w-[3.5px] h-[16px] rounded-full bg-[#FA6160]"
          />
          <h3 className="text-[16px] font-bold text-[#1E2637] leading-none">
            Winning information
          </h3>
        </div>
        <div className="flex flex-col gap-[8px]">{cards}</div>
      </section>
    );
  }

  return (
    <div
      style={{ top: topPercent, height: heightPercent }}
      className="absolute inset-x-0 bg-[#F7F7FF] px-[3.15%] flex flex-col justify-between overflow-hidden pointer-events-none select-none"
    >
      {cards}
    </div>
  );
};

interface LeaderEntry {
  rank: number;
  name: string;
  avatar: string;
  amount: number;
}

function buildDailyLeaders(dateSeed: number): LeaderEntry[] {
  const rand = seededRand(dateSeed * 31 + 17);
  const shuffledNames = [...LEADER_NAMES].sort(() => rand() - 0.5);
  const shuffledAvatars = [...AVATARS].sort(() => rand() - 0.5);

  const amounts = [
    Math.round(85000000 + rand() * 55000000),
    Math.round(18000000 + rand() * 14000000),
    Math.round(12000000 + rand() * 7500000),
    Number((3100000 + rand() * 900000).toFixed(2)),
    Number((2500000 + rand() * 550000).toFixed(2)),
    Number((1900000 + rand() * 550000).toFixed(2)),
    Number((1450000 + rand() * 420000).toFixed(2)),
    Number((1180000 + rand() * 250000).toFixed(2)),
    Number((920000 + rand() * 240000).toFixed(2)),
  ];

  return amounts.map((amount, idx) => ({
    rank: idx + 1,
    name: shuffledNames[idx % shuffledNames.length],
    avatar: shuffledAvatars[idx % shuffledAvatars.length],
    amount,
  }));
}

interface ExactEarningsChartProps {
  /** Base Y offset of the podium+rows block relative to parent image */
  topOffsetPx: number;
  /** Total height of the parent image (5594 for Lottery, 7085 for Popular) */
  parentHeightPx: number;
}

/**
 * Daily-rotating Top 9 earnings chart overlaying ONLY the exact text/pills/tiny faces
 * directly onto the original screenshot's crowns, ribbons, podium blocks, and rows —
 * guaranteeing 0% size inflation and 100% original proportions!
 */
export const ExactEarningsChart: React.FC<ExactEarningsChartProps> = ({
  topOffsetPx,
  parentHeightPx,
}) => {
  const [daySeed, setDaySeed] = useState<number>(() => getDailySeed());

  // Automatically roll the entire leaderboard over whenever the date changes
  useEffect(() => {
    const id = window.setInterval(() => {
      if (document.hidden) return;
      const next = getDailySeed();
      setDaySeed((prev) => (prev === next ? prev : next));
    }, 30000);
    return () => window.clearInterval(id);
  }, []);

  const leaders = useMemo(() => buildDailyLeaders(daySeed), [daySeed]);
  const top1 = leaders[0];
  const top2 = leaders[1];
  const top3 = leaders[2];
  const rest = leaders.slice(3);

  const pctY = (y: number) => `${((topOffsetPx + y) / parentHeightPx) * 100}%`;
  const pctH = (h: number) => `${(h / parentHeightPx) * 100}%`;

  // Exact podium coordinates inside lot-earn.jpg (1080x1550, offset 4044 in Lottery / 5534 in Popular)
  // Each frame overlay PNG is 250x220 cropped directly from the original screenshot:
  //   NO2 crop=(65,65), circle=(191,186) d=164 -> left=10.09%, top=104, size=15.19%
  //   NO1 crop=(415,20), circle=(540,146) d=162 -> left=42.50%, top=65, size=15.00%
  //   NO3 crop=(770,65), circle=(894,186) d=164 -> left=75.19%, top=104, size=15.19%
  const podiumNames = [
    {
      entry: top2,
      frameSrc: `${BASE}assets/podium-frame-no2.png`,
      frameLeft: '6.02%',
      frameTop: pctY(65),
      frameWidth: '23.15%',
      frameHeight: pctH(220),
      left: '5.5%',
      width: '26%',
      top: pctY(316),
      height: pctH(44),
      bg: '#AAB5DC',
      pillTop: pctY(390),
      pillHeight: pctH(62),
      pillLeft: '4.5%',
      pillWidth: '28%',
      pillBg: 'linear-gradient(90deg,#9AA8D6,#BAC4E6)',
      avatarLeft: '10.09%',
      avatarTop: pctY(104),
      avatarSize: '15.19%',
    },
    {
      entry: top1,
      frameSrc: `${BASE}assets/podium-frame-no1.png`,
      frameLeft: '38.43%',
      frameTop: pctY(20),
      frameWidth: '23.15%',
      frameHeight: pctH(220),
      left: '37%',
      width: '26%',
      top: pctY(275),
      height: pctH(46),
      bg: '#FC6E68',
      pillTop: pctY(350),
      pillHeight: pctH(66),
      pillLeft: '36.2%',
      pillWidth: '27.6%',
      pillBg: 'linear-gradient(90deg,#FB8D87,#FD9C96)',
      avatarLeft: '42.50%',
      avatarTop: pctY(65),
      avatarSize: '15.00%',
    },
    {
      entry: top3,
      frameSrc: `${BASE}assets/podium-frame-no3.png`,
      frameLeft: '71.30%',
      frameTop: pctY(65),
      frameWidth: '23.15%',
      frameHeight: pctH(220),
      left: '68.5%',
      width: '26%',
      top: pctY(316),
      height: pctH(44),
      bg: '#F39E63',
      pillTop: pctY(390),
      pillHeight: pctH(62),
      pillLeft: '67.5%',
      pillWidth: '28%',
      pillBg: 'linear-gradient(90deg,#ED985F,#F5B182)',
      avatarLeft: '75.19%',
      avatarTop: pctY(104),
      avatarSize: '15.19%',
    },
  ];

  // Exact y-start for ranks 4..9 inside lot-earn.jpg (1080x1550)
  const rowTops = [542, 712, 882, 1052, 1222, 1392];

  return (
    <div className="pointer-events-none select-none contents">
      {/* Podium (NO1, NO2, NO3): single perfectly fitted rotating avatar + real screenshot crown/ring/ribbon on top */}
      {podiumNames.map((p) => (
        <React.Fragment key={p.entry.rank}>
          {/* Single clean circular face filling the exact ring diameter (no ghost double avatar) */}
          <img
            src={p.entry.avatar}
            alt=""
            draggable={false}
            style={{
              left: p.avatarLeft,
              top: p.avatarTop,
              width: p.avatarSize,
            }}
            className="absolute aspect-square rounded-full object-cover z-10 bg-white"
          />
          {/* Real screenshot crown + colored ring + NO1/NO2/NO3 ribbon overlay */}
          <img
            src={p.frameSrc}
            alt=""
            draggable={false}
            style={{
              left: p.frameLeft,
              top: p.frameTop,
              width: p.frameWidth,
              height: p.frameHeight,
            }}
            className="absolute object-fill z-20 pointer-events-none select-none"
          />
          {/* Exact masked name on podium */}
          <div
            style={{
              left: p.left,
              top: p.top,
              width: p.width,
              height: p.height,
              backgroundColor: p.bg,
            }}
            className="absolute flex items-center justify-center text-white font-semibold text-[clamp(10px,2.85vw,12px)] tracking-wide z-10 rounded"
          >
            {p.entry.name}
          </div>
          {/* Exact amount pill on podium */}
          <div
            style={{
              left: p.pillLeft,
              top: p.pillTop,
              width: p.pillWidth,
              height: p.pillHeight,
              background: p.pillBg,
            }}
            className="absolute rounded-full flex items-center justify-center text-white font-semibold text-[clamp(8.5px,2.3vw,10.5px)] whitespace-nowrap z-10"
          >
            ৳{formatBDT(p.entry.amount)}
          </div>
        </React.Fragment>
      ))}

      {/* Ranks 4..9: exact row height (146/1080), exact tiny circular avatar (112/1080) */}
      {rest.map((entry, idx) => (
        <div
          key={entry.rank}
          style={{
            top: pctY(rowTops[idx]),
            height: pctH(146),
          }}
          className="absolute left-[3.15%] right-[3.15%] bg-white rounded-[8px] px-[3.2%] flex items-center justify-between z-10"
        >
          <div className="flex items-center gap-[10px] min-w-0">
            <span className="w-[18px] text-center text-[clamp(13px,3.6vw,16px)] font-semibold text-[#7A8499] shrink-0">
              {entry.rank}
            </span>
            <img
              src={entry.avatar}
              alt=""
              draggable={false}
              className="w-[clamp(30px,9.6vw,41px)] h-[clamp(30px,9.6vw,41px)] rounded-full object-cover shrink-0"
            />
            <span className="text-[clamp(11px,3.1vw,13.5px)] text-[#6C7589] font-normal truncate">
              {entry.name}
            </span>
          </div>
          <div className="h-[46%] px-[12px] rounded-full bg-gradient-to-r from-[#FF6A66] to-[#FF8A7A] flex items-center justify-center text-white font-semibold text-[clamp(11px,3.05vw,13px)] whitespace-nowrap shrink-0">
            ৳{formatBDT(entry.amount)}
          </div>
        </div>
      ))}
    </div>
  );
};
