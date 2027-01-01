import React, { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Lang } from './WinGoView';

const BASE = import.meta.env.BASE_URL;
const CS_BANNER = `${BASE}assets/neox/support/neox-cs-banner.jpg`;
const ICO_DEPOSIT = `${BASE}assets/neox/support/ico-1-deposit.png`;
const ICO_WITHDRAW = `${BASE}assets/neox/support/ico-2-withdraw.png`;
const ICO_LOGIN_PWD = `${BASE}assets/neox/support/ico-3-loginpwd.png`;
const ICO_WD_PWD = `${BASE}assets/neox/support/ico-4-wdpwd.png`;
const ICO_EWALLET = `${BASE}assets/neox/support/ico-5-ewallet.png`;
const ICO_USDT = `${BASE}assets/neox/support/ico-6-usdt.png`;
const ICO_ONLINE = `${BASE}assets/neox/support/ico-7-online.png`;
const FLAG_EN = `${BASE}assets/neox/neox-flag-en.png`;
const FLAG_BN = `${BASE}assets/neox/neox-flag-bn.png`;

const TICKETS_KEY = 'hgnice_support_tickets_v1';

interface SupportTicket {
  id: string;
  type: string;
  title: string;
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

type SubView = 'main' | 'ticket' | 'progress';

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
  const [selectedIssue, setSelectedIssue] = useState<{
    id: string;
    label: string;
  }>({ id: 'online', label: isBn ? 'অনলাইন পরিষেবা' : 'Online Service' });

  const [tickets, setTickets] = useState<SupportTicket[]>(loadTickets);
  const [formPhone, setFormPhone] = useState('');
  const [formDetail, setFormDetail] = useState('');

  const openTicketForm = (id: string, label: string) => {
    setSelectedIssue({ id, label });
    setFormPhone('');
    setFormDetail('');
    setSubView('ticket');
  };

  const rows = useMemo(
    () => [
      {
        id: 'deposit',
        icon: ICO_DEPOSIT,
        label: isBn ? 'ডিপোজিট পাওয়া যায়নি' : 'Deposit Not Received',
        onClick: () =>
          openTicketForm(
            'deposit',
            isBn ? 'ডিপোজিট পাওয়া যায়নি' : 'Deposit Not Received'
          ),
      },
      {
        id: 'withdraw',
        icon: ICO_WITHDRAW,
        label: isBn ? 'উত্তোলন সমস্যা' : 'Withdrawal Problem',
        onClick: () =>
          openTicketForm('withdraw', isBn ? 'উত্তোলন সমস্যা' : 'Withdrawal Problem'),
      },
      {
        id: 'loginpwd',
        icon: ICO_LOGIN_PWD,
        label: isBn ? 'লগইন পাসওয়ার্ড পরিবর্তন করুন' : 'Change Login Password',
        onClick: onChangePassword,
      },
      {
        id: 'wdpwd',
        icon: ICO_WD_PWD,
        label: isBn ? 'উত্তোলন পাসওয়ার্ড পরিবর্তন করুন' : 'Change Withdrawal Password',
        onClick: () =>
          openTicketForm(
            'wdpwd',
            isBn ? 'উত্তোলন পাসওয়ার্ড পরিবর্তন করুন' : 'Change Withdrawal Password'
          ),
      },
      {
        id: 'ewallet',
        icon: ICO_EWALLET,
        label: isBn ? 'ই-ওয়ালেট তথ্য সংশোধন করুন' : 'Modify E-Wallet Information',
        onClick: () =>
          openTicketForm(
            'ewallet',
            isBn ? 'ই-ওয়ালেট তথ্য সংশোধন করুন' : 'Modify E-Wallet Information'
          ),
      },
      {
        id: 'usdt',
        icon: ICO_USDT,
        label: isBn ? 'USDT ঠিকানা যোগ করুন' : 'Add USDT Address',
        onClick: () =>
          openTicketForm('usdt', isBn ? 'USDT ঠিকানা যোগ করুন' : 'Add USDT Address'),
      },
      {
        id: 'online',
        icon: ICO_ONLINE,
        label: isBn ? 'অনলাইন পরিষেবা' : 'Online Service',
        onClick: () =>
          openTicketForm('online', isBn ? 'অনলাইন পরিষেবা' : 'Online Service'),
      },
    ],
    [isBn, onChangePassword]
  );

  const switchLang = (next: Lang) => {
    setCsLang(next);
    setLangMenuOpen(false);
    onSelectLang(next);
  };

