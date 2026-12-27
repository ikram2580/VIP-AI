const BASE = import.meta.env.BASE_URL;

export interface VipTierConfig {
  level: number;
  expRequired: number;
  maintenanceExp: number;
  deductExp: number;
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

export const VIP_TIERS: VipTierConfig[] = [
  {
    level: 1,
    expRequired: 3000,
    maintenanceExp: 1000,
    deductExp: 500,
    levelUpBonus: 60,
    levelUpCoin: 20,
    monthlyBonus: 30,
    monthlyCoin: 10,
    depositRewardPct: 0,
    safeRatePct: 0.1,
    rebateRatePct: 0.05,
    cardImageSrc: `${BASE}assets/vip/card-clean-1.jpg`,
    emblemSrc: `${BASE}assets/vip/emblem-1.png`,
    badgeGradient: 'linear-gradient(90deg, #9AB0D1 0%, #6E87AF 100%)',
    progressTrack: 'rgba(104, 130, 168, 0.25)',
    progressFill: 'linear-gradient(90deg, #FFE082 0%, #FFB300 100%)',
  },
  {
    level: 2,
    expRequired: 30000,
    maintenanceExp: 15000,
    deductExp: 2000,
    levelUpBonus: 180,
    levelUpCoin: 60,
    monthlyBonus: 90,
    monthlyCoin: 30,
    depositRewardPct: 0.5,
    safeRatePct: 0.15,
    rebateRatePct: 0.1,
    cardImageSrc: `${BASE}assets/vip/card-clean-2.jpg`,
    emblemSrc: `${BASE}assets/vip/emblem-2.png`,
    badgeGradient: 'linear-gradient(90deg, #F8BD68 0%, #E08F36 100%)',
    progressTrack: 'rgba(204, 128, 32, 0.25)',
    progressFill: 'linear-gradient(90deg, #FFF0A8 0%, #FFC107 100%)',
  },
  {
    level: 3,
    expRequired: 400000,
    maintenanceExp: 200000,
    deductExp: 5000,
    levelUpBonus: 690,
    levelUpCoin: 220,
    monthlyBonus: 290,
    monthlyCoin: 90,
    depositRewardPct: 0.6,
    safeRatePct: 0.2,
    rebateRatePct: 0.15,
    cardImageSrc: `${BASE}assets/vip/card-clean-3.jpg`,
    emblemSrc: `${BASE}assets/vip/emblem-3.png`,
    badgeGradient: 'linear-gradient(90deg, #FF998C 0%, #E45E52 100%)',
    progressTrack: 'rgba(218, 86, 74, 0.25)',
    progressFill: 'linear-gradient(90deg, #FFE4B5 0%, #FFA726 100%)',
  },
  {
    level: 4,
    expRequired: 4000000,
    maintenanceExp: 1000000,
    deductExp: 15000,
    levelUpBonus: 1890,
    levelUpCoin: 580,
    monthlyBonus: 890,
    monthlyCoin: 260,
    depositRewardPct: 0.8,
    safeRatePct: 0.25,
    rebateRatePct: 0.2,
    cardImageSrc: `${BASE}assets/vip/card-clean-4.jpg`,
    emblemSrc: `${BASE}assets/vip/emblem-4.png`,
    badgeGradient: 'linear-gradient(90deg, #6FC3FF 0%, #378CE0 100%)',
    progressTrack: 'rgba(55, 140, 224, 0.25)',
    progressFill: 'linear-gradient(90deg, #E3F5FF 0%, #80D8FF 100%)',
  },
  {
    level: 5,
    expRequired: 20000000,
    maintenanceExp: 4000000,
    deductExp: 35000,
    levelUpBonus: 6900,
    levelUpCoin: 1900,
    monthlyBonus: 1890,
    monthlyCoin: 550,
    depositRewardPct: 1,
    safeRatePct: 0.3,
    rebateRatePct: 0.25,
    cardImageSrc: `${BASE}assets/vip/card-clean-5.jpg`,
    emblemSrc: `${BASE}assets/vip/emblem-5.png`,
    badgeGradient: 'linear-gradient(90deg, #E47BB8 0%, #B7468C 100%)',
    progressTrack: 'rgba(183, 70, 140, 0.25)',
    progressFill: 'linear-gradient(90deg, #FFE0F0 0%, #FF80AB 100%)',
  },
  {
    level: 6,
    expRequired: 80000000,
    maintenanceExp: 10000000,
    deductExp: 70000,
    levelUpBonus: 16900,
    levelUpCoin: 4800,
    monthlyBonus: 6900,
    monthlyCoin: 1800,
    depositRewardPct: 1.2,
    safeRatePct: 0.35,
    rebateRatePct: 0.3,
    cardImageSrc: `${BASE}assets/vip/card-clean-6.jpg`,
    emblemSrc: `${BASE}assets/vip/emblem-6.png`,
    badgeGradient: 'linear-gradient(90deg, #5FD2B2 0%, #249D7E 100%)',
    progressTrack: 'rgba(36, 157, 126, 0.25)',
    progressFill: 'linear-gradient(90deg, #D7FFF0 0%, #64FFDA 100%)',
  },
  {
    level: 7,
    expRequired: 300000000,
    maintenanceExp: 30000000,
    deductExp: 120000,
    levelUpBonus: 69000,
    levelUpCoin: 18000,
    monthlyBonus: 16900,
    monthlyCoin: 4600,
    depositRewardPct: 1.5,
    safeRatePct: 0.4,
    rebateRatePct: 0.35,
    cardImageSrc: `${BASE}assets/vip/card-clean-7.jpg`,
    emblemSrc: `${BASE}assets/vip/emblem-7.png`,
    badgeGradient: 'linear-gradient(90deg, #74C69D 0%, #2D6A4F 100%)',
    progressTrack: 'rgba(45, 106, 79, 0.25)',
    progressFill: 'linear-gradient(90deg, #E8F5E9 0%, #81C784 100%)',
  },
  {
    level: 8,
    expRequired: 1000000000,
    maintenanceExp: 80000000,
    deductExp: 250000,
    levelUpBonus: 169000,
    levelUpCoin: 45000,
    monthlyBonus: 69000,
    monthlyCoin: 18000,
    depositRewardPct: 1.8,
    safeRatePct: 0.45,
    rebateRatePct: 0.4,
    cardImageSrc: `${BASE}assets/vip/card-clean-8.jpg`,
    emblemSrc: `${BASE}assets/vip/emblem-8.png`,
    badgeGradient: 'linear-gradient(90deg, #7A95FF 0%, #4459D8 100%)',
    progressTrack: 'rgba(68, 89, 216, 0.25)',
    progressFill: 'linear-gradient(90deg, #DCE4FF 0%, #8C9EFF 100%)',
  },
  {
    level: 9,
    expRequired: 5000000000,
    maintenanceExp: 250000000,
    deductExp: 500000,
    levelUpBonus: 690000,
    levelUpCoin: 180000,
    monthlyBonus: 169000,
    monthlyCoin: 45000,
    depositRewardPct: 2,
    safeRatePct: 0.5,
    rebateRatePct: 0.45,
    cardImageSrc: `${BASE}assets/vip/card-clean-9.jpg`,
    emblemSrc: `${BASE}assets/vip/emblem-9.png`,
    badgeGradient: 'linear-gradient(90deg, #B987FF 0%, #7C3AED 100%)',
    progressTrack: 'rgba(124, 58, 237, 0.25)',
    progressFill: 'linear-gradient(90deg, #EFE5FF 0%, #B388FF 100%)',
  },
  {
    level: 10,
    expRequired: 9999999999,
    maintenanceExp: 500000000,
    deductExp: 1000000,
    levelUpBonus: 1690000,
    levelUpCoin: 420000,
    monthlyBonus: 690000,
    monthlyCoin: 160000,
    depositRewardPct: 2.5,
    safeRatePct: 0.6,
    rebateRatePct: 0.5,
    cardImageSrc: `${BASE}assets/vip/card-clean-10.jpg`,
    emblemSrc: `${BASE}assets/vip/emblem-10.png`,
    badgeGradient: 'linear-gradient(90deg, #FFD27D 0%, #D97706 100%)',
    progressTrack: 'rgba(217, 119, 6, 0.25)',
    progressFill: 'linear-gradient(90deg, #FFF3CD 0%, #FFC107 100%)',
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
