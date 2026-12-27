import React, { useMemo, useState } from 'react';
import { CheckCircle2, ChevronLeft, ChevronRight, Home, ShieldCheck } from 'lucide-react';
import type { Lang } from './WinGoView';

const BASE = import.meta.env.BASE_URL;
const CS_BANNER = `${BASE}assets/support/cs-banner.jpg`;
const CS_ICO_1 = `${BASE}assets/support/cs-ico-1.png`;
const CS_ICO_2 = `${BASE}assets/support/cs-ico-2.png`;
const CS_ICO_3 = `${BASE}assets/support/cs-ico-3.png`;
const CS_ICO_4 = `${BASE}assets/support/cs-ico-4.png`;
const FLAG_US = `${BASE}assets/register/flag-us.png`;
const FLAG_BD = `${BASE}assets/register/flag-bd.png`;

const TICKETS_KEY = 'hgnice_support_tickets_v1';

interface SupportTicket {
  id: string;
  type: 'retrieve' | 'online';
  phone: string;
  detail: string;
  status: 'review';
  createdAt: string;
}

function loadTickets(): SupportTicket[] {
  try {
    const raw = localStorage.getItem(TICKETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveTickets(list: SupportTicket[]) {
  try {
    localStorage.setItem(TICKETS_KEY, JSON.stringify(list.slice(0, 30)));
  } catch {
    // ignore storage errors
  }
}

function formatNow(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(
    d.getMinutes()
  ).padStart(2, '0')}`;
}

type SubView = 'main' | 'retrieve' | 'verify' | 'online' | 'progress';

interface SelfServiceViewProps {
  lang: Lang;
  onSelectLang: (next: Lang) => void;
  onChangePassword: () => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

export const SelfServiceView: React.FC<SelfServiceViewProps> = ({
  lang,
  onSelectLang,
  onChangePassword,
  onBack,
  onToast,
}) => {
  const [csLang, setCsLang] = useState<Lang>(lang);
  const isBn = csLang === 'bn';
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [subView, setSubView] = useState<SubView>('main');

  const [tickets, setTickets] = useState<SupportTicket[]>(loadTickets);
  const [formPhone, setFormPhone] = useState('');
  const [formDetail, setFormDetail] = useState('');

  const rows = useMemo(
    () => [
      {
        id: 'pwd',
        icon: CS_ICO_1,
        label: isBn ? 'লগইন পাসওয়ার্ড পরিবর্তন করুন' : 'Change ID Login Password',
        onClick: onChangePassword,
      },
      {
        id: 'retrieve',
        icon: CS_ICO_2,
        label: isBn ? 'লগইন আইডি / অ্যাকাউন্ট উদ্ধার করুন' : 'Retrieve Login ID Account',
        onClick: () => {
          setFormPhone('');
          setFormDetail('');
          setSubView('retrieve');
        },
      },
      {
        id: 'verify',
        icon: CS_ICO_3,
        label: isBn
          ? 'HGNICE অফিসিয়াল ওয়েবসাইট যাচাই করুন'
          : 'Check HGNICE Game Official Website',
        onClick: () => setSubView('verify'),
      },
      {
        id: 'online',
        icon: CS_ICO_4,
        label: isBn ? 'অনলাইন সার্ভিস' : 'Online service',
        onClick: () => {
          setFormPhone('');
          setFormDetail('');
          setSubView('online');
        },
      },
    ],
    [isBn, onChangePassword]
  );

  const switchLang = (next: Lang) => {
    setCsLang(next);
    setLangMenuOpen(false);
    onSelectLang(next);
  };

  const handleSubmitTicket = (e: React.FormEvent, type: 'retrieve' | 'online') => {
    e.preventDefault();
    const cleanedPhone = formPhone.replace(/\D/g, '');
    if (cleanedPhone.length < 7) {
      onToast(isBn ? 'সঠিক ফোন নাম্বার লিখুন' : 'Please enter a valid phone number');
      return;
    }
    if (!formDetail.trim()) {
      onToast(isBn ? 'সমস্যার বিবরণ লিখুন' : 'Please describe your issue');
      return;
    }
    const ticket: SupportTicket = {
      id: `WO${Date.now().toString().slice(-8)}`,
      type,
      phone: cleanedPhone,
      detail: formDetail.trim(),
      status: 'review',
      createdAt: formatNow(),
    };
    const next = [ticket, ...tickets].slice(0, 30);
    setTickets(next);
    saveTickets(next);
    setSubView('progress');
    onToast(
      isBn
        ? `রিকোয়েস্ট জমা হয়েছে (ID: ${ticket.id})`
        : `Work order submitted (${ticket.id})`
    );
  };

  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FC] overflow-hidden select-none">
      {/* Exact Pure White Top Bar matching c3cf5272.jpg */}
      <header className="relative shrink-0 h-[50px] bg-white border-b border-[#EEF0F7] px-3 flex items-center justify-between z-30">
        <button
          type="button"
          aria-label={subView === 'main' ? 'Back' : 'Back to Self Service'}
          onClick={() => (subView === 'main' ? onBack() : setSubView('main'))}
          className="w-9 h-9 -ml-1 flex items-center justify-center rounded-full text-[#1E2637] active:bg-[#F3F4F9] cursor-pointer z-10"
        >
          {subView === 'main' ? (
            <Home size={22} strokeWidth={1.85} />
          ) : (
            <ChevronLeft size={24} strokeWidth={2} />
          )}
        </button>

        <h1 className="absolute left-1/2 -translate-x-1/2 text-[17px] font-medium text-[#1E2637] whitespace-nowrap">
          {subView === 'main'
            ? isBn
              ? 'সেলফ সার্ভিস সেন্টার'
              : 'Self Service Center'
            : subView === 'retrieve'
            ? isBn
              ? 'অ্যাকাউন্ট উদ্ধার'
              : 'Retrieve Account'
            : subView === 'verify'
            ? isBn
              ? 'অফিসিয়াল যাচাই'
              : 'Official Website'
            : subView === 'online'
            ? isBn
              ? 'অনলাইন সার্ভিস'
              : 'Online Service'
            : isBn
            ? 'প্রোগ্রেস কোয়েরি'
            : 'Progress Query'}
        </h1>

        {/* Corner Circular Flag Language Switcher */}
        <div className="relative z-30">
          <button
            type="button"
            aria-label="Language"
            onClick={() => setLangMenuOpen((v) => !v)}
            className="flex items-center gap-[6px] pl-1 pr-0.5 py-1 rounded-full cursor-pointer active:bg-[#F3F4F9]"
          >
            <img
              src={isBn ? FLAG_BD : FLAG_US}
              alt=""
              draggable={false}
              className="w-[24px] h-[24px] rounded-full object-cover shrink-0 pointer-events-none"
            />
            <span className="text-[14px] font-normal text-[#1E2637] leading-none">
              {isBn ? 'BN' : 'EN'}
            </span>
          </button>

          {langMenuOpen && (
            <div className="absolute right-0 top-[36px] w-[124px] rounded-[10px] bg-white text-[#1E2637] shadow-[0_10px_26px_rgba(24,29,56,0.16)] border border-[#EEF0F7] overflow-hidden text-[13.5px]">
              <button
                type="button"
                onClick={() => switchLang('en')}
                className={`w-full px-3 py-2.5 flex items-center gap-2.5 cursor-pointer ${
                  !isBn ? 'bg-[#FFF3F2] text-[#F95959] font-semibold' : ''
                }`}
              >
                <img
                  src={FLAG_US}
                  alt=""
                  className="w-[20px] h-[20px] rounded-full object-cover"
                />
                <span>English</span>
              </button>
              <button
                type="button"
                onClick={() => switchLang('bn')}
                className={`w-full px-3 py-2.5 flex items-center gap-2.5 cursor-pointer ${
                  isBn ? 'bg-[#FFF3F2] text-[#F95959] font-semibold' : ''
                }`}
              >
                <img
                  src={FLAG_BD}
                  alt=""
                  className="w-[20px] h-[20px] rounded-full object-cover"
                />
                <span>বাংলা</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Self Service Center matching c3cf5272.jpg */}
      {subView === 'main' && (
        <div
          onClick={() => langMenuOpen && setLangMenuOpen(false)}
          className="flex-1 overflow-y-auto bg-[#F7F8FC] pb-10"
        >
          {/* Exact Pink Hero Banner */}
          <div className="w-full aspect-[1080/370] bg-[#FF60A8] overflow-hidden">
            <img
              src={CS_BANNER}
              alt="Welcome to the Self Service Customer Service Center"
              draggable={false}
              className="w-full h-full object-cover block pointer-events-none"
            />
          </div>

          <h2 className="px-[16px] pt-[18px] pb-[12px] text-[16.5px] font-normal text-[#1E2637]">
            {isBn ? 'সেলফ সার্ভিস' : 'Self Service'}
          </h2>

          {/* Exact 4-row White List Card */}
          <div className="mx-[12px] bg-white rounded-[8px] shadow-[0_2px_10px_rgba(24,29,56,0.03)] divide-y divide-[#F1F2F7] overflow-hidden">
            {rows.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={row.onClick}
                className="w-full h-[64px] px-[14px] flex items-center gap-[12px] text-left cursor-pointer active:bg-[#F9FAFD] transition-colors"
              >
                <img
                  src={row.icon}
                  alt=""
                  draggable={false}
                  className="w-[38px] h-[38px] object-contain shrink-0 pointer-events-none"
                />
                <span className="flex-1 text-[14.5px] font-normal text-[#1E2637] leading-snug">
                  {row.label}
                </span>
                <ChevronRight
                  size={19}
                  strokeWidth={1.7}
                  className="text-[#8E95A5] shrink-0"
                />
              </button>
            ))}
          </div>

          {/* Kind Tips section */}
          <div className="px-[16px] pt-[24px]">
            <h3 className="text-[16px] font-normal text-[#1E2637] mb-[10px]">
              {isBn ? 'জরুরি নির্দেশনা' : 'Kind tips'}
            </h3>
            <div className="text-[13px] text-[#666E80] leading-[1.55] space-y-0.5">
              {isBn ? (
                <>
                  <p>
                    1. অনুগ্রহ করে সংশ্লিষ্ট সমস্যা নির্বাচন করুন এবং রিভিউয়ের জন্য জমা দিন।
                    সফলভাবে জমা দেওয়ার পর কাস্টমার সার্ভিস দ্রুত সমাধান করবে।
                  </p>
                  <p>
                    2. জমা দেওয়ার পর [প্রোগ্রেস কোয়েরি] থেকে আপনার ওয়ার্ক অর্ডারের সর্বশেষ
                    অবস্থা দেখতে পারবেন।
                  </p>
                </>
              ) : (
                <>
                  <p>
                    1. Please select the corresponding question and submit it for review.
                    After successful submission, the customer service specialist will handle
                    it for you immediately. Please wait patiently.
                  </p>
                  <p>
                    2. After submitting for review, you can use [Progress Query] to view the
                    review results of the work order you submitted.
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Exact Progress Query Coral Pill Button */}
          <div className="px-[20px] pt-[30px]">
            <button
              type="button"
              onClick={() => setSubView('progress')}
              className="w-full h-[46px] rounded-full text-white text-[15.5px] font-medium tracking-[0.01em] cursor-pointer active:opacity-90"
              style={{
                background: 'linear-gradient(90deg, #F95959 0%, #FB7B75 55%, #FF9A8E 100%)',
              }}
            >
              {isBn ? 'প্রোগ্রেস কোয়েরি' : 'Progress Query'}
            </button>
          </div>
        </div>
      )}

      {/* Retrieve Account / Online Service Work-Order Form */}
      {(subView === 'retrieve' || subView === 'online') && (
        <form
          onSubmit={(e) => handleSubmitTicket(e, subView)}
          className="flex-1 overflow-y-auto px-4 py-5 space-y-4"
        >
          <div className="bg-white rounded-[12px] p-4 shadow-[0_2px_10px_rgba(24,29,56,0.04)] space-y-4">
            <p className="text-[13px] text-[#666E80] leading-relaxed">
              {subView === 'retrieve'
                ? isBn
                  ? 'আপনার রেজিস্টার্ড ফোন নাম্বার এবং সমস্যার সংক্ষিপ্ত বিবরণ লিখুন।'
                  : 'Enter your registered phone number and details to retrieve your account.'
                : isBn
                ? 'আমাদের সাপোর্ট টিমের সাথে যোগাযোগ করতে আপনার ফোন নাম্বার ও বার্তা লিখুন।'
                : 'Send a message to our 24/7 customer service team.'}
            </p>
            <div>
              <label className="block text-[13.5px] font-medium text-[#1E2637] mb-1.5">
                {isBn ? 'ফোন নাম্বার' : 'Phone number'}
              </label>
              <input
                type="tel"
                inputMode="numeric"
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value.replace(/\D/g, '').slice(0, 14))}
                placeholder={isBn ? 'ফোন নাম্বার লিখুন' : 'Enter phone number'}
                className="w-full h-[44px] rounded-[10px] bg-[#F7F8FC] border border-[#E6E9F2] px-3.5 text-[14.5px] text-[#1E2637] outline-none focus:border-[#CBD1DE]"
              />
            </div>
            <div>
              <label className="block text-[13.5px] font-medium text-[#1E2637] mb-1.5">
                {isBn ? 'বিস্তারিত বিবরণ' : 'Issue details'}
              </label>
              <textarea
                rows={4}
                value={formDetail}
                onChange={(e) => setFormDetail(e.target.value)}
                placeholder={
                  isBn ? 'আপনার সমস্যাটি লিখুন...' : 'Describe your issue or request...'
                }
                className="w-full rounded-[10px] bg-[#F7F8FC] border border-[#E6E9F2] p-3 text-[14px] text-[#1E2637] outline-none focus:border-[#CBD1DE] resize-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full h-[46px] rounded-full text-white text-[15.5px] font-semibold cursor-pointer active:opacity-90"
            style={{
              background: 'linear-gradient(90deg, #F95959 0%, #FB7B75 55%, #FF9A8E 100%)',
            }}
          >
            {isBn ? 'সাবমিট করুন' : 'Submit'}
          </button>
        </form>
      )}

      {/* Official Website Check */}
      {subView === 'verify' && (
        <div className="flex-1 overflow-y-auto px-4 py-6">
          <div className="bg-white rounded-[14px] p-5 text-center shadow-[0_2px_10px_rgba(24,29,56,0.04)] space-y-3">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#E8F8F0] text-[#16A34A] flex items-center justify-center">
              <ShieldCheck size={32} />
            </div>
            <h3 className="text-[16.5px] font-semibold text-[#1E2637]">
              {isBn ? 'অফিসিয়াল ও নিরাপদ ওয়েবসাইট' : 'Official Verified Platform'}
            </h3>
            <p className="text-[13.5px] text-[#666E80] leading-relaxed">
              {isBn
                ? 'আপনি বর্তমানে HGNICE-এর অফিসিয়াল প্ল্যাটফর্ম ব্যবহার করছেন।'
                : 'You are currently accessing the official HGNICE gaming platform.'}
            </p>
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#F2FBF6] border border-[#C6ECD5] px-4 py-1.5 text-[13.5px] font-semibold text-[#15803D]">
              <CheckCircle2 size={16} />
              <span>hgnice.biz</span>
            </div>
          </div>
        </div>
      )}

      {/* Progress Query — real submitted tickets only */}
      {subView === 'progress' && (
        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-3">
          {tickets.length === 0 ? (
            <div className="bg-white rounded-[14px] px-5 py-10 text-center text-[#8A92A6] text-[14px]">
              {isBn
                ? 'কোনো ওয়ার্ক অর্ডার পাওয়া যায়নি।'
                : 'No work orders submitted yet.'}
            </div>
          ) : (
            tickets.map((t) => (
              <div
                key={t.id}
                className="bg-white rounded-[12px] p-4 shadow-[0_2px_10px_rgba(24,29,56,0.04)] space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[13.5px] font-semibold text-[#1E2637] tabular-nums">
                    {t.id}
                  </span>
                  <span className="text-[12px] font-medium text-[#D97706] bg-[#FEF3C7] px-2.5 py-0.5 rounded-full">
                    {isBn ? 'রিভিউতে আছে' : 'Under review'}
                  </span>
                </div>
                <p className="text-[12.5px] text-[#666E80]">{t.detail}</p>
                <div className="flex items-center justify-between text-[11.5px] text-[#98A0B2] pt-1">
                  <span className="tabular-nums">{t.phone}</span>
                  <span className="tabular-nums">{t.createdAt}</span>
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};
