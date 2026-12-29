import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
} from 'lucide-react';
import { SupportButton } from './components/SupportButton';
import { WinGoView, type Lang } from './components/WinGoView';
import { DepositView, type DepositRecord, type PayMethodId } from './components/DepositView';
import { DepositCashierView } from './components/DepositCashierView';
import {
  WithdrawView,
  maskAccountNumber,
  type SavedWithdrawMethod,
  type WithdrawRecord,
  type WithdrawSubView,
} from './components/WithdrawView';
import { SubmitReceiptView } from './components/SubmitReceiptView';
import { LanguageView } from './components/LanguageView';
import { GiftsView, type GiftRecord } from './components/GiftsView';
import {
  FirstDepositBonusModal,
  getFirstDepositTierForAmount,
  type FirstDepositTier,
} from './components/FirstDepositBonusModal';
import { SettingsView } from './components/SettingsView';
import { GameStatsView } from './components/GameStatsView';
import { WalletView } from './components/WalletView';
import { PromotionView, type ReferralStats } from './components/PromotionView';
import {
  NotificationView,
  type NotificationItem,
} from './components/NotificationView';
import { AnnouncementModal } from './components/AnnouncementModal';
import { HgniceBottomNav, type NavTabId } from './components/HgniceBottomNav';
import {
  ExactEarningsChart,
  ExactWinningInfo,
  RECENT_WINS_KEY,
  type UserWinItem,
} from './components/ExactLiveHomeSections';
import { VipBadge, VipView } from './components/VipView';
import {
  computeVipLevelFromExp,
  getCurrentMonthKey,
  getVipTier,
  type VipHistoryItem,
  type VipTierConfig,
} from './lib/vipConfig';
import { RegisterView, type RegisterPayload } from './components/RegisterView';
import { ActivityView } from './components/ActivityView';
import { SelfServiceView } from './components/SelfServiceView';
import { ForgotPasswordView } from './components/ForgotPasswordView';
import { FloatingHomeDock } from './components/FloatingHomeDock';
import { DownloadPageView, type DownloadButtonKind } from './components/DownloadPageView';
import {
  TransactionHistoryView,
  type TransactionFilter,
  type TransactionItem,
} from './components/TransactionHistoryView';
import {
  ActivityAwardView,
  ATTENDANCE_TIERS,
  AttendanceView,
  FirstGiftView,
  RebateView,
  SuperJackpotView,
  type AttendanceRecord,
  type AwardClaimRecord,
  type MissionDef,
  type RebateRecord,
} from './components/ActivityBonusViews';
import { SignalAppOverlay } from './components/SignalAppOverlay';

const DESKTOP_APP_ICON = `${import.meta.env.BASE_URL}assets/home-float/desktop-app-icon.png`;

type Screen =
  | 'login'
  | 'register'
  | 'home'
  | 'account'
  | 'wingo'
  | 'deposit'
  | 'cashier'
  | 'withdraw'
  | 'receipt'
  | 'language'
  | 'gifts'
  | 'gamestats'
  | 'settings'
  | 'wallet'
  | 'promotion'
  | 'notification'
  | 'vip'
  | 'activity'
  | 'activity-award'
  | 'rebate'
  | 'super-jackpot'
  | 'first-gift'
  | 'attendance'
  | 'transactions'
  | 'support'
  | 'forgot'
  | 'download';
type HomeSection =
  | 'lottery'
  | 'popular'
  | 'slots'
  | 'sports'
  | 'casino'
  | 'rummy'
  | 'fishing'
  | 'original';

interface StoredUser {
  countryCode: string;
  phone: string;
  password: string;
  inviteCode?: string;
  uid?: string;
  nickname?: string;
  vipLevel?: number;
  vipExp?: number;
  vipClaimedLevelUps?: number[];
  vipClaimedMonthly?: Record<string, number[]>;
  vipHistory?: VipHistoryItem[];
  turnoverRequired?: number;
  firstDepositBonusClaimed?: boolean;
  firstDepositAmount?: number;
  avatar?: string;
  email?: string;
  deviceId?: string;
}

interface ActiveProfile {
  uid: string;
  nickname: string;
  vipLevel: number;
  vipExp: number;
  vipClaimedLevelUps: number[];
  vipClaimedMonthly: Record<string, number[]>;
  vipHistory: VipHistoryItem[];
  turnoverRequired: number;
  firstDepositBonusClaimed: boolean;
  firstDepositAmount: number;
  avatar: string;
  email: string;
}

const USERS_KEY = 'hgnice_users_v2';
const SESSION_KEY = 'hgnice_session_v3';
const REMEMBER_KEY = 'hgnice_remember_v1';
const BALANCE_KEY = 'hgnice_balance_v2';
const DEPOSITS_KEY = 'hgnice_deposits_v4';
const WITHDRAW_METHODS_KEY = 'hgnice_withdraw_methods_v1';
const WITHDRAWALS_KEY = 'hgnice_withdrawals_v2';
const FIRST_DEP_DISMISS_KEY = 'hgnice_first_dep_dismiss_v1';
const LANG_KEY = 'hgnice_lang_v1';
const GIFTS_KEY = 'hgnice_gifts_v1';
const GIFT_CODES_KEY = 'hgnice_gift_codes_v1';
const LAST_LOGIN_KEY = 'hgnice_last_login_v1';
const DEVICE_ID_KEY = 'hgnice_device_id_v1';
const DOWNLOADED_APP_KEY = 'hgnice_app_downloaded_final_v12';
const TRANSACTIONS_KEY = 'hgnice_transactions_v2';
const USED_TRX_IDS_KEY = 'hgnice_used_trx_ids_v1';
const BONUS_STATE_KEY = 'hgnice_bonus_state_v1';
const ATTENDANCE_KEY = 'hgnice_attendance_v1';

interface AttendanceState {
  consecutiveDays: number;
  lastClaimDate: string;
  accumulatedBonus: number;
  history: AttendanceRecord[];
}

