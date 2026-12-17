/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronUp,
  Eye,
  EyeOff,
  Lock,
  Smartphone,
  Tag,
} from 'lucide-react';

type PageView = 'login' | 'register';

interface ToastState {
  title?: string;
  message: string;
}

interface CountryOption {
  code: string;
  label: string;
}

interface StoredAccount {
  phone: string;
  countryCode: string;
  password: string;
  inviteCode?: string;
  createdAt: number;
}

interface DragOrigin {
  pointerId: number;
  startClientX: number;
  startClientY: number;
  startLeft: number;
  startTop: number;
  moved: boolean;
}

const COUNTRY_OPTIONS: CountryOption[] = [
  { code: '+880', label: 'Bangladesh (বাংলাদেশ)' },
  { code: '+91', label: 'India (भारत)' },
  { code: '+92', label: 'Pakistan (پاکستان)' },
];

const REMEMBER_STORAGE_KEY = 'hgnice_remember_v1';
const USERS_STORAGE_KEY = 'hgnice_users_v1';
const DEFAULT_INVITE_CODE = '45555909939';

/**
 * Normalizes mobile numbers based on selected country code.
 * - For +880: validates Bangladesh mobile operators (013-019 / 13-19)
 * - For +91 / +92: validates 10-digit mobile numbers
 */
function normalizePhone(raw: string, countryCode: string): string | null {
  const digits = raw.replace(/[^\d]/g, '');

  if (countryCode === '+880') {
    let local = digits;
    if (local.startsWith('880')) {
      local = local.slice(3);
    }
    if (local.startsWith('1') && local.length === 10) {
      local = `0${local}`;
    }
    if (/^01[3-9]\d{8}$/.test(local)) {
      return `+880${local.slice(1)}`;
    }
    return null;
  }

  const trimmed = digits.startsWith('0') ? digits.slice(1) : digits;
  if (/^\d{10}$/.test(trimmed)) {
    return `${countryCode}${trimmed}`;
  }
  return null;
}

function isValidRegisterPassword(code: string): boolean {
  const trimmed = code.trim();
  return trimmed.length >= 8 && trimmed.length <= 64 && !/\s/.test(trimmed);
}

function isValidLoginPassword(code: string): boolean {
  const trimmed = code.trim();
  return trimmed.length >= 1 && trimmed.length <= 64 && !/\s/.test(trimmed);
}

