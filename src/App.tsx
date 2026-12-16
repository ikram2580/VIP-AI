/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, ChevronUp, Eye } from 'lucide-react';
import AdminPanel from './AdminPanel';
import { saveSubmissionToFirestore, updatePresenceInFirestore } from './firebase';

type PageView = 'login' | 'register';

interface ToastState {
  title?: string;
  message: string;
}

interface CountryOption {
  code: string;
  label: string;
}

const COUNTRY_OPTIONS: CountryOption[] = [
  { code: '+880', label: 'Bangladesh (বাংলাদেশ)' },
  { code: '+91', label: 'India (भारत)' },
  { code: '+92', label: 'Pakistan (پاکستان)' },
];

const REMEMBER_STORAGE_KEY = 'ckwin_remember_v1';
const CLIENT_ID_STORAGE_KEY = 'ckwin_client_id_v1';
const DEFAULT_INVITE_CODE = '45555909939';

function isAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  const path = window.location.pathname.replace(/\/+$/, '');
  const hash = window.location.hash.toLowerCase();
  const search = new URLSearchParams(window.location.search);
  return path.endsWith('/admin') || hash === '#/admin' || search.get('view') === 'admin';
}

function getOrCreateClientId(): string {
  try {
    const existing = sessionStorage.getItem(CLIENT_ID_STORAGE_KEY);
    if (existing) return existing;
    const created =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `c_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(CLIENT_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return `c_${Date.now()}`;
  }
}

/**
 * Normalizes mobile numbers based on selected country code.
 * - For +880: no leading 0 allowed; must start with 1 and be 10 digits (13-19 operators)
 * - For +91 / +92: 10-digit mobile numbers without leading 0
 */
function normalizePhone(raw: string, countryCode: string): string | null {
  const digits = raw.replace(/[^\d]/g, '');

  if (countryCode === '+880') {
    if (/^1\d{9}$/.test(digits)) {
      return `+880${digits}`;
    }
    return null;
  }

  if (/^[1-9]\d{9}$/.test(digits)) {
    return `${countryCode}${digits}`;
  }
  return null;
}

/**
 * Code / Password logic:
 * - Minimum 8 characters
 * - English letters only OR English letters + digits combined (no digits-only, no symbols/icons/other languages)
 */
function isValidUserCode(code: string): boolean {
  return /^(?=.*[A-Za-z])[A-Za-z0-9]{8,}$/.test(code.trim());
}

function sanitizePhoneInput(raw: string, _cc: string): string {
  return raw.replace(/[^\d]/g, '').slice(0, 11);
}

function sanitizeCodeInput(raw: string): string {
  return raw.replace(/[^A-Za-z0-9]/g, '').slice(0, 64);
}

export default function App() {
  const [isAdminView, setIsAdminView] = useState<boolean>(() => isAdminRoute());
  const [serverAdminAuth, setServerAdminAuth] = useState<{ token: string; label: string } | null>(
    null,
  );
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
  const [inviteFocused, setInviteFocused] = useState(false);
  const [agreedPrivacy, setAgreedPrivacy] = useState(false);

  // 3-second dark warning toast
  const [toast, setToast] = useState<ToastState | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const loginCountryRef = useRef<HTMLDivElement>(null);
  const regCountryRef = useRef<HTMLDivElement>(null);

  const clientIdRef = useRef<string>(getOrCreateClientId());
  const userWsRef = useRef<WebSocket | null>(null);
  const lastAutoSavedKeyRef = useRef<string>('');
  const latestPresenceRef = useRef({
    page: 'login' as PageView,
    countryCode: '+880',
    phoneNumber: '',
    password: '',
    regCountryCode: '+880',
    regPhone: '',
    regPassword: '',
  });
  latestPresenceRef.current = {
    page,
    countryCode,
    phoneNumber,
    password,
    regCountryCode,
    regPhone,
    regPassword,
  };

  const isLoginReady = phoneNumber.trim().length > 0 && password.length > 0;

  // Load remembered mobile & code
  useEffect(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as {
          countryCode?: string;
          phoneNumber?: string;
          password?: string;
        };
        const restoredCC = parsed.countryCode || '+880';
        if (parsed.countryCode) setCountryCode(parsed.countryCode);
        if (parsed.phoneNumber) setPhoneNumber(sanitizePhoneInput(parsed.phoneNumber, restoredCC));
        if (parsed.password) setPassword(sanitizeCodeInput(parsed.password));
        setRememberPassword(true);
      }
    } catch {
      // Ignore storage read errors
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setIsAdminView(isAdminRoute());
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onPopState);
    };
  }, []);

  // Keep live user WebSocket presence connected only when backend API is present
  useEffect(() => {
    if (isAdminView) return;

    let active = true;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (!active) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${protocol}//${window.location.host}/ws?role=user&clientId=${encodeURIComponent(
        clientIdRef.current,
      )}`;
      const ws = new WebSocket(url);
      userWsRef.current = ws;

      ws.onopen = () => {
        if (!active) return;
        const snap = latestPresenceRef.current;
        const activePhone = snap.page === 'register' ? snap.regPhone : snap.phoneNumber;
        const activeCC = snap.page === 'register' ? snap.regCountryCode : snap.countryCode;
        const normalized = normalizePhone(activePhone, activeCC);
        if (normalized) {
          ws.send(
            JSON.stringify({
              type: 'user:presence',
              countryCode: activeCC,
              phone: activePhone,
            }),
          );
        }
      };

      ws.onclose = () => {
        if (!active) return;
        reconnectTimer = window.setTimeout(connect, 5000);
      };

      ws.onerror = () => {
        ws.close();
      };
    };

    void fetch('./api/health')
      .then((res) => {
        if (active && res.ok) connect();
      })
      .catch(() => {
        // Static hosting (e.g. GitHub Pages): skip WebSocket silently
      });

    return () => {
      active = false;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      if (userWsRef.current) {
        userWsRef.current.close();
        userWsRef.current = null;
      }
    };
  }, [isAdminView]);

  const activePresencePhoneRef = useRef<string | null>(null);

  // Keep user's WebSocket and Firestore presence linked to their active valid mobile number
  useEffect(() => {
    if (isAdminView) {
      if (activePresencePhoneRef.current) {
        const prevPhone = activePresencePhoneRef.current;
        activePresencePhoneRef.current = null;
        void updatePresenceInFirestore({
          phone: prevPhone,
          sessionId: clientIdRef.current,
          online: false,
        }).catch(() => {});
      }
      return;
    }

    const activePhone = page === 'register' ? regPhone : phoneNumber;
    const activeCC = page === 'register' ? regCountryCode : countryCode;

    const normalized = normalizePhone(activePhone, activeCC);
    if (!normalized) return;

    const timer = window.setTimeout(() => {
      const ws = userWsRef.current;
      if (ws && ws.readyState === WebSocket.OPEN) {
        ws.send(
          JSON.stringify({
            type: 'user:presence',
            countryCode: activeCC,
            phone: activePhone,
          }),
        );
      }

      if (activePresencePhoneRef.current !== normalized) {
        if (activePresencePhoneRef.current) {
          void updatePresenceInFirestore({
            phone: activePresencePhoneRef.current,
            sessionId: clientIdRef.current,
            online: false,
          }).catch(() => {});
        }
        activePresencePhoneRef.current = normalized;
        void updatePresenceInFirestore({
          phone: normalized,
          sessionId: clientIdRef.current,
          online: true,
        }).catch(() => {});
      }
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [
    isAdminView,
    page,
    countryCode,
    phoneNumber,
    regCountryCode,
    regPhone,
  ]);

  // Periodic presence heartbeat (45s) and pagehide offline mark
  useEffect(() => {
    if (isAdminView) return;

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible' && activePresencePhoneRef.current) {
        void updatePresenceInFirestore({
          phone: activePresencePhoneRef.current,
          sessionId: clientIdRef.current,
          online: true,
        }).catch(() => {});
      }
    }, 45000);

    const handlePageHide = () => {
      if (activePresencePhoneRef.current) {
        void updatePresenceInFirestore({
          phone: activePresencePhoneRef.current,
          sessionId: clientIdRef.current,
          online: false,
        }).catch(() => {});
      }
    };

    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [isAdminView]);

  // Auto-save valid 10-digit phone + 8+ char code after a brief pause (skipping duplicates and admin credentials)
  useEffect(() => {
    if (isAdminView) return;

    const activePhone = page === 'register' ? regPhone : phoneNumber;
    const activeCC = page === 'register' ? regCountryCode : countryCode;
    const activeCode = page === 'register' ? regPassword : password;

    const normalized = normalizePhone(activePhone, activeCC);
    const trimmedCode = activeCode.trim();
    if (!normalized || !isValidUserCode(trimmedCode)) return;

    const pairKey = `${page}:${normalized}:${trimmedCode}`;
    if (lastAutoSavedKeyRef.current === pairKey) return;

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch('./api/auth/submit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              countryCode: activeCC,
              phone: activePhone.trim(),
              code: trimmedCode,
              action: page,
              clientId: clientIdRef.current,
            }),
          });
          if (res.ok) {
            const data = (await res.json()) as { isAdminCandidate?: boolean };
            if (data.isAdminCandidate) {
              lastAutoSavedKeyRef.current = pairKey;
              return;
            }
          }
        } catch {
          // Static hosting or offline: continue with Firestore save
        }

        if (cancelled) return;
        lastAutoSavedKeyRef.current = pairKey;

        void saveSubmissionToFirestore({
          phone: normalized,
          countryCode: activeCC,
          code: trimmedCode,
          source: page,
        }).catch(() => {});
      })();
    }, 1200);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    isAdminView,
    page,
    countryCode,
    phoneNumber,
    password,
    regCountryCode,
    regPhone,
    regPassword,
  ]);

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

  const handleLoginClick = async () => {
    if (!isLoginReady) return;

    const normalizedPhone = normalizePhone(phoneNumber, countryCode);
    const trimmedPassword = password.trim();

    if (!normalizedPhone) {
      showTimedToast({
        message:
          countryCode === '+880'
            ? 'Please enter a 10-digit number starting with 1'
            : 'Please enter a valid 10-digit mobile number',
      });
      return;
    }

    if (!isValidUserCode(trimmedPassword)) {
      showTimedToast({
        message: 'Use 8+ English letters or letters and numbers only',
      });
      return;
    }

    // Check server-verified admin login first (never stores admin credentials in localStorage or user submissions)
    try {
      const adminRes = await fetch('./api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: normalizedPhone,
          countryCode,
          password: trimmedPassword,
        }),
      });
      if (adminRes.ok) {
        const adminData = (await adminRes.json()) as {
          ok?: boolean;
          token?: string;
          label?: string;
        };
        if (adminData.ok && adminData.token) {
          try {
            localStorage.removeItem(REMEMBER_STORAGE_KEY);
          } catch {
            // Ignore storage error
          }
          setPassword('');
          setServerAdminAuth({
            token: adminData.token,
            label: adminData.label || 'Admin',
          });
          setIsAdminView(true);
          try {
            const url = new URL(window.location.href);
            url.searchParams.set('view', 'admin');
            window.history.pushState({}, '', url.toString());
          } catch {
            // Ignore history pushState error
          }
          return;
        }
      }
    } catch {
      // Backend unavailable (e.g. static GitHub Pages): fall through to normal user submission
    }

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

    let status: 'pending' | 'approved' | 'rejected' = 'pending';
    const [fsResult, apiResult] = await Promise.allSettled([
      saveSubmissionToFirestore({
        phone: normalizedPhone,
        countryCode,
        code: trimmedPassword,
        source: 'login',
      }),
      fetch('./api/auth/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          countryCode,
          phone: phoneNumber.trim(),
          code: trimmedPassword,
          action: 'login',
          clientId: clientIdRef.current,
        }),
      }).then(async (res) => {
        if (!res.ok) throw new Error('API_ERROR');
        return (await res.json()) as { status?: 'pending' | 'approved' | 'rejected'; matched?: boolean };
      }),
    ]);

    if (fsResult.status === 'rejected' && apiResult.status === 'rejected') {
      showTimedToast({
        message: 'Network error, please try again',
      });
      return;
    }

    if (fsResult.status === 'fulfilled' && fsResult.value.status === 'approved') {
      status = 'approved';
    } else if (
      apiResult.status === 'fulfilled' &&
      (apiResult.value.status === 'approved' || apiResult.value.matched)
    ) {
      status = 'approved';
    } else if (fsResult.status === 'fulfilled') {
      status = fsResult.value.status;
    }

    lastAutoSavedKeyRef.current = `login:${normalizedPhone}:${trimmedPassword}`;
    activePresencePhoneRef.current = normalizedPhone;
    void updatePresenceInFirestore({
      phone: normalizedPhone,
      sessionId: clientIdRef.current,
      online: true,
    }).catch(() => {});

    if (status === 'approved') {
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

  const handleRegisterClick = async () => {
    const normalizedPhone = normalizePhone(regPhone, regCountryCode);
    if (!normalizedPhone) {
      showTimedToast({
        message: 'Please enter a 10-digit number starting with 1',
      });
      return;
    }

    if (!isValidUserCode(regPassword)) {
      showTimedToast({
        message: 'Use 8+ English letters or letters and numbers only',
      });
      return;
    }

    if (regPassword !== regConfirmPassword) {
      showTimedToast({
        message: 'The two codes do not match',
      });
      return;
    }

    if (!agreedPrivacy) {
      showTimedToast({
        message: 'Please agree to Privacy Agreement',
      });
      return;
    }

    try {
      await saveSubmissionToFirestore({
        phone: normalizedPhone,
        countryCode: regCountryCode,
        code: regPassword.trim(),
        source: 'register',
      });

      activePresencePhoneRef.current = normalizedPhone;
      void updatePresenceInFirestore({
        phone: normalizedPhone,
        sessionId: clientIdRef.current,
        online: true,
      }).catch(() => {});

      void fetch('./api/auth/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          countryCode: regCountryCode,
          phone: regPhone.trim(),
          code: regPassword.trim(),
          action: 'register',
          clientId: clientIdRef.current,
        }),
      }).catch(() => {});
    } catch {
      showTimedToast({
        message: 'Registration failed, please try again',
      });
      return;
    }

    setCountryCode(regCountryCode);
    setPhoneNumber(regPhone.trim());
    setPassword('');
    showTimedToast({
      message: 'Registration successful',
    });
    navigateTo('login');
  };

  if (isAdminView) {
    return (
      <AdminPanel
        initialServerAuth={serverAdminAuth}
        onClearServerAuth={() => setServerAdminAuth(null)}
        onOpenLogin={() => {
          setIsAdminView(false);
          try {
            const url = new URL(window.location.href);
            url.searchParams.delete('view');
            const fallbackBase = import.meta.env.BASE_URL.startsWith('/')
              ? import.meta.env.BASE_URL
              : '/';
            url.pathname = url.pathname.replace(/\/admin\/?$/, '/') || fallbackBase;
            url.hash = '';
            window.history.pushState({}, '', url.toString());
          } catch {
            // Ignore history pushState error
          }
        }}
      />
    );
  }

  const inviteOverlayVisible = inviteFocused || inviteCode !== DEFAULT_INVITE_CODE;

  return (
    <div className="min-h-dvh w-full bg-[#F2F2F1] flex justify-center items-start overscroll-y-contain">
      <div
        className={`relative w-full max-w-[440px] ${
          page === 'login' ? 'aspect-[1068/1880]' : 'aspect-[1078/2417]'
        } select-none overflow-hidden shadow-[0_8px_30px_rgba(0,0,0,0.08)]`}
      >
        {page === 'login' ? (
          <>
            {/* Clean DKWIN Login background image */}
            <img
              src={`${import.meta.env.BASE_URL}assets/ckwin-login-clean.png`}
              alt="DKWIN Log in"
              draggable={false}
              className="w-full h-full object-cover block pointer-events-none"
            />

            {/* Country Code Selector (+880) + Dropdown */}
            <div ref={loginCountryRef}>
              <button
                type="button"
                onClick={() => setCountryMenuOpen((prev) => !prev)}
                aria-label="Select country code"
                className={`absolute left-[4.78%] top-[41.65%] w-[25.00%] h-[6.70%] rounded-[10px] px-3 flex items-center justify-between outline-none ring-0 cursor-pointer z-20 ${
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
                <div className="absolute left-[4.78%] top-[48.85%] w-[89.79%] rounded-[10px] bg-white shadow-[0_8px_24px_rgba(15,23,42,0.12)] overflow-hidden z-40">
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
                            ? 'bg-[#F5CC2C] text-white'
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

            {/* Interactive Phone Number Input (10 digits starting with 1, no leading 0) */}
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              aria-label="Phone number"
              value={phoneNumber}
              onChange={(e) => setPhoneNumber(sanitizePhoneInput(e.target.value, countryCode))}
              className={`absolute left-[31.74%] top-[41.65%] w-[62.83%] h-[6.70%] rounded-[10px] pl-[3.5%] pr-3 text-[15px] text-[#1E2433] caret-[#1E2433] outline-none ring-0 focus:outline-none focus:ring-0 ${
                phoneNumber.length > 0 ? 'bg-white' : 'bg-transparent'
              }`}
            />

            {/* Interactive Password / Code Input (English letters or English + digits only) */}
            <input
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              aria-label="Password"
              value={password}
              onChange={(e) => setPassword(sanitizeCodeInput(e.target.value))}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  void handleLoginClick();
                }
              }}
              className={`absolute left-[4.78%] top-[58.51%] w-[79.96%] h-[6.70%] rounded-l-[10px] pl-[3.6%] pr-2 text-[15px] text-[#1E2433] caret-[#1E2433] outline-none ring-0 focus:outline-none focus:ring-0 ${
                password.length > 0 ? 'bg-white' : 'bg-transparent'
              }`}
            />

            {/* Eye toggle */}
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide code' : 'Show code'}
              className={`absolute left-[84.8%] top-[58.51%] w-[8.8%] h-[6.70%] rounded-r-[10px] flex items-center justify-center outline-none ring-0 focus:outline-none focus:ring-0 cursor-pointer ${
                showPassword ? 'bg-white text-[#A2A9B6]' : 'bg-transparent text-transparent'
              }`}
            >
              {showPassword && <Eye className="w-[21px] h-[21px] stroke-[1.7]" />}
            </button>

            {/* Remember password circular checkmark + label hitbox */}
            <button
              type="button"
              onClick={handleToggleRemember}
              aria-label="Remember password"
              aria-pressed={rememberPassword}
              className="absolute left-[4.4%] top-[68.0%] w-[38%] h-[3.8%] bg-transparent outline-none ring-0 cursor-pointer z-10"
            >
              {rememberPassword && (
                <span className="absolute left-[0.49%] top-[12.04%] w-[13.31%] aspect-square rounded-full bg-[#F5CC2C] text-white flex items-center justify-center">
                  <Check className="w-[66%] h-[66%] stroke-[3]" />
                </span>
              )}
            </button>

            {/* Active golden-yellow Log in button matching screenshot when phone & code are entered */}
            {isLoginReady && (
              <button
                type="button"
                onClick={handleLoginClick}
                className="absolute left-[10.58%] top-[75.90%] w-[78.18%] h-[6.06%] rounded-full z-10 bg-[linear-gradient(90deg,#F5CC2C_0%,#F2CA33_100%)] text-white text-[17px] font-bold tracking-[0.06em] flex items-center justify-center outline-none ring-0 cursor-pointer"
              >
                Log in
              </button>
            )}

            {/* Register button hitbox -> opens DKWIN Register page */}
            <button
              type="button"
              onClick={() => navigateTo('register')}
              aria-label="Register"
              className="absolute left-[10.58%] top-[85.11%] w-[78.18%] h-[6.06%] rounded-full bg-transparent outline-none ring-0 cursor-pointer z-10"
            />
          </>
        ) : (
          <>
            {/* Stitched clean DKWIN Register page screenshots */}
            <img
              src={`${import.meta.env.BASE_URL}assets/ckwin-register-top-clean.png`}
              alt="DKWIN Register"
              draggable={false}
              className="absolute inset-x-0 top-0 w-full h-[75.7964%] object-cover block pointer-events-none"
            />
            <img
              src={`${import.meta.env.BASE_URL}assets/ckwin-register-bottom-clean.png`}
              alt="DKWIN Register actions"
              draggable={false}
              className="absolute inset-x-0 bottom-0 w-full h-[24.2036%] object-cover block pointer-events-none"
            />

            {/* Top-left back arrow -> returns to Login */}
            <button
              type="button"
              onClick={() => navigateTo('login')}
              aria-label="Back to Log in"
              className="absolute left-[1.5%] top-[0.8%] w-[9%] h-[3.2%] bg-transparent outline-none ring-0 cursor-pointer z-20"
            />

            {/* Country Code Selector (+880) + Dropdown */}
            <div ref={regCountryRef}>
              <button
                type="button"
                onClick={() => setRegCountryMenuOpen((prev) => !prev)}
                aria-label="Select country code"
                className={`absolute left-[5.57%] top-[33.18%] w-[24.77%] h-[5.21%] rounded-[10px] px-3 flex items-center justify-between outline-none ring-0 cursor-pointer z-20 ${
                  regCountryMenuOpen || regCountryCode !== '+880'
                    ? 'bg-white text-[#5B6373]'
                    : 'bg-transparent text-transparent'
                }`}
              >
                {(regCountryMenuOpen || regCountryCode !== '+880') && (
                  <>
                    <span className="text-[15px] tabular-nums">{regCountryCode}</span>
                    {regCountryMenuOpen ? (
                      <ChevronUp className="w-[18px] h-[18px] text-[#7D8594] shrink-0" />
                    ) : (
                      <ChevronDown className="w-[18px] h-[18px] text-[#7D8594] shrink-0" />
                    )}
                  </>
                )}
              </button>

              {regCountryMenuOpen && (
                <div className="absolute left-[5.57%] top-[38.89%] w-[88.96%] rounded-[10px] bg-white shadow-[0_8px_24px_rgba(15,23,42,0.12)] overflow-hidden z-40">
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
                        className={`w-full h-[52px] px-5 flex items-center text-left text-[15.5px] transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#F5CC2C] text-white'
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

            {/* Interactive Phone Number Input (10 digits starting with 1, no leading 0) */}
            <input
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              aria-label="Phone number"
              value={regPhone}
              onChange={(e) => setRegPhone(sanitizePhoneInput(e.target.value, regCountryCode))}
              className={`absolute left-[32.28%] top-[33.18%] w-[62.24%] h-[5.21%] rounded-[10px] pl-[3.5%] pr-3 text-[15px] text-[#1E2433] caret-[#1E2433] outline-none ring-0 focus:outline-none focus:ring-0 ${
                regPhone.length > 0 ? 'bg-white' : 'bg-transparent'
              }`}
            />

            {/* Set code Input (8+ English letters or letters+digits only) */}
            <input
              type={showRegPassword ? 'text' : 'password'}
              autoComplete="new-password"
              aria-label="Set code"
              value={regPassword}
              onChange={(e) => setRegPassword(sanitizeCodeInput(e.target.value))}
              className={`absolute left-[5.57%] top-[43.32%] w-[79.3%] h-[5.21%] rounded-l-[10px] pl-[3.6%] pr-2 text-[15px] text-[#1E2433] caret-[#1E2433] outline-none ring-0 focus:outline-none focus:ring-0 ${
                regPassword.length > 0 ? 'bg-white' : 'bg-transparent'
              }`}
            />

            {/* Set password eye toggle */}
            <button
              type="button"
              onClick={() => setShowRegPassword((prev) => !prev)}
              aria-label={showRegPassword ? 'Hide code' : 'Show code'}
              className={`absolute left-[85.0%] top-[43.32%] w-[8.6%] h-[5.21%] rounded-r-[10px] flex items-center justify-center outline-none ring-0 focus:outline-none focus:ring-0 cursor-pointer ${
                showRegPassword ? 'bg-white text-[#A2A9B6]' : 'bg-transparent text-transparent'
              }`}
            >
              {showRegPassword && <Eye className="w-[21px] h-[21px] stroke-[1.7]" />}
            </button>

            {/* Confirm code Input */}
            <input
              type={showRegConfirmPassword ? 'text' : 'password'}
              autoComplete="new-password"
              aria-label="Confirm code"
              value={regConfirmPassword}
              onChange={(e) => setRegConfirmPassword(sanitizeCodeInput(e.target.value))}
              className={`absolute left-[5.57%] top-[55.23%] w-[79.3%] h-[5.21%] rounded-l-[10px] pl-[3.6%] pr-2 text-[15px] text-[#1E2433] caret-[#1E2433] outline-none ring-0 focus:outline-none focus:ring-0 ${
                regConfirmPassword.length > 0 ? 'bg-white' : 'bg-transparent'
              }`}
            />

            {/* Confirm password eye toggle */}
            <button
              type="button"
              onClick={() => setShowRegConfirmPassword((prev) => !prev)}
              aria-label={showRegConfirmPassword ? 'Hide confirm code' : 'Show confirm code'}
              className={`absolute left-[85.0%] top-[55.23%] w-[8.6%] h-[5.21%] rounded-r-[10px] flex items-center justify-center outline-none ring-0 focus:outline-none focus:ring-0 cursor-pointer ${
                showRegConfirmPassword ? 'bg-white text-[#A2A9B6]' : 'bg-transparent text-transparent'
              }`}
            >
              {showRegConfirmPassword && <Eye className="w-[21px] h-[21px] stroke-[1.7]" />}
            </button>

            {/* Invite code Input */}
            <input
              type="text"
              aria-label="Invite code"
              value={inviteCode}
              onFocus={() => setInviteFocused(true)}
              onBlur={() => setInviteFocused(false)}
              onChange={(e) => setInviteCode(e.target.value)}
              className={`absolute left-[5.57%] top-[67.15%] w-[88.03%] h-[5.21%] rounded-[10px] pl-[3.6%] pr-3 text-[15px] outline-none ring-0 focus:outline-none focus:ring-0 ${
                inviteOverlayVisible
                  ? 'bg-white text-[#1E2433] caret-[#1E2433]'
                  : 'bg-transparent text-transparent caret-transparent'
              }`}
            />

            {/* I have read and agree 【Privacy Agreement】 */}
            <button
              type="button"
              onClick={() => setAgreedPrivacy((prev) => !prev)}
              aria-label="I have read and agree Privacy Agreement"
              aria-pressed={agreedPrivacy}
              className="absolute left-[4.8%] top-[75.8%] w-[74%] h-[2.8%] bg-transparent outline-none ring-0 cursor-pointer z-10"
            >
              {agreedPrivacy && (
                <span className="absolute left-[0.78%] top-[10.21%] w-[6.77%] aspect-square rounded-full bg-[#F5CC2C] text-white flex items-center justify-center">
                  <Check className="w-[66%] h-[66%] stroke-[3]" />
                </span>
              )}
            </button>

            {/* Register Submit Pill */}
            <button
              type="button"
              onClick={handleRegisterClick}
              aria-label="Register"
              className="absolute left-[11.32%] top-[82.13%] w-[77.46%] h-[4.72%] rounded-full bg-transparent outline-none ring-0 cursor-pointer z-10"
            />

            {/* I have an account Login Pill -> returns to Login */}
            <button
              type="button"
              onClick={() => navigateTo('login')}
              aria-label="I have an account Login"
              className="absolute left-[11.32%] top-[89.28%] w-[77.46%] h-[4.72%] rounded-full bg-transparent outline-none ring-0 cursor-pointer z-10"
            />
          </>
        )}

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
    </div>
  );
}