function getYesterdayDateKey(): string {
  const d = new Date(Date.now() - 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function loadAttendanceState(): AttendanceState {
  const fallback: AttendanceState = {
    consecutiveDays: 0,
    lastClaimDate: '',
    accumulatedBonus: 0,
    history: [],
  };
  try {
    const raw = localStorage.getItem(ATTENDANCE_KEY);
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<AttendanceState>;
    const today = getTodayDateKey();
    const yesterday = getYesterdayDateKey();
    const last = typeof p.lastClaimDate === 'string' ? p.lastClaimDate : '';
    const keepStreak = last === today || last === yesterday;
    return {
      consecutiveDays: keepStreak ? Number(p.consecutiveDays) || 0 : 0,
      lastClaimDate: last,
      accumulatedBonus: Number(p.accumulatedBonus) || 0,
      history: Array.isArray(p.history) ? p.history : [],
    };
  } catch {
    return fallback;
  }
}

interface BonusProgressState {
  dailyDate: string;
  dailyWagered: number;
  weekKey: string;
  weeklyWagered: number;
  claimedMissionIds: string[];
  claimRecords: AwardClaimRecord[];
  unclaimedRebate: number;
  unclaimedWagerBase: number;
  todayRebateDate: string;
  todayRebate: number;
  totalRebate: number;
  rebateHistory: RebateRecord[];
}

function getTodayDateKey(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

function getCurrentWeekKey(): string {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  const diffDays = Math.floor((now.getTime() - start.getTime()) / 86400000);
  const weekNum = Math.ceil((diffDays + start.getDay() + 1) / 7);
  return `${now.getFullYear()}-W${String(weekNum).padStart(2, '0')}`;
}

function createEmptyBonusState(): BonusProgressState {
  return {
    dailyDate: getTodayDateKey(),
    dailyWagered: 0,
    weekKey: getCurrentWeekKey(),
    weeklyWagered: 0,
    claimedMissionIds: [],
    claimRecords: [],
    unclaimedRebate: 0,
    unclaimedWagerBase: 0,
    todayRebateDate: getTodayDateKey(),
    todayRebate: 0,
    totalRebate: 0,
    rebateHistory: [],
  };
}

function loadTransactions(): TransactionItem[] {
  try {
    const raw = localStorage.getItem(TRANSACTIONS_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadBonusState(): BonusProgressState {
  const fallback = createEmptyBonusState();
  try {
    const raw = localStorage.getItem(BONUS_STATE_KEY);
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<BonusProgressState>;
    const today = getTodayDateKey();
    const week = getCurrentWeekKey();
    const sameDay = p.dailyDate === today;
    const sameWeek = p.weekKey === week;
    const claimedMissionIds = Array.isArray(p.claimedMissionIds)
      ? p.claimedMissionIds.filter((id) => {
          if (id.startsWith('daily-') && !sameDay) return false;
          if (id.startsWith('weekly-') && !sameWeek) return false;
          return true;
        })
      : [];
    return {
      dailyDate: today,
      dailyWagered: sameDay ? Number(p.dailyWagered) || 0 : 0,
      weekKey: week,
      weeklyWagered: sameWeek ? Number(p.weeklyWagered) || 0 : 0,
      claimedMissionIds,
      claimRecords: Array.isArray(p.claimRecords) ? p.claimRecords : [],
      unclaimedRebate: Number(p.unclaimedRebate) || 0,
      unclaimedWagerBase: Number(p.unclaimedWagerBase) || 0,
      todayRebateDate: today,
      todayRebate: p.todayRebateDate === today ? Number(p.todayRebate) || 0 : 0,
      totalRebate: Number(p.totalRebate) || 0,
      rebateHistory: Array.isArray(p.rebateHistory) ? p.rebateHistory : [],
    };
  } catch {
    return fallback;
  }
}

const DEFAULT_BALANCE = 0;
const COUNTRY_CODES = ['+880', '+91', '+92', '+977', '+62', '+63', '+66'];

function getOrCreateDeviceId(): string {
  try {
    const existing = localStorage.getItem(DEVICE_ID_KEY);
    if (existing) return existing;
    const id = `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    localStorage.setItem(DEVICE_ID_KEY, id);
    return id;
  } catch {
    return 'dev-local';
  }
}

const BASE = import.meta.env.BASE_URL;
const LOGIN_IMG = `${BASE}assets/login-screen.jpg`;
const HOME_HEADER_IMG = `${BASE}assets/hgnice-home-header.jpg`;
const HOME_LOTTERY_IMG = `${BASE}assets/hgnice-home-lottery-scroll.jpg`;
const HOME_POPULAR_IMG = `${BASE}assets/hgnice-home-popular-scroll.jpg`;
const HOME_SLOTS_GRID_IMG = `${BASE}assets/home-slots-grid.jpg`;
const HOME_SPORTS_GRID_IMG = `${BASE}assets/home-sports-grid.jpg`;
const HOME_CASINO_GRID_IMG = `${BASE}assets/home-casino-grid.jpg`;
const HOME_RUMMY_GRID_IMG = `${BASE}assets/home-rummy-grid.jpg`;
const HOME_FISHING_GRID_IMG = `${BASE}assets/home-fishing-grid.jpg`;
const HOME_ORIGINAL_GRID_IMG = `${BASE}assets/home-original-grid.jpg`;
const HOME_BANNERS = [
  {
    src: `${BASE}assets/banner-platform.jpg`,
    alt: 'HGNICE Largest Online Entertainment Platform',
  },
  {
    src: `${BASE}assets/banner-welcome-bn.jpg`,
    alt: 'HGNICE প্লেয়াটাইফর্মে স্বাগতম',
  },
  {
    src: `${BASE}assets/banner-aviator.jpg`,
    alt: 'HGNICE Aviator Multiplier Rewards',
  },
  {
    src: `${BASE}assets/banner-youtube.jpg`,
    alt: 'HGNICE YouTube Content',
  },
  {
    src: `${BASE}assets/banner-checkin.jpg`,
    alt: 'HGNICE Daily Check-In Rewards',
  },
];
const ACCOUNT_SCROLL_IMG = `${BASE}assets/hgnice-account-scroll-clean.jpg`;
const ACCOUNT_REFRESH_IMG = `${BASE}assets/hgnice-account-refresh.png`;
const DEFAULT_AVATAR = `${BASE}assets/avatars/av-01.jpg`;
const NOTIFICATIONS_KEY = 'hgnice_notifications_v1';
const CLAIMED_TIERS_KEY = 'hgnice_claimed_bonus_tiers_v1';
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

function generateRandomMemberName(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789';
  let suffix = '';
  for (let i = 0; i < 4; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `MEMBERNNG${suffix}`;
}

function generateUniqueUid(existingUsers: StoredUser[]): string {
  const used = new Set(existingUsers.map((u) => u.uid).filter(Boolean));
  for (let attempt = 0; attempt < 50; attempt++) {
    const candidate = String(Math.floor(1000000 + Math.random() * 8999999));
    if (!used.has(candidate)) return candidate;
  }
  return String(Math.floor(1000000 + (Date.now() % 8999999)));
}

function isFirstDepositPopupDismissedToday(uid: string): boolean {
  try {
    const raw = localStorage.getItem(FIRST_DEP_DISMISS_KEY);
    if (!raw) return false;
    const map = JSON.parse(raw) as Record<string, number | string>;
    const val = map?.[uid];
    if (typeof val === 'number') {
      return Date.now() < val;
    }
    return false;
  } catch {
    return false;
  }
}

function dismissFirstDepositPopupToday(uid: string) {
  try {
    const raw = localStorage.getItem(FIRST_DEP_DISMISS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number | string>) : {};
    map[uid] = Date.now() + TWENTY_FOUR_HOURS_MS;
    localStorage.setItem(FIRST_DEP_DISMISS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function loadClaimedBonusTiers(uid: string): number[] {
  try {
    const raw = localStorage.getItem(CLAIMED_TIERS_KEY);
    if (!raw) return [];
    const map = JSON.parse(raw) as Record<string, number[]>;
    return Array.isArray(map?.[uid]) ? map[uid] : [];
  } catch {
    return [];
  }
}

function saveClaimedBonusTiers(uid: string, tiers: number[]) {
  try {
    const raw = localStorage.getItem(CLAIMED_TIERS_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number[]>) : {};
    map[uid] = tiers;
    localStorage.setItem(CLAIMED_TIERS_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

function loadNotifications(fallbackTime: string): NotificationItem[] {
  try {
    const raw = localStorage.getItem(NOTIFICATIONS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [
    {
      id: 'welcome-member',
      title: 'New Member',
      time: fallbackTime,
      body: "Thank you for becoming a beloved member of this platform. We provide many industry leading games. This is the world's leading gaming platform. Try the lottery game developed by us. While enjoying the best gaming experience, you can also join unlimited agents and stay at home to earn money.",
    },
  ];
}

function saveActiveProfileToUsers(profile: ActiveProfile) {
  try {
    const sessionRaw = localStorage.getItem(SESSION_KEY);
    if (!sessionRaw) return;
    const session = JSON.parse(sessionRaw) as {
      countryCode?: string;
      phone?: string;
    };
    const users = loadUsers();
    const idx = users.findIndex(
      (u) => u.phone === session?.phone && u.countryCode === session?.countryCode
    );
    if (idx < 0) return;
    users[idx] = {
      ...users[idx],
      uid: profile.uid,
      nickname: profile.nickname,
      vipLevel: profile.vipLevel,
      vipExp: profile.vipExp,
      vipClaimedLevelUps: profile.vipClaimedLevelUps,
      vipClaimedMonthly: profile.vipClaimedMonthly,
      vipHistory: profile.vipHistory,
      turnoverRequired: profile.turnoverRequired,
      firstDepositBonusClaimed: profile.firstDepositBonusClaimed,
      firstDepositAmount: profile.firstDepositAmount,
      avatar: profile.avatar,
      email: profile.email,
    };
    saveUsers(users);
  } catch {
    // ignore storage errors
  }
}

function ensureProfileForSession(): ActiveProfile {
  try {
    const sessionRaw = localStorage.getItem(SESSION_KEY);
    const users = loadUsers();
    if (sessionRaw) {
      const session = JSON.parse(sessionRaw) as {
        countryCode?: string;
        phone?: string;
      };
      const idx = users.findIndex(
        (u) => u.phone === session?.phone && u.countryCode === session?.countryCode
      );
      if (idx >= 0) {
        const u = users[idx];
        const uid = u.uid || generateUniqueUid(users);
        const nickname = u.nickname || generateRandomMemberName();
        const vipExp = typeof u.vipExp === 'number' && u.vipExp >= 0 ? Math.floor(u.vipExp) : 0;
        const vipLevel = Math.max(
          typeof u.vipLevel === 'number' ? u.vipLevel : 0,
          computeVipLevelFromExp(vipExp)
        );
        const vipClaimedLevelUps = Array.isArray(u.vipClaimedLevelUps)
          ? u.vipClaimedLevelUps
          : [];
        const vipClaimedMonthly =
          u.vipClaimedMonthly && typeof u.vipClaimedMonthly === 'object'
            ? u.vipClaimedMonthly
            : {};
        const vipHistory = Array.isArray(u.vipHistory) ? u.vipHistory : [];
        const turnoverRequired =
          typeof u.turnoverRequired === 'number' ? u.turnoverRequired : 0;
        const firstDepositBonusClaimed = !!u.firstDepositBonusClaimed;
        const firstDepositAmount =
          typeof u.firstDepositAmount === 'number' ? u.firstDepositAmount : 0;
        const avatar = u.avatar || DEFAULT_AVATAR;
        const email = u.email || '';
        if (
          !u.uid ||
          !u.nickname ||
          typeof u.vipLevel !== 'number' ||
          typeof u.vipExp !== 'number' ||
          typeof u.turnoverRequired !== 'number' ||
          !u.avatar
        ) {
          users[idx] = {
            ...u,
            uid,
            nickname,
            vipLevel,
            vipExp,
            vipClaimedLevelUps,
            vipClaimedMonthly,
            vipHistory,
            turnoverRequired,
            firstDepositBonusClaimed,
            firstDepositAmount,
            avatar,
            email,
          };
          saveUsers(users);
        }
        return {
          uid,
          nickname,
          vipLevel,
          vipExp,
          vipClaimedLevelUps,
          vipClaimedMonthly,
          vipHistory,
          turnoverRequired,
          firstDepositBonusClaimed,
          firstDepositAmount,
          avatar,
          email,
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {
    uid: '1744150',
    nickname: 'MEMBERNNGCK1CD',
    vipLevel: 0,
    vipExp: 0,
    vipClaimedLevelUps: [],
    vipClaimedMonthly: {},
    vipHistory: [],
    turnoverRequired: 0,
    firstDepositBonusClaimed: false,
    firstDepositAmount: 0,
    avatar: DEFAULT_AVATAR,
    email: '',
  };
}

function loadWithdrawMethods(): SavedWithdrawMethod[] {
  try {
    const raw = localStorage.getItem(WITHDRAW_METHODS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadWithdrawals(): WithdrawRecord[] {
  try {
    const raw = localStorage.getItem(WITHDRAWALS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function makeWithdrawOrderNumber(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  const stamp = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${p(
    d.getHours()
  )}${p(d.getMinutes())}${p(d.getSeconds())}`;
  const rand = String(Math.floor(100000 + Math.random() * 899999));
  return `WD${stamp}${rand}a`;
}

function loadUsers(): StoredUser[] {
  try {
    const raw = localStorage.getItem(USERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveUsers(users: StoredUser[]) {
  try {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
  } catch {
    // ignore storage quota errors
  }
}

function hasValidRegisteredSession(): boolean {
  try {
    const sessionRaw = localStorage.getItem(SESSION_KEY);
    if (!sessionRaw) return false;
    const session = JSON.parse(sessionRaw) as {
      countryCode?: string;
      phone?: string;
    };
    if (!session?.phone || !session?.countryCode) {
      localStorage.removeItem(SESSION_KEY);
      return false;
    }
    const users = loadUsers();
    const exists = users.some(
      (u) => u.countryCode === session.countryCode && u.phone === session.phone
    );
    if (!exists) {
      localStorage.removeItem(SESSION_KEY);
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function loadBalance(): number {
  try {
    const raw = localStorage.getItem(BALANCE_KEY);
    if (!raw) return DEFAULT_BALANCE;
    const n = Number(raw);
    return Number.isFinite(n) && n >= 0 ? n : DEFAULT_BALANCE;
  } catch {
    return DEFAULT_BALANCE;
  }
}

function loadDeposits(): DepositRecord[] {
  try {
    const raw = localStorage.getItem(DEPOSITS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function makeOrderNumber(): string {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(
    2,
    '0'
  )}${String(d.getDate()).padStart(2, '0')}${String(d.getHours()).padStart(
    2,
    '0'
  )}${String(d.getMinutes()).padStart(2, '0')}${String(d.getSeconds()).padStart(
    2,
    '0'
  )}`;
  const rand = String(Math.floor(10000000 + Math.random() * 89999999));
  return `RC${stamp}${rand}b`;
}

function loadLang(): Lang {
  try {
    return localStorage.getItem(LANG_KEY) === 'bn' ? 'bn' : 'en';
  } catch {
    return 'en';
  }
}

function loadGiftHistory(): GiftRecord[] {
  try {
    const raw = localStorage.getItem(GIFTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function loadClaimedCodes(): string[] {
  try {
    const raw = localStorage.getItem(GIFT_CODES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function formatNowTimestamp(): string {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(
    d.getHours()
  )}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function loadLastLogin(): string {
  try {
    const raw = localStorage.getItem(LAST_LOGIN_KEY);
    if (raw) return raw;
  } catch {
    // ignore storage error
  }
  return formatNowTimestamp();
}

function normalizePhone(raw: string): string {
  return raw.replace(/\D/g, '').slice(0, 15);
}

export function App() {
  const frameRef = useRef<HTMLDivElement>(null);
  const [dockEl, setDockEl] = useState<HTMLDivElement | null>(null);
  const homeScrollRef = useRef<HTMLDivElement>(null);
  const accountScrollRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [screen, setScreen] = useState<Screen>(() =>
    hasValidRegisteredSession() ? 'home' : 'register'
  );
  const [returnScreen, setReturnScreen] = useState<Screen>('account');
  const [homeSection, setHomeSection] = useState<HomeSection>('lottery');
  const [receiptTarget, setReceiptTarget] = useState<DepositRecord | null>(null);
  const [cashierTarget, setCashierTarget] = useState<DepositRecord | null>(null);
  const [withdrawInitialView, setWithdrawInitialView] =
    useState<WithdrawSubView>('main');
  const [wingoInitialTab, setWingoInitialTab] = useState<'game' | 'my'>('game');
  const [activeWinGoMode, setActiveWinGoMode] = useState<'30s' | '1m' | '3m' | '5m'>('30s');

  // Shared persisted user preferences, wallet, gifts, and live win feed
  const [lang, setLang] = useState<Lang>(loadLang);
  const [balance, setBalance] = useState<number>(loadBalance);
  const [deposits, setDeposits] = useState<DepositRecord[]>(loadDeposits);
  const [withdrawMethods, setWithdrawMethods] =
    useState<SavedWithdrawMethod[]>(loadWithdrawMethods);
  const [withdrawals, setWithdrawals] =
    useState<WithdrawRecord[]>(loadWithdrawals);
  const [activeProfile, setActiveProfile] = useState<ActiveProfile>(
    ensureProfileForSession
  );
  const [giftHistory, setGiftHistory] = useState<GiftRecord[]>(loadGiftHistory);
  const [claimedCodes, setClaimedCodes] = useState<string[]>(loadClaimedCodes);
  const [lastLogin, setLastLogin] = useState<string>(loadLastLogin);
  const [latestUserWin, setLatestUserWin] = useState<UserWinItem | null>(null);

  // Login form state — remember defaults to false; only saved when user explicitly checks it
  const [countryCode, setCountryCode] = useState('+880');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [supportReturnScreen, setSupportReturnScreen] = useState<Screen>('home');
  const [hasDownloadedApp, setHasDownloadedApp] = useState<boolean>(() => {
    try {
      const ls = localStorage.getItem(DOWNLOADED_APP_KEY) === '1';
      const ck = document.cookie.includes(`${DOWNLOADED_APP_KEY}=1`);
      return ls || ck;
    } catch {
      return false;
    }
  });
  const [isDownloadingApp, setIsDownloadingApp] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState(0);
  const [downloadingKind, setDownloadingKind] = useState<DownloadButtonKind | null>(null);
  const [transactions, setTransactions] = useState<TransactionItem[]>(loadTransactions);
  const [txFilter, setTxFilter] = useState<TransactionFilter>('all');
  const [txReturnScreen, setTxReturnScreen] = useState<Screen>('account');
  const [bonusState, setBonusState] = useState<BonusProgressState>(loadBonusState);
  const [attendanceState, setAttendanceState] = useState<AttendanceState>(loadAttendanceState);
  const [logoutConfirmOpen, setLogoutConfirmOpen] = useState(false);

  const handleClaimAttendance = () => {
    const today = getTodayDateKey();
    if (attendanceState.lastClaimDate === today) return;
    const yesterday = getYesterdayDateKey();
    const prevStreak =
      attendanceState.lastClaimDate === yesterday ? attendanceState.consecutiveDays : 0;
    const nextDay = prevStreak >= 7 ? 1 : prevStreak + 1;
    const tier = ATTENDANCE_TIERS.find((t) => t.day === nextDay) || ATTENDANCE_TIERS[0];
    const nextHistory: AttendanceRecord[] = [
      {
        id: `att-${Date.now()}`,
        day: nextDay,
        amount: tier.reward,
        dateKey: today,
        time: formatNowTimestamp(),
      },
      ...attendanceState.history,
    ].slice(0, 60);
    const nextState: AttendanceState = {
      consecutiveDays: nextDay,
      lastClaimDate: today,
      accumulatedBonus: Number((attendanceState.accumulatedBonus + tier.reward).toFixed(2)),
      history: nextHistory,
    };
    setAttendanceState(nextState);
    try {
      localStorage.setItem(ATTENDANCE_KEY, JSON.stringify(nextState));
    } catch {
      // ignore storage error
    }
    updateBalance(Number((balance + tier.reward).toFixed(2)));
    appendTransaction({
      category: 'bonus',
      titleEn: `Attendance bonus (Day ${nextDay})`,
      titleBn: `অ্যাটেন্ডেন্স বোনাস (দিন ${nextDay})`,
      detailEn: `Daily check-in Day ${nextDay}`,
      detailBn: `ডেইলি চেক-ইন দিন ${nextDay}`,
      amount: tier.reward,
    });
    showToast(
      isBn
        ? `অভিনন্দন! দিন ${nextDay}-এর অ্যাটেন্ডেন্স বোনাস ৳${tier.reward.toFixed(2)} যুক্ত হয়েছে!`
        : `Claimed Day ${nextDay} attendance bonus: ৳${tier.reward.toFixed(2)}!`
    );
  };

  const appendTransaction = (entry: Omit<TransactionItem, 'id' | 'time'>) => {
    const record: TransactionItem = {
      ...entry,
      id: `tx-${Date.now()}-${Math.floor(Math.random() * 9999)}`,
      time: formatNowTimestamp(),
    };
    setTransactions((prev) => {
      const next = [record, ...prev].slice(0, 120);
      try {
        localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(next));
      } catch {
        // ignore storage error
      }
      return next;
    });
  };

  const saveBonusState = (updater: (prev: BonusProgressState) => BonusProgressState) => {
    setBonusState((prev) => {
      const next = updater(prev);
      try {
        localStorage.setItem(BONUS_STATE_KEY, JSON.stringify(next));
      } catch {
        // ignore storage error
      }
      return next;
    });
  };

  // Register invite code (URL prefill or default code) & live user registry trigger
  const [regInvite, setRegInvite] = useState(() => {
    try {
      const p = new URLSearchParams(window.location.search).get('invite') || '';
      const clean = p.replace(/\D/g, '').slice(0, 16);
      return clean || '56485663496';
    } catch {
      return '56485663496';
    }
  });
  const [usersVersion, setUsersVersion] = useState(0);

  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [signalBoxAlert, setSignalBoxAlert] = useState<{
    id: number;
    text: string;
  } | null>(null);
  const triggerSignalBoxAlert = (text: string) => {
    setSignalBoxAlert({ id: Date.now(), text });
  };
  const [registerRefreshKey, setRegisterRefreshKey] = useState(0);
  // Do NOT show the register banner on initial page load — only after an unregistered login attempt
  const [registerNotice, setRegisterNotice] = useState<string | null>(null);
  const [accountRefreshing, setAccountRefreshing] = useState(false);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [announcementOpen, setAnnouncementOpen] = useState<boolean>(() =>
    hasValidRegisteredSession()
  );

  // Hard runtime guard:
  // 1) Never allow Login page when zero registered accounts exist.
  // 2) Never allow any app page without a valid registered session.
  // 3) Never allow Win Go game page without a verified deposit for this account.
  useEffect(() => {
    const isAuthScreen =
      screen === 'register' || screen === 'login' || screen === 'forgot';
    if (screen === 'login' && loadUsers().length === 0) {
      const msg = 'আগে রেজিস্ট্রেশন করুন, তারপর ব্যবহার করুন।';
      setRegisterNotice(msg);
      setRegisterRefreshKey((k) => k + 1);
      triggerSignalBoxAlert('Register a New Account');
      showToast(msg);
      setScreen('register');
      return;
    }
    if (!isAuthScreen && !hasValidRegisteredSession()) {
      setAnnouncementOpen(false);
      setScreen('register');
      return;
    }
    if (screen === 'wingo') {
      const hasVerifiedDep = deposits.some(
        (d) =>
          d.status === 'complete' &&
          d.amount > 0 &&
          d.userUid === activeProfile.uid
      );
      if (!hasVerifiedDep) {
        const msg = 'আগে ডিপোজিট করুন, তারপর সিগন্যাল নিবেন।';
        triggerSignalBoxAlert('Deposit Required');
        showToast(msg);
        openDepositFrom('home');
      }
    }
  }, [screen, deposits, activeProfile.uid]);

  const openWinGoGuarded = (tab: 'game' | 'my', from: Screen) => {
    if (!hasValidRegisteredSession()) {
      const msg = 'আগে রেজিস্ট্রেশন করুন, তারপর একাউন্ট করুন।';
      setAnnouncementOpen(false);
      setRegisterNotice(msg);
      setRegisterRefreshKey((k) => k + 1);
      triggerSignalBoxAlert('Register a New Account');
      showToast(msg);
      setScreen('register');
      return;
    }
    const hasVerifiedDep = deposits.some(
      (d) =>
        d.status === 'complete' &&
        d.amount > 0 &&
        d.userUid === activeProfile.uid
    );
    if (!hasVerifiedDep) {
      const msg = 'আগে ডিপোজিট করুন, তারপর সিগন্যাল নিবেন।';
      triggerSignalBoxAlert('Deposit Required');
      showToast(msg);
      openDepositFrom(from);
      return;
    }
    setWingoInitialTab(tab);
    setScreen('wingo');
  };
  const [firstDepModalOpen, setFirstDepModalOpen] = useState<boolean>(false);
  const [claimedBonusTiers, setClaimedBonusTiers] = useState<number[]>(() =>
    loadClaimedBonusTiers(ensureProfileForSession().uid)
  );
  const [notifications, setNotifications] = useState<NotificationItem[]>(() =>
    loadNotifications(loadLastLogin())
  );
  const isBn = lang === 'bn';

  useEffect(() => {
    if (screen !== 'home') return;
    const id = window.setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % HOME_BANNERS.length);
    }, 3500);
    return () => window.clearInterval(id);
  }, [screen]);

  // Staggered idle preloading across all screens so images never break or flicker on slow networks
  useEffect(() => {
    const priorityBatch = [
      HOME_HEADER_IMG,
      HOME_LOTTERY_IMG,
      HOME_POPULAR_IMG,
      HOME_SLOTS_GRID_IMG,
      HOME_SPORTS_GRID_IMG,
      HOME_CASINO_GRID_IMG,
      HOME_RUMMY_GRID_IMG,
      HOME_FISHING_GRID_IMG,
      HOME_ORIGINAL_GRID_IMG,
      ...HOME_BANNERS.map((b) => b.src),
      `${BASE}assets/download/download-banner.jpg`,
      `${BASE}assets/hgnice-support-icon.png`,
      `${BASE}assets/home-float/desktop-app-icon.png`,
      `${BASE}assets/home-float/gift-promo-btn.png`,
    ];
    const secondaryBatches: string[][] = [
      [
        `${BASE}assets/hgnice-account-scroll-clean.jpg`,
        `${BASE}assets/real-balance-card-bg.jpg`,
        `${BASE}assets/real-balance-card-deposit-bg.jpg`,
        `${BASE}assets/pay-nagad-clean.png`,
        `${BASE}assets/pay-bkash-clean.png`,
        `${BASE}assets/pay-usdt-clean.png`,
      ],
      [
        `${BASE}assets/real-ewallet-tile.jpg`,
        `${BASE}assets/real-usdt-tile.jpg`,
        `${BASE}assets/wallet-act-deposit.jpg`,
        `${BASE}assets/wallet-act-withdraw.jpg`,
        `${BASE}assets/wallet-act-dephist.jpg`,
        `${BASE}assets/wallet-act-withhist.jpg`,
        `${BASE}assets/withdraw-empty.jpg`,
      ],
      [
        `${BASE}assets/activity/act-award.jpg`,
        `${BASE}assets/activity/act-rebate.jpg`,
        `${BASE}assets/activity/act-jackpot.jpg`,
        `${BASE}assets/activity/act-firstgift.jpg`,
        `${BASE}assets/activity/card-gifts.jpg`,
        `${BASE}assets/activity/card-attendance.jpg`,
      ],
      [
        `${BASE}assets/bonus/activity-award-banner.jpg`,
        `${BASE}assets/bonus/super-jackpot-banner.jpg`,
        `${BASE}assets/bonus/super-jackpot-empty.jpg`,
        `${BASE}assets/bonus/first-gift-banner.jpg`,
        `${BASE}assets/bonus/attendance-coin.jpg`,
        `${BASE}assets/bonus/attendance-gift.jpg`,
      ],
      [
        `${BASE}assets/activity/banner-aviator-act.jpg`,
        `${BASE}assets/activity/banner-checkin-act.jpg`,
        `${BASE}assets/activity/banner-lucky10.jpg`,
        `${BASE}assets/activity/banner-mysterious.jpg`,
        `${BASE}assets/activity/banner-streak.jpg`,
        `${BASE}assets/activity/banner-youtube-act.jpg`,
      ],
      [
        `${BASE}assets/wingo-ball-0.png`,
        `${BASE}assets/wingo-ball-1.png`,
        `${BASE}assets/wingo-ball-2.png`,
        `${BASE}assets/wingo-ball-3.png`,
        `${BASE}assets/wingo-ball-4.png`,
        `${BASE}assets/wingo-ball-5.png`,
      ],
      [
        `${BASE}assets/wingo-ball-6.png`,
        `${BASE}assets/wingo-ball-7.png`,
        `${BASE}assets/wingo-ball-8.png`,
        `${BASE}assets/wingo-ball-9.png`,
        `${BASE}assets/popup-win-clean.png`,
        `${BASE}assets/popup-loss-clean.png`,
      ],
      [
        `${BASE}assets/wingo-clock-active-hd.png`,
        `${BASE}assets/wingo-clock-inactive-hd.png`,
        `${BASE}assets/wingo-detail-flame-hd.png`,
        `${BASE}assets/wingo-wallet-hd.png`,
        `${BASE}assets/wingo-refresh-hd.png`,
        `${BASE}assets/wingo-speaker-hd.png`,
        `${BASE}assets/support/cs-banner.jpg`,
        `${BASE}assets/support/cs-home.png`,
        `${BASE}assets/popup-recharge-bonus.jpg`,
        `${BASE}assets/popup-usdt-bonus.jpg`,
      ],
    ];

    let cancelled = false;
    const timers: number[] = [];

    const preloadBatch = (list: string[]) => {
      if (cancelled) return;
      list.forEach((src) => {
        const img = new Image();
        img.decoding = 'async';
        img.src = src;
      });
    };

    const scheduleIdle = (fn: () => void, delayMs: number) => {
      const id = window.setTimeout(() => {
        if (cancelled) return;
        const win = window as unknown as {
          requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
        };
        if (typeof win.requestIdleCallback === 'function') {
          win.requestIdleCallback(() => {
            if (!cancelled) fn();
          }, { timeout: 1200 });
        } else {
          fn();
        }
      }, delayMs);
      timers.push(id);
    };

    scheduleIdle(() => preloadBatch(priorityBatch), 300);
    // Keep only the first secondary batch (account/deposit essentials) to avoid choking mobile CPU/RAM
    if (secondaryBatches[0]) {
      scheduleIdle(() => preloadBatch(secondaryBatches[0]), 1800);
    }

    return () => {
      cancelled = true;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);



  useEffect(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed?.remember === true && parsed?.phone && parsed?.password) {
          if (parsed.countryCode) setCountryCode(parsed.countryCode);
          setPhone(parsed.phone);
          setPassword(parsed.password);
          setRemember(true);
        } else {
          localStorage.removeItem(REMEMBER_KEY);
        }
      }
    } catch {
      // ignore invalid saved state
    }

    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (message: string) => {
    setToast({ id: Date.now(), text: message });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2400);
  };

  const updateBalance = (next: number) => {
    const safe = Number(Math.max(0, next).toFixed(2));
    setBalance(safe);
    try {
      localStorage.setItem(BALANCE_KEY, String(safe));
    } catch {
      // ignore storage error
    }
  };

  const handleCreateDeposit = (
    method: PayMethodId,
    channel: string,
    amount: number
  ) => {
    const now = new Date();
    const record: DepositRecord = {
      id: `${Date.now()}`,
      orderNumber: makeOrderNumber(),
      method,
      channel,
      amount,
      status: 'pending',
      createdAt: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
        2,
        '0'
      )}-${String(now.getDate()).padStart(2, '0')} ${String(
        now.getHours()
      ).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(
        now.getSeconds()
      ).padStart(2, '0')}`,
      userUid: activeProfile.uid,
    };
    const nextList = [record, ...deposits].slice(0, 30);
    setDeposits(nextList);
    try {
      localStorage.setItem(DEPOSITS_KEY, JSON.stringify(nextList));
    } catch {
      // ignore storage error
    }
    setCashierTarget(record);
    setScreen('cashier');
  };

  const completeVerifiedDeposit = (orderId: string, trxId: string) => {
    const target =
      deposits.find((item) => item.id === orderId) ?? cashierTarget ?? receiptTarget;
    if (!target) {
      setScreen('account');
      return;
    }
    const cleanTrx = trxId.trim().toUpperCase();
    const alreadyCompleted = target.status === 'complete';
    if (!alreadyCompleted && cleanTrx) {
      let storedUsed: string[] = [];
      try {
        const rawUsed = localStorage.getItem(USED_TRX_IDS_KEY);
        if (rawUsed) storedUsed = JSON.parse(rawUsed) as string[];
      } catch {
        storedUsed = [];
      }
      const inHistory = deposits.some(
        (d) =>
          d.status === 'complete' &&
          d.id !== orderId &&
          (d.trxId || '').trim().toUpperCase() === cleanTrx
      );
      const inRegistry = storedUsed.some((t) => (t || '').trim().toUpperCase() === cleanTrx);
      if (inHistory || inRegistry) {
        showToast(
          isBn
            ? 'ট্রানজেকশন ইতিমধ্যে ব্যবহৃত হয়েছে।'
            : 'This transaction ID has already been used.'
        );
        return;
      }
      try {
        localStorage.setItem(
          USED_TRX_IDS_KEY,
          JSON.stringify(Array.from(new Set([...storedUsed, cleanTrx])))
        );
      } catch {
        // ignore storage error
      }
    }
    const nextList = deposits.some((item) => item.id === orderId)
      ? deposits.map((item) =>
          item.id === orderId
            ? { ...item, status: 'complete' as const, trxId: cleanTrx, userUid: item.userUid || activeProfile.uid }
            : item
        )
      : [{ ...target, status: 'complete' as const, trxId: cleanTrx, userUid: target.userUid || activeProfile.uid }, ...deposits].slice(
          0,
          30
        );
    setDeposits(nextList);
    try {
      localStorage.setItem(DEPOSITS_KEY, JSON.stringify(nextList));
    } catch {
      // ignore storage error
    }
    let awardedBonus = 0;
    let turnoverAdded = 0;
    if (!alreadyCompleted) {
      // Turnover waiver rule: if previous deposit was lost (balance < ৳1),
      // old turnover is waived and never stacks onto the new deposit.
      const carryTurnover = balance < 1 ? 0 : activeProfile.turnoverRequired;
      const tier = !activeProfile.firstDepositBonusClaimed
        ? getFirstDepositTierForAmount(target.amount)
        : null;
      if (tier) {
        awardedBonus = tier.bonus;
        turnoverAdded = Number((target.amount * tier.turnoverMult).toFixed(2));
        const nextProfile: ActiveProfile = {
          ...activeProfile,
          turnoverRequired: Number((carryTurnover + turnoverAdded).toFixed(2)),
          firstDepositBonusClaimed: true,
          firstDepositAmount: target.amount,
        };
        setActiveProfile(nextProfile);
        saveActiveProfileToUsers(nextProfile);
      } else {
        turnoverAdded = target.amount;
        const vipDepositPct =
          activeProfile.vipLevel >= 2
            ? getVipTier(activeProfile.vipLevel).depositRewardPct
            : 0;
        const vipDepBonus =
          vipDepositPct > 0
            ? Number(((target.amount * vipDepositPct) / 100).toFixed(2))
            : 0;
        awardedBonus = vipDepBonus;
        const nextHistory =
          vipDepBonus > 0
            ? [
                {
                  id: `vip-dep-${Date.now()}`,
                  type: 'deposit' as const,
                  title: isBn
                    ? `VIP${activeProfile.vipLevel} ডিপোজিট বোনাস (${vipDepositPct}%)`
                    : `VIP${activeProfile.vipLevel} Deposit Reward (${vipDepositPct}%)`,
                  subtitle: isBn
                    ? `৳${target.amount.toFixed(2)} ডিপোজিট`
                    : `On ৳${target.amount.toFixed(2)} deposit`,
                  amountText: `+৳${vipDepBonus.toFixed(2)}`,
                  time: formatNowTimestamp(),
                },
                ...activeProfile.vipHistory,
              ].slice(0, 80)
            : activeProfile.vipHistory;
        const nextProfile: ActiveProfile = {
          ...activeProfile,
          turnoverRequired: Number((carryTurnover + turnoverAdded).toFixed(2)),
          vipHistory: nextHistory,
        };
        setActiveProfile(nextProfile);
        saveActiveProfileToUsers(nextProfile);
      }
      const nextBalance = Number(
        (balance + target.amount + awardedBonus).toFixed(2)
      );
      updateBalance(nextBalance);
      appendTransaction({
        category: 'deposit',
        titleEn: `${target.channel} Deposit`,
        titleBn: `${target.channel} ডিপোজিট`,
        detailEn: awardedBonus > 0 ? `Deposit + bonus ৳${awardedBonus.toFixed(2)}` : `${target.channel} deposit`,
        detailBn: awardedBonus > 0 ? `ডিপোজিট + বোনাস ৳${awardedBonus.toFixed(2)}` : `${target.channel} ডিপোজিট`,
        amount: target.amount + awardedBonus,
      });
      setUsersVersion((v) => v + 1);
    }
    setCashierTarget(null);
    setReceiptTarget(null);
    setScreen('account');
    const unlockedCredits = target.amount >= 500 ? Math.floor(target.amount / 500) : 1;
    const signalNote =
      target.amount >= 500
        ? isBn
          ? ` • ${unlockedCredits}টি Number Signal আনলক!`
          : ` • ${unlockedCredits} Number Signal(s) unlocked!`
        : isBn
        ? ' • ১টি BIG/SMALL Signal আনলক!'
        : ' • 1 BIG/SMALL Signal unlocked!';
    showToast(
      (awardedBonus > 0
        ? isBn
          ? `ডিপোজিট সফল! ৳${target.amount.toFixed(2)} + ৳${awardedBonus.toFixed(
              2
            )} বোনাস যুক্ত হয়েছে`
          : `Deposit complete! ৳${target.amount.toFixed(2)} + ৳${awardedBonus.toFixed(
              2
            )} bonus credited`
        : isBn
        ? `${target.channel} ডিপোজিট সফল হয়েছে! ৳${target.amount.toFixed(2)} যুক্ত হয়েছে`
        : `${target.channel} deposit complete! ৳${target.amount.toFixed(2)} credited`) +
        (!alreadyCompleted ? signalNote : '')
    );
  };

  const handleConfirmCashierTrx = (orderId: string, trxId: string) => {
    completeVerifiedDeposit(orderId, trxId);
  };

  const handleConfirmReceipt = (orderId: string, trxId: string) => {
    completeVerifiedDeposit(orderId, trxId);
  };

  const handleFailedTrx = (orderId: string, trxId: string, reason: string) => {
    const target =
      deposits.find((item) => item.id === orderId) ?? cashierTarget ?? receiptTarget;
    const nextList = deposits.some((item) => item.id === orderId)
      ? deposits.map((item) =>
          item.id === orderId
            ? { ...item, status: 'failed' as const, trxId }
            : item
        )
      : target
      ? [{ ...target, status: 'failed' as const, trxId }, ...deposits].slice(0, 30)
      : deposits;
    setDeposits(nextList);
    try {
      localStorage.setItem(DEPOSITS_KEY, JSON.stringify(nextList));
    } catch {
      // ignore storage error
    }
    setCashierTarget(null);
    setReceiptTarget(null);
    setScreen('account');
    showToast(reason);
  };

  const handleSelectLang = (next: Lang) => {
    setLang(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {
      // ignore storage error
    }
    showToast(next === 'bn' ? 'ভাষা পরিবর্তন করা হয়েছে: বাংলা' : 'Language set to English');
  };

  const handleSupportClick = () => {
    if (screen !== 'support') {
      setSupportReturnScreen(screen === 'forgot' ? 'login' : screen);
      setScreen('support');
    }
  };

  const handleOpenForgotPassword = () => {
    if (screen !== 'forgot') {
      setSupportReturnScreen(screen);
      setScreen('forgot');
    }
  };

  const handleDownloadAppOnce = async (kind: DownloadButtonKind = 'complete') => {
    const isStandaloneHtml =
      typeof window !== 'undefined' &&
      Boolean((window as unknown as Record<string, unknown>).__HGNICE_IS_STANDALONE__);
    if (hasDownloadedApp || isStandaloneHtml || isDownloadingApp) return;

    setIsDownloadingApp(true);
    setDownloadingKind(kind);
    setDownloadProgress(5);
    showToast(
      isBn ? 'অফলাইন HTML প্রস্তুত হচ্ছে...' : 'Preparing offline HGNICE.html...'
    );

    try {
      const res = await fetch(`${BASE}downloads/hgnice-standalone.txt`, {
        cache: 'no-store',
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      let htmlText = '';
      const totalBytes = Number(res.headers.get('content-length') || 0);

      if (res.body && typeof res.body.getReader === 'function') {
        const reader = res.body.getReader();
        const chunks: Uint8Array[] = [];
        let received = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            if (totalBytes > 0) {
              setDownloadProgress(Math.min(96, Math.max(8, Math.round((received / totalBytes) * 100))));
            } else {
              // Smooth fallback progress when content-length isn't sent (e.g. gzip proxy)
              setDownloadProgress((p) => Math.min(92, p + 6));
            }
          }
        }

        const merged = new Uint8Array(received);
        let offset = 0;
        for (const chunk of chunks) {
          merged.set(chunk, offset);
          offset += chunk.byteLength;
        }
        htmlText = new TextDecoder('utf-8').decode(merged);
      } else {
        htmlText = await res.text();
      }

      if (!htmlText || !htmlText.includes('__HGNICE_IS_STANDALONE__')) {
        throw new Error('Invalid standalone bundle');
      }

      setDownloadProgress(100);
      const blob = new Blob([htmlText], { type: 'text/html;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'HGNICE.html';
      link.style.display = 'none';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      // Keep object URL alive longer so mobile browsers/download managers finish saving cleanly
      window.setTimeout(() => URL.revokeObjectURL(url), 15000);

      // Lock permanently after the single final download has triggered
      setHasDownloadedApp(true);
      try {
        localStorage.setItem(DOWNLOADED_APP_KEY, '1');
        document.cookie = `${DOWNLOADED_APP_KEY}=1; max-age=315360000; path=/; SameSite=Lax`;
      } catch {
        // ignore storage error
      }
      showToast(
        isBn
          ? 'HGNICE.html সফলভাবে ডাউনলোড শুরু হয়েছে!'
          : 'HGNICE.html download started!'
      );
    } catch {
      // Do NOT lock the user out on a failed/slow network attempt
      showToast(
        isBn
          ? 'ডাউনলোড ব্যর্থ হয়েছে, নেটওয়ার্ক চেক করে আবার চেষ্টা করুন।'
          : 'Download failed. Please check your connection and try again.'
      );
    } finally {
      setIsDownloadingApp(false);
      setDownloadingKind(null);
      setDownloadProgress(0);
    }
  };

  const handleAddToDesktop = () => {
    setScreen('download');
  };

  const handleRedeemGift = (code: string, amount: number) => {
    const nextBalance = Number((balance + amount).toFixed(2));
    updateBalance(nextBalance);
    const record: GiftRecord = {
      id: `g-${Date.now()}`,
      code,
      amount,
      createdAt: formatNowTimestamp(),
    };
    const nextHistory = [record, ...giftHistory].slice(0, 30);
    const nextClaimed = Array.from(new Set([code, ...claimedCodes]));
    setGiftHistory(nextHistory);
    setClaimedCodes(nextClaimed);
    appendTransaction({
      category: 'gift',
      titleEn: 'Gift redemption',
      titleBn: 'গিফট রিডেম্পশন',
      detailEn: `Code: ${code}`,
      detailBn: `কোড: ${code}`,
      amount,
    });
    try {
      localStorage.setItem(GIFTS_KEY, JSON.stringify(nextHistory));
      localStorage.setItem(GIFT_CODES_KEY, JSON.stringify(nextClaimed));
    } catch {
      // ignore storage error
    }
    showToast(
      isBn
        ? `অভিনন্দন! ৳${amount.toFixed(2)} গিফট বোনাস যুক্ত হয়েছে`
        : `Successfully received ৳${amount.toFixed(2)}`
    );
  };

  const handleWinRecorded = (amount: number) => {
    const winItem: UserWinItem = {
      uid: `uwin-${Date.now()}`,
      name: 'PA***A_X',
      avatar: `${BASE}assets/exact-avatars/av-girl.jpg`,
      amount,
    };
    setLatestUserWin(winItem);
    appendTransaction({
      category: 'game_in',
      titleEn: 'Game moved out',
      titleBn: 'গেম থেকে প্রাপ্ত',
      detailEn: 'Win Go prize',
      detailBn: 'উইন গো পুরস্কার',
      amount,
    });
    try {
      const raw = localStorage.getItem(RECENT_WINS_KEY);
      const prev = raw ? (JSON.parse(raw) as UserWinItem[]) : [];
      const next = [winItem, ...(Array.isArray(prev) ? prev : [])].slice(0, 10);
      localStorage.setItem(RECENT_WINS_KEY, JSON.stringify(next));
    } catch {
      // ignore storage error
    }
  };

  const referralStats: ReferralStats = useMemo(() => {
    const uidDigits = activeProfile.uid.replace(/\D/g, '').padStart(7, '2');
    const myCode = `5648${uidDigits.slice(-7)}`;
    const allUsers = loadUsers();

    const maskPhone = (p: string) =>
      p.length > 5 ? `${p.slice(0, 3)}****${p.slice(-2)}` : p;

    const codeForUser = (u: StoredUser) => {
      const d = (u.uid || '').replace(/\D/g, '').padStart(7, '2');
      return `5648${d.slice(-7)}`;
    };

    const directUsers = allUsers.filter(
      (u) => (u.inviteCode || '').trim() === myCode && u.uid !== activeProfile.uid
    );
    const directCodes = new Set(directUsers.map(codeForUser));
    const level2Users = allUsers.filter(
      (u) =>
        (u.inviteCode || '').trim() &&
        directCodes.has((u.inviteCode || '').trim()) &&
        u.uid !== activeProfile.uid
    );
    const teamAll = [...directUsers, ...level2Users];

    const sumDep = (list: StoredUser[]) =>
      list.reduce((s, u) => s + (Number(u.firstDepositAmount) || 0), 0);
    const countDep = (list: StoredUser[]) =>
      list.filter((u) => (Number(u.firstDepositAmount) || 0) > 0).length;

    const directDepAmt = sumDep(directUsers);
    const directDepCnt = countDep(directUsers);
    const teamDepAmt = sumDep(teamAll);
    const teamDepCnt = countDep(teamAll);

    const directComm = directDepAmt * 0.05;
    const teamComm = sumDep(level2Users) * 0.02;
    const totalComm = Math.round((directComm + teamComm) * 100) / 100;

    return {
      inviteCode: myCode,
      yesterdayCommission: 0,
      thisWeekCommission: totalComm,
      totalCommission: totalComm,
      directRegister: directUsers.length,
      directDepositCount: directDepCnt,
      directDepositAmount: directDepAmt,
      directFirstDepositCount: directDepCnt,
      teamRegister: teamAll.length,
      teamDepositCount: teamDepCnt,
      teamDepositAmount: teamDepAmt,
      teamFirstDepositCount: teamDepCnt,
      teamTotalSubordinates: teamAll.length,
      subordinates: [
        ...directUsers.map((u) => {
          const amt = Number(u.firstDepositAmount) || 0;
          return {
            uid: u.uid || '—',
            nickname: u.nickname || 'MEMBER',
            phoneMasked: maskPhone(u.phone || ''),
            level: 1,
            depositAmount: amt,
            commission: Math.round(amt * 0.05 * 100) / 100,
          };
        }),
        ...level2Users.map((u) => {
          const amt = Number(u.firstDepositAmount) || 0;
          return {
            uid: u.uid || '—',
            nickname: u.nickname || 'MEMBER',
            phoneMasked: maskPhone(u.phone || ''),
            level: 2,
            depositAmount: amt,
            commission: Math.round(amt * 0.02 * 100) / 100,
          };
        }),
      ],
    };
  }, [activeProfile.uid, deposits.length, balance, usersVersion]);

  const usedTrxIds = useMemo(() => {
    let stored: string[] = [];
    try {
      const raw = localStorage.getItem(USED_TRX_IDS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) stored = parsed.filter((x): x is string => typeof x === 'string');
      }
    } catch {
      stored = [];
    }
    const fromDeposits = deposits
      .filter((d) => d.status === 'complete' && d.trxId)
      .map((d) => (d.trxId as string).trim().toUpperCase());
    return Array.from(new Set([...fromDeposits, ...stored.map((t) => t.trim().toUpperCase())]));
  }, [deposits]);

  const { activityTodayBonus, activityTotalBonus } = useMemo(() => {
    const now = new Date();
    const todayPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')}`;
    const parseAmountText = (txt: string): number => {
      const m = txt.match(/[\d.]+/);
      return m ? parseFloat(m[0]) || 0 : 0;
    };

    let todaySum = 0;
    let totalSum = 0;

    for (const g of giftHistory) {
      const amt = Number(g.amount) || 0;
      totalSum += amt;
      if ((g.createdAt || '').startsWith(todayPrefix)) todaySum += amt;
    }

    for (const item of activeProfile.vipHistory) {
      if (item.type === 'levelup' || item.type === 'monthly' || item.type === 'deposit') {
        const amt = parseAmountText(item.amountText || '');
        totalSum += amt;
        if ((item.time || '').startsWith(todayPrefix)) todaySum += amt;
      }
    }

    for (const rec of bonusState.claimRecords) {
      const amt = Number(rec.reward) || 0;
      totalSum += amt;
      if ((rec.time || '').startsWith(todayPrefix)) todaySum += amt;
    }

    for (const rec of attendanceState.history) {
      const amt = Number(rec.amount) || 0;
      totalSum += amt;
      if (rec.dateKey === todayPrefix) todaySum += amt;
    }

    totalSum += Number(bonusState.totalRebate) || 0;
    todaySum +=
      bonusState.todayRebateDate === todayPrefix
        ? Number(bonusState.todayRebate) || 0
        : 0;

    return {
      activityTodayBonus: Number(todaySum.toFixed(2)),
      activityTotalBonus: Number(totalSum.toFixed(2)),
    };
  }, [giftHistory, activeProfile.vipHistory, bonusState.claimRecords, attendanceState.history, bonusState.totalRebate, bonusState.todayRebate, bonusState.todayRebateDate]);

  const maybeShowBonusPopup = (uid: string) => {
    if (!isFirstDepositPopupDismissedToday(uid)) {
      setFirstDepModalOpen(true);
    }
  };

  const handleClaimBonusTier = (tier: FirstDepositTier) => {
    if (claimedBonusTiers.includes(tier.deposit)) return;
    if (activeProfile.firstDepositAmount < tier.deposit) return;
    if (withdrawMethods.length === 0) {
      setFirstDepModalOpen(false);
      openWithdrawFrom(screen, 'addMethod');
      showToast(
        isBn
          ? 'ডিপোজিট বোনাস নেওয়ার জন্য প্রথমে ওয়ালেট নাম্বার অ্যাড করুন'
          : 'Please add a withdrawal wallet number first to claim bonus'
      );
      return;
    }
    const nextTiers = [...claimedBonusTiers, tier.deposit];
    setClaimedBonusTiers(nextTiers);
    saveClaimedBonusTiers(activeProfile.uid, nextTiers);
    updateBalance(balance + tier.bonus);
    const updatedProfile: ActiveProfile = {
      ...activeProfile,
      firstDepositBonusClaimed: true,
      turnoverRequired:
        Math.round((activeProfile.turnoverRequired + tier.bonus * tier.turnoverMult) * 100) /
        100,
    };
    setActiveProfile(updatedProfile);
    saveActiveProfileToUsers(updatedProfile);
    appendTransaction({
      category: 'bonus',
      titleEn: 'First deposit bonus',
      titleBn: 'প্রথম ডিপোজিট বোনাস',
      detailEn: `Tier ৳${tier.deposit}`,
      detailBn: `টিয়ার ৳${tier.deposit}`,
      amount: tier.bonus,
    });
    showToast(
      isBn
        ? `অভিনন্দন! ৳${tier.bonus.toFixed(2)} বোনাস যোগ হয়েছে`
        : `Claimed +৳${tier.bonus.toFixed(2)} first deposit bonus!`
    );
  };

  const handleDeleteNotification = (id: string) => {
    const next = notifications.filter((n) => n.id !== id);
    setNotifications(next);
    try {
      localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleBottomNav = (
    tab: NavTabId,
    current: 'home' | 'account' | 'wallet' | 'promotion' | 'activity'
  ) => {
    if (tab === 'home') {
      if (current === 'home') {
        homeScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setScreen('home');
        maybeShowBonusPopup(activeProfile.uid);
      }
      return;
    }
    if (tab === 'account') {
      if (current === 'account') {
        accountScrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        setScreen('account');
        if (accountScrollRef.current) accountScrollRef.current.scrollTop = 0;
        maybeShowBonusPopup(activeProfile.uid);
      }
      return;
    }
    if (tab === 'wallet') {
      if (current !== 'wallet') {
        setReturnScreen(current);
        setScreen('wallet');
        maybeShowBonusPopup(activeProfile.uid);
      }
      return;
    }
    if (tab === 'activity') {
      if (current !== 'activity') {
        setReturnScreen(current);
        setScreen('activity');
        maybeShowBonusPopup(activeProfile.uid);
      }
      return;
    }
    if (tab === 'promotion') {
      if (current !== 'promotion') {
        setReturnScreen(current);
        setScreen('promotion');
        maybeShowBonusPopup(activeProfile.uid);
      }
    }
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = normalizePhone(phone);
    const normalizedForMatch =
      countryCode === '+880' ? cleaned.replace(/^0+/, '') : cleaned;
    if (normalizedForMatch.length < 6) {
      showToast(
        isBn ? 'সঠিক ফোন নাম্বার লিখুন' : 'Please enter a valid phone number'
      );
      return;
    }
    if (!password) {
      showToast(isBn ? 'পাসওয়ার্ড লিখুন' : 'Please enter your password');
      return;
    }

    const users = loadUsers();
    const matched = users.find((u) => {
      const uClean =
        u.countryCode === '+880'
          ? normalizePhone(u.phone || '').replace(/^0+/, '')
          : normalizePhone(u.phone || '');
      return u.countryCode === countryCode && uClean === normalizedForMatch;
    });
    if (!matched) {
      const topMsg = 'আগে রেজিস্ট্রেশন করুন, তারপর ব্যবহার করুন।';
      setPhone('');
      setPassword('');
      setRegisterNotice(topMsg);
      setRegisterRefreshKey((k) => k + 1);
      triggerSignalBoxAlert('Register a New Account');
      showToast(topMsg);
      setScreen('register');
      return;
    }
    if (matched.password !== password) {
      showToast(isBn ? 'ভুল পাসওয়ার্ড' : 'Incorrect password');
      return;
    }

    try {
      if (remember) {
        localStorage.setItem(
          REMEMBER_KEY,
          JSON.stringify({ countryCode, phone: cleaned, password, remember: true })
        );
      } else {
        localStorage.removeItem(REMEMBER_KEY);
      }
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ countryCode, phone: cleaned })
      );
      const ts = formatNowTimestamp();
      localStorage.setItem(LAST_LOGIN_KEY, ts);
      setLastLogin(ts);
    } catch {
      // ignore storage error
    }

    const matchedProfile = ensureProfileForSession();
    setActiveProfile(matchedProfile);
    setClaimedBonusTiers(loadClaimedBonusTiers(matchedProfile.uid));
    setAnnouncementOpen(true);
    setFirstDepModalOpen(false);
    setScreen('home');
  };

  const checkPhoneExists = (code: string, rawPhone: string): boolean => {
    const cleaned = normalizePhone(rawPhone).replace(/^0+/, '');
    if (!cleaned) return false;
    return loadUsers().some((u) => {
      const uCleaned = normalizePhone(u.phone || '').replace(/^0+/, '');
      return u.countryCode === code && uCleaned === cleaned;
    });
  };

  const handleRegisterSubmit = (payload: RegisterPayload): boolean => {
    const cleaned = normalizePhone(payload.phone).replace(/^0+/, '');
    const users = loadUsers();
    const exists = users.some((u) => {
      const uCleaned = normalizePhone(u.phone || '').replace(/^0+/, '');
      return u.countryCode === payload.countryCode && uCleaned === cleaned;
    });
    if (exists) {
      return false;
    }

    const newUid = generateUniqueUid(users);
    const newNickname = generateRandomMemberName();
    const newVipLevel = 0;
    const deviceId = getOrCreateDeviceId();

    const newProfile: ActiveProfile = {
      uid: newUid,
      nickname: newNickname,
      vipLevel: newVipLevel,
      vipExp: 0,
      vipClaimedLevelUps: [],
      vipClaimedMonthly: {},
      vipHistory: [],
      turnoverRequired: 0,
      firstDepositBonusClaimed: false,
      firstDepositAmount: 0,
      avatar: DEFAULT_AVATAR,
      email: '',
    };

    saveUsers([
      ...users,
      {
        countryCode: payload.countryCode,
        phone: cleaned,
        password: payload.password,
        inviteCode: payload.inviteCode.trim() || undefined,
        uid: newUid,
        nickname: newNickname,
        vipLevel: newVipLevel,
        vipExp: 0,
        vipClaimedLevelUps: [],
        vipClaimedMonthly: {},
        vipHistory: [],
        turnoverRequired: 0,
        firstDepositBonusClaimed: false,
        firstDepositAmount: 0,
        avatar: DEFAULT_AVATAR,
        email: '',
        deviceId,
      },
    ]);

    const nowTs = formatNowTimestamp();
    try {
      localStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ countryCode: payload.countryCode, phone: cleaned })
      );
      localStorage.setItem(LAST_LOGIN_KEY, nowTs);
    } catch {
      // ignore storage error
    }

    // Fresh user enters directly into Home with zero toast and zero popups
    setUsersVersion((v) => v + 1);
    setActiveProfile(newProfile);
    setClaimedBonusTiers([]);
    updateBalance(0);
    setLastLogin(nowTs);
    setAnnouncementOpen(false);
    setFirstDepModalOpen(false);
    setToast(null);
    // Keep Login fields empty unless the user explicitly checks Remember password on Login
    setPhone('');
    setPassword('');
    setRemember(false);
    setRegInvite('');
    setRegisterNotice(null);
    setScreen('home');
    return true;
  };

  const handleResetPassword = (
    code: string,
    rawPhone: string,
    newPassword: string
  ): boolean => {
    const cleaned = normalizePhone(rawPhone).replace(/^0+/, '');
    const users = loadUsers();
    const idx = users.findIndex((u) => {
      const uCleaned = normalizePhone(u.phone || '').replace(/^0+/, '');
      return u.countryCode === code && uCleaned === cleaned;
    });
    if (idx < 0) return false;
    users[idx] = { ...users[idx], password: newPassword };
    saveUsers(users);
    try {
      const saved = localStorage.getItem(REMEMBER_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        const pClean = normalizePhone(parsed?.phone || '').replace(/^0+/, '');
        if (parsed?.countryCode === code && pClean === cleaned) {
          localStorage.removeItem(REMEMBER_KEY);
        }
      }
    } catch {
      // ignore storage error
    }
    setPassword('');
    setRemember(false);
    setScreen('login');
    showToast(
      isBn
        ? 'পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে! নতুন পাসওয়ার্ড দিয়ে লগইন করুন'
        : 'Password reset successful! Please log in'
    );
    return true;
  };

  const handleLogout = () => {
    try {
      localStorage.removeItem(SESSION_KEY);
      const saved = localStorage.getItem(REMEMBER_KEY);
      if (!saved) {
        setPhone('');
        setPassword('');
        setRemember(false);
      } else {
        const parsed = JSON.parse(saved);
        if (parsed?.remember === true && parsed?.phone && parsed?.password) {
          setCountryCode(parsed.countryCode || '+880');
          setPhone(parsed.phone);
          setPassword(parsed.password);
          setRemember(true);
        } else {
          localStorage.removeItem(REMEMBER_KEY);
          setPhone('');
          setPassword('');
          setRemember(false);
        }
      }
    } catch {
      setPhone('');
      setPassword('');
      setRemember(false);
    }
    setScreen('login');
  };

  const handleCopyUid = async () => {
    const uid = activeProfile.uid;
    try {
      await navigator.clipboard.writeText(uid);
      showToast(isBn ? `UID কপি হয়েছে: ${uid}` : `UID copied: ${uid}`);
    } catch {
      showToast(`UID: ${uid}`);
    }
  };

  const handleSaveNickname = (nextName: string) => {
    const nextProfile: ActiveProfile = {
      ...activeProfile,
      nickname: nextName,
    };
    setActiveProfile(nextProfile);
    saveActiveProfileToUsers(nextProfile);
    showToast(isBn ? 'নাম পরিবর্তন সফল হয়েছে' : 'Nickname updated');
  };

  const handleSaveAvatar = (nextAvatar: string) => {
    const nextProfile: ActiveProfile = {
      ...activeProfile,
      avatar: nextAvatar,
    };
    setActiveProfile(nextProfile);
    saveActiveProfileToUsers(nextProfile);
    showToast(isBn ? 'অ্যাভাটার পরিবর্তন সফল হয়েছে' : 'Avatar updated');
  };

  const handleBindEmail = (nextEmail: string) => {
    const nextProfile: ActiveProfile = {
      ...activeProfile,
      email: nextEmail,
    };
    setActiveProfile(nextProfile);
    saveActiveProfileToUsers(nextProfile);
    showToast(isBn ? 'মেইলবক্স যুক্ত হয়েছে' : 'Mailbox bound successfully');
  };

  const handleChangePassword = (oldPass: string, newPass: string): boolean => {
    try {
      const sessionRaw = localStorage.getItem(SESSION_KEY);
      const users = loadUsers();
      if (sessionRaw) {
        const session = JSON.parse(sessionRaw) as {
          countryCode?: string;
          phone?: string;
        };
        const idx = users.findIndex(
          (u) =>
            u.phone === session?.phone && u.countryCode === session?.countryCode
        );
        if (idx >= 0) {
          if (users[idx].password !== oldPass) {
            showToast(
              isBn
                ? 'বর্তমান পাসওয়ার্ড সঠিক নয়'
                : 'Current login password is incorrect'
            );
            return false;
          }
          users[idx] = { ...users[idx], password: newPass };
          saveUsers(users);
        }
      }
      const remRaw = localStorage.getItem(REMEMBER_KEY);
      if (remRaw) {
        const rem = JSON.parse(remRaw);
        localStorage.setItem(
          REMEMBER_KEY,
          JSON.stringify({ ...rem, password: newPass })
        );
      }
      setPassword(newPass);
      showToast(
        isBn
          ? 'লগইন পাসওয়ার্ড পরিবর্তন হয়েছে'
          : 'Login password updated successfully'
      );
      return true;
    } catch {
      showToast(isBn ? 'পাসওয়ার্ড আপডেট ব্যর্থ হয়েছে' : 'Failed to update password');
      return false;
    }
  };

  const handleBetPlaced = (wagerAmount: number) => {
    if (wagerAmount <= 0) return;
    const earnedExp = Math.max(0, Math.floor(wagerAmount));
    let leveledUpTo: number | null = null;

    // Record real betting transaction + mission progress + real-time rebate accrual
    appendTransaction({
      category: 'game_out',
      titleEn: 'Game moved in',
      titleBn: 'গেমে প্রবেশ',
      detailEn: 'Win Go bet',
      detailBn: 'উইন গো বেট',
      amount: -wagerAmount,
    });
    const rebateRatePct = Math.max(
      0.2,
      getVipTier(activeProfile.vipLevel).rebateRatePct || 0.2
    );
    const accruedRebate = Number(((wagerAmount * rebateRatePct) / 100).toFixed(4));
    saveBonusState((prev) => {
      const today = getTodayDateKey();
      const week = getCurrentWeekKey();
      return {
        ...prev,
        dailyDate: today,
        dailyWagered:
          (prev.dailyDate === today ? prev.dailyWagered : 0) + wagerAmount,
        weekKey: week,
        weeklyWagered:
          (prev.weekKey === week ? prev.weeklyWagered : 0) + wagerAmount,
        unclaimedRebate: Number((prev.unclaimedRebate + accruedRebate).toFixed(4)),
        unclaimedWagerBase: Number((prev.unclaimedWagerBase + wagerAmount).toFixed(2)),
      };
    });

    setActiveProfile((prev) => {
      const nextExp = prev.vipExp + earnedExp;
      const computedLevel = computeVipLevelFromExp(nextExp);
      const nextVipLevel = Math.max(prev.vipLevel, computedLevel);
      if (nextVipLevel > prev.vipLevel) {
        leveledUpTo = nextVipLevel;
      }
      const nextHistory: VipHistoryItem[] =
        earnedExp > 0
          ? [
              {
                id: `exp-${Date.now()}-${Math.floor(Math.random() * 999)}`,
                type: 'exp' as const,
                title: isBn ? 'অভিজ্ঞতা বোনাস' : 'Experience Bonus',
                subtitle: isBn ? 'বেটিং EXP' : 'Betting EXP',
                amountText: `${earnedExp} EXP`,
                time: formatNowTimestamp(),
              },
              ...prev.vipHistory,
            ].slice(0, 80)
          : prev.vipHistory;

      const next: ActiveProfile = {
        ...prev,
        vipExp: nextExp,
        vipLevel: nextVipLevel,
        vipHistory: nextHistory,
        turnoverRequired:
          prev.turnoverRequired <= 0
            ? 0
            : Number(Math.max(0, prev.turnoverRequired - wagerAmount).toFixed(2)),
      };
      saveActiveProfileToUsers(next);
      return next;
    });

    if (leveledUpTo !== null) {
      showToast(
        isBn
          ? `অভিনন্দন! আপনি VIP${leveledUpTo} লেভেলে উন্নীত হয়েছেন!`
          : `Congratulations! Upgraded to VIP${leveledUpTo}!`
      );
    }
  };

  const handleClaimMission = (mission: MissionDef) => {
    const progress =
      mission.period === 'daily'
        ? bonusState.dailyWagered
        : bonusState.weeklyWagered;
    if (progress < mission.target) return;
    if (bonusState.claimedMissionIds.includes(mission.id)) return;

    updateBalance(Number((balance + mission.reward).toFixed(2)));
    const rec: AwardClaimRecord = {
      id: `aw-${Date.now()}`,
      missionId: mission.id,
      titleEn: `${mission.titleEn} (${mission.target})`,
      titleBn: `${mission.titleBn} (${mission.target})`,
      reward: mission.reward,
      time: formatNowTimestamp(),
    };
    saveBonusState((prev) => ({
      ...prev,
      claimedMissionIds: [...prev.claimedMissionIds, mission.id],
      claimRecords: [rec, ...prev.claimRecords].slice(0, 60),
    }));
    appendTransaction({
      category: 'bonus',
      titleEn: 'Activity Award',
      titleBn: 'অ্যাক্টিভিটি অ্যাওয়ার্ড',
      detailEn: rec.titleEn,
      detailBn: rec.titleBn,
      amount: mission.reward,
    });
    showToast(
      isBn
        ? `অভিনন্দন! ৳${mission.reward.toFixed(2)} মিশন বোনাস যুক্ত হয়েছে`
        : `Claimed ৳${mission.reward.toFixed(2)} mission award!`
    );
  };

  const handleClaimRebate = () => {
    const claimable = Number(bonusState.unclaimedRebate.toFixed(2));
    if (claimable < 0.01) return;
    const ratePct = Math.max(
      0.2,
      getVipTier(activeProfile.vipLevel).rebateRatePct || 0.2
    );
    const betBase = bonusState.unclaimedWagerBase;
    const today = getTodayDateKey();

    updateBalance(Number((balance + claimable).toFixed(2)));
    const rec: RebateRecord = {
      id: `rb-${Date.now()}`,
      category: 'Lottery',
      betAmount: betBase,
      ratePct,
      rebateAmount: claimable,
      time: formatNowTimestamp(),
    };
    saveBonusState((prev) => ({
      ...prev,
      unclaimedRebate: 0,
      unclaimedWagerBase: 0,
      todayRebateDate: today,
      todayRebate: Number(
        ((prev.todayRebateDate === today ? prev.todayRebate : 0) + claimable).toFixed(2)
      ),
      totalRebate: Number((prev.totalRebate + claimable).toFixed(2)),
      rebateHistory: [rec, ...prev.rebateHistory].slice(0, 60),
    }));
    appendTransaction({
      category: 'rebate',
      titleEn: 'One-Click rebate',
      titleBn: 'ওয়ান-ক্লিক রিবেট',
      detailEn: 'One-Click rebate',
      detailBn: 'ওয়ান-ক্লিক রিবেট',
      amount: claimable,
    });
    showToast(
      isBn
        ? `৳${claimable.toFixed(2)} রিবেট ব্যালেন্সে যুক্ত হয়েছে!`
        : `Claimed ৳${claimable.toFixed(2)} rebate!`
    );
  };

  // Waive leftover deposit turnover immediately if all bets settled and user balance dropped below ৳1
  const handleBalanceSettled = (finalBalance: number, hasPendingBets: boolean) => {
    if (hasPendingBets || finalBalance >= 1) return;
    setActiveProfile((prev) => {
      if (prev.turnoverRequired <= 0) return prev;
      const next: ActiveProfile = { ...prev, turnoverRequired: 0 };
      saveActiveProfileToUsers(next);
      return next;
    });
  };

  const handleClaimVipLevelUp = (tier: VipTierConfig) => {
    if (activeProfile.vipLevel < tier.level) return;
    if (activeProfile.vipClaimedLevelUps.includes(tier.level)) return;
    const totalReward = tier.levelUpBonus + tier.levelUpCoin;
    updateBalance(Number((balance + totalReward).toFixed(2)));
    const nextProfile: ActiveProfile = {
      ...activeProfile,
      vipClaimedLevelUps: [...activeProfile.vipClaimedLevelUps, tier.level],
      vipHistory: [
        {
          id: `vip-lvl-${tier.level}-${Date.now()}`,
          type: 'levelup' as const,
          title: isBn
            ? `VIP${tier.level} লেভেল আপ পুরস্কার`
            : `VIP${tier.level} Level up reward`,
          subtitle: `${tier.levelUpBonus.toLocaleString('en-US')} + ${tier.levelUpCoin}`,
          amountText: `+৳${totalReward.toFixed(2)}`,
          time: formatNowTimestamp(),
        },
        ...activeProfile.vipHistory,
      ].slice(0, 80),
    };
    setActiveProfile(nextProfile);
    saveActiveProfileToUsers(nextProfile);
    appendTransaction({
      category: 'vip',
      titleEn: `VIP${tier.level} Level up reward`,
      titleBn: `VIP${tier.level} লেভেল আপ পুরস্কার`,
      detailEn: `VIP${tier.level} reward`,
      detailBn: `VIP${tier.level} পুরস্কার`,
      amount: totalReward,
    });
    showToast(
      isBn
        ? `VIP${tier.level} লেভেল আপ বোনাস ৳${totalReward.toFixed(2)} যুক্ত হয়েছে!`
        : `Claimed VIP${tier.level} level-up bonus ৳${totalReward.toFixed(2)}!`
    );
  };

  const handleClaimVipMonthly = (tier: VipTierConfig) => {
    if (activeProfile.vipLevel < tier.level) return;
    const monthKey = getCurrentMonthKey();
    const claimedForMonth = activeProfile.vipClaimedMonthly[monthKey] || [];
    if (claimedForMonth.includes(tier.level)) return;
    const totalReward = tier.monthlyBonus + tier.monthlyCoin;
    updateBalance(Number((balance + totalReward).toFixed(2)));
    const nextProfile: ActiveProfile = {
      ...activeProfile,
      vipClaimedMonthly: {
        ...activeProfile.vipClaimedMonthly,
        [monthKey]: [...claimedForMonth, tier.level],
      },
      vipHistory: [
        {
          id: `vip-mon-${tier.level}-${monthKey}-${Date.now()}`,
          type: 'monthly' as const,
          title: isBn
            ? `VIP${tier.level} মাসিক স্যালারি`
            : `VIP${tier.level} Monthly reward`,
          subtitle: `${tier.monthlyBonus.toLocaleString('en-US')} + ${tier.monthlyCoin}`,
          amountText: `+৳${totalReward.toFixed(2)}`,
          time: formatNowTimestamp(),
        },
        ...activeProfile.vipHistory,
      ].slice(0, 80),
    };
    setActiveProfile(nextProfile);
    saveActiveProfileToUsers(nextProfile);
    appendTransaction({
      category: 'vip',
      titleEn: `VIP${tier.level} Monthly reward`,
      titleBn: `VIP${tier.level} মাসিক স্যালারি`,
      detailEn: `Monthly salary`,
      detailBn: `মাসিক স্যালারি`,
      amount: totalReward,
    });
    showToast(
      isBn
        ? `VIP${tier.level} মাসিক স্যালারি ৳${totalReward.toFixed(2)} যুক্ত হয়েছে!`
        : `Claimed VIP${tier.level} monthly reward ৳${totalReward.toFixed(2)}!`
    );
  };

  const openDepositFrom = (from: Screen) => {
    setReturnScreen(from);
    setScreen('deposit');
  };

  const openWithdrawFrom = (from: Screen, view: WithdrawSubView = 'main') => {
    setReturnScreen(from);
    setWithdrawInitialView(view);
    setScreen('withdraw');
  };

  const handleAddWithdrawMethod = (
    input: Omit<SavedWithdrawMethod, 'id' | 'createdAt'>
  ): SavedWithdrawMethod => {
    const created: SavedWithdrawMethod = {
      ...input,
      id: `wm-${Date.now()}-${Math.floor(Math.random() * 999)}`,
      createdAt: formatNowTimestamp(),
    };
    const nextList = [created, ...withdrawMethods].slice(0, 20);
    setWithdrawMethods(nextList);
    try {
      localStorage.setItem(WITHDRAW_METHODS_KEY, JSON.stringify(nextList));
    } catch {
      // ignore storage error
    }
    showToast(isBn ? 'পেমেন্ট মেথড সংরক্ষিত হয়েছে' : 'Payment method saved');
    return created;
  };

  const balanceRef = useRef<number>(balance);
  const langRef = useRef<Lang>(lang);
  useEffect(() => {
    balanceRef.current = balance;
  }, [balance]);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);

  const pickWithdrawResolution = () => {
    const rTime = Math.random();
    // Varied realistic random delay: ~35% 1–2 min, ~35% 3–15 min, ~30% 1–4 hours
    const delayMs =
      rTime < 0.35
        ? Math.round((60 + Math.random() * 60) * 1000)
        : rTime < 0.7
        ? Math.round((180 + Math.random() * 720) * 1000)
        : Math.round((3600 + Math.random() * 10800) * 1000);

    const outcomes = [
      {
        en: 'Invalid wallet number / account mismatch',
        bn: 'আপনার ওয়ালেট নাম্বার ভুল বা তথ্যের সাথে মিল নেই',
      },
      {
        en: 'Payment channel temporarily under maintenance',
        bn: 'পেমেন্ট চ্যানেল সাময়িক রক্ষণাবেক্ষণে রয়েছে',
      },
      {
        en: 'Account verification failed, please re-bind wallet',
        bn: 'অ্যাকাউন্ট যাচাই ব্যর্থ হয়েছে, পুনরায় ওয়ালেট যুক্ত করুন',
      },
      {
        en: 'Daily receiving limit reached on wallet',
        bn: 'আপনার ওয়ালেটের দৈনিক লেনদেন সীমা শেষ হয়েছে',
      },
      {
        en: 'Risk review rejected, please contact customer service',
        bn: 'নিরাপত্তা যাচাইয়ে বাতিল হয়েছে, সাপোর্টে যোগাযোগ করুন',
      },
    ];
    const isRejected = Math.random() < 0.45;
    const reason = isRejected
      ? outcomes[Math.floor(Math.random() * outcomes.length)]
      : null;

    return {
      scheduledResolveAt: Date.now() + delayMs,
      scheduledOutcome: (isRejected ? 'rejected' : 'completed') as
        | 'completed'
        | 'rejected',
      rejectReasonEn: reason?.en,
      rejectReasonBn: reason?.bn,
    };
  };

  // Auto-resolve pending withdrawals once their randomized delay elapses (refunding rejected orders)
  useEffect(() => {
    const checkPendingWithdrawals = () => {
      const now = Date.now();
      let changed = false;
      let refundTotal = 0;
      const toasts: string[] = [];

      setWithdrawals((prev) => {
        const next = prev.map((rec) => {
          if (rec.status !== 'processing') return rec;
          // Ensure older records created before this feature also get a randomized schedule
          if (!rec.scheduledResolveAt || !rec.scheduledOutcome) {
            changed = true;
            return { ...rec, ...pickWithdrawResolution() };
          }
          if (now < rec.scheduledResolveAt) return rec;
          changed = true;
          const isBnNow = langRef.current === 'bn';
          if (rec.scheduledOutcome === 'rejected') {
            refundTotal = Number((refundTotal + rec.amount).toFixed(2));
            toasts.push(
              isBnNow
                ? `উইথড্র বাতিল: ${rec.rejectReasonBn || 'ওয়ালেট নাম্বার ভুল'} (৳${rec.amount.toFixed(2)} ফেরত দেওয়া হয়েছে)`
                : `Withdrawal rejected: ${rec.rejectReasonEn || 'Invalid wallet number'} (৳${rec.amount.toFixed(2)} refunded)`
            );
            return {
              ...rec,
              status: 'rejected' as const,
              remarks: isBnNow ? rec.rejectReasonBn : rec.rejectReasonEn,
            };
          }
          toasts.push(
            isBnNow
              ? `৳${rec.amount.toFixed(2)} উইথড্র সফলভাবে সম্পন্ন হয়েছে!`
              : `Withdrawal of ৳${rec.amount.toFixed(2)} completed!`
          );
          return {
            ...rec,
            status: 'completed' as const,
            remarks: isBnNow ? 'সফলভাবে পরিশোধিত' : 'Paid successfully',
          };
        });

        if (changed) {
          try {
            localStorage.setItem(WITHDRAWALS_KEY, JSON.stringify(next));
          } catch {
            // ignore storage error
          }
        }
        return changed ? next : prev;
      });

      if (refundTotal > 0) {
        updateBalance(Number((balanceRef.current + refundTotal).toFixed(2)));
        appendTransaction({
          category: 'withdraw',
          titleEn: 'Withdraw refunded',
          titleBn: 'উইথড্র রিফান্ড',
          detailEn: 'Rejected order refund',
          detailBn: 'বাতিল উইথড্র ফেরত',
          amount: refundTotal,
        });
      }
      if (toasts.length > 0) {
        showToast(toasts[0]);
      }
    };

    checkPendingWithdrawals();
    const timer = window.setInterval(checkPendingWithdrawals, 10000);
    return () => window.clearInterval(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleSubmitWithdraw = (method: SavedWithdrawMethod, amount: number) => {
    const nextBalance = Number(Math.max(0, balance - amount).toFixed(2));
    updateBalance(nextBalance);
    const schedule = pickWithdrawResolution();
    const record: WithdrawRecord = {
      id: `wd-${Date.now()}`,
      orderNumber: makeWithdrawOrderNumber(),
      channel: method.channel,
      methodType: method.type,
      accountMasked: maskAccountNumber(method.account),
      amount,
      status: 'processing',
      createdAt: formatNowTimestamp(),
      ...schedule,
    };
    const nextList = [record, ...withdrawals].slice(0, 40);
    setWithdrawals(nextList);
    appendTransaction({
      category: 'withdraw',
      titleEn: 'Withdraw request',
      titleBn: 'উইথড্র রিকোয়েস্ট',
      detailEn: `${method.channel} (${maskAccountNumber(method.account)})`,
      detailBn: `${method.channel} (${maskAccountNumber(method.account)})`,
      amount: -amount,
    });
    try {
      localStorage.setItem(WITHDRAWALS_KEY, JSON.stringify(nextList));
    } catch {
      // ignore storage error
    }
    showToast(
      isBn
        ? `৳${amount.toFixed(2)} উইথড্র রিকোয়েস্ট জমা হয়েছে`
        : `Withdrawal request of ৳${amount.toFixed(2)} submitted`
    );
  };

  const handleAccountRefresh = () => {
    setAccountRefreshing(true);
    showToast(
      isBn
        ? `ব্যালেন্স আপডেট হয়েছে: ৳${balance.toFixed(2)}`
        : `Balance refreshed: ৳${balance.toFixed(2)}`
    );
    window.setTimeout(() => setAccountRefreshing(false), 600);
  };

  return (
    <div className="min-h-[100dvh] w-full bg-[#ECEEF7] flex items-stretch md:items-center justify-center md:py-3 md:px-4">
      {/* Mobile viewport shell (club app on top + DRAGON X dock cleanly underneath) */}
      <div className="relative flex flex-col w-full max-w-[430px] h-[100dvh] md:h-[min(100dvh-24px,920px)] md:rounded-[28px] md:border md:border-[#DDE2EF] bg-[#F7F8FF] overflow-hidden shadow-[0_14px_44px_rgba(24,29,56,0.14)]">
        <div ref={frameRef} className="relative flex-1 min-h-0 w-full overflow-hidden">
        {/* LOGIN PAGE — exact screenshot overlay */}
        {screen === 'login' && (
          <div className="w-full h-full overflow-y-auto bg-[#F7F8FF] flex items-start justify-center">
            <div className="relative w-full aspect-[1071/2159] bg-[#F7F8FF] select-none shrink-0">
              <img
                src={LOGIN_IMG}
                alt="HGNICE Login"
                draggable={false}
                className="block w-full h-full object-fill pointer-events-none select-none"
              />

              {/* Cover left mobile edge bar artifact */}
              <div
                aria-hidden="true"
                className="absolute left-0 top-[56%] w-[3.2%] h-[18%] bg-[#F7F8FF] pointer-events-none"
              />

              {/* Cover bottom Android gesture bar */}
              <div
                aria-hidden="true"
                className="absolute inset-x-0 bottom-0 h-[1.8%] bg-[#F7F8FF] pointer-events-none"
              />

              {/* Cover static baked-in support icon so dragging never leaves a duplicate */}
              <div
                aria-hidden="true"
                className="absolute left-[82.0%] top-[82.5%] w-[16.2%] h-[8.5%] bg-[#F7F8FF] pointer-events-none"
              />

              <form onSubmit={handleLogin} className="contents">
                {/* Country code selector over +880 box */}
                <div className="absolute left-[5.32%] top-[36.45%] w-[25.12%] h-[5.88%]">
                  {countryCode !== '+880' && (
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-white rounded-[10px] flex items-center pl-[16%] text-[15px] text-[#768096] pointer-events-none"
                    >
                      {countryCode}
                    </div>
                  )}
                  <select
                    aria-label="Country code"
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    className="w-full h-full opacity-0 cursor-pointer"
                  >
                    {COUNTRY_CODES.map((code) => (
                      <option key={code} value={code}>
                        {code}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Phone input allowing leading 0 */}
                <input
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  aria-label="Phone number"
                  placeholder={
                    isBn ? 'ফোন নাম্বার লিখুন' : 'Please enter the phone number'
                  }
                  value={phone}
                  onChange={(e) => setPhone(normalizePhone(e.target.value))}
                  className="absolute left-[32.21%] top-[36.45%] w-[62.65%] h-[5.88%] bg-white rounded-[10px] px-[4%] text-[clamp(14px,3.8vw,16px)] text-[#1E2637] placeholder:text-[#A8B0C2] outline-none border-0"
                />

                {/* Password input */}
                <input
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  aria-label="Password"
                  placeholder={isBn ? 'পাসওয়ার্ড লিখুন' : 'Please enter password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="absolute left-[5.32%] top-[51.13%] w-[80.10%] h-[5.88%] bg-white rounded-l-[10px] px-[4%] text-[clamp(14px,3.8vw,16px)] text-[#1E2637] placeholder:text-[#A8B0C2] outline-none border-0"
                />

                {/* Password eye toggle */}
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute left-[85.42%] top-[51.13%] w-[8.51%] h-[5.88%] bg-white rounded-r-[10px] flex items-center justify-center text-[#B5BCCB] cursor-pointer"
                >
                  {showPassword ? (
                    <Eye size={19} strokeWidth={1.7} />
                  ) : (
                    <EyeOff size={19} strokeWidth={1.7} />
                  )}
                </button>

                {/* Remember password hitbox */}
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={remember}
                  aria-label="Remember password"
                  onClick={() => setRemember((prev) => !prev)}
                  className="absolute left-[4.8%] top-[59.10%] w-[38%] h-[3.80%] bg-transparent cursor-pointer"
                >
                  {!remember && (
                    <span
                      aria-hidden="true"
                      className="absolute left-[0.89%] top-[18.30%] w-[13.52%] aspect-square rounded-full bg-[#F7F8FF] border border-[#C6CCD8]"
                    />
                  )}
                </button>

                {/* Forgot password? hitbox */}
                <button
                  type="button"
                  aria-label="Forgot password"
                  onClick={handleOpenForgotPassword}
                  className="absolute left-[66.5%] top-[59.10%] w-[29.5%] h-[3.80%] bg-transparent cursor-pointer active:bg-black/5 rounded-md"
                />

                {/* Log in button hitbox */}
                <button
                  type="submit"
                  aria-label="Log in"
                  className="absolute left-[11.11%] top-[66.28%] w-[78.06%] h-[5.33%] rounded-full bg-transparent cursor-pointer active:bg-black/5"
                />
              </form>

              {/* Register button hitbox */}
              <button
                type="button"
                aria-label="Register"
                onClick={() => setScreen('register')}
                className="absolute left-[11.11%] top-[74.29%] w-[78.06%] h-[5.33%] rounded-full bg-transparent cursor-pointer active:bg-black/5"
              />
            </div>
          </div>
        )}

        {/* REGISTER PAGE */}
        {screen === 'register' && (
          <RegisterView
            key={registerRefreshKey}
            lang={lang}
            initialCountryCode={countryCode}
            initialInviteCode={regInvite}
            noticeMessage={registerNotice}
            onSelectLang={handleSelectLang}
            onCheckPhoneExists={checkPhoneExists}
            onSubmit={handleRegisterSubmit}
            onGoLogin={() => {
              if (loadUsers().length === 0) {
                const msg = 'আগে রেজিস্ট্রেশন করুন, তারপর ব্যবহার করুন।';
                setRegisterNotice(msg);
                setRegisterRefreshKey((k) => k + 1);
                triggerSignalBoxAlert('Register a New Account');
                showToast(msg);
                setScreen('register');
                return;
              }
              setRegisterNotice(null);
              setScreen('login');
            }}
          />
        )}

        {/* HOME PAGE — exact stitched screenshots with fixed header & curved nav */}
        {screen === 'home' && (
          <div className="relative w-full h-full flex flex-col bg-[#F7F7FF]">
            {/* Fixed exact HGNICE top header with Notification + single-use Download */}
            <div className="relative w-full aspect-[1080/143] shrink-0 bg-white z-20 select-none">
              <img
                src={HOME_HEADER_IMG}
                alt="HGNICE"
                draggable={false}
                className="block w-full h-full object-fill pointer-events-none select-none"
              />

              {/* Pink Envelope -> opens Notification */}
              <button
                type="button"
                aria-label="Notifications"
                onClick={() => setScreen('notification')}
                className="absolute left-[80.8%] top-[8%] w-[8.6%] h-[84%] rounded-xl bg-transparent cursor-pointer active:bg-black/5"
              />

              {/* Always-visible Download icon next to Notifications — opens Download page */}
              <button
                type="button"
                aria-label="Download App"
                onClick={() => setScreen('download')}
                className="absolute left-[89.8%] top-[8%] w-[8.6%] h-[84%] rounded-xl bg-transparent cursor-pointer active:bg-black/5"
              />
            </div>

            {/* Scrollable Home content */}
            <div
              ref={homeScrollRef}
              className="flex-1 w-full overflow-y-auto bg-[#F7F7FF]"
            >
              {homeSection === 'lottery' ? (
                <div className="relative w-full aspect-[1080/5594] bg-[#F7F7FF] select-none">
                  <img
                    src={HOME_LOTTERY_IMG}
                    alt="HGNICE Home Lottery"
                    draggable={false}
                    className="block w-full h-full object-fill pointer-events-none select-none"
                  />

                  {/* Auto-rotating official HGNICE banner carousel (exact 1008x460 slot) */}
                  <div
                    className="absolute left-[3.33%] top-[0.32%] w-[93.33%] h-[8.22%] rounded-[12px] overflow-hidden shadow-[0_2px_10px_rgba(220,40,40,0.12)] cursor-pointer"
                    onClick={() =>
                      setBannerIndex((prev) => (prev + 1) % HOME_BANNERS.length)
                    }
                  >
                    <div
                      className="flex w-full h-full transition-transform duration-500 ease-out"
                      style={{
                        transform: `translateX(-${bannerIndex * 100}%)`,
                      }}
                    >
                      {HOME_BANNERS.map((b) => (
                        <img
                          key={b.src}
                          src={b.src}
                          alt={b.alt}
                          draggable={false}
                          className="w-full h-full shrink-0 object-cover select-none"
                        />
                      ))}
                    </div>
                    <div className="absolute bottom-[6px] inset-x-0 flex items-center justify-center gap-1.5 pointer-events-none">
                      {HOME_BANNERS.map((b, idx) => (
                        <span
                          key={b.src}
                          className={`h-[4px] rounded-full transition-all duration-300 ${
                            idx === bannerIndex
                              ? 'w-[12px] bg-white/95'
                              : 'w-[4px] bg-white/45'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* First corner card above Lottery: Popular */}
                  <button
                    type="button"
                    aria-label="Popular"
                    onClick={() => {
                      setHomeSection('popular');
                      showToast(
                        isBn ? 'পপুলার গেমস লোড হয়েছে' : 'Popular games'
                      );
                    }}
                    className="absolute left-[3.24%] top-[10.39%] w-[32.96%] h-[6.65%] rounded-2xl bg-transparent cursor-pointer active:bg-white/15"
                  />

                  {/* Lottery card (already active) */}
                  <button
                    type="button"
                    aria-label="Lottery"
                    onClick={() => setHomeSection('lottery')}
                    className="absolute left-[40.28%] top-[10.39%] w-[26.39%] h-[6.65%] rounded-2xl bg-transparent cursor-pointer active:bg-white/15"
                  />

                  {/* Slots card -> shows all 9 real Slots provider cards */}
                  <button
                    type="button"
                    aria-label="Slots"
                    onClick={() => setHomeSection('slots')}
                    className="absolute left-[69.4%] top-[10.39%] w-[27.3%] h-[6.65%] rounded-2xl bg-transparent cursor-pointer active:bg-white/15"
                  />

                  {/* Sports (ball icon) -> CMD / Saba / ARBET Sports */}
                  <button
                    type="button"
                    aria-label="Sports"
                    onClick={() => setHomeSection('sports')}
                    className="absolute left-[3.2%] top-[17.80%] w-[31.6%] h-[4.65%] rounded-xl bg-transparent cursor-pointer active:bg-white/15"
                  />

                  {/* Casino (girl icon) -> DG / EVO / Sexy Casino */}
                  <button
                    type="button"
                    aria-label="Casino"
                    onClick={() => setHomeSection('casino')}
                    className="absolute left-[34.8%] top-[17.80%] w-[31.2%] h-[4.65%] rounded-xl bg-transparent cursor-pointer active:bg-white/15"
                  />

                  {/* Rummy / PVC (single card right after Casino) -> 365 Rummy */}
                  <button
                    type="button"
                    aria-label="Rummy"
                    onClick={() => setHomeSection('rummy')}
                    className="absolute left-[66.0%] top-[17.80%] w-[30.8%] h-[4.65%] rounded-xl bg-transparent cursor-pointer active:bg-white/15"
                  />

                  {/* Fishing (shark banner) -> Fishing games grid */}
                  <button
                    type="button"
                    aria-label="Fishing"
                    onClick={() => setHomeSection('fishing')}
                    className="absolute left-[3.24%] top-[23.02%] w-[45.0%] h-[3.52%] rounded-xl bg-transparent cursor-pointer active:bg-white/15"
                  />

                  {/* Original (plane banner) -> Mini games grid */}
                  <button
                    type="button"
                    aria-label="Original"
                    onClick={() => setHomeSection('original')}
                    className="absolute left-[51.85%] top-[23.02%] w-[44.9%] h-[3.52%] rounded-xl bg-transparent cursor-pointer active:bg-white/15"
                  />

                  {/* Win Go card hitbox */}
                  <button
                    type="button"
                    aria-label="Open Win Go"
                    onClick={() => openWinGoGuarded('game', 'home')}
                    className="absolute left-[3.43%] top-[28.80%] w-[93.15%] h-[5.18%] rounded-2xl bg-transparent cursor-pointer active:bg-white/20"
                  />

                  {/* Exact-size live rotating Winning information (syncs real user wins immediately!) */}
                  <ExactWinningInfo
                    topPercent="55.17%"
                    heightPercent="13.83%"
                    latestUserWin={latestUserWin}
                  />

                  {/* Exact-size daily-rotating Top 9 Earnings chart (keeps original crowns/podium) */}
                  <ExactEarningsChart topOffsetPx={4044} parentHeightPx={5594} />
                </div>
              ) : homeSection === 'slots' ||
                homeSection === 'sports' ||
                homeSection === 'casino' ||
                homeSection === 'rummy' ||
                homeSection === 'fishing' ||
                homeSection === 'original' ? (
                <div className="w-full bg-[#F7F7FF] select-none">
                  {/* Top shared banner + category selector slice from exact Lottery screenshot (cuts cleanly below Fishing | Original) */}
                  <div className="relative w-full aspect-[1080/1512] overflow-hidden bg-[#F7F7FF]">
                    <img
                      src={HOME_LOTTERY_IMG}
                      alt="HGNICE Home Header Categories"
                      draggable={false}
                      className="block w-full h-auto pointer-events-none select-none"
                    />

                    {/* Auto-rotating 5-banner carousel */}
                    <div
                      className="absolute left-[3.33%] top-[1.19%] w-[93.33%] h-[30.42%] rounded-[12px] overflow-hidden shadow-[0_2px_10px_rgba(220,40,40,0.12)] cursor-pointer"
                      onClick={() =>
                        setBannerIndex((prev) => (prev + 1) % HOME_BANNERS.length)
                      }
                    >
                      <div
                        className="flex w-full h-full transition-transform duration-500 ease-out"
                        style={{
                          transform: `translateX(-${bannerIndex * 100}%)`,
                        }}
                      >
                        {HOME_BANNERS.map((b) => (
                          <img
                            key={b.src}
                            src={b.src}
                            alt={b.alt}
                            draggable={false}
                            className="w-full h-full shrink-0 object-cover select-none"
                          />
                        ))}
                      </div>
                      <div className="absolute bottom-[6px] inset-x-0 flex items-center justify-center gap-1.5 pointer-events-none">
                        {HOME_BANNERS.map((b, idx) => (
                          <span
                            key={b.src}
                            className={`h-[4px] rounded-full transition-all duration-300 ${
                              idx === bannerIndex
                                ? 'w-[12px] bg-white/95'
                                : 'w-[4px] bg-white/45'
                            }`}
                          />
                        ))}
                      </div>
                    </div>

                    {/* Popular hitbox */}
                    <button
                      type="button"
                      aria-label="Popular"
                      onClick={() => setHomeSection('popular')}
                      className="absolute left-[3.24%] top-[38.43%] w-[32.96%] h-[24.60%] rounded-2xl bg-transparent cursor-pointer active:bg-white/15"
                    />

                    {/* Lottery hitbox */}
                    <button
                      type="button"
                      aria-label="Lottery"
                      onClick={() => setHomeSection('lottery')}
                      className="absolute left-[40.28%] top-[38.43%] w-[26.39%] h-[24.60%] rounded-2xl bg-transparent cursor-pointer active:bg-white/15"
                    />

                    {/* Slots hitbox */}
                    <button
                      type="button"
                      aria-label="Slots"
                      onClick={() => setHomeSection('slots')}
                      className="absolute left-[69.4%] top-[38.43%] w-[27.3%] h-[24.60%] rounded-2xl bg-transparent cursor-pointer active:bg-white/15"
                    />

                    {/* Sports hitbox (ball icon) */}
                    <button
                      type="button"
                      aria-label="Sports"
                      onClick={() => setHomeSection('sports')}
                      className="absolute left-[3.2%] top-[65.87%] w-[31.6%] h-[16.67%] rounded-xl bg-transparent cursor-pointer active:bg-white/15"
                    />

                    {/* Casino hitbox (girl icon) */}
                    <button
                      type="button"
                      aria-label="Casino"
                      onClick={() => setHomeSection('casino')}
                      className="absolute left-[34.8%] top-[65.87%] w-[31.2%] h-[16.67%] rounded-xl bg-transparent cursor-pointer active:bg-white/15"
                    />

                    {/* Rummy / PVC hitbox (single card right after Casino) */}
                    <button
                      type="button"
                      aria-label="Rummy"
                      onClick={() => setHomeSection('rummy')}
                      className="absolute left-[66.0%] top-[65.87%] w-[30.8%] h-[16.67%] rounded-xl bg-transparent cursor-pointer active:bg-white/15"
                    />

                    {/* Fishing hitbox (left banner) */}
                    <button
                      type="button"
                      aria-label="Fishing"
                      onClick={() => setHomeSection('fishing')}
                      className="absolute left-[3.24%] top-[85.32%] w-[45.0%] h-[12.63%] rounded-xl bg-transparent cursor-pointer active:bg-white/15"
                    />

                    {/* Original hitbox (right banner) */}
                    <button
                      type="button"
                      aria-label="Original"
                      onClick={() => setHomeSection('original')}
                      className="absolute left-[51.85%] top-[85.32%] w-[44.9%] h-[12.63%] rounded-xl bg-transparent cursor-pointer active:bg-white/15"
                    />
                  </div>

                  {homeSection === 'slots' && (
                    <>
                      {/* | Slots heading */}
                      <div className="px-3.5 pt-2 pb-2.5 flex items-center gap-2 bg-[#F7F7FF]">
                        <span
                          aria-hidden="true"
                          className="w-[3.5px] h-[16px] rounded-full bg-[#FA6160]"
                        />
                        <span className="text-[16px] font-bold text-[#1E2637] leading-none">
                          Slots
                        </span>
                      </div>

                      {/* Exact cropped 9-card Slots grid */}
                      <div
                        className="w-full bg-[#F7F7FF] cursor-pointer"
                        onClick={() =>
                          showToast(
                            isBn
                              ? 'গেমটি শীঘ্রই চালু হবে, Win Go খেলুন!'
                              : 'Coming soon — try Win Go!'
                          )
                        }
                      >
                        <img
                          src={HOME_SLOTS_GRID_IMG}
                          alt="Slots Games"
                          draggable={false}
                          decoding="async"
                          className="block w-full h-auto pointer-events-none select-none"
                        />
                      </div>
                    </>
                  )}

                  {homeSection === 'sports' && (
                    <div
                      className="w-full bg-[#F7F7FF] cursor-pointer pt-1"
                      onClick={() =>
                        showToast(
                          isBn
                            ? 'স্পোর্টস গেম শীঘ্রই চালু হবে!'
                            : 'Sports games coming soon!'
                        )
                      }
                    >
                      <img
                        src={HOME_SPORTS_GRID_IMG}
                        alt="Sports Games"
                        draggable={false}
                        decoding="async"
                        className="block w-full h-auto pointer-events-none select-none"
                      />
                    </div>
                  )}

                  {homeSection === 'casino' && (
                    <div
                      className="w-full bg-[#F7F7FF] cursor-pointer pt-1"
                      onClick={() =>
                        showToast(
                          isBn
                            ? 'ক্যাসিনো গেম শীঘ্রই চালু হবে!'
                            : 'Casino games coming soon!'
                        )
                      }
                    >
                      <img
                        src={HOME_CASINO_GRID_IMG}
                        alt="Casino Games"
                        draggable={false}
                        decoding="async"
                        className="block w-full h-auto pointer-events-none select-none"
                      />
                    </div>
                  )}

                  {homeSection === 'rummy' && (
                    <div
                      className="w-full bg-[#F7F7FF] cursor-pointer pt-1"
                      onClick={() =>
                        showToast(
                          isBn
                            ? 'রামি গেম শীঘ্রই চালু হবে!'
                            : 'Rummy game coming soon!'
                        )
                      }
                    >
                      <img
                        src={HOME_RUMMY_GRID_IMG}
                        alt="PVC Rummy Game"
                        draggable={false}
                        decoding="async"
                        className="block w-full h-auto pointer-events-none select-none"
                      />
                    </div>
                  )}

                  {homeSection === 'fishing' && (
                    <div
                      className="w-full bg-[#F7F7FF] cursor-pointer pt-1"
                      onClick={() =>
                        showToast(
                          isBn
                            ? 'ফিশিং গেম শীঘ্রই চালু হবে!'
                            : 'Fishing games coming soon!'
                        )
                      }
                    >
                      <img
                        src={HOME_FISHING_GRID_IMG}
                        alt="Fishing Games"
                        draggable={false}
                        decoding="async"
                        className="block w-full h-auto pointer-events-none select-none"
                      />
                    </div>
                  )}

                  {homeSection === 'original' && (
                    <div
                      className="w-full bg-[#F7F7FF] cursor-pointer pt-1"
                      onClick={() =>
                        showToast(
                          isBn
                            ? 'মিনি গেম শীঘ্রই চালু হবে!'
                            : 'Mini games coming soon!'
                        )
                      }
                    >
                      <img
                        src={HOME_ORIGINAL_GRID_IMG}
                        alt="Mini Games"
                        draggable={false}
                        decoding="async"
                        className="block w-full h-auto pointer-events-none select-none"
                      />
                    </div>
                  )}

                  {/* Live Winning information section below ALL 6 category grids */}
                  <ExactWinningInfo inline latestUserWin={latestUserWin} />
                </div>
              ) : (
                <div className="relative w-full aspect-[1080/7085] bg-[#F7F7FF] select-none">
                  <img
                    src={HOME_POPULAR_IMG}
                    alt="HGNICE Home Popular"
                    draggable={false}
                    className="block w-full h-full object-fill pointer-events-none select-none"
                  />

                  {/* Auto-rotating official HGNICE banner carousel (exact 1008x460 slot) */}
                  <div
                    className="absolute left-[3.33%] top-[0.25%] w-[93.33%] h-[6.49%] rounded-[12px] overflow-hidden shadow-[0_2px_10px_rgba(220,40,40,0.12)] cursor-pointer"
                    onClick={() =>
                      setBannerIndex((prev) => (prev + 1) % HOME_BANNERS.length)
                    }
                  >
                    <div
                      className="flex w-full h-full transition-transform duration-500 ease-out"
                      style={{
                        transform: `translateX(-${bannerIndex * 100}%)`,
                      }}
                    >
                      {HOME_BANNERS.map((b) => (
                        <img
                          key={b.src}
                          src={b.src}
                          alt={b.alt}
                          draggable={false}
                          className="w-full h-full shrink-0 object-cover select-none"
                        />
                      ))}
                    </div>
                    <div className="absolute bottom-[6px] inset-x-0 flex items-center justify-center gap-1.5 pointer-events-none">
                      {HOME_BANNERS.map((b, idx) => (
                        <span
                          key={b.src}
                          className={`h-[4px] rounded-full transition-all duration-300 ${
                            idx === bannerIndex
                              ? 'w-[12px] bg-white/95'
                              : 'w-[4px] bg-white/45'
                          }`}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Popular card (already active) */}
                  <button
                    type="button"
                    aria-label="Popular"
                    onClick={() => setHomeSection('popular')}
                    className="absolute left-[3.24%] top-[8.20%] w-[32.96%] h-[5.25%] rounded-2xl bg-transparent cursor-pointer active:bg-white/15"
                  />

                  {/* Lottery card -> switches back to Lottery view */}
                  <button
                    type="button"
                    aria-label="Lottery"
                    onClick={() => {
                      setHomeSection('lottery');
                      showToast(
                        isBn ? 'লটারি সেকশনে ফিরে গেছেন' : 'Lottery games'
                      );
                    }}
                    className="absolute left-[40.28%] top-[8.20%] w-[26.39%] h-[5.25%] rounded-2xl bg-transparent cursor-pointer active:bg-white/15"
                  />

                  {/* Slots card -> shows all 9 real Slots provider cards */}
                  <button
                    type="button"
                    aria-label="Slots"
                    onClick={() => setHomeSection('slots')}
                    className="absolute left-[69.4%] top-[8.20%] w-[27.3%] h-[5.25%] rounded-2xl bg-transparent cursor-pointer active:bg-white/15"
                  />

                  {/* Sports (ball icon) -> CMD / Saba / ARBET Sports */}
                  <button
                    type="button"
                    aria-label="Sports"
                    onClick={() => setHomeSection('sports')}
                    className="absolute left-[3.2%] top-[14.06%] w-[31.6%] h-[3.65%] rounded-xl bg-transparent cursor-pointer active:bg-white/15"
                  />

                  {/* Casino (girl icon) -> DG / EVO / Sexy Casino */}
                  <button
                    type="button"
                    aria-label="Casino"
                    onClick={() => setHomeSection('casino')}
                    className="absolute left-[34.8%] top-[14.06%] w-[31.2%] h-[3.65%] rounded-xl bg-transparent cursor-pointer active:bg-white/15"
                  />

                  {/* Rummy / PVC (single card right after Casino) -> 365 Rummy */}
                  <button
                    type="button"
                    aria-label="Rummy"
                    onClick={() => setHomeSection('rummy')}
                    className="absolute left-[66.0%] top-[14.06%] w-[30.8%] h-[3.65%] rounded-xl bg-transparent cursor-pointer active:bg-white/15"
                  />

                  {/* Fishing (shark banner) -> Fishing games grid */}
                  <button
                    type="button"
                    aria-label="Fishing"
                    onClick={() => setHomeSection('fishing')}
                    className="absolute left-[3.24%] top-[18.18%] w-[45.0%] h-[2.78%] rounded-xl bg-transparent cursor-pointer active:bg-white/15"
                  />

                  {/* Original (plane banner) -> Mini games grid */}
                  <button
                    type="button"
                    aria-label="Original"
                    onClick={() => setHomeSection('original')}
                    className="absolute left-[51.85%] top-[18.18%] w-[44.9%] h-[2.78%] rounded-xl bg-transparent cursor-pointer active:bg-white/15"
                  />

                  {/* Exact-size live rotating Winning information (syncs real user wins immediately!) */}
                  <ExactWinningInfo
                    topPercent="64.59%"
                    heightPercent="10.92%"
                    latestUserWin={latestUserWin}
                  />

                  {/* Exact-size daily-rotating Top 9 Earnings chart (keeps original crowns/podium) */}
                  <ExactEarningsChart topOffsetPx={5534} parentHeightPx={7085} />
                </div>
              )}

              {/* Bottom spacer so rank 9 sits cleanly above the fixed nav bar */}
              <div aria-hidden="true" className="w-full aspect-[1080/220] bg-[#F7F7FF]" />
            </div>

            {/* Exact richer coral-salmon "Add to Desktop" pill matching 553add82.jpg */}
            <button
              type="button"
              onClick={handleAddToDesktop}
              className="absolute left-1/2 -translate-x-1/2 bottom-[102px] z-30 h-[44px] px-[22px] rounded-full flex items-center gap-[9px] text-white font-semibold text-[15px] whitespace-nowrap cursor-pointer active:scale-[0.98] transition-transform"
              style={{
                background:
                  'linear-gradient(180deg, rgba(250, 92, 88, 0.92) 0%, rgba(250, 128, 120, 0.87) 55%, rgba(252, 162, 152, 0.80) 100%)',
                boxShadow: '0 2px 10px rgba(249, 89, 89, 0.18)',
              }}
            >
              <img
                src={DESKTOP_APP_ICON}
                alt="HGNICE"
                draggable={false}
                className="w-[27px] h-[27px] rounded-[6px] object-cover shrink-0 pointer-events-none select-none shadow-[0_1px_3px_rgba(0,0,0,0.16)]"
              />
              <span className="tracking-[0.01em] drop-shadow-[0_1px_1px_rgba(120,20,20,0.18)]">
                Add to Desktop
              </span>
            </button>

            {/* Exact screenshot-extracted HGNICE bottom navigation bar */}
            <HgniceBottomNav
              active="home"
              lang={lang}
              positionClass="absolute inset-x-0 bottom-0"
              onSelect={(t) => handleBottomNav(t, 'home')}
            />
          </div>
        )}

        {/* ACCOUNT PAGE — exact stitched screenshots + live overlays + fixed curved bottom nav */}
        {screen === 'account' && (
          <div className="relative w-full h-full bg-[#F7F7FF]">
            <div
              ref={accountScrollRef}
              className="w-full h-full overflow-y-auto bg-[#F7F7FF]"
            >
              <div className="relative w-full aspect-[1080/3379] bg-[#F7F7FF] select-none">
                <img
                  src={ACCOUNT_SCROLL_IMG}
                  alt="HGNICE Account"
                  draggable={false}
                  className="block w-full h-full object-fill pointer-events-none select-none"
                />

                {/* Live circular avatar overlay on Account header */}
                <button
                  type="button"
                  aria-label="Change avatar"
                  onClick={() => setScreen('settings')}
                  className="absolute left-[4.44%] top-[2.52%] w-[18.70%] h-[5.95%] rounded-full overflow-hidden bg-white cursor-pointer"
                >
                  <img
                    src={activeProfile.avatar || DEFAULT_AVATAR}
                    alt="Profile avatar"
                    draggable={false}
                    className="w-full h-full object-cover select-none pointer-events-none"
                  />
                </button>

                {/* Seamless live Account header: unique nickname, VIP0 silver badge, unique UID pill */}
                <div
                  className="absolute left-[24.2%] top-[2.30%] w-[75.8%] h-[4.70%] flex flex-col justify-center gap-[7px] pl-[1.26%] pr-3"
                  style={{
                    background:
                      'linear-gradient(90deg, #FB6A67 0%, #FD7E77 48%, #FE988C 100%)',
                  }}
                >
                  <div className="flex items-center gap-[6px] min-w-0">
                    <span className="text-white font-normal text-[clamp(14.5px,4.2vw,16.5px)] leading-none tracking-[0.005em] truncate">
                      {activeProfile.nickname}
                    </span>
                    <VipBadge level={activeProfile.vipLevel} />
                  </div>
                  <button
                    type="button"
                    aria-label="Copy UID"
                    onClick={handleCopyUid}
                    className="w-fit h-[clamp(19px,5.4vw,22px)] px-[10px] rounded-full bg-[#FFAA57] text-white flex items-center gap-[6px] text-[clamp(11px,3.05vw,12.5px)] font-normal leading-none cursor-pointer active:opacity-85"
                  >
                    <span>UID</span>
                    <span className="opacity-90">|</span>
                    <span className="tabular-nums">{activeProfile.uid}</span>
                    <svg
                      viewBox="0 0 16 16"
                      className="w-[12px] h-[12px] shrink-0"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    >
                      <rect x="5" y="5" width="8.5" height="8.5" rx="1.5" />
                      <path d="M10.5 5V3.5A1.5 1.5 0 0 0 9 2H3.5A1.5 1.5 0 0 0 2 3.5V9a1.5 1.5 0 0 0 1.5 1.5H5" />
                    </svg>
                  </button>
                </div>

                {/* Live Last login timestamp seamlessly placed over cleaned screenshot coral gradient */}
                <div
                  aria-hidden="true"
                  className="absolute left-[25.46%] top-[7.16%] w-[70%] h-[1.48%] flex items-center text-[clamp(10.5px,3.0vw,12.5px)] text-white/95 font-normal pointer-events-none"
                >
                  {isBn ? `সর্বশেষ লগইন: ${lastLogin}` : `Last login: ${lastLogin}`}
                </div>

                {/* Live balance + real screenshot-cropped Refresh arrows icon */}
                <div className="absolute left-[6.0%] top-[14.08%] h-[1.95%] flex items-center gap-[10px]">
                  <span className="text-[clamp(19px,5.2vw,22px)] font-bold text-[#1E2637] tracking-[-0.015em] leading-none whitespace-nowrap tabular-nums">
                    ৳{balance.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </span>
                  <button
                    type="button"
                    aria-label="Refresh balance"
                    onClick={handleAccountRefresh}
                    className="w-[clamp(16px,4.8vw,21px)] h-[clamp(12px,3.6vw,16px)] flex items-center justify-center cursor-pointer shrink-0 active:opacity-70"
                  >
                    <img
                      src={ACCOUNT_REFRESH_IMG}
                      alt=""
                      draggable={false}
                      className={`w-full h-full object-contain pointer-events-none select-none ${
                        accountRefreshing ? 'animate-spin' : ''
                      }`}
                    />
                  </button>
                </div>

                {/* Wallet quick-action button hitbox */}
                <button
                  type="button"
                  aria-label="Wallet"
                  onClick={() => {
                    setReturnScreen('account');
                    setScreen('wallet');
                  }}
                  className="absolute left-[4.00%] top-[17.08%] w-[21.00%] h-[6.95%] rounded-xl bg-transparent cursor-pointer active:bg-black/5"
                />

                {/* Deposit quick-action button hitbox */}
                <button
                  type="button"
                  aria-label="Deposit"
                  onClick={() => openDepositFrom('account')}
                  className="absolute left-[25.00%] top-[17.08%] w-[24.54%] h-[6.95%] rounded-xl bg-transparent cursor-pointer active:bg-black/5"
                />

                {/* Withdraw quick-action button hitbox */}
                <button
                  type="button"
                  aria-label="Withdraw"
                  onClick={() => openWithdrawFrom('account', 'main')}
                  className="absolute left-[50.00%] top-[17.08%] w-[24.54%] h-[6.95%] rounded-xl bg-transparent cursor-pointer active:bg-black/5"
                />

                {/* VIP quick-action button hitbox */}
                <button
                  type="button"
                  aria-label="VIP"
                  onClick={() => setScreen('vip')}
                  className="absolute left-[74.54%] top-[17.08%] w-[21.46%] h-[6.95%] rounded-xl bg-transparent cursor-pointer active:bg-black/5"
                />

                {/* Game History card -> opens Win Go My history tab directly */}
                <button
                  type="button"
                  aria-label="Game History"
                  onClick={() => openWinGoGuarded('my', 'account')}
                  className="absolute left-[3.24%] top-[34.20%] w-[45.5%] h-[6.60%] rounded-xl bg-transparent cursor-pointer active:bg-black/5"
                />

                {/* Transaction card -> opens Transaction history screen directly */}
                <button
                  type="button"
                  aria-label="Transaction history"
                  onClick={() => {
                    setTxFilter('all');
                    setTxReturnScreen('account');
                    setScreen('transactions');
                  }}
                  className="absolute left-[51.25%] top-[34.20%] w-[45.5%] h-[6.60%] rounded-xl bg-transparent cursor-pointer active:bg-black/5"
                />

                {/* Deposit History card -> opens Deposit page */}
                <button
                  type="button"
                  aria-label="Deposit History"
                  onClick={() => openDepositFrom('account')}
                  className="absolute left-[3.24%] top-[41.80%] w-[45.5%] h-[6.60%] rounded-xl bg-transparent cursor-pointer active:bg-black/5"
                />

                {/* Withdraw History card -> opens Withdraw History directly */}
                <button
                  type="button"
                  aria-label="Withdraw History"
                  onClick={() => openWithdrawFrom('account', 'history')}
                  className="absolute left-[51.25%] top-[41.80%] w-[45.5%] h-[6.60%] rounded-xl bg-transparent cursor-pointer active:bg-black/5"
                />

                {/* Notification row hitbox -> opens exact Notification / Information view */}
                <button
                  type="button"
                  aria-label="Notification"
                  onClick={() => setScreen('notification')}
                  className="absolute left-[3.24%] top-[49.20%] w-[93.43%] h-[4.44%] bg-transparent cursor-pointer active:bg-black/5"
                />

                {/* Gifts row hitbox -> opens real interactive Gifts redemption page (71f40e72.jpg) */}
                <button
                  type="button"
                  aria-label="Gifts"
                  onClick={() => setScreen('gifts')}
                  className="absolute left-[3.24%] top-[53.70%] w-[93.43%] h-[4.55%] bg-transparent cursor-pointer active:bg-black/5"
                />

                {/* Game statistics row hitbox (directly above Language) */}
                <button
                  type="button"
                  aria-label="Game statistics"
                  onClick={() => setScreen('gamestats')}
                  className="absolute left-[3.24%] top-[63.04%] w-[93.43%] h-[4.44%] bg-transparent cursor-pointer active:bg-black/5"
                />

                {/* Language value overlay (only swaps "English" -> "বাংলা" when Bengali active) */}
                {lang === 'bn' && (
                  <div
                    aria-hidden="true"
                    className="absolute left-[73.52%] top-[68.87%] w-[13.61%] h-[1.81%] bg-white flex items-center justify-end text-[clamp(13px,3.6vw,15px)] text-[#4B5565] font-medium pointer-events-none"
                  >
                    বাংলা
                  </div>
                )}

                {/* Language row hitbox */}
                <button
                  type="button"
                  aria-label="Language"
                  onClick={() => setScreen('language')}
                  className="absolute left-[3.24%] top-[67.48%] w-[93.43%] h-[4.44%] bg-transparent cursor-pointer active:bg-black/5"
                />

                {/* Settings inside Service center */}
                <button
                  type="button"
                  aria-label="Settings"
                  onClick={() => setScreen('settings')}
                  className="absolute left-[3.24%] top-[77.20%] w-[30.0%] h-[7.0%] rounded-xl bg-transparent cursor-pointer active:bg-black/5"
                />

                {/* Customer Service inside Service center */}
                <button
                  type="button"
                  aria-label="Customer Service"
                  onClick={handleSupportClick}
                  className="absolute left-[3.24%] top-[84.50%] w-[30.0%] h-[7.0%] rounded-xl bg-transparent cursor-pointer active:bg-black/5"
                />

                {/* Log out button hitbox -> opens confirmation modal matching 972b80e9.jpg */}
                <button
                  type="button"
                  aria-label="Log out"
                  onClick={() => setLogoutConfirmOpen(true)}
                  className="absolute left-[3.24%] top-[95.50%] w-[93.43%] h-[2.93%] rounded-full bg-transparent cursor-pointer active:bg-[#F95959]/10"
                />
              </div>

              {/* Bottom spacer so Log out sits cleanly above the fixed nav bar */}
              <div aria-hidden="true" className="w-full aspect-[1080/190] bg-[#F7F7FF]" />
            </div>

            {/* Exact HGNICE curved-arch solid white bottom navigation bar */}
            <HgniceBottomNav
              active="account"
              lang={lang}
              positionClass="absolute inset-x-0 bottom-0"
              onSelect={(t) => handleBottomNav(t, 'account')}
            />
          </div>
        )}

        {/* WIN GO PAGE */}
        {screen === 'wingo' && (
          <WinGoView
            lang={lang}
            balance={balance}
            initialTab={wingoInitialTab}
            onBalanceChange={updateBalance}
            onWinRecorded={handleWinRecorded}
            onBetPlaced={handleBetPlaced}
            onBalanceSettled={handleBalanceSettled}
            onBack={() => setScreen('home')}
            onOpenDeposit={() => openDepositFrom('wingo')}
            onSupport={handleSupportClick}
            onToast={showToast}
            onModeChange={setActiveWinGoMode}
          />
        )}

        {/* DEPOSIT PAGE */}
        {screen === 'deposit' && (
          <DepositView
            lang={lang}
            balance={balance}
            deposits={deposits}
            onCreateDeposit={handleCreateDeposit}
            onOpenCashier={(rec) => {
              setCashierTarget(rec);
              setScreen('cashier');
            }}
            onOpenSubmitReceipt={(rec) => {
              setReceiptTarget(rec);
              setScreen('receipt');
            }}
            onBack={() => setScreen(returnScreen)}
            onToast={showToast}
          />
        )}

        {/* DEDICATED NAGAD / BKASH TRANSACTION CASHIER PAGE */}
        {screen === 'cashier' && cashierTarget && (
          <DepositCashierView
            lang={lang}
            record={cashierTarget}
            usedTrxIds={usedTrxIds}
            onConfirmTrx={handleConfirmCashierTrx}
            onFailedTrx={handleFailedTrx}
            onBack={() => {
              setCashierTarget(null);
              setScreen('deposit');
            }}
            onToast={showToast}
          />
        )}

        {/* WITHDRAW PAGE (Withdraw main + E-Wallet/USDT methods + Add form + Withdrawal history) */}
        {screen === 'withdraw' && (
          <WithdrawView
            lang={lang}
            balance={balance}
            turnoverRequired={activeProfile.turnoverRequired}
            methods={withdrawMethods}
            withdrawals={withdrawals}
            initialView={withdrawInitialView}
            onAddMethod={handleAddWithdrawMethod}
            onSubmitWithdraw={handleSubmitWithdraw}
            onVerifyPassword={(inputPwd) => {
              try {
                const sessionRaw = localStorage.getItem(SESSION_KEY);
                const users = loadUsers();
                if (sessionRaw) {
                  const session = JSON.parse(sessionRaw) as {
                    countryCode?: string;
                    phone?: string;
                  };
                  const matched = users.find(
                    (u) =>
                      u.phone === session?.phone &&
                      u.countryCode === session?.countryCode
                  );
                  if (matched) return matched.password === inputPwd;
                }
              } catch {
                // fallback below
              }
              return false;
            }}
            onBack={() => setScreen(returnScreen)}
            onToast={showToast}
          />
        )}

        {/* DEPOSIT NOT RECEIVED / SUBMIT RECEIPT PAGE */}
        {screen === 'receipt' && receiptTarget && (
          <SubmitReceiptView
            lang={lang}
            record={receiptTarget}
            usedTrxIds={usedTrxIds}
            onConfirm={handleConfirmReceipt}
            onFailedTrx={handleFailedTrx}
            onBack={() => setScreen('deposit')}
            onToast={showToast}
          />
        )}

        {/* GIFTS REDEMPTION PAGE (71f40e72.jpg) */}
        {screen === 'gifts' && (
          <GiftsView
            lang={lang}
            history={giftHistory}
            claimedCodes={claimedCodes}
            onRedeem={handleRedeemGift}
            onBack={() => setScreen('account')}
            onToast={showToast}
          />
        )}

        {/* LANGUAGE PAGE */}
        {screen === 'language' && (
          <LanguageView
            lang={lang}
            onSelect={handleSelectLang}
            onBack={() => setScreen('account')}
          />
        )}

        {/* GAME STATISTICS PAGE */}
        {screen === 'gamestats' && (
          <GameStatsView
            lang={lang}
            onBack={() => setScreen('account')}
          />
        )}

        {/* SETTINGS CENTER PAGE */}
        {screen === 'settings' && (
          <SettingsView
            lang={lang}
            uid={activeProfile.uid}
            nickname={activeProfile.nickname}
            vipLevel={activeProfile.vipLevel}
            avatarSrc={activeProfile.avatar || DEFAULT_AVATAR}
            email={activeProfile.email}
            onSaveNickname={handleSaveNickname}
            onSaveAvatar={handleSaveAvatar}
            onChangePassword={handleChangePassword}
            onBindEmail={handleBindEmail}
            onForgotPassword={handleOpenForgotPassword}
            onCopyUid={handleCopyUid}
            onBack={() => setScreen('account')}
            onToast={showToast}
          />
        )}

        {/* WALLET PAGE */}
        {screen === 'wallet' && (
          <WalletView
            lang={lang}
            balance={balance}
            deposits={deposits}
            withdrawals={withdrawals}
            onOpenDeposit={() => openDepositFrom('wallet')}
            onOpenWithdraw={(view) => openWithdrawFrom('wallet', view)}
            onOpenLottery={() => openWinGoGuarded('game', 'wallet')}
            onBack={() => setScreen(returnScreen === 'wallet' ? 'home' : returnScreen)}
            onBottomNav={(t) => handleBottomNav(t, 'wallet')}
            onToast={showToast}
          />
        )}

        {/* AGENCY / PROMOTION PAGE (85aaa965.jpg / 59996033.jpg / e6f8a079.jpg) */}
        {screen === 'promotion' && (
          <PromotionView
            lang={lang}
            stats={referralStats}
            onSupport={handleSupportClick}
            onBottomNav={(t) => handleBottomNav(t, 'promotion')}
            onToast={showToast}
          />
        )}

        {/* NOTIFICATION / INFORMATION PAGE (6a6fca97.jpg & 9dc691c3.jpg) */}
        {screen === 'notification' && (
          <NotificationView
            lang={lang}
            notifications={notifications}
            onDelete={handleDeleteNotification}
            onBack={() => setScreen('account')}
          />
        )}

        {/* VIP 1-10 CENTER PAGE */}
        {screen === 'vip' && (
          <VipView
            lang={lang}
            nickname={activeProfile.nickname}
            avatarSrc={activeProfile.avatar || DEFAULT_AVATAR}
            vipLevel={activeProfile.vipLevel}
            exp={activeProfile.vipExp}
            claimedLevelUps={activeProfile.vipClaimedLevelUps}
            claimedMonthly={activeProfile.vipClaimedMonthly}
            history={activeProfile.vipHistory}
            onClaimLevelUp={handleClaimVipLevelUp}
            onClaimMonthly={handleClaimVipMonthly}
            onBack={() => setScreen('account')}
            onToast={showToast}
          />
        )}

        {/* ACTIVITY PAGE (Bottom nav tab #2) */}
        {screen === 'activity' && (
          <ActivityView
            lang={lang}
            todayBonus={activityTodayBonus}
            totalBonus={activityTotalBonus}
            onOpenAward={() => setScreen('activity-award')}
            onOpenRebate={() => setScreen('rebate')}
            onOpenJackpot={() => setScreen('super-jackpot')}
            onOpenFirstGift={() => setScreen('first-gift')}
            onOpenAttendance={() => setScreen('attendance')}
            onOpenBonusDetails={() => {
              setTxFilter('bonus');
              setTxReturnScreen('activity');
              setScreen('transactions');
            }}
            onOpenGifts={() => setScreen('gifts')}
            onOpenDeposit={() => openDepositFrom('activity')}
            onBottomNav={(t) => handleBottomNav(t, 'activity')}
            onToast={showToast}
          />
        )}

        {/* TRANSACTION HISTORY PAGE (exact match to 7daac494.jpg / dfea36bf.jpg) */}
        {screen === 'transactions' && (
          <TransactionHistoryView
            lang={lang}
            transactions={transactions}
            initialFilter={txFilter}
            onBack={() => setScreen(txReturnScreen)}
          />
        )}

        {/* ACTIVITY AWARD (Daily mission / Weekly tasks) */}
        {screen === 'activity-award' && (
          <ActivityAwardView
            lang={lang}
            dailyWagered={bonusState.dailyWagered}
            weeklyWagered={bonusState.weeklyWagered}
            claimedMissionIds={bonusState.claimedMissionIds}
            claimRecords={bonusState.claimRecords}
            onClaimMission={handleClaimMission}
            onGoBet={() => openWinGoGuarded('game', 'activity-award')}
            onBack={() => setScreen('activity')}
          />
        )}

        {/* BETTING REBATE PAGE */}
        {screen === 'rebate' && (
          <RebateView
            lang={lang}
            vipLevel={activeProfile.vipLevel}
            rebateRatePct={Math.max(
              0.2,
              getVipTier(activeProfile.vipLevel).rebateRatePct || 0.2
            )}
            unclaimedRebate={bonusState.unclaimedRebate}
            todayRebate={
              bonusState.todayRebateDate === getTodayDateKey()
                ? bonusState.todayRebate
                : 0
            }
            totalRebate={bonusState.totalRebate}
            rebateHistory={bonusState.rebateHistory}
            onClaimRebate={handleClaimRebate}
            onBack={() => setScreen('activity')}
          />
        )}

        {/* SUPER JACKPOT PAGE */}
        {screen === 'super-jackpot' && (
          <SuperJackpotView
            lang={lang}
            onGoBet={() => openWinGoGuarded('game', 'super-jackpot')}
            onBack={() => setScreen('activity')}
          />
        )}

        {/* FIRST GIFT / ACTIVITY DETAILS PAGE */}
        {screen === 'first-gift' && (
          <FirstGiftView
            lang={lang}
            onBack={() => setScreen('activity')}
          />
        )}

        {/* ATTENDANCE BONUS PAGE (64731113.jpg) */}
        {screen === 'attendance' && (
          <AttendanceView
            lang={lang}
            consecutiveDays={attendanceState.consecutiveDays}
            accumulatedBonus={attendanceState.accumulatedBonus}
            claimedToday={attendanceState.lastClaimDate === getTodayDateKey()}
            history={attendanceState.history}
            onClaimToday={handleClaimAttendance}
            onBack={() => setScreen('activity')}
          />
        )}

        {/* SELF SERVICE CUSTOMER SERVICE CENTER (c3cf5272.jpg) */}
        {screen === 'support' && (
          <SelfServiceView
            lang={lang}
            onSelectLang={handleSelectLang}
            onChangePassword={() => {
              setSupportReturnScreen('support');
              setScreen('forgot');
            }}
            onBack={() =>
              setScreen(supportReturnScreen === 'support' ? 'home' : supportReturnScreen)
            }
            onToast={showToast}
          />
        )}

        {/* FORGOT PASSWORD PAGE (c252471c.jpg & 59ff90f4.jpg) */}
        {screen === 'forgot' && (
          <ForgotPasswordView
            lang={lang}
            initialCountryCode={countryCode}
            onSelectLang={handleSelectLang}
            onCheckPhoneExists={checkPhoneExists}
            onResetPassword={handleResetPassword}
            onBack={() =>
              setScreen(supportReturnScreen === 'forgot' ? 'login' : supportReturnScreen)
            }
            onToast={showToast}
          />
        )}

        {/* DOWNLOAD PAGE (exact match to c42dc543.jpg with single-use HTML download lock) */}
        {screen === 'download' && (
          <DownloadPageView
            lang={lang}
            hasDownloadedApp={hasDownloadedApp}
            isDownloading={isDownloadingApp}
            downloadProgress={downloadProgress}
            downloadingKind={downloadingKind}
            onDownloadOnce={handleDownloadAppOnce}
            onBack={() => setScreen('home')}
          />
        )}


        {/* LOGOUT CONFIRMATION MODAL (exact match to 972b80e9.jpg) */}
        {logoutConfirmOpen && (
          <div
            className="fixed md:absolute inset-0 z-50 bg-black/50 flex items-center justify-center px-6"
            onClick={() => setLogoutConfirmOpen(false)}
          >
            <div
              className="w-full max-w-[330px] bg-white rounded-[16px] px-6 pt-7 pb-6 text-center shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div
                className="mx-auto w-[72px] h-[72px] rounded-full flex items-center justify-center shadow-[0_6px_18px_rgba(249,89,89,0.28)]"
                style={{
                  background:
                    'linear-gradient(180deg, #FF5E5E 0%, #FB7D70 100%)',
                }}
              >
                <span className="text-white text-[42px] font-bold leading-none select-none">
                  !
                </span>
              </div>

              <h2 className="mt-5 text-[19px] font-bold text-[#1E2637]">
                {isBn ? 'আপনি কি লগ আউট করতে চান?' : 'Do you want to log out?'}
              </h2>

              <div className="mt-7 space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    setLogoutConfirmOpen(false);
                    handleLogout();
                  }}
                  className="w-full h-[44px] rounded-full text-white text-[15.5px] font-medium shadow-[0_4px_12px_rgba(249,89,89,0.25)] cursor-pointer active:scale-[0.98] transition-transform"
                  style={{
                    background:
                      'linear-gradient(90deg, #F95959 0%, #FB7D70 55%, #FF9688 100%)',
                  }}
                >
                  {isBn ? 'নিশ্চিত করুন' : 'Confirm'}
                </button>
                <button
                  type="button"
                  onClick={() => setLogoutConfirmOpen(false)}
                  className="w-full h-[44px] rounded-full border border-[#F95959]/65 bg-white text-[#F95959] text-[15.5px] font-medium cursor-pointer active:bg-[#FFF5F5]"
                >
                  {isBn ? 'বাতিল করুন' : 'Cancel'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* PLATFORM NAME CHANGE ANNOUNCEMENT POPUP (3533bc9d.jpg) */}
        {announcementOpen && screen === 'home' && (
          <AnnouncementModal
            lang={lang}
            onConfirm={() => {
              setAnnouncementOpen(false);
              maybeShowBonusPopup(activeProfile.uid);
            }}
          />
        )}

        {/* EXTRA FIRST DEPOSIT BONUS POPUP (26c108af.jpg) */}
        {!announcementOpen &&
          firstDepModalOpen &&
          (screen === 'home' ||
            screen === 'account' ||
            screen === 'wallet' ||
            screen === 'promotion' ||
            screen === 'activity') && (
            <FirstDepositBonusModal
              lang={lang}
              claimedTiers={claimedBonusTiers}
              firstDepositAmount={activeProfile.firstDepositAmount}
              onClaimTier={handleClaimBonusTier}
              onDepositClick={() => openDepositFrom(screen)}
              onActivityClick={() => setScreen('activity')}
              onClose={(dontShowFor24h) => {
                if (dontShowFor24h) {
                  dismissFirstDepositPopupToday(activeProfile.uid);
                }
                setFirstDepModalOpen(false);
              }}
            />
          )}

        {/* Paired right-edge Gift Promo + Support dock on Home (auto-tucks halfway while scrolling) */}
        {screen === 'home' && (
          <FloatingHomeDock
            containerRef={frameRef}
            scrollRef={homeScrollRef}
            onGiftClick={() => {
              setFirstDepModalOpen(true);
            }}
            onSupportClick={handleSupportClick}
          />
        )}

        {/* Draggable original HGNICE support icon on other screens (hidden on Home, Self Service & Forgot Password) */}
        {screen !== 'home' && screen !== 'support' && screen !== 'forgot' && (
          <SupportButton
            key={screen === 'login' ? 'support-login' : 'support-app'}
            containerRef={frameRef}
            initialClassName={
              screen === 'login'
                ? 'left-[82.54%] bottom-[12%]'
                : 'right-2 bottom-[13%]'
            }
            sizeClassName="w-[14.5%] aspect-square max-w-[62px] max-h-[62px]"
            onClick={handleSupportClick}
          />
        )}

        {/* Floating DRAGON X Signal App Panel Overlay (live WINGO API synced, pure box + bottom dock) */}
        <SignalAppOverlay
          containerRef={frameRef}
          dockElement={dockEl}
          lang={lang}
          activeScreen={screen}
          activeMarketMode={activeWinGoMode}
          balance={balance}
          hasBottomNav={
            screen === 'home' ||
            screen === 'account' ||
            screen === 'wallet' ||
            screen === 'promotion' ||
            screen === 'activity'
          }
          isAuthenticated={screen !== 'login' && screen !== 'register' && screen !== 'forgot'}
          uid={activeProfile.uid}
          deposits={deposits}
          signalBoxAlert={signalBoxAlert}
          onGoRegister={(notice) => {
            setRegisterNotice(notice);
            triggerSignalBoxAlert(notice);
            setScreen('register');
          }}
          onGoDeposit={() => openDepositFrom(screen)}
          onToast={showToast}
        />

        {/* Animated center-screen feedback message (outside Signal Box) */}
        {toast && (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-none animate-popup-bounce absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[70] w-[82%] max-w-[320px] rounded-2xl bg-[#14070a]/95 border border-[#f0b44c]/65 text-[#ffe19c] text-[14px] font-bold leading-relaxed px-5 py-3.5 text-center shadow-[0_18px_46px_rgba(0,0,0,0.55),0_0_24px_rgba(240,180,76,0.2)]"
          >
            {toast.text}
          </div>
        )}
        </div>
        {/* Dedicated bottom slot for DRAGON X dock — sits strictly below the club container */}
        <div ref={setDockEl} className="shrink-0 w-full z-[47]" />
      </div>
    </div>
  );
}

export default App;