  const handleSubmitTicket = (e: React.FormEvent) => {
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
      type: selectedIssue.id,
      title: selectedIssue.label,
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
    <div
      onClick={() => langMenuOpen && setLangMenuOpen(false)}
      className="relative w-full h-full flex flex-col bg-[#131313] overflow-hidden select-none"
    >
      {/* Exact Dark NeoXclub Header */}
      <header className="relative shrink-0 h-[56px] bg-[#1F1F1F] px-3 flex items-center justify-between z-30">
        <button
          type="button"
          aria-label={subView === 'main' ? 'Back' : 'Back to Self Service'}
          onClick={() => (subView === 'main' ? onBack() : setSubView('main'))}
          className="w-9 h-9 -ml-1 flex items-center justify-center rounded-full text-white active:bg-white/10 cursor-pointer z-10"
        >
          <ChevronLeft size={26} strokeWidth={2.2} />
        </button>

        <h1 className="absolute left-1/2 -translate-x-1/2 text-[19px] font-bold text-white whitespace-nowrap">
          {subView === 'main'
            ? isBn
              ? 'স্ব-সেবা কেন্দ্র'
              : 'Self Service Center'
            : subView === 'ticket'
            ? selectedIssue.label
            : isBn
            ? 'অগ্রগতি অনুসন্ধান'
            : 'Progress Query'}
        </h1>

        {/* Circular Flag Button matching 274082ed */}
        <div
          className="relative z-30"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            aria-label="Language"
            onClick={() => setLangMenuOpen((v) => !v)}
            className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer active:opacity-80"
          >
            <img
              src={isBn ? FLAG_BN : FLAG_EN}
              alt=""
              draggable={false}
              className="w-[24px] h-[24px] rounded-full object-cover pointer-events-none select-none"
            />
          </button>

          {langMenuOpen && (
            <div className="absolute right-0 top-[38px] w-[124px] rounded-[12px] bg-[#1F1F1F] border border-[#32323A] shadow-2xl overflow-hidden text-[13.5px]">
              <button
                type="button"
                onClick={() => switchLang('en')}
                className={`w-full px-3 py-2.5 flex items-center gap-2.5 cursor-pointer ${
                  !isBn ? 'bg-[#8B5CF6]/25 text-[#E879F9] font-semibold' : 'text-white/90'
                }`}
              >
                <img
                  src={FLAG_EN}
                  alt=""
                  className="w-[20px] h-[20px] rounded-full object-cover"
                />
                <span>ENGLISH</span>
              </button>
              <button
                type="button"
                onClick={() => switchLang('bn')}
                className={`w-full px-3 py-2.5 flex items-center gap-2.5 cursor-pointer ${
                  isBn ? 'bg-[#8B5CF6]/25 text-[#E879F9] font-semibold' : 'text-white/90'
                }`}
              >
                <img
                  src={FLAG_BN}
                  alt=""
                  className="w-[20px] h-[20px] rounded-full object-cover"
                />
                <span>বাংলা</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Self Service Center matching 274082ed & 0797c969 */}
      {subView === 'main' && (
        <div className="flex-1 overflow-y-auto bg-[#131313] pb-8">
          {/* Exact Pink-Blue Self Service Banner */}
          <div className="w-full aspect-[1080/368] bg-[#E879F9] overflow-hidden">
            <img
              src={CS_BANNER}
              alt="Self Service Center"
              draggable={false}
              className="w-full h-full object-cover block pointer-events-none select-none"
            />
          </div>

          <h2 className="px-[16px] pt-[18px] pb-[12px] text-[16.5px] font-bold text-white">
            {isBn ? 'স্ব-সেবা' : 'Self Service'}
          </h2>

          {/* Exact 7-Row #1F1F1F Card */}
          <div className="mx-[14px] bg-[#1F1F1F] rounded-[14px] divide-y divide-[#2B2B2E] overflow-hidden">
            {rows.map((row) => (
              <button
                key={row.id}
                type="button"
                onClick={row.onClick}
                className="w-full h-[54px] px-[14px] flex items-center gap-[12px] text-left cursor-pointer active:bg-white/[0.04] transition-colors"
              >
                <img
                  src={row.icon}
                  alt=""
                  draggable={false}
                  className="w-[28px] h-[28px] rounded-full object-cover shrink-0 pointer-events-none select-none"
                />
                <span className="flex-1 text-[14.5px] font-medium text-white leading-snug">
                  {row.label}
                </span>
                <ChevronRight
                  size={18}
                  strokeWidth={2}
                  className="text-white/80 shrink-0"
                />
              </button>
            ))}
          </div>

          {/* Exact Reminder (অনুস্মারক) Section from 0797c969 */}
          <div className="px-[16px] pt-[24px]">
            <h3 className="text-[16px] font-bold text-white mb-[10px]">
              {isBn ? 'অনুস্মারক' : 'Reminder'}
            </h3>
            <div className="text-[13px] text-[#C8CBD2] leading-[1.6] space-y-2.5">
              {isBn ? (
                <>
                  <p>
                    অনুগ্রহ করে সংশ্লিষ্ট প্রশ্ন নির্বাচন করুন এবং পর্যালোচনার জন্য জমা দিন।
                    সফলভাবে জমা দেওয়ার পর, গ্রাহক সেবা বিশেষজ্ঞ অবিলম্বে এটি পরিচালনা করবেন।
                    অনুগ্রহ করে ধৈর্য ধরুন।
                  </p>
                  <p>
                    পর্যালোচনার জন্য জমা দেওয়ার পর, আপনি [অগ্রগতি অনুসন্ধান] ব্যবহার করে
                    আপনার জমা দেওয়া ওয়ার্ক অর্ডারের পর্যালোচনার ফলাফল দেখতে পারেন।
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Please select the corresponding issue and submit it for review. After
                    successful submission, our customer service specialist will handle it
                    promptly. Please wait patiently.
                  </p>
                  <p>
                    After submitting for review, you can use [Progress Query] to check the
                    review results of your submitted work order.
                  </p>
                </>
              )}
            </div>
          </div>

          {/* Exact Gradient Progress Query Button */}
          <div className="px-[14px] pt-[26px]">
            <button
              type="button"
              onClick={() => setSubView('progress')}
              className="w-full h-[46px] rounded-full text-white text-[15.5px] font-semibold cursor-pointer active:opacity-90 shadow-[0_6px_18px_rgba(139,92,246,0.35)]"
              style={{
                background:
                  'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
              }}
            >
              {isBn ? 'অগ্রগতি অনুসন্ধান' : 'Progress Query'}
            </button>
          </div>
        </div>
      )}

      {/* Work Order Submission Form */}
      {subView === 'ticket' && (
        <form
          onSubmit={handleSubmitTicket}
          className="flex-1 overflow-y-auto px-4 py-5 space-y-4 bg-[#131313]"
        >
          <div className="bg-[#1F1F1F] rounded-[14px] p-4 space-y-4 border border-[#2B2B2E]">
            <p className="text-[13px] text-[#C8CBD2] leading-relaxed">
              {isBn
                ? 'আপনার রেজিস্টার্ড ফোন নাম্বার এবং সমস্যার বিস্তারিত লিখে জমা দিন।'
                : 'Enter your registered phone number and describe your issue.'}
            </p>
            <div>
              <label className="block text-[13.5px] font-medium text-white mb-1.5">
                {isBn ? 'ফোন নাম্বার' : 'Phone number'}
              </label>
              <input
                type="tel"
                inputMode="numeric"
                value={formPhone}
                onChange={(e) =>
                  setFormPhone(e.target.value.replace(/\D/g, '').slice(0, 14))
                }
                placeholder={isBn ? 'ফোন নাম্বার লিখুন' : 'Enter phone number'}
                className="w-full h-[44px] rounded-[10px] bg-[#131313] border border-[#32323A] px-3.5 text-[14.5px] text-white placeholder:text-[#7B7B7B] outline-none focus:border-[#A875F8]"
              />
            </div>
            <div>
              <label className="block text-[13.5px] font-medium text-white mb-1.5">
                {isBn ? 'বিস্তারিত বিবরণ' : 'Issue details'}
              </label>
              <textarea
                rows={4}
                value={formDetail}
                onChange={(e) => setFormDetail(e.target.value)}
                placeholder={
                  isBn ? 'আপনার সমস্যাটি লিখুন...' : 'Describe your issue or request...'
                }
                className="w-full rounded-[10px] bg-[#131313] border border-[#32323A] p-3 text-[14px] text-white placeholder:text-[#7B7B7B] outline-none focus:border-[#A875F8] resize-none"
              />
            </div>
          </div>

          <button
            type="submit"
            className="w-full h-[46px] rounded-full text-white text-[15.5px] font-semibold cursor-pointer active:opacity-90"
            style={{
              background:
                'linear-gradient(90deg, #E879F9 0%, #9F67FA 52%, #6366F1 100%)',
            }}
          >
            {isBn ? 'জমা দিন' : 'Submit'}
          </button>
        </form>
      )}

      {/* Progress Query — real submitted tickets */}
      {subView === 'progress' && (
        <div className="flex-1 overflow-y-auto px-4 py-5 space-y-3 bg-[#131313]">
          {tickets.length === 0 ? (
            <div className="bg-[#1F1F1F] rounded-[14px] px-5 py-10 text-center text-[#9CA3AF] text-[14px] border border-[#2B2B2E]">
              {isBn
                ? 'কোনো ওয়ার্ক অর্ডার পাওয়া যায়নি।'
                : 'No work orders submitted yet.'}
            </div>
          ) : (
            tickets.map((t) => (
              <div
                key={t.id}
                className="bg-[#1F1F1F] rounded-[14px] p-4 space-y-1.5 border border-[#2B2B2E]"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[13.5px] font-semibold text-white tabular-nums">
                    {t.id}
                  </span>
                  <span className="text-[11.5px] font-medium text-[#FBBF24] bg-[#FBBF24]/15 px-2.5 py-0.5 rounded-full">
                    {isBn ? 'পর্যালোচনায় আছে' : 'Under review'}
                  </span>
                </div>
                {t.title && (
                  <div className="text-[12.5px] font-medium text-[#C084FC]">
                    {t.title}
                  </div>
                )}
                <p className="text-[12.5px] text-[#D1D5DB]">{t.detail}</p>
                <div className="flex items-center justify-between text-[11.5px] text-[#9CA3AF] pt-1">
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
