import React, { useEffect, useMemo, useRef, useState } from 'react';
import { WinGoView, type GameMode, type Lang } from './components/WinGoView';
import { SignalAppOverlay, type SignalBoxAlert } from './components/SignalAppOverlay';
import { AviatorView } from './components/AviatorView';
import { aviatorAudio } from './components/aviatorData';
import { DepositView, type DepositRecord, type PayMethodId } from './components/DepositView';
import {
  WithdrawView,
  maskAccountNumber,
  type SavedWithdrawMethod,
  type WithdrawRecord,
  type WithdrawSubView,
} from './components/WithdrawView';
import { DEFAULT_INVITE_CODE } from './lib/inviteGuard';
import { LanguageView } from './components/LanguageView';
import { GiftsView, type GiftRecord } from './components/GiftsView';
import {
  FirstDepositBonusModal,
  getFirstDepositTierForAmount,
  type FirstDepositTier,
} from './components/FirstDepositBonusModal';
import { SettingsView } from './components/SettingsView';
import { GameStatsView } from './components/GameStatsView';
import { SpinWheelView } from './components/SpinWheelView';
import { PromotionView, type ReferralStats } from './components/PromotionView';
import {
  NotificationView,
  type NotificationItem,
} from './components/NotificationView';
import { AnnouncementModal } from './components/AnnouncementModal';
import { HgniceBottomNav, type NavTabId } from './components/HgniceBottomNav';
import {
  RECENT_WINS_KEY,
  type UserWinItem,
} from './components/ExactLiveHomeSections';
import { VipView } from './components/VipView';
import {
  getCurrentMonthKey,
  getVipTier,
  type VipHistoryItem,
  type VipTierConfig,
} from './lib/vipConfig';
import { RegisterView, type RegisterPayload } from './components/RegisterView';
import {
  NeoXAccountView,
  NeoXHomeView,
  NeoXLoginView,
  NEOX_BANNER_COUNT,
} from './components/NeoXScreens';
import { NeoXDownloadModal } from './components/NeoXDownloadModal';
import {
  NeoXPermissionPopup,
} from './components/NeoXWidgets';
import { ActivityView } from './components/ActivityView';
import { SelfServiceView } from './components/SelfServiceView';
import { ForgotPasswordView } from './components/ForgotPasswordView';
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
import {
  isTrxIdGloballyUsed,
  markTrxIdGloballyUsed,
  normalizeTrxId,
} from './lib/trxGuard';

