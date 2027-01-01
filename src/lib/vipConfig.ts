

export interface VipTierConfig {
  level: number;
  expRequired: number;
  depositRequired: number;
  maintenanceExp: number;
  maintenanceDeposit: number;
  deductExp: number;
  weeklyBonus: number;
  levelUpBonus: number;
  levelUpCoin: number;
  monthlyBonus: number;
  monthlyCoin: number;
  depositRewardPct: number;
  safeRatePct: number;
  rebateRatePct: number;
  cardImageSrc: string;
  emblemSrc: string;
  badgeGradient: string;
  progressTrack: string;
  progressFill: string;
}

export interface VipHistoryItem {
  id: string;
  type: 'exp' | 'levelup' | 'monthly' | 'deposit';
  title: string;
  subtitle: string;
  amountText: string;
  time: string;
}

// Exact NeoXclub VIP1–VIP6 numbers taken from user screenshots (6ed304b4..3c2af1dc), VIP7–10 scaled consistently
export const VIP_TIERS: VipTierConfig[] = [
  {
    level: 1,
    expRequired: 6000,
    depositRequired: 500,
    maintenanceExp: 1500,
    maintenanceDeposit: 150,
    deductExp: 500,
    weeklyBonus: 0,
    levelUpBonus: 25,
    levelUpCoin: 0,
    monthlyBonus: 6,
    monthlyCoin: 0,
    depositRewardPct: 0,
    safeRatePct: 0.1,
    rebateRatePct: 0.05,
    cardImageSrc: '',
    emblemSrc: '',
    badgeGradient: 'linear-gradient(90deg, #E89A6F 0%, #C66D45 100%)',
    progressTrack: 'rgba(198, 109, 69, 0.25)',
    progressFill: 'linear-gradient(90deg, #C8A2F8 0%, #6D7CFF 100%)',
  },
  {
    level: 2,
    expRequired: 12000,
    depositRequired: 1000,
    maintenanceExp: 3000,
    maintenanceDeposit: 300,
    deductExp: 1500,
    weeklyBonus: 2,
    levelUpBonus: 50,
    levelUpCoin: 0,
    monthlyBonus: 12,
    monthlyCoin: 0,
    depositRewardPct: 0.5,
    safeRatePct: 0.15,
    rebateRatePct: 0.1,
    cardImageSrc: '',
    emblemSrc: '',
    badgeGradient: 'linear-gradient(90deg, #F09B6A 0%, #C86C42 100%)',
    progressTrack: 'rgba(200, 108, 66, 0.25)',
    progressFill: 'linear-gradient(90deg, #C8A2F8 0%, #6D7CFF 100%)',
  },
  {
    level: 3,
    expRequired: 60000,
    depositRequired: 5000,
    maintenanceExp: 15000,
    maintenanceDeposit: 1500,
    deductExp: 5000,
    weeklyBonus: 5,
    levelUpBonus: 250,
    levelUpCoin: 0,
    monthlyBonus: 60,
    monthlyCoin: 0,
    depositRewardPct: 0.6,
    safeRatePct: 0.2,
    rebateRatePct: 0.15,
    cardImageSrc: '',
    emblemSrc: '',
    badgeGradient: 'linear-gradient(90deg, #F5A375 0%, #C96A42 100%)',
    progressTrack: 'rgba(201, 106, 66, 0.25)',
    progressFill: 'linear-gradient(90deg, #C8A2F8 0%, #6D7CFF 100%)',
  },
  {
    level: 4,
    expRequired: 120000,
    depositRequired: 10000,
    maintenanceExp: 30000,
    maintenanceDeposit: 3000,
    deductExp: 10000,
    weeklyBonus: 15,
    levelUpBonus: 500,
    levelUpCoin: 0,
    monthlyBonus: 120,
    monthlyCoin: 0,
    depositRewardPct: 0.8,
    safeRatePct: 0.25,
    rebateRatePct: 0.2,
    cardImageSrc: '',
    emblemSrc: '',
    badgeGradient: 'linear-gradient(90deg, #83D0FF 0%, #448BE0 100%)',
    progressTrack: 'rgba(68, 139, 224, 0.25)',
    progressFill: 'linear-gradient(90deg, #C8A2F8 0%, #6D7CFF 100%)',
  },
  {
    level: 5,
    expRequired: 600000,
    depositRequired: 50000,
    maintenanceExp: 150000,
    maintenanceDeposit: 15000,
    deductExp: 35000,
    weeklyBonus: 75,
    levelUpBonus: 2500,
    levelUpCoin: 0,
    monthlyBonus: 600,
    monthlyCoin: 0,
    depositRewardPct: 1,
    safeRatePct: 0.3,
    rebateRatePct: 0.25,
    cardImageSrc: '',
    emblemSrc: '',
    badgeGradient: 'linear-gradient(90deg, #7ECEFF 0%, #4384E2 100%)',
    progressTrack: 'rgba(67, 132, 226, 0.25)',
    progressFill: 'linear-gradient(90deg, #C8A2F8 0%, #6D7CFF 100%)',
  },
  {
    level: 6,
    expRequired: 1440000,
    depositRequired: 120000,
    maintenanceExp: 360000,
    maintenanceDeposit: 30000,
    deductExp: 70000,
    weeklyBonus: 150,
    levelUpBonus: 5000,
    levelUpCoin: 0,
    monthlyBonus: 1350,
    monthlyCoin: 0,
    depositRewardPct: 1.2,
    safeRatePct: 0.35,
    rebateRatePct: 0.3,
    cardImageSrc: '',
    emblemSrc: '',
    badgeGradient: 'linear-gradient(90deg, #86C5FF 0%, #5778F0 100%)',
    progressTrack: 'rgba(87, 120, 240, 0.25)',
    progressFill: 'linear-gradient(90deg, #C8A2F8 0%, #6D7CFF 100%)',
  },
  {
    level: 7,
    expRequired: 3000000,
    depositRequired: 250000,
    maintenanceExp: 750000,
    maintenanceDeposit: 60000,
    deductExp: 120000,
    weeklyBonus: 350,
    levelUpBonus: 12000,
    levelUpCoin: 0,
    monthlyBonus: 3000,
    monthlyCoin: 0,
    depositRewardPct: 1.5,
    safeRatePct: 0.4,
    rebateRatePct: 0.35,
    cardImageSrc: '',
    emblemSrc: '',
    badgeGradient: 'linear-gradient(90deg, #88BFFF 0%, #567DF2 100%)',
    progressTrack: 'rgba(86, 125, 242, 0.25)',
    progressFill: 'linear-gradient(90deg, #C8A2F8 0%, #6D7CFF 100%)',
  },
  {
    level: 8,
    expRequired: 6000000,
    depositRequired: 500000,
    maintenanceExp: 1500000,
    maintenanceDeposit: 120000,
    deductExp: 250000,
    weeklyBonus: 750,
    levelUpBonus: 25000,
    levelUpCoin: 0,
    monthlyBonus: 6500,
    monthlyCoin: 0,
    depositRewardPct: 1.8,
    safeRatePct: 0.45,
    rebateRatePct: 0.4,
    cardImageSrc: '',
    emblemSrc: '',
    badgeGradient: 'linear-gradient(90deg, #FF99B4 0%, #E05E83 100%)',
    progressTrack: 'rgba(224, 94, 131, 0.25)',
    progressFill: 'linear-gradient(90deg, #C8A2F8 0%, #6D7CFF 100%)',
  },
  {
    level: 9,
    expRequired: 12000000,
    depositRequired: 1000000,
    maintenanceExp: 3000000,
    maintenanceDeposit: 250000,
    deductExp: 500000,
    weeklyBonus: 1600,
    levelUpBonus: 55000,
    levelUpCoin: 0,
    monthlyBonus: 14000,
    monthlyCoin: 0,
    depositRewardPct: 2,
    safeRatePct: 0.5,
    rebateRatePct: 0.45,
    cardImageSrc: '',
    emblemSrc: '',
    badgeGradient: 'linear-gradient(90deg, #FBD27A 0%, #D99B30 100%)',
    progressTrack: 'rgba(217, 155, 48, 0.25)',
    progressFill: 'linear-gradient(90deg, #C8A2F8 0%, #6D7CFF 100%)',
  },
  {
    level: 10,
    expRequired: 24000000,
    depositRequired: 2000000,
    maintenanceExp: 6000000,
    maintenanceDeposit: 500000,
    deductExp: 1000000,
    weeklyBonus: 3500,
    levelUpBonus: 120000,
    levelUpCoin: 0,
    monthlyBonus: 30000,
    monthlyCoin: 0,
    depositRewardPct: 2.5,
    safeRatePct: 0.6,
    rebateRatePct: 0.5,
    cardImageSrc: '',
    emblemSrc: '',
    badgeGradient: 'linear-gradient(90deg, #FFE082 0%, #D98A1A 100%)',
    progressTrack: 'rgba(217, 138, 26, 0.25)',
    progressFill: 'linear-gradient(90deg, #C8A2F8 0%, #6D7CFF 100%)',
  },
];

export function getVipTier(level: number): VipTierConfig {
  const safe = Math.max(1, Math.min(10, Math.floor(level || 1)));
  return VIP_TIERS[safe - 1];
}

export function computeVipLevelFromExp(exp: number): number {
  const safe = Math.max(0, Number.isFinite(exp) ? exp : 0);
  let level = 0;
  for (const tier of VIP_TIERS) {
    if (safe >= tier.expRequired) {
      level = tier.level;
    } else {
      break;
    }
  }
  return level;
}

export function getCurrentMonthKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export function getDaysUntilMonthlySettlement(): number {
  const now = new Date();
  const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  const diffMs = nextMonth.getTime() - now.getTime();
  return Math.max(1, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
}