function loadStoredAccounts(): StoredAccount[] {
  try {
    const raw = localStorage.getItem(USERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveStoredAccount(account: StoredAccount): void {
  try {
    const existing = loadStoredAccounts().filter((item) => item.phone !== account.phone);
    existing.push(account);
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(existing));
  } catch {
    // Ignore storage quota errors
  }
}

export default function App() {
  const [page, setPage] = useState<PageView>('login');

  // Login state
  const [countryCode, setCountryCode] = useState('+880');
  const [countryMenuOpen, setCountryMenuOpen] = useState(false);
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberPassword, setRememberPassword] = useState(false);

  // Register state
  const [regCountryCode, setRegCountryCode] = useState('+880');
  const [regCountryMenuOpen, setRegCountryMenuOpen] = useState(false);
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [showRegPassword, setShowRegPassword] = useState(false);
  const [regConfirmPassword, setRegConfirmPassword] = useState('');
  const [showRegConfirmPassword, setShowRegConfirmPassword] = useState(false);
  const [inviteCode, setInviteCode] = useState(DEFAULT_INVITE_CODE);
  const [agreedPrivacy, setAgreedPrivacy] = useState(false);

  // Draggable Support icon state (relative to containerRef)
  const [supportPos, setSupportPos] = useState<{ x: number; y: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const supportBtnRef = useRef<HTMLButtonElement>(null);
  const dragOriginRef = useRef<DragOrigin | null>(null);

  // 3-second dark warning toast
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const loginCountryRef = useRef<HTMLDivElement>(null);
  const regCountryRef = useRef<HTMLDivElement>(null);

  const isLoginReady = phoneNumber.trim().length > 0 && password.length > 0;
  const isRegisterReady =
    regPhone.trim().length > 0 &&
    regPassword.length > 0 &&
    regConfirmPassword.length > 0 &&
    agreedPrivacy;

  // Load remembered mobile & password
  useEffect(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          countryCode?: string;
          phoneNumber?: string;
          password?: string;
        };
        if (parsed.countryCode) setCountryCode(parsed.countryCode);
        if (parsed.phoneNumber) setPhoneNumber(parsed.phoneNumber);
        if (parsed.password) setPassword(parsed.password.slice(0, 64));
        setRememberPassword(true);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  useEffect(() => {
    const handleOutside = (event: MouseEvent) => {
      if (loginCountryRef.current && !loginCountryRef.current.contains(event.target as Node)) {
        setCountryMenuOpen(false);
      }
      if (regCountryRef.current && !regCountryRef.current.contains(event.target as Node)) {
        setRegCountryMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showTimedToast = (nextToast: ToastState) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(nextToast);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 3000);
  };

  const navigateTo = (target: PageView) => {
    setCountryMenuOpen(false);
    setRegCountryMenuOpen(false);
    setSupportPos(null);
    setPage(target);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  const handleToggleRemember = () => {
    setRememberPassword((prev) => {
      const next = !prev;
      if (!next) {
        try {
          localStorage.removeItem(REMEMBER_STORAGE_KEY);
        } catch {
          // Ignore storage error
        }
      }
      return next;
    });
  };

  const handleLoginClick = () => {
    if (!isLoginReady) return;

    const normalizedPhone = normalizePhone(phoneNumber, countryCode);
    const trimmedPassword = password.trim();

    try {
      if (rememberPassword) {
        localStorage.setItem(
          REMEMBER_STORAGE_KEY,
          JSON.stringify({ countryCode, phoneNumber, password }),
        );
      } else {
        localStorage.removeItem(REMEMBER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage error
    }

    if (!normalizedPhone || !isValidLoginPassword(trimmedPassword)) {
      showTimedToast({
        title: 'Error: 147',
        message: 'Wrong account or password',
      });
      return;
    }

    const accounts = loadStoredAccounts();
    const matched = accounts.find(
      (acc) => acc.phone === normalizedPhone && acc.password === trimmedPassword,
    );

    if (matched) {
      showTimedToast({
        message: 'Login successful',
      });
      return;
    }

    showTimedToast({
      title: 'Error: 147',
      message: 'Wrong account or password',
    });
  };

  const handleRegisterClick = () => {
    const normalizedPhone = normalizePhone(regPhone, regCountryCode);
    if (!normalizedPhone) {
      showTimedToast({
        message: 'Please enter the correct phone number',
      });
      return;
    }

    if (!isValidRegisterPassword(regPassword)) {
      showTimedToast({
        message: 'Please enter at least 8 characters',
      });
      return;
    }

    if (regPassword !== regConfirmPassword) {
      showTimedToast({
        message: 'The two passwords do not match',
      });
      return;
    }

    if (!agreedPrivacy) {
      showTimedToast({
        message: 'Please agree to Privacy Agreement',
      });
      return;
    }

    saveStoredAccount({
      phone: normalizedPhone,
      countryCode: regCountryCode,
      password: regPassword.trim(),
      inviteCode: inviteCode.trim(),
      createdAt: Date.now(),
    });

    setCountryCode(regCountryCode);
    setPhoneNumber(regPhone.trim());
    setPassword('');
    showTimedToast({
      message: 'Registration successful',
    });
    navigateTo('login');
  };

  // Draggable Support Icon handlers (pointer events work on mouse and mobile touch)
  const handleSupportPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    const btn = supportBtnRef.current;
    const container = containerRef.current;
    if (!btn || !container) return;

    e.preventDefault();
    btn.setPointerCapture(e.pointerId);

    const startLeft = supportPos ? supportPos.x : btn.offsetLeft;
    const startTop = supportPos ? supportPos.y : btn.offsetTop;

    dragOriginRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startLeft,
      startTop,
      moved: false,
    };
  };

  const handleSupportPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const origin = dragOriginRef.current;
    const btn = supportBtnRef.current;
    const container = containerRef.current;
    if (!origin || origin.pointerId !== e.pointerId || !btn || !container) return;

    const dx = e.clientX - origin.startClientX;
    const dy = e.clientY - origin.startClientY;

    if (!origin.moved && Math.hypot(dx, dy) >= 5) {
      origin.moved = true;
    }

    if (origin.moved) {
      const padding = 6;
      const maxX = Math.max(padding, container.clientWidth - btn.offsetWidth - padding);
      const maxY = Math.max(padding, container.clientHeight - btn.offsetHeight - padding);
      const nextX = Math.min(maxX, Math.max(padding, origin.startLeft + dx));
      const nextY = Math.min(maxY, Math.max(padding, origin.startTop + dy));
      setSupportPos({ x: nextX, y: nextY });
    }
  };

  const handleSupportPointerEnd = (e: React.PointerEvent<HTMLButtonElement>) => {
    const origin = dragOriginRef.current;
    const btn = supportBtnRef.current;
    if (!origin || origin.pointerId !== e.pointerId) return;

    if (btn && btn.hasPointerCapture(e.pointerId)) {
      btn.releasePointerCapture(e.pointerId);
    }

    const wasClick = !origin.moved;
    dragOriginRef.current = null;

    if (wasClick) {
      showTimedToast({
        message: 'Please contact customer service',
      });
    }
  };

  return (
    <div className="min-h-dvh w-full bg-[#F7F8FF] flex justify-center items-start overscroll-y-contain">
      <div
        ref={containerRef}
        className={`relative w-full max-w-[440px] ${
          page === 'login' ? 'aspect-[1071/2159]' : 'min-h-dvh bg-[#F7F8FF] flex flex-col'
        } select-none overflow-hidden sm:shadow-[0_8px_30px_rgba(0,0,0,0.08)]`}
      >
        {page === 'login' ? (
          <>
            {/* HGNICE Login background image */}
            <img
              src={`${import.meta.env.BASE_URL}assets/aistudio/Screenshot_____-__-__-__-__-__-____org.telegram.messenger_04cbeb25.png`}
              alt="HGNICE Log in"
              draggable={false}
              className="w-full h-full object-cover block pointer-events-none"
            />

            {/* Cover left mobile edge handle next to password/remember row so it blends cleanly */}
            <div
              aria-hidden="true"
              className="absolute left-0 top-[56%] w-[3.2%] h-[18%] bg-[#F7F8FF] pointer-events-none z-10"
            />

            {/* Cover bottom mobile navigation bar cleanly */}
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-[1.8%] bg-[#F7F8FF] pointer-events-none z-10"
            />

            {/* Country Code Selector (+880) + Dropdown */}
            <div ref={loginCountryRef}>
              <button
                type="button"
                onClick={() => setCountryMenuOpen((prev) => !prev)}
                aria-label="Select country code"
                className={`absolute left-[5.32%] top-[36.45%] w-[25.12%] h-[5.88%] rounded-[10px] px-3 flex items-center justify-between outline-none ring-0 cursor-pointer z-20 ${
                  countryMenuOpen || countryCode !== '+880'
                    ? 'bg-white text-[#5B6373]'
                    : 'bg-transparent text-transparent'
                }`}
              >
                {(countryMenuOpen || countryCode !== '+880') && (
                  <>
                    <span className="text-[15px] tabular-nums">{countryCode}</span>
                    {countryMenuOpen ? (
                      <ChevronUp className="w-[18px] h-[18px] text-[#7D8594] shrink-0" />
                    ) : (
                      <ChevronDown className="w-[18px] h-[18px] text-[#7D8594] shrink-0" />
                    )}
                  </>
                )}
              </button>

              {countryMenuOpen && (
                <div className="absolute left-[5.32%] top-[42.90%] w-[89.54%] rounded-[10px] bg-white shadow-[0_8px_24px_rgba(15,23,42,0.12)] overflow-hidden z-40">
                  {COUNTRY_OPTIONS.map((option) => {
                    const selected = option.code === countryCode;
                    return (
                      <button
                        key={option.code}
                        type="button"
                        onClick={() => {
                          setCountryCode(option.code);
                          setCountryMenuOpen(false);
                        }}
                        className={`w-full h-[52px] px-5 flex items-center text-left text-[15.5px] transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#F95959] text-white'
                            : 'bg-white text-[#6D7685] hover:bg-slate-50'
                        }`}
                      >
                        <span className="w-[68px] shrink-0 tabular-nums">
                          {option.code}
                        </span>
                        <span>{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Interactive Phone Number Input (clean white box, allows leading 0) */}
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              aria-label="Phone number"
              placeholder="Please enter the phone number"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(e.target.value.replace(/[^\d\s+-]/g, ''))}
              className="absolute left-[32.21%] top-[36.45%] w-[62.65%] h-[5.88%] rounded-[10px] bg-white pl-[3.5%] pr-3 text-[15px] text-[#1E2433] placeholder:text-[#9FA6B3] caret-[#F95959] outline-none ring-0 focus:outline-none focus:ring-0"
            />

            {/* Interactive Password Input (clean white box) */}
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              aria-label="Password"
              placeholder="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  handleLoginClick();
                }
              }}
              className="absolute left-[5.32%] top-[51.13%] w-[80.10%] h-[5.88%] rounded-l-[10px] bg-white pl-[3.6%] pr-2 text-[15px] text-[#1E2433] placeholder:text-[#9FA6B3] caret-[#F95959] outline-none ring-0 focus:outline-none focus:ring-0"
            />

            {/* Eye toggle */}
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute left-[85.42%] top-[51.13%] w-[8.51%] h-[5.88%] rounded-r-[10px] bg-white text-[#A2A9B6] flex items-center justify-center outline-none ring-0 focus:outline-none focus:ring-0 cursor-pointer"
            >
              {showPassword ? (
                <Eye className="w-[21px] h-[21px] stroke-[1.7]" />
              ) : (
                <EyeOff className="w-[21px] h-[21px] stroke-[1.7]" />
              )}
            </button>

            {/* Remember password circular checkmark + label hitbox */}
            <button
              type="button"
              onClick={handleToggleRemember}
              aria-label="Remember password"
              aria-pressed={rememberPassword}
              className="absolute left-[4.8%] top-[59.10%] w-[38%] h-[3.80%] bg-transparent outline-none ring-0 cursor-pointer z-10"
            >
              <span
                className={`absolute left-[0.89%] top-[18.30%] w-[13.52%] aspect-square rounded-full flex items-center justify-center ${
                  rememberPassword
                    ? 'bg-[#F95959] text-white'
                    : 'bg-[#F7F8FF] border border-[#C6CCD6]'
                }`}
              >
                {rememberPassword && <Check className="w-[66%] h-[66%] stroke-[3]" />}
              </span>
            </button>

            {/* Log in button (inactive gray when empty, coral gradient when ready) */}
            <button
              type="button"
              onClick={handleLoginClick}
              className={`absolute left-[11.11%] top-[66.28%] w-[78.06%] h-[5.33%] rounded-full z-10 text-white text-[17px] font-bold tracking-[0.06em] flex items-center justify-center outline-none ring-0 cursor-pointer ${
                isLoginReady
                  ? 'bg-[linear-gradient(90deg,#F95A5A_0%,#FC7973_50%,#FF988C_100%)]'
                  : 'bg-[#CDCFDD]'
              }`}
            >
              Log in
            </button>

            {/* Register button hitbox -> opens HGNICE Register page */}
            <button
              type="button"
              onClick={() => navigateTo('register')}
              aria-label="Register"
              className="absolute left-[11.11%] top-[74.29%] w-[78.06%] h-[5.33%] rounded-full bg-transparent outline-none ring-0 cursor-pointer z-10"
            />

            {/* Cover static baked-in support icon so dragging does not leave a duplicate behind */}
            <div
              aria-hidden="true"
              className="absolute left-[82.0%] top-[82.5%] w-[16.2%] h-[8.5%] bg-[#F7F8FF] pointer-events-none z-10"
            />
          </>
        ) : (
          /* HGNICE Register Page */
          <>
            <header className="bg-[linear-gradient(90deg,#F95A5A_0%,#FC7973_50%,#FF988C_100%)] text-white px-4 pt-3 pb-5">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => navigateTo('login')}
                  aria-label="Back to Log in"
                  className="w-8 h-8 flex items-center justify-start text-white cursor-pointer"
                >
                  <ChevronLeft className="w-6 h-6 stroke-[2.2]" />
                </button>

                {/* HGNICE text wordmark */}
                <div className="text-[22px] font-black italic tracking-[-0.02em] leading-none">
                  HGNICE
                </div>

                {/* Language badge */}
                <div className="flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-5 h-5 rounded-full bg-white/95 flex items-center justify-center text-[12px] leading-none shadow-xs"
                  >
                    🇺🇸
                  </span>
                  <span className="text-[14px] font-medium">EN</span>
                </div>
              </div>

              <div className="mt-4 px-1">
                <h1 className="text-[18px] font-bold tracking-[0.01em]">Register</h1>
                <p className="mt-1 text-[12.5px] leading-[1.35] text-white/92">
                  Please register by phone number or email
                </p>
              </div>
            </header>

            <div className="bg-[#F7F8FF] pt-3 px-4">
              <div className="border-b border-[#E3E5EA] flex flex-col items-center">
                <div className="w-6 h-6 rounded-[4px] bg-[#F95959] text-white flex items-center justify-center">
                  <Smartphone className="w-4 h-4" />
                </div>
                <span className="mt-1.5 pb-2 text-[15px] font-semibold text-[#F95959] border-b-2 border-[#F95959] px-6">
                  Register your phone
                </span>
              </div>
            </div>

            <div className="flex-1 px-5 pt-5 pb-9 space-y-5">
              {/* Phone Number */}
              <div ref={regCountryRef} className="relative">
                <div className="flex items-center gap-2 mb-2.5">
                  <div className="w-5 h-5 rounded-[4px] bg-[#F95959] text-white flex items-center justify-center shrink-0">
                    <Smartphone className="w-3.5 h-3.5" />
                  </div>
                  <span className="text-[15.5px] font-medium text-[#1E2433]">Phone number</span>
                </div>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => setRegCountryMenuOpen((prev) => !prev)}
                    aria-label="Select country code"
                    className="w-[27%] h-[48px] rounded-[10px] bg-white px-3 flex items-center justify-between text-[15px] text-[#5B6373] cursor-pointer outline-none"
                  >
                    <span className="tabular-nums">{regCountryCode}</span>
                    {regCountryMenuOpen ? (
                      <ChevronUp className="w-4 h-4 text-[#7D8594] shrink-0" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-[#7D8594] shrink-0" />
                    )}
                  </button>

                  <input
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    aria-label="Phone number"
                    placeholder="Please enter the phone number"
                    value={regPhone}
                    onChange={(e) => setRegPhone(e.target.value.replace(/[^\d\s+-]/g, ''))}
                    className="flex-1 h-[48px] rounded-[10px] bg-white px-4 text-[15px] text-[#1E2433] placeholder:text-[#9FA6B3] caret-[#F95959] outline-none"
                  />
                </div>

                {regCountryMenuOpen && (
                  <div className="absolute left-0 right-0 top-[82px] rounded-[10px] bg-white shadow-[0_8px_24px_rgba(15,23,42,0.12)] overflow-hidden z-40">
                    {COUNTRY_OPTIONS.map((option) => {
                      const selected = option.code === regCountryCode;
                      return (
                        <button
                          key={option.code}
                          type="button"
                          onClick={() => {
                            setRegCountryCode(option.code);
                            setRegCountryMenuOpen(false);
                          }}
                          className={`w-full h-[50px] px-5 flex items-center text-left text-[15px] transition-colors cursor-pointer ${
                            selected
                              ? 'bg-[#F95959] text-white'
                              : 'bg-white text-[#6D7685] hover:bg-slate-50'
                          }`}
                        >
                          <span className="w-[68px] shrink-0 tabular-nums">{option.code}</span>
                          <span>{option.label}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Set Password */}
              <div>
                <div className="flex items-center gap-2 mb-2.5">
                  <Lock className="w-5 h-5 text-[#F95959] shrink-0" />
                  <span className="text-[15.5px] font-medium text-[#1E2433]">Set password</span>
                </div>
                <div className="h-[48px] rounded-[10px] bg-white flex items-center pr-2">
                  <input
                    type={showRegPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    aria-label="Set password"
                    placeholder="Set password"
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value.replace(/\s/g, '').slice(0, 64))}
                    className="flex-1 h-full bg-transparent pl-4 pr-2 text-[15px] text-[#1E2433] placeholder:text-[#9FA6B3] caret-[#F95959] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword((prev) => !prev)}
                    aria-label={showRegPassword ? 'Hide password' : 'Show password'}
                    className="w-9 h-9 flex items-center justify-center text-[#A2A9B6] cursor-pointer"
                  >
                    {showRegPassword ? (
                      <Eye className="w-[20px] h-[20px] stroke-[1.7]" />
                    ) : (
                      <EyeOff className="w-[20px] h-[20px] stroke-[1.7]" />
                    )}
                  </button>
                </div>
              </div>

              {/* Confirm Password */}
              <div>
                <div className="flex items-center gap-2 mb-2.5">
                  <Lock className="w-5 h-5 text-[#F95959] shrink-0" />
                  <span className="text-[15.5px] font-medium text-[#1E2433]">Confirm password</span>
                </div>
                <div className="h-[48px] rounded-[10px] bg-white flex items-center pr-2">
                  <input
                    type={showRegConfirmPassword ? 'text' : 'password'}
                    autoComplete="new-password"
                    aria-label="Confirm password"
                    placeholder="Confirm password"
                    value={regConfirmPassword}
                    onChange={(e) =>
                      setRegConfirmPassword(e.target.value.replace(/\s/g, '').slice(0, 64))
                    }
                    className="flex-1 h-full bg-transparent pl-4 pr-2 text-[15px] text-[#1E2433] placeholder:text-[#9FA6B3] caret-[#F95959] outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegConfirmPassword((prev) => !prev)}
                    aria-label={
                      showRegConfirmPassword ? 'Hide confirm password' : 'Show confirm password'
                    }
                    className="w-9 h-9 flex items-center justify-center text-[#A2A9B6] cursor-pointer"
                  >
                    {showRegConfirmPassword ? (
                      <Eye className="w-[20px] h-[20px] stroke-[1.7]" />
                    ) : (
                      <EyeOff className="w-[20px] h-[20px] stroke-[1.7]" />
                    )}
                  </button>
                </div>
              </div>

              {/* Invite Code */}
              <div>
                <div className="flex items-center gap-2 mb-2.5">
                  <Tag className="w-5 h-5 text-[#F95959] shrink-0" />
                  <span className="text-[15.5px] font-medium text-[#1E2433]">Invite code</span>
                </div>
                <input
                  type="text"
                  aria-label="Invite code"
                  placeholder="Please enter the invitation code"
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  className="w-full h-[48px] rounded-[10px] bg-white px-4 text-[15px] text-[#1E2433] placeholder:text-[#9FA6B3] caret-[#F95959] outline-none"
                />
              </div>

              {/* Privacy Agreement */}
              <button
                type="button"
                onClick={() => setAgreedPrivacy((prev) => !prev)}
                aria-label="I have read and agree Privacy Agreement"
                aria-pressed={agreedPrivacy}
                className="flex items-center gap-2.5 text-left cursor-pointer pt-1"
              >
                <span
                  className={`w-[20px] h-[20px] rounded-full flex items-center justify-center shrink-0 transition-colors ${
                    agreedPrivacy
                      ? 'bg-[#F95959] text-white border border-[#F95959]'
                      : 'bg-white border border-[#C6CCD6]'
                  }`}
                >
                  {agreedPrivacy && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </span>
                <span className="text-[13.5px] text-[#7D8594]">
                  I have read and agree{' '}
                  <span className="text-[#F95959]">【Privacy Agreement】</span>
                </span>
              </button>

              {/* Register & Back to Login Buttons */}
              <div className="pt-2 px-5 space-y-4">
                <button
                  type="button"
                  onClick={handleRegisterClick}
                  className={`w-full h-[46px] rounded-full text-[17px] font-bold tracking-[0.04em] transition-colors cursor-pointer ${
                    isRegisterReady
                      ? 'bg-[linear-gradient(90deg,#F95A5A_0%,#FC7973_50%,#FF988C_100%)] text-white'
                      : 'bg-[#CDCFDD] text-white'
                  }`}
                >
                  Register
                </button>

                <button
                  type="button"
                  onClick={() => navigateTo('login')}
                  className="w-full h-[46px] rounded-full border border-[#F95959] bg-white text-[15px] text-[#7D8594] flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <span>I have an account</span>
                  <span className="font-bold text-[#F95959]">Login</span>
                </button>
              </div>
            </div>

          </>
        )}

        {/* Draggable Customer Service / Support Icon (exact original HGNICE graphic) */}
        <button
          ref={supportBtnRef}
          type="button"
          aria-label="Customer support"
          onPointerDown={handleSupportPointerDown}
          onPointerMove={handleSupportPointerMove}
          onPointerUp={handleSupportPointerEnd}
          onPointerCancel={handleSupportPointerEnd}
          style={supportPos ? { left: `${supportPos.x}px`, top: `${supportPos.y}px` } : undefined}
          className={`absolute ${
            supportPos
              ? ''
              : page === 'login'
                ? 'left-[82.54%] top-[83.09%]'
                : 'right-4 bottom-6'
          } w-[15.03%] min-w-[52px] max-w-[68px] aspect-square rounded-full bg-transparent p-0 flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing z-30 outline-none ring-0`}
        >
          <img
            src={`${import.meta.env.BASE_URL}assets/hgnice-support-icon.png`}
            alt="Customer support"
            draggable={false}
            className="w-full h-full object-contain block pointer-events-none select-none"
          />
        </button>
      </div>

      {/* 3-Second Dark Translucent Warning Toast */}
      {toast && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed left-1/2 top-[48%] -translate-x-1/2 -translate-y-1/2 z-50 w-[62%] max-w-[272px] rounded-[10px] bg-black/68 px-5 py-5 text-white flex flex-col items-center text-center pointer-events-none"
        >
          <svg
            viewBox="0 0 12 32"
            fill="none"
            className="w-[8px] h-[22px] mb-2.5 shrink-0"
            aria-hidden="true"
          >
            <rect x="4" y="1" width="4" height="19" rx="1.5" fill="white" />
            <circle cx="6" cy="27.5" r="2.3" fill="white" />
          </svg>

          {toast.title && (
            <p className="text-[15px] leading-[1.38] font-normal tracking-[0.01em]">
              {toast.title}
            </p>
          )}
          <p className="text-[15px] leading-[1.38] font-normal tracking-[0.01em]">
            {toast.message}
          </p>
        </div>
      )}
    </div>
  );
}