type Screen =
  | 'login'
  | 'register'
  | 'home'
  | 'account'
  | 'wingo'
  | 'aviator'
  | 'deposit'
  | 'withdraw'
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
  freshNeoXReg?: boolean;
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
const DOWNLOADED_APP_KEY = 'hgnice_app_downloaded_stable_v36';
const FRESH_REG_KEY = 'neox_fresh_reg_v35';
const TRANSACTIONS_KEY = 'hgnice_transactions_v2';
const DAILY_DEPOSIT_LIMIT = 100000;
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
const DEFAULT_AVATAR = `${BASE}assets/neox/neox-avatar.jpg`;
const NEOX_SLIDE_COUNT = NEOX_BANNER_COUNT;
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
        // VIP level on Profile stays locked at 0 (badge display never changes)
        const vipLevel = 0;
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
        const rawAvatar = typeof u.avatar === 'string' ? u.avatar : '';
        const avatar =
          rawAvatar && (rawAvatar.includes('assets/neox/') || rawAvatar.startsWith('data:image/'))
            ? rawAvatar
            : DEFAULT_AVATAR;
        const email = u.email || '';
        if (
          !u.uid ||
          !u.nickname ||
          typeof u.vipLevel !== 'number' ||
          u.vipLevel !== 0 ||
          typeof u.vipExp !== 'number' ||
          typeof u.turnoverRequired !== 'number' ||
          !u.avatar ||
          u.avatar !== avatar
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

function hasFreshRegMarker(): boolean {
  try {
    return localStorage.getItem(FRESH_REG_KEY) === '1';
  } catch {
    return false;
  }
}

function hasAnyFreshRegisteredAccount(): boolean {
  try {
    if (!hasFreshRegMarker()) return false;
    return loadUsers().some((u) => u.freshNeoXReg === true);
  } catch {
    return false;
  }
}

function hasVerifiedDepositForUid(
  depositsList: DepositRecord[],
  uid: string
): boolean {
  if (!uid) return false;
  return depositsList.some(
    (d) =>
      d.status === 'complete' &&
      Number.isFinite(d.amount) &&
      d.amount > 0 &&
      d.userUid === uid
  );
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
    const matched = users.find(
      (u) => u.countryCode === session.countryCode && u.phone === session.phone
    );
    if (!matched || matched.freshNeoXReg !== true || !hasFreshRegMarker()) {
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
  const homeScrollRef = useRef<HTMLDivElement>(null);
  const accountScrollRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);

  const [screen, setScreen] = useState<Screen>(() =>
    hasValidRegisteredSession() ? 'home' : 'register'
  );
  const [returnScreen, setReturnScreen] = useState<Screen>('account');
  const [languageReturnScreen, setLanguageReturnScreen] = useState<Screen>('account');
  const [withdrawInitialView, setWithdrawInitialView] =
    useState<WithdrawSubView>('main');
  const [wingoInitialTab, setWingoInitialTab] = useState<'game' | 'my'>('game');
  const [activeWinGoMode, setActiveWinGoMode] = useState<GameMode>('30s');
  const [dockEl, setDockEl] = useState<HTMLDivElement | null>(null);
  const [signalBoxAlert, setSignalBoxAlert] = useState<SignalBoxAlert | null>(null);
  const triggerSignalBoxAlert = (text: string) => {
    setSignalBoxAlert({ id: Date.now() + Math.random(), text });
  };

  // Shared persisted user preferences, wallet, gifts, and live win feed
  const [lang, setLang] = useState<Lang>(loadLang);
  const [balance, setBalance] = useState<number>(loadBalance);
  const balanceRef = useRef<number>(balance);
  const [depositInitialAmount, setDepositInitialAmount] = useState<string>('100');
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

  // Register invite code (defaults to YJBB5BN, editable to any code)
  const [regInvite, setRegInvite] = useState(() => {
    try {
      const p = new URLSearchParams(window.location.search).get('invite') || '';
      const clean = p.replace(/[^A-Za-z0-9]/g, '').slice(0, 18);
      return clean || DEFAULT_INVITE_CODE;
    } catch {
      return DEFAULT_INVITE_CODE;
    }
  });
  const [usersVersion, setUsersVersion] = useState(0);

  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [accountRefreshing, setAccountRefreshing] = useState(false);
  const [bannerIndex, setBannerIndex] = useState(0);
  const [announcementOpen, setAnnouncementOpen] = useState<boolean>(false);
  const [downloadModalOpen, setDownloadModalOpen] = useState<boolean>(false);
  const [permPopupOpen, setPermPopupOpen] = useState<boolean>(true);

  // Mandatory fresh-registration + mandatory WinGo deposit guard
  useEffect(() => {
    const bn = lang === 'bn';
    if (screen === 'login' && !hasAnyFreshRegisteredAccount()) {
      setAnnouncementOpen(false);
      showToast(
        bn
          ? 'আগে নতুন অ্যাকাউন্ট রেজিস্ট্রেশন করুন, তারপর লগইন করুন।'
          : 'Please register a new account first before logging in.'
      );
      setScreen('register');
      return;
    }
    const isAuthScreen =
      screen === 'register' ||
      screen === 'login' ||
      screen === 'forgot' ||
      screen === 'language';
    if (!isAuthScreen && !hasValidRegisteredSession()) {
      setAnnouncementOpen(false);
      setScreen('register');
      return;
    }
    if (
      screen === 'wingo' &&
      hasValidRegisteredSession() &&
      (!hasVerifiedDepositForUid(deposits, activeProfile.uid) || balance <= 0)
    ) {
      showToast(
        bn
          ? 'উইনগোতে ঢুকতে আগে ডিপোজিট করুন।'
          : 'Please deposit first to enter WinGo.'
      );
      setReturnScreen('home');
      setScreen('deposit');
    }
  }, [screen, deposits, activeProfile.uid, balance, lang]);

  const openWinGoGuarded = (tab: 'game' | 'my', from: Screen) => {
    if (!hasValidRegisteredSession()) {
      setAnnouncementOpen(false);
      showToast(
        isBn
          ? 'খেলার আগে নতুন অ্যাকাউন্ট তৈরি করা বাধ্যতামূলক'
          : 'New account registration is mandatory before playing'
      );
      setScreen('register');
      return;
    }
    if (!hasVerifiedDepositForUid(deposits, activeProfile.uid) || balance <= 0) {
      showToast(
        isBn
          ? 'উইনগোতে ঢুকতে আগে ডিপোজিট করুন।'
          : 'Please deposit first to enter WinGo.'
      );
      setReturnScreen(from === 'wingo' ? 'home' : from);
      setScreen('deposit');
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
      setBannerIndex((prev) => (prev + 1) % NEOX_SLIDE_COUNT);
    }, 3800);
    return () => window.clearInterval(id);
  }, [screen]);

  // Lightweight staggered idle preload of NeoXclub assets for instant previews
  useEffect(() => {
    const priorityBatch = [
      `${BASE}assets/neox/neox-screen-register.jpg`,
      `${BASE}assets/neox/neox-screen-login.jpg`,
      `${BASE}assets/neox/neox-home-header.jpg`,
      `${BASE}assets/neox/neox-home-scroll.jpg`,
      `${BASE}assets/neox/neox-download-pill.png`,
      `${BASE}assets/neox/neox-account-scroll.jpg`,
      `${BASE}assets/neox/neox-nav-home.jpg`,
      `${BASE}assets/neox/neox-nav-activity.jpg`,
      `${BASE}assets/neox/neox-nav-earn.jpg`,
      `${BASE}assets/neox/neox-nav-account.jpg`,
      `${BASE}assets/neox/neox-avatar.jpg`,
      `${BASE}assets/neox/neox-perm-popup.jpg`,
      `${BASE}assets/neox/neox-spin-slices.png`,
      `${BASE}assets/neox/neox-spin-rim.png`,
      `${BASE}assets/neox/neox-logo-header.png`,
      `${BASE}assets/neox/neox-dragon-btn.png`,
      `${BASE}assets/neox/deposit/ico-nagad.png`,
      `${BASE}assets/neox/deposit/ico-bkash.png`,
      `${BASE}assets/neox/deposit/ico-trc20.png`,
      `${BASE}assets/neox/neox-empty-records.png`,
      `${BASE}assets/neox/neox-app-icon.png`,
      `${BASE}assets/neox/banners/banner-1-welcome.webp`,
      `${BASE}assets/neox/banners/banner-2-jackpot.webp`,
      `${BASE}assets/neox/banners/banner-3-tasks.webp`,
      `${BASE}assets/neox/banners/banner-4-comeback.webp`,
      `${BASE}assets/neox/banners/banner-5-nextdep.webp`,
      `${BASE}assets/neox/banners/banner-6-wheel.webp`,
      `${BASE}assets/neox/banners/banner-7-vip.webp`,
      `${BASE}assets/neox/banners/banner-8-7day.webp`,
      `${BASE}assets/neox/avatars/av-1.png`,
      `${BASE}assets/neox/avatars/av-2.jpg`,
      `${BASE}assets/neox/avatars/av-3.png`,
      `${BASE}assets/neox/avatars/av-4.png`,
      `${BASE}assets/neox/avatars/av-5.png`,
      `${BASE}assets/neox/avatars/av-6.png`,
      `${BASE}assets/neox/avatars/av-7.png`,
      `${BASE}assets/neox/avatars/av-8.png`,
    ];
    const secondaryBatches: string[][] = [
      [
        `${BASE}assets/neox/activity/mem-1-rebate.jpg`,
        `${BASE}assets/neox/activity/mem-2-nextdep.jpg`,
        `${BASE}assets/neox/activity/mem-3-spin.jpg`,
        `${BASE}assets/neox/activity/mem-4-tasks.jpg`,
        `${BASE}assets/neox/activity/mem-5-jackpot.jpg`,
        `${BASE}assets/neox/activity/mem-6-aviator.jpg`,
      ],
      [
        `${BASE}assets/neox/support/neox-cs-banner.jpg`,
        `${BASE}assets/neox/neox-notif-empty.jpg`,
        `${BASE}assets/neox/neox-empty-records.png`,
        `${BASE}assets/neox/neox-flag-en.png`,
        `${BASE}assets/neox/neox-flag-bn.png`,
        `${BASE}assets/neox/earn/ico-1.png`,
        `${BASE}assets/neox/earn/ico-2.png`,
        `${BASE}assets/neox/earn/ico-3.png`,
        `${BASE}assets/neox/earn/ico-4.png`,
        `${BASE}assets/neox/earn/ico-5.png`,
        `${BASE}assets/neox/earn/ico-6.png`,
        `${BASE}assets/neox/earn/ico-7.png`,
        `${BASE}assets/neox/earn/ico-8.png`,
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
        `${BASE}assets/wingo-clock-active-hd.png`,
        `${BASE}assets/wingo-clock-inactive-hd.png`,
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
    const safe = Number(Math.max(0, Number.isFinite(next) ? next : balanceRef.current).toFixed(2));
    balanceRef.current = safe;
    setBalance(safe);
    try {
      localStorage.setItem(BALANCE_KEY, String(safe));
    } catch {
      // ignore storage error
    }
  };

  const todayDeposited = useMemo(() => {
    const now = new Date();
    const todayPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')}`;
    return deposits
      .filter(
        (d) =>
          d.status === 'complete' &&
          (!d.userUid || d.userUid === activeProfile.uid) &&
          d.createdAt.startsWith(todayPrefix)
      )
      .reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
  }, [deposits, activeProfile.uid]);

  const handleCreateDeposit = (
    method: PayMethodId,
    channel: string,
    amount: number,
    bonus = 0
  ): DepositRecord | null => {
    if (!Number.isFinite(amount) || amount <= 0) return null;

    const remainingToday = Math.max(0, DAILY_DEPOSIT_LIMIT - todayDeposited);
    if (remainingToday <= 0) {
      showToast(
        isBn
          ? `আজকের সর্বোচ্চ ডিপোজিট লিমিট (৳${DAILY_DEPOSIT_LIMIT.toLocaleString('en-US')}) শেষ হয়ে গেছে।`
          : `Daily deposit limit (৳${DAILY_DEPOSIT_LIMIT.toLocaleString('en-US')}) reached.`
      );
      return null;
    }
    if (amount > remainingToday) {
      showToast(
        isBn
          ? `একদিনে সর্বোচ্চ ৳${DAILY_DEPOSIT_LIMIT.toLocaleString('en-US')} ডিপোজিট করতে পারবেন। আজকে বাকি আছে: ৳${remainingToday.toLocaleString('en-US')}`
          : `Daily deposit limit is ৳${DAILY_DEPOSIT_LIMIT.toLocaleString('en-US')}. Remaining today: ৳${remainingToday.toLocaleString('en-US')}`
      );
      return null;
    }

    const now = new Date();
    const createdAt = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')} ${String(
      now.getHours()
    ).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}:${String(
      now.getSeconds()
    ).padStart(2, '0')}`;

    const record: DepositRecord = {
      id: `${Date.now()}`,
      orderNumber: makeOrderNumber(),
      method,
      channel,
      amount,
      bonus,
      status: 'pending',
      createdAt,
      userUid: activeProfile.uid,
    };
    const nextList = [record, ...deposits].slice(0, 50);
    setDeposits(nextList);
    try {
      localStorage.setItem(DEPOSITS_KEY, JSON.stringify(nextList));
    } catch {
      // ignore storage error
    }
    return record;
  };

  const handleCompleteDeposit = (depositId: string, trxId: string): boolean => {
    const cleanTrx = normalizeTrxId(trxId);
    const target = deposits.find((d) => d.id === depositId);
    if (!target || target.status === 'complete') return false;

    const alreadyUsed = isTrxIdGloballyUsed(cleanTrx, deposits);
    if (!cleanTrx || alreadyUsed) {
      showToast(
        isBn
          ? 'এই Transaction ID ইতিমধ্যেই ব্যবহার করা হয়েছে! একটি ব্যবহৃত TrxID আর কখনোই দ্বিতীয়বার ব্যবহার করা যাবে না।'
          : 'This Transaction ID has already been used! A used TrxID can never be reused regardless of amount or account.'
      );
      return false;
    }

    // Permanently lock this TrxID globally across all accounts & amounts
    markTrxIdGloballyUsed(cleanTrx);

    const amount = target.amount;
    const channel = target.channel;
    const nextList = deposits.map((d) =>
      d.id === depositId ? { ...d, status: 'complete' as const, trxId: cleanTrx } : d
    );
    setDeposits(nextList);
    try {
      localStorage.setItem(DEPOSITS_KEY, JSON.stringify(nextList));
    } catch {
      // ignore storage error
    }

    // Turnover waiver rule: if previous balance < ৳1, old turnover does not stack.
    let awardedBonus = Number(target.bonus) || 0;
    const carryTurnover = balance < 1 ? 0 : activeProfile.turnoverRequired;
    const tier = !activeProfile.firstDepositBonusClaimed
      ? getFirstDepositTierForAmount(amount)
      : null;

    if (tier) {
      awardedBonus = Math.max(awardedBonus, tier.bonus);
      const turnoverAdded = Number((amount * tier.turnoverMult).toFixed(2));
      const nextProfile: ActiveProfile = {
        ...activeProfile,
        turnoverRequired: Number((carryTurnover + turnoverAdded).toFixed(2)),
        firstDepositBonusClaimed: true,
        firstDepositAmount: amount,
      };
      setActiveProfile(nextProfile);
      saveActiveProfileToUsers(nextProfile);
    } else {
      const turnoverAdded = amount;
      const vipDepositPct =
        activeProfile.vipLevel >= 2
          ? getVipTier(activeProfile.vipLevel).depositRewardPct
          : 0;
      const vipDepBonus =
        vipDepositPct > 0
          ? Number(((amount * vipDepositPct) / 100).toFixed(2))
          : 0;
      awardedBonus = Math.max(awardedBonus, vipDepBonus);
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
                  ? `৳${amount.toFixed(2)} ডিপোজিট`
                  : `On ৳${amount.toFixed(2)} deposit`,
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

    const nextBalance = Number((balance + amount + awardedBonus).toFixed(2));
    updateBalance(nextBalance);
    appendTransaction({
      category: 'deposit',
      titleEn: `${channel} Deposit`,
      titleBn: `${channel} ডিপোজিট`,
      detailEn:
        awardedBonus > 0
          ? `TrxID ${trxId} · + bonus ৳${awardedBonus.toFixed(2)}`
          : `TrxID ${trxId}`,
      detailBn:
        awardedBonus > 0
          ? `TrxID ${trxId} · বোনাস ৳${awardedBonus.toFixed(2)}`
          : `TrxID ${trxId}`,
      amount: amount + awardedBonus,
    });
    setUsersVersion((v) => v + 1);

    showToast(
      awardedBonus > 0
        ? isBn
          ? `রসিদ জমা সফল! ৳${amount.toFixed(2)} + ৳${awardedBonus.toFixed(2)} বোনাস যুক্ত হয়েছে`
          : `Receipt submitted! ৳${amount.toFixed(2)} + ৳${awardedBonus.toFixed(2)} bonus credited`
        : isBn
        ? `${channel} ডিপোজিট সফল হয়েছে! ৳${amount.toFixed(2)} যুক্ত হয়েছে`
        : `${channel} deposit complete! ৳${amount.toFixed(2)} credited`
    );
    return true;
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
      isBn ? 'অফলাইন HTML প্রস্তুত হচ্ছে...' : 'Preparing offline NEOXCLUB.html...'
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
      link.download = 'NEOXCLUB.html';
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
          ? 'NEOXCLUB.html সফলভাবে ডাউনলোড শুরু হয়েছে!'
          : 'NEOXCLUB.html download started!'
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
    setDownloadModalOpen(true);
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
      avatar: `${BASE}assets/neox/avatars/av-1.png`,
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

  const maybeShowBonusPopup = (_uid: string) => {
    // Auto popups intentionally disabled for clean NeoXclub flow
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
    if (!matched || matched.freshNeoXReg !== true || !hasFreshRegMarker()) {
      try {
        localStorage.removeItem(SESSION_KEY);
        localStorage.removeItem(REMEMBER_KEY);
      } catch {
        // ignore storage error
      }
      setPassword('');
      setRemember(false);
      showToast(
        isBn
          ? 'আগে নতুন অ্যাকাউন্ট রেজিস্ট্রেশন করুন। পুরোনো অ্যাকাউন্ট দিয়ে লগইন হবে না।'
          : 'Please register a new account first. Old accounts cannot log in.'
      );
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
    setAnnouncementOpen(false);
    setFirstDepModalOpen(false);
    setScreen('home');
  };

  const checkPhoneExists = (code: string, rawPhone: string): boolean => {
    const cleaned = normalizePhone(rawPhone).replace(/^0+/, '');
    if (!cleaned || !hasFreshRegMarker()) return false;
    return loadUsers().some((u) => {
      const uCleaned = normalizePhone(u.phone || '').replace(/^0+/, '');
      return u.freshNeoXReg === true && u.countryCode === code && uCleaned === cleaned;
    });
  };

  const handleRegisterSubmit = (
    payload: RegisterPayload
  ): 'ok' | 'exists' | 'invite' => {
    const cleaned = normalizePhone(payload.phone).replace(/^0+/, '');
    const users = loadUsers();
    const exists =
      hasFreshRegMarker() &&
      users.some((u) => {
        const uCleaned = normalizePhone(u.phone || '').replace(/^0+/, '');
        return (
          u.freshNeoXReg === true &&
          u.countryCode === payload.countryCode &&
          uCleaned === cleaned
        );
      });
    if (exists) {
      return 'exists';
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

    const filteredUsers = users.filter((u) => {
      const uCleaned = normalizePhone(u.phone || '').replace(/^0+/, '');
      return !(u.countryCode === payload.countryCode && uCleaned === cleaned);
    });

    saveUsers([
      ...filteredUsers,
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
        freshNeoXReg: true,
      },
    ]);

    const nowTs = formatNowTimestamp();
    try {
      localStorage.setItem(FRESH_REG_KEY, '1');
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
    setRegInvite(DEFAULT_INVITE_CODE);
    setScreen('home');
    return 'ok';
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
    setScreen('register');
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
      const nextVipLevel = 0;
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

    void leveledUpTo;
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

  const openDepositFrom = (from: Screen, presetAmount?: string) => {
    setReturnScreen(from);
    setDepositInitialAmount(presetAmount || (from === 'aviator' ? '500' : '100'));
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
    <div className="min-h-[100dvh] w-full bg-[#07050C] flex items-stretch md:items-center justify-center md:py-3 md:px-4">
      {/* Mobile viewport shell */}
      <div className="relative flex flex-col w-full max-w-[430px] h-[100dvh] md:h-[min(100dvh-24px,920px)] md:rounded-[28px] md:border md:border-[#2B2B2B] bg-[#131313] overflow-hidden shadow-[0_18px_54px_rgba(0,0,0,0.6)]">
        <div ref={frameRef} className="relative flex-1 min-h-0 w-full overflow-hidden">
        {/* LOGIN PAGE — NeoXclub dark theme */}
        {screen === 'login' && (
          <NeoXLoginView
            lang={lang}
            countryCode={countryCode}
            phone={phone}
            password={password}
            remember={remember}
            showPassword={showPassword}
            onCountryCodeChange={setCountryCode}
            onPhoneChange={(v) => setPhone(normalizePhone(v))}
            onPasswordChange={setPassword}
            onRememberToggle={() => setRemember((prev) => !prev)}
            onShowPasswordToggle={() => setShowPassword((prev) => !prev)}
            onOpenLanguage={() => {
              setLanguageReturnScreen('login');
              setScreen('language');
            }}
            onSubmit={handleLogin}
            onForgotPassword={handleOpenForgotPassword}
            onGoRegister={() => setScreen('register')}
            onSupport={handleSupportClick}
          />
        )}

        {/* REGISTER PAGE — NeoXclub dark theme */}
        {screen === 'register' && (
          <RegisterView
            lang={lang}
            initialCountryCode={countryCode}
            initialInviteCode={regInvite}
            onOpenLanguage={() => {
              setLanguageReturnScreen('register');
              setScreen('language');
            }}
            onCheckPhoneExists={checkPhoneExists}
            onSubmit={handleRegisterSubmit}
            onGoLogin={() => {
              if (!hasAnyFreshRegisteredAccount()) {
                showToast(
                  isBn
                    ? 'আগে নতুন অ্যাকাউন্ট রেজিস্ট্রেশন করুন, তারপর লগইন করুন।'
                    : 'Please register a new account first before logging in.'
                );
                setScreen('register');
                return;
              }
              setScreen('login');
            }}
            onSupport={handleSupportClick}
          />
        )}

        {/* HOME PAGE — NeoXclub dark theme */}
        {screen === 'home' && (
          <div className="relative w-full h-full bg-[#131313]">
            <NeoXHomeView
              lang={lang}
              nickname={activeProfile.nickname}
              avatarSrc={activeProfile.avatar || DEFAULT_AVATAR}
              vipLevel={0}
              balance={balance}
              unreadNotifications={notifications.length}
              appDownloaded={hasDownloadedApp}
              bannerIndex={bannerIndex}
              scrollRef={homeScrollRef}
              onBannerIndexChange={setBannerIndex}
              onSelectLang={handleSelectLang}
              onOpenNotifications={() => setScreen('notification')}
              onOpenDeposit={() => openDepositFrom('home')}
              onOpenWithdraw={() => openWithdrawFrom('home', 'main')}
              onOpenWinGo={() => openWinGoGuarded('game', 'home')}
              onOpenAviator={() => {
                if (!hasValidRegisteredSession()) {
                  setAnnouncementOpen(false);
                  showToast(
                    isBn
                      ? 'খেলার আগে নতুন অ্যাকাউন্ট তৈরি করা বাধ্যতামূলক'
                      : 'New account registration is mandatory before playing'
                  );
                  setScreen('register');
                  return;
                }
                if (!hasVerifiedDepositForUid(deposits, activeProfile.uid) || balance <= 0) {
                  const msg = isBn
                    ? 'এভিয়েটর খেলতে ও সিগন্যাল আনলক করতে সর্বনিম্ন ৳৫০০ ডিপোজিট করুন।'
                    : 'Deposit at least ৳500 to play Aviator & unlock signals.';
                  showToast(msg);
                  triggerSignalBoxAlert(msg);
                  openDepositFrom('home', '500');
                  return;
                }
                // Unlock & start Aviator continuous audio directly inside user click gesture!
                aviatorAudio.unlock();
                aviatorAudio.setMusic(true);
                setScreen('aviator');
              }}
              onOpenAnnouncement={() => setAnnouncementOpen(true)}
              onOpenActivity={() => setScreen('activity')}
              onOpenPromotion={() => {
                setReturnScreen('home');
                setScreen('promotion');
              }}
              onOpenDownload={handleAddToDesktop}
              onOpenProfile={() => setScreen('account')}
              onOpenVip={() => setScreen('vip')}
            />
            <HgniceBottomNav
              active="home"
              lang={lang}
              avatarSrc={activeProfile.avatar || DEFAULT_AVATAR}
              positionClass="absolute inset-x-0 bottom-0"
              onSelect={(t) => handleBottomNav(t, 'home')}
            />
          </div>
        )}

        {/* ACCOUNT PAGE — NeoXclub dark theme */}
        {screen === 'account' && (
          <div className="relative w-full h-full bg-[#131313]">
            <NeoXAccountView
              lang={lang}
              nickname={activeProfile.nickname}
              uid={activeProfile.uid}
              avatarSrc={activeProfile.avatar || DEFAULT_AVATAR}
              vipLevel={0}
              balance={balance}
              refreshing={accountRefreshing}
              unreadNotifications={notifications.length}
              onCopyUid={handleCopyUid}
              onRefreshBalance={handleAccountRefresh}
              onOpenDeposit={() => openDepositFrom('account')}
              onOpenWithdraw={() => openWithdrawFrom('account', 'main')}
              onOpenVip={() => setScreen('vip')}
              onOpenNotifications={() => setScreen('notification')}
              onOpenGifts={() => setScreen('gifts')}
              onOpenTransactions={() => {
                setTxFilter('all');
                setTxReturnScreen('account');
                setScreen('transactions');
              }}
              onOpenGameHistory={() => openWinGoGuarded('my', 'account')}
              onOpenGameStats={() => setScreen('gamestats')}
              onOpenSettings={() => setScreen('settings')}
              onOpenSupport={handleSupportClick}
              onOpenLanguage={() => {
                setLanguageReturnScreen('account');
                setScreen('language');
              }}
              onSaveNickname={handleSaveNickname}
              onSaveAvatar={handleSaveAvatar}
              onLogout={() => setLogoutConfirmOpen(true)}
            />
            <HgniceBottomNav
              active="account"
              lang={lang}
              avatarSrc={activeProfile.avatar || DEFAULT_AVATAR}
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
            deposits={deposits}
            userUid={activeProfile.uid}
            isRegistered={hasValidRegisteredSession()}
            onGoRegister={() => setScreen('register')}
            onBalanceChange={updateBalance}
            onWinRecorded={handleWinRecorded}
            onBetPlaced={handleBetPlaced}
            onBalanceSettled={handleBalanceSettled}
            onBack={() => setScreen('home')}
            onOpenDeposit={() => openDepositFrom('wingo')}
            onOpenWithdraw={() => openWithdrawFrom('wingo', 'main')}
            onSupport={handleSupportClick}
            onModeChange={setActiveWinGoMode}
            onToast={showToast}
          />
        )}

        {/* AVIATOR PAGE */}
        {screen === 'aviator' && (
          <AviatorView
            balance={balance}
            userUid={activeProfile.uid}
            onBalanceChange={updateBalance}
            onBetPlaced={handleBetPlaced}
            onWinRecorded={handleWinRecorded}
            onBack={() => setScreen('home')}
            onOpenDeposit={() => openDepositFrom('aviator')}
            onToast={showToast}
          />
        )}

        {/* DEPOSIT PAGE (Direct instant deposit, daily 100,000 limit) */}
        {screen === 'deposit' && (
          <DepositView
            lang={lang}
            balance={balance}
            withdrawableBalance={activeProfile.turnoverRequired <= 0 ? balance : 0}
            deposits={deposits}
            todayDeposited={todayDeposited}
            dailyLimit={DAILY_DEPOSIT_LIMIT}
            initialAmount={depositInitialAmount}
            onCreateDeposit={handleCreateDeposit}
            onCompleteDeposit={handleCompleteDeposit}
            onBack={() => setScreen(returnScreen)}
            onSupport={handleSupportClick}
            onOpenWithdraw={() => openWithdrawFrom('deposit', 'main')}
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
            onSupport={handleSupportClick}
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
            onBack={() => setScreen(languageReturnScreen)}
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

        {/* EARN / আয় করুন PAGE (Bottom nav tab #4 — NeoXclub exact design) */}
        {screen === 'wallet' && (
          <PromotionView
            lang={lang}
            stats={referralStats}
            avatarSrc={activeProfile.avatar || DEFAULT_AVATAR}
            onBack={() => setScreen(returnScreen === 'wallet' ? 'home' : returnScreen)}
            onOpenGifts={() => setScreen('gifts')}
            onSupport={handleSupportClick}
            onBottomNav={(t) => handleBottomNav(t, 'wallet')}
            onToast={showToast}
          />
        )}

        {/* SPIN WHEEL / আমন্ত্রণ চাকা PAGE (Center glowing wheel button) */}
        {screen === 'promotion' && (
          <SpinWheelView
            lang={lang}
            uid={activeProfile.uid}
            nickname={activeProfile.nickname}
            avatarSrc={activeProfile.avatar || DEFAULT_AVATAR}
            inviteCode={referralStats.inviteCode}
            onCreditBalance={(amount, label) => {
              const nextBalance = Number((balanceRef.current + amount).toFixed(2));
              updateBalance(nextBalance);
              appendTransaction({
                category: 'bonus',
                titleEn: 'Invitation Wheel Cash Out',
                titleBn: label,
                detailEn: 'Transferred from Invitation Wheel pool',
                detailBn: 'আমন্ত্রণ চাকা থেকে ব্যালেন্সে যুক্ত হয়েছে',
                amount,
              });
            }}
            onOpenEarn={() => {
              setReturnScreen('promotion');
              setScreen('wallet');
            }}
            onBack={() => setScreen(returnScreen === 'promotion' ? 'home' : returnScreen)}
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
            totalDeposited={deposits
              .filter((d) => d.status === 'complete')
              .reduce((sum, d) => sum + d.amount, 0)}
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
            claimableRebate={bonusState.unclaimedRebate}
            onClaimRebate={handleClaimRebate}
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


        {/* LOGOUT WARNING MODAL — exact NeoXclub dark style */}
        {logoutConfirmOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={isBn ? 'সতর্কতা' : 'Warning'}
            className="fixed md:absolute inset-0 z-50 bg-black/65 flex items-center justify-center px-6"
            onClick={() => setLogoutConfirmOpen(false)}
          >
            <div
              className="w-full max-w-[330px] bg-[#1F1F1F] border border-[#2B2B2E] rounded-[16px] px-6 pt-7 pb-6 text-center shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <h2 className="text-[20px] font-bold text-white leading-tight">
                {isBn ? 'সতর্কতা' : 'Warning'}
              </h2>

              <p className="mt-3 text-[15px] text-[#C8C8CE] leading-relaxed">
                {isBn
                  ? 'আপনি কি নিশ্চিত যে আপনি লগ আউট করতে চান?'
                  : 'Are you sure you want to logout'}
              </p>

              <div className="mt-7 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setLogoutConfirmOpen(false);
                    handleLogout();
                  }}
                  className="flex-1 h-[44px] rounded-full bg-[#EE7B43] text-white text-[15px] font-medium cursor-pointer active:scale-[0.98] transition-transform"
                >
                  {isBn ? 'লগ আউট' : 'Logout'}
                </button>
                <button
                  type="button"
                  onClick={() => setLogoutConfirmOpen(false)}
                  className="flex-1 h-[44px] rounded-full text-white text-[15px] font-medium cursor-pointer active:scale-[0.98] transition-transform"
                  style={{
                    background:
                      'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
                  }}
                >
                  {isBn ? 'বাতিল' : 'Cancel'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Exact NeoXclub App Download bottom-sheet modal (7dc52b24.jpg) */}
        {downloadModalOpen && (
          <NeoXDownloadModal
            lang={lang}
            hasDownloadedApp={hasDownloadedApp}
            isDownloading={isDownloadingApp}
            downloadProgress={downloadProgress}
            onDownloadOnce={handleDownloadAppOnce}
            onSupport={handleSupportClick}
            onClose={() => setDownloadModalOpen(false)}
          />
        )}

        {/* Notification permission prompt shown immediately ONLY on login/register screens; silently dismisses on Allow or X */}
        {permPopupOpen && (screen === 'login' || screen === 'register') && (
          <NeoXPermissionPopup
            onAllow={() => {
              setPermPopupOpen(false);
            }}
            onDismiss={() => {
              setPermPopupOpen(false);
            }}
          />
        )}

        {/* PLATFORM NAME CHANGE ANNOUNCEMENT POPUP (3533bc9d.jpg) */}
        {announcementOpen && screen === 'home' && (
          <AnnouncementModal
            lang={lang}
            onConfirm={() => {
              setAnnouncementOpen(false);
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

        {/* Floating old-club circular support button intentionally removed for NeoXclub */}

        {/* Animated center-screen feedback message */}
        {toast && (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-none animate-popup-bounce absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-[70] w-[82%] max-w-[320px] rounded-xl bg-[#1A1626]/95 border border-[#A855F7]/45 text-white text-[14px] font-semibold leading-relaxed px-5 py-3.5 text-center shadow-[0_14px_36px_rgba(0,0,0,0.55)]"
          >
            {toast.text}
          </div>
        )}
        {/* Exact NeoXclub Dragon X Signal Box + Floating Orb + Bottom Dock */}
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
          isAuthenticated={
            hasValidRegisteredSession() &&
            screen !== 'login' &&
            screen !== 'register' &&
            screen !== 'forgot'
          }
          uid={activeProfile.uid}
          deposits={deposits}
          signalBoxAlert={signalBoxAlert}
          onGoRegister={(notice) => {
            triggerSignalBoxAlert(notice);
            setScreen('register');
          }}
          onGoDeposit={(preset) => openDepositFrom(screen, preset || (screen === 'aviator' ? '500' : '100'))}
          onToast={showToast}
        />
        </div>
        <div ref={setDockEl} className="shrink-0 w-full z-40" />
      </div>
    </div>
  );
}

export default App;
