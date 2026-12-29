import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  FileText,
  LayoutGrid,
  RotateCw,
  Wallet,
  X,
} from 'lucide-react';
import type { Lang } from './WinGoView';

export type PayMethodId = 'nagad' | 'bkash' | 'usdt';

export interface DepositRecord {
  id: string;
  orderNumber: string;
  method: PayMethodId;
  channel: string;
  amount: number;
  status: 'pending' | 'complete' | 'failed' | 'review';
  createdAt: string;
  trxId?: string;
  userUid?: string;
}

interface DepositViewProps {
  lang: Lang;
  balance: number;
  deposits: DepositRecord[];
  onCreateDeposit: (method: PayMethodId, channel: string, amount: number) => void;
  onOpenCashier: (record: DepositRecord) => void;
  onOpenSubmitReceipt: (record: DepositRecord) => void;
  onBack: () => void;
  onToast: (msg: string) => void;
}

const BASE = import.meta.env.BASE_URL;
const PAY_NAGAD_IMG = `${BASE}assets/pay-nagad-clean.png`;
const PAY_BKASH_IMG = `${BASE}assets/pay-bkash-clean.png`;
const PAY_USDT_IMG = `${BASE}assets/pay-usdt-clean.png`;
const ICON_CHANNEL = `${BASE}assets/dep-icon-channel.png`;
const ICON_AMOUNT = `${BASE}assets/dep-icon-amount.png`;
const ICON_INSTRUCT = `${BASE}assets/dep-icon-instruct.png`;
const ICON_HISTORY = `${BASE}assets/dep-icon-history.png`;

const METHODS: Array<{
  id: PayMethodId;
  label: string;
  icon: string;
  iconClass: string;
}> = [
  { id: 'nagad', label: 'Nagad', icon: PAY_NAGAD_IMG, iconClass: 'w-[44px] h-[44px]' },
  { id: 'bkash', label: 'bKash', icon: PAY_BKASH_IMG, iconClass: 'w-[40px] h-[40px]' },
  { id: 'usdt', label: 'USDT BONUS', icon: PAY_USDT_IMG, iconClass: 'w-[58px] h-[42px]' },
];

/** Channel configs matching real HGNICE screenshots (Nagad min 100, bKash 500 / 300 / 200 options) */
const CHANNELS: Record<PayMethodId, Array<{ id: string; range: string; min: number; max: number }>> = {
  nagad: [
    { id: 'GOPAY-NA', range: 'Balance:100 - 50K', min: 100, max: 50000 },
    { id: 'OSPAY-NA', range: 'Balance:300 - 10K', min: 300, max: 10000 },
    { id: 'RolezpayPS-NA', range: 'Balance:300 - 10K', min: 300, max: 10000 },
    { id: 'PopoPay-PSNA', range: 'Balance:100 - 25K', min: 100, max: 25000 },
    { id: 'XPAY-NA', range: 'Balance:1000 - 30K', min: 1000, max: 30000 },
    { id: 'OPPAY-NA', range: 'Balance:100 - 50K', min: 100, max: 50000 },
    { id: 'TTKPay-NA', range: 'Balance:100 - 25K', min: 100, max: 25000 },
    { id: 'MCPay-PSNA', range: 'Balance:100 - 20K', min: 100, max: 20000 },
    { id: 'TTPay-NAGAD', range: 'Balance:200 - 30K', min: 200, max: 30000 },
    { id: 'StarPago-NA', range: 'Balance:200 - 50K', min: 200, max: 50000 },
    { id: 'SHPAY-NA', range: 'Balance:500 - 20K', min: 500, max: 20000 },
    { id: 'GoPayPS-NAGAD', range: 'Balance:100 - 50K', min: 100, max: 50000 },
  ],
  bkash: [
    { id: 'PopoPay-PSBK', range: 'Balance:500 - 25K', min: 500, max: 25000 },
    { id: 'GOPAY-BK', range: 'Balance:500 - 50K', min: 500, max: 50000 },
    { id: 'XPAY-BK', range: 'Balance:500 - 30K', min: 500, max: 30000 },
    { id: 'GoPayPS-BKASH', range: 'Balance:500 - 50K', min: 500, max: 50000 },
    { id: 'TTPay-BKASH', range: 'Balance:500 - 30K', min: 500, max: 30000 },
    { id: 'SHPAY-BK', range: 'Balance:500 - 50K', min: 500, max: 50000 },
    { id: 'StarPago-BK', range: 'Balance:200 - 50K', min: 200, max: 50000 },
    { id: 'MCPay-PSBK', range: 'Balance:500 - 20K', min: 500, max: 20000 },
    { id: 'OSPAY-BK', range: 'Balance:300 - 25K', min: 300, max: 25000 },
    { id: 'RolezpayPS-BK', range: 'Balance:300 - 20K', min: 300, max: 20000 },
    { id: 'OPPAY-BK', range: 'Balance:200 - 30K', min: 200, max: 30000 },
  ],
  usdt: [
    { id: 'USDT-TRC20', range: 'Balance:10 - 50K', min: 10, max: 50000 },
    { id: 'USDT-BEP20', range: 'Balance:10 - 50K', min: 10, max: 50000 },
  ],
};

const PRESETS = [
  { value: 100, label: '100' },
  { value: 200, label: '200' },
  { value: 300, label: '300' },
  { value: 500, label: '500' },
  { value: 700, label: '700' },
  { value: 1000, label: '1K' },
  { value: 2000, label: '2K' },
  { value: 3000, label: '3K' },
  { value: 5000, label: '5K' },
  { value: 10000, label: '10K' },
  { value: 15000, label: '15K' },
  { value: 20000, label: '20K' },
  { value: 25000, label: '25K' },
  { value: 50000, label: '50K' },
];

export const DepositView: React.FC<DepositViewProps> = ({
  lang,
  balance,
  deposits,
  onCreateDeposit,
  onOpenCashier,
  onOpenSubmitReceipt,
  onBack,
  onToast,
}) => {
  const isBn = lang === 'bn';
  const historyRef = useRef<HTMLDivElement>(null);

  const [method, setMethod] = useState<PayMethodId>('nagad');
  const [channel, setChannel] = useState(CHANNELS.nagad[0].id);
  const [amountInput, setAmountInput] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [showHistoryPage, setShowHistoryPage] = useState(false);
  const [selectedRecord, setSelectedRecord] = useState<DepositRecord | null>(null);

  // Deposit history page filters matching 00f0f18d.jpg & c3f69996.jpg
  const [filterMethod, setFilterMethod] = useState<'all' | PayMethodId>('all');
  const [filterStatus, setFilterStatus] = useState<'all' | DepositRecord['status']>('all');
  const [filterDate, setFilterDate] = useState<string>('');
  const [statusMenuOpen, setStatusMenuOpen] = useState(false);

  const filteredDeposits = useMemo(() => {
    return deposits.filter((rec) => {
      if (filterMethod !== 'all' && rec.method !== filterMethod) return false;
      if (filterStatus !== 'all' && rec.status !== filterStatus) return false;
      if (filterDate && !rec.createdAt.startsWith(filterDate)) return false;
      return true;
    });
  }, [deposits, filterMethod, filterStatus, filterDate]);

  const selectedChannelObj = useMemo(
    () => CHANNELS[method].find((c) => c.id === channel) ?? CHANNELS[method][0],
    [method, channel]
  );
  const channelMin = selectedChannelObj.min;
  const channelMax = selectedChannelObj.max;

  const visiblePresets = useMemo(
    () => PRESETS.filter((p) => p.value >= channelMin && p.value <= channelMax),
    [channelMin, channelMax]
  );

  const parsedAmount = Number(amountInput);
  const isValidAmount =
    amountInput.trim().length > 0 &&
    Number.isFinite(parsedAmount) &&
    parsedAmount >= channelMin &&
    parsedAmount <= channelMax;

  const currentMethodLabel =
    method === 'nagad' ? 'Nagad' : method === 'bkash' ? 'bKash' : 'USDT';

  const handleSelectMethod = (next: PayMethodId) => {
    setMethod(next);
    setChannel(CHANNELS[next][0].id);
  };

  const handleRefresh = () => {
    setRefreshing(true);
    onToast(
      isBn
        ? `ব্যালেন্স আপডেট হয়েছে: ৳${balance.toFixed(2)}`
        : `Balance refreshed: ৳${balance.toFixed(2)}`
    );
    window.setTimeout(() => setRefreshing(false), 600);
  };

  const handleSubmit = () => {
    if (!isValidAmount) {
      const minText = channelMin.toLocaleString('en-US');
      const maxText = channelMax.toLocaleString('en-US');
      onToast(
        isBn
          ? `অনুগ্রহ করে ৳${minText} - ৳${maxText} এর মধ্যে পরিমাণ লিখুন`
          : `Please enter an amount between ৳${minText} - ৳${maxText}`
      );
      return;
    }
    onCreateDeposit(method, channel, parsedAmount);
    setAmountInput('');
  };

  const openHistoryPage = () => {
    setShowHistoryPage(true);
  };

  const renderRecordCard = (rec: DepositRecord) => (
    <div
      key={rec.id}
      role="button"
      tabIndex={0}
      onClick={() => setSelectedRecord(rec)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setSelectedRecord(rec);
        }
      }}
      className="bg-white rounded-[10px] px-3.5 py-3 shadow-[0_1px_6px_rgba(30,38,55,0.03)] space-y-2 text-[12.5px] cursor-pointer active:bg-[#FAFBFD] transition-colors"
    >
      <div className="flex items-center justify-between pb-2.5 border-b border-[#F2F3F7]">
        <span className="h-[26px] px-4 rounded-[6px] bg-[#14B866] text-white font-medium text-[12.5px] inline-flex items-center justify-center">
          {isBn ? 'ডিপোজিট' : 'Deposit'}
        </span>
        <span
          className={`inline-flex items-center gap-0.5 font-medium text-[13px] ${
            rec.status === 'complete'
              ? 'text-[#14B866]'
              : rec.status === 'pending'
              ? 'text-[#5BA2F5]'
              : rec.status === 'review'
              ? 'text-[#F59E0B]'
              : 'text-[#F95959]'
          }`}
        >
          <span>
            {rec.status === 'complete'
              ? isBn
                ? 'সম্পন্ন'
                : 'Complete'
              : rec.status === 'pending'
              ? isBn
                ? 'পেমেন্ট বাকি'
                : 'To Be Paid'
              : rec.status === 'review'
              ? isBn
                ? 'রিভিউতে'
                : 'Under Review'
              : isBn
              ? 'ব্যর্থ'
              : 'Failed'}
          </span>
          {rec.status !== 'pending' && rec.status !== 'complete' && (
            <ChevronRight size={15} className="text-[#9BA3B4]" />
          )}
        </span>
      </div>

      <div className="flex justify-between items-center">
        <span className="text-[#7A8499]">
          {isBn ? 'অর্ডারের পরিমাণ' : 'Order amount'}
        </span>
        <span className="font-medium text-[#F5A84E] text-[14px] tabular-nums">
          ৳{rec.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
        </span>
      </div>
      <div className="flex justify-between items-center">
        <span className="text-[#7A8499]">{isBn ? 'ধরন' : 'Type'}</span>
        <span className="text-[#6D778B]">{rec.channel}</span>
      </div>
      <div className="flex justify-between items-center">
        <span className="text-[#7A8499]">{isBn ? 'সময়' : 'Time'}</span>
        <span className="text-[#6D778B] tabular-nums">{rec.createdAt}</span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[#7A8499]">
          {isBn ? 'অর্ডার নাম্বার' : 'Order number'}
        </span>
        <button
          type="button"
          onClick={async (e) => {
            e.stopPropagation();
            try {
              await navigator.clipboard.writeText(rec.orderNumber);
            } catch {
              // ignore clipboard error
            }
            onToast(isBn ? 'অর্ডার নাম্বার কপি হয়েছে' : 'Order number copied');
          }}
          className="flex items-center gap-1 text-[#6D778B] cursor-pointer active:opacity-70"
        >
          <span className="truncate max-w-[190px] tabular-nums">
            {rec.orderNumber}
          </span>
          <Copy size={13} className="text-[#A4ACBC] shrink-0" />
        </button>
      </div>

      {(rec.status === 'pending' || rec.status === 'failed') && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onOpenSubmitReceipt(rec);
          }}
          className="mt-1.5 w-full h-[38px] rounded-full bg-gradient-to-r from-[#FF6560] to-[#F95959] text-white font-medium text-[14px] cursor-pointer active:opacity-90"
        >
          {isBn ? 'রসিদ জমা দিন' : 'Submit Receipt'}
        </button>
      )}
    </div>
  );

  return (
    <div className="relative w-full h-full flex flex-col bg-[#F7F8FF] select-none">
      {/* Pure solid white header matching exact-deposit-header.jpg */}
      <header className="relative shrink-0 h-[50px] bg-white px-3 flex items-center justify-between z-20">
        <button
          type="button"
          aria-label="Back"
          onClick={onBack}
          className="w-9 h-9 -ml-1 flex items-center justify-center rounded-full text-[#1E2637] active:bg-[#F3F4F9] cursor-pointer z-10"
        >
          <ChevronLeft size={24} strokeWidth={2} />
        </button>
        <h1 className="absolute left-1/2 -translate-x-1/2 text-[18px] font-medium text-[#1E2637] tracking-tight whitespace-nowrap">
          {isBn ? 'ডিপোজিট' : 'Deposit'}
        </h1>
        <button
          type="button"
          onClick={openHistoryPage}
          className="text-[13px] font-normal text-[#1E2637] active:text-[#F95959] cursor-pointer whitespace-nowrap z-10"
        >
          {isBn ? 'ডিপোজিট হিস্ট্রি' : 'Deposit history'}
        </button>
      </header>

      {/* Scrollable body matching exact-deposit-scroll.jpg */}
      <div className="flex-1 overflow-y-auto px-3 py-2.5 space-y-3 pb-24">
        {/* Real Screenshot-Cropped Coral Balance Card (ce5b0f41.jpg) */}
        <div className="relative w-full aspect-[992/366] rounded-[12px] overflow-hidden text-white shadow-[0_4px_14px_rgba(249,89,89,0.18)]">
          <img
            src={`${BASE}assets/real-balance-card-deposit-bg.jpg`}
            alt=""
            draggable={false}
            className="block w-full h-full object-fill pointer-events-none select-none"
          />

          <div className="absolute left-[9.5%] top-[9.8%] z-10 text-[clamp(13px,3.6vw,15px)] font-normal text-white/95 leading-none">
            {isBn ? 'ব্যালেন্স' : 'Balance'}
          </div>

          <div className="absolute left-[4.2%] top-[33%] z-10 flex items-center gap-2.5">
            <span className="text-[clamp(22px,6.2vw,27px)] font-bold tracking-tight leading-none tabular-nums">
              ৳{balance.toFixed(2)}
            </span>
            <button
              type="button"
              aria-label="Refresh balance"
              onClick={handleRefresh}
              className="w-7 h-7 rounded-full flex items-center justify-center text-white/95 active:bg-white/15 cursor-pointer"
            >
              <RotateCw
                size={18}
                strokeWidth={2}
                className={refreshing ? 'animate-spin' : ''}
              />
            </button>
          </div>
        </div>

        {/* Real Screenshot-Cropped Payment Method Logos (Nagad, bKash, USDT BONUS) */}
        <div className="grid grid-cols-3 gap-2.5 pr-[12%]">
          {METHODS.map((m) => {
            const active = method === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => handleSelectMethod(m.id)}
                className={`relative h-[92px] rounded-[10px] flex flex-col items-center justify-center gap-1 cursor-pointer transition-all overflow-hidden ${
                  active
                    ? 'bg-gradient-to-b from-[#FF847A] to-[#F95959] text-white shadow-[0_6px_14px_rgba(249,89,89,0.22)]'
                    : 'bg-white text-[#6C7589] shadow-[0_2px_8px_rgba(30,38,55,0.03)]'
                }`}
              >
                <div className="w-full h-[46px] flex items-center justify-center overflow-hidden">
                  <img
                    src={m.icon}
                    alt={m.label}
                    draggable={false}
                    decoding="async"
                    className={`${m.iconClass} max-w-full max-h-full object-contain pointer-events-none select-none`}
                  />
                </div>
                <span className="text-[11.5px] font-medium leading-none whitespace-nowrap">
                  {m.label}
                </span>
              </button>
            );
          })}
        </div>

        {/* Select Channel Grid (exact 12 Nagad channels + real red icon) */}
        <div className="bg-white rounded-[12px] px-3.5 py-3.5 shadow-[0_2px_8px_rgba(30,38,55,0.03)]">
          <div className="flex items-center gap-2 mb-3">
            <img
              src={ICON_CHANNEL}
              alt=""
              draggable={false}
              className="w-[22px] h-[22px] object-contain pointer-events-none select-none"
            />
            <h2 className="text-[15.5px] font-semibold text-[#1E2637]">
              {isBn ? 'চ্যানেল নির্বাচন করুন' : 'Select channel'}
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {CHANNELS[method].map((ch) => {
              const active = channel === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setChannel(ch.id)}
                  className={`rounded-[8px] px-3.5 py-2.5 text-left cursor-pointer transition-colors ${
                    active
                      ? 'bg-gradient-to-r from-[#FF6E67] to-[#FF9288] text-white'
                      : 'bg-[#F5F6FA] text-[#5E677A] active:bg-[#EBEDF5]'
                  }`}
                >
                  <div className="text-[13px] font-medium truncate">
                    {ch.id}
                  </div>
                  <div
                    className={`text-[11.5px] mt-0.5 ${
                      active ? 'text-white/95' : 'text-[#6D778B]'
                    }`}
                  >
                    {ch.range}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Deposit Amount Card (real red wallet icon) */}
        <div className="bg-white rounded-[12px] px-3.5 py-3.5 shadow-[0_2px_8px_rgba(30,38,55,0.03)]">
          <div className="flex items-center gap-2 mb-3">
            <img
              src={ICON_AMOUNT}
              alt=""
              draggable={false}
              className="w-[22px] h-[22px] object-contain pointer-events-none select-none"
            />
            <h2 className="text-[15.5px] font-semibold text-[#1E2637]">
              {isBn ? 'ডিপোজিট পরিমাণ' : 'Deposit amount'}
            </h2>
          </div>

          <div className="grid grid-cols-3 gap-2">
            {visiblePresets.map((p) => {
              const active = parsedAmount === p.value && amountInput !== '';
              return (
                <button
                  key={p.value}
                  type="button"
                  onClick={() => setAmountInput(String(p.value))}
                  className={`h-[38px] rounded-[7px] border flex items-center justify-center gap-2 text-[14px] font-medium cursor-pointer transition-colors ${
                    active
                      ? 'bg-gradient-to-r from-[#F95959] to-[#FF8A7A] border-[#F95959] text-white'
                      : 'bg-white border-[#EAECEF] text-[#F95959] active:bg-[#FFF5F5]'
                  }`}
                >
                  <span
                    className={`text-[13px] ${
                      active ? 'text-white/90' : 'text-[#9BA3B4]'
                    }`}
                  >
                    ৳
                  </span>
                  <span>{p.label}</span>
                </button>
              );
            })}
          </div>

          {/* Crisp numeric input matching exact-deposit-scroll.jpg */}
          <div className="mt-3 h-[46px] rounded-[10px] bg-[#F5F6FA] px-3.5 flex items-center gap-3">
            <span className="text-[20px] font-bold text-[#F95959] pr-3 border-r border-[#DFE2EC] leading-none">
              ৳
            </span>
            <input
              type="number"
              inputMode="numeric"
              min={channelMin}
              max={channelMax}
              placeholder={`৳${channelMin.toFixed(2)} - ৳${channelMax.toLocaleString('en-US', { minimumFractionDigits: 2 })}`}
              value={amountInput}
              onChange={(e) => setAmountInput(e.target.value)}
              className="flex-1 bg-transparent text-[14.5px] font-medium text-[#1E2637] placeholder:text-[#A8B0C2] placeholder:font-normal outline-none"
            />
            <button
              type="button"
              aria-label="Clear amount"
              onClick={() => setAmountInput('')}
              className={`w-[22px] h-[22px] rounded-full border border-[#8C95A6] text-[#8C95A6] flex items-center justify-center cursor-pointer transition-opacity ${
                amountInput ? 'opacity-100' : 'opacity-65'
              }`}
            >
              <X size={13} strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* Recharge Instructions Card (exact 4 coral diamond bullets + real red book icon) */}
        <div className="bg-white rounded-[12px] px-3.5 py-3.5 shadow-[0_2px_8px_rgba(30,38,55,0.03)]">
          <div className="flex items-center gap-2 mb-3">
            <img
              src={ICON_INSTRUCT}
              alt=""
              draggable={false}
              className="w-[21px] h-[21px] object-contain pointer-events-none select-none"
            />
            <h2 className="text-[15.5px] font-semibold text-[#1E2637]">
              {isBn ? 'রিচার্জ নির্দেশনা' : 'Recharge instructions'}
            </h2>
          </div>

          <div className="rounded-[10px] border border-[#F0F1F7] p-3.5 space-y-2.5 text-[12.5px] text-[#6C7589] leading-[1.45]">
            <div className="flex items-start gap-2.5">
              <span className="mt-[6px] w-[6px] h-[6px] rotate-45 bg-[#FF7A6D] shrink-0" />
              <p>
                {isBn
                  ? 'ট্রান্সফারের সময় শেষ হয়ে গেলে পুনরায় ডিপোজিট ফর্ম পূরণ করুন।'
                  : 'If the transfer time is up, please fill out the deposit form again.'}
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="mt-[6px] w-[6px] h-[6px] rotate-45 bg-[#FF7A6D] shrink-0" />
              <p>
                {isBn
                  ? 'ট্রান্সফারের পরিমাণ অবশ্যই আপনার তৈরি অর্ডারের সাথে মিলতে হবে, নতুবা টাকা সফলভাবে যুক্ত হবে না।'
                  : 'The transfer amount must match the order you created, otherwise the money cannot be credited successfully.'}
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="mt-[6px] w-[6px] h-[6px] rotate-45 bg-[#FF7A6D] shrink-0" />
              <p>
                {isBn
                  ? 'ভুল পরিমাণ ট্রান্সফার করলে কোম্পানি কোনো ক্ষতির জন্য দায়ী থাকবে না!'
                  : 'If you transfer the wrong amount, our company will not be responsible for the lost amount!'}
              </p>
            </div>
            <div className="flex items-start gap-2.5">
              <span className="mt-[6px] w-[6px] h-[6px] rotate-45 bg-[#FF7A6D] shrink-0" />
              <p>
                {isBn
                  ? 'দ্রষ্টব্য: টাকা ট্রান্সফার করার পর ডিপোজিট অর্ডার বাতিল করবেন না।'
                  : 'Note: do not cancel the deposit order after the money has been transferred.'}
              </p>
            </div>
          </div>
        </div>

        {/* Exact Deposit History Section matching exact-deposit-scroll.jpg */}
        <div ref={historyRef} className="pt-1 space-y-2.5">
          <div className="flex items-center justify-between px-0.5">
            <div className="flex items-center gap-2">
              <img
                src={ICON_HISTORY}
                alt=""
                draggable={false}
                className="w-[22px] h-[22px] object-contain pointer-events-none select-none"
              />
              <h2 className="text-[16px] font-bold text-[#1E2637]">
                {isBn ? 'ডিপোজিট হিস্ট্রি' : 'Deposit history'}
              </h2>
            </div>
            <button
              type="button"
              onClick={() =>
                onOpenSubmitReceipt({
                  id: `manual-${Date.now()}`,
                  orderNumber: `RC${Date.now()}`,
                  method,
                  channel,
                  amount: parsedAmount >= 100 ? parsedAmount : 500,
                  status: 'failed',
                  createdAt: new Date()
                    .toISOString()
                    .slice(0, 19)
                    .replace('T', ' '),
                })
              }
              className="text-[12px] font-semibold text-[#F95959] cursor-pointer active:opacity-75"
            >
              {isBn ? 'রসিদ জমা দিন' : 'Submit Receipt'}
            </button>
          </div>

          {deposits.length === 0 ? (
            <div className="bg-white rounded-[10px] py-9 px-4 text-center shadow-[0_1px_6px_rgba(30,38,55,0.03)]">
              <div className="w-11 h-11 mx-auto rounded-full bg-[#F2F3F7] text-[#A2AAB9] flex items-center justify-center mb-2">
                <FileText size={20} />
              </div>
              <p className="text-[13px] font-medium text-[#6C7589]">
                {isBn ? 'এখনো কোনো ডিপোজিট হিস্ট্রি নেই' : 'No deposit history yet'}
              </p>
              <p className="text-[11.5px] text-[#9BA3B4] mt-1">
                {isBn
                  ? 'আপনি ডিপোজিট করলে সব অর্ডার এখানে দেখাবে'
                  : 'Your completed and submitted deposits will appear here'}
              </p>
            </div>
          ) : (
            deposits.map(renderRecordCard)
          )}
        </div>
      </div>

      {/* Pure solid white bottom checkout bar matching exact-deposit-bar.jpg */}
      <div className="shrink-0 bg-white border-t border-[#ECEEF5] px-4 py-3 flex items-center justify-between gap-3 z-30">
        <div className="min-w-0 leading-snug">
          <div className="text-[12.5px] text-[#333B4A] truncate">
            {isBn ? 'রিচার্জ মাধ্যম' : 'Recharge Method'} · {currentMethodLabel}
          </div>
          <div className="text-[13.5px] font-bold text-[#1E2637] truncate">
            {isBn ? 'চ্যানেল' : 'Channel'} · {channel}
          </div>
        </div>
        <button
          type="button"
          onClick={handleSubmit}
          className={`shrink-0 h-[40px] px-7 rounded-[8px] font-medium text-[15px] cursor-pointer transition-colors ${
            isValidAmount
              ? 'bg-gradient-to-r from-[#F95959] to-[#FF8A7A] text-white shadow-[0_4px_12px_rgba(249,89,89,0.28)] active:opacity-90'
              : 'bg-[#D0D3DF] text-[#7A8194]'
          }`}
        >
          {isBn ? 'ডিপোজিট' : 'Deposit'}
        </button>
      </div>

      {/* Dedicated Full-Screen Deposit History Page matching 00f0f18d.jpg & c3f69996.jpg */}
      {showHistoryPage && (
        <div className="absolute inset-0 z-40 flex flex-col bg-[#F7F8FF]">
          <header className="relative shrink-0 h-[50px] bg-white px-3 flex items-center justify-between">
            <button
              type="button"
              aria-label="Back"
              onClick={() => {
                setShowHistoryPage(false);
                setStatusMenuOpen(false);
              }}
              className="w-9 h-9 -ml-1 flex items-center justify-center rounded-full text-[#1E2637] active:bg-[#F3F4F9] cursor-pointer z-10"
            >
              <ChevronLeft size={24} strokeWidth={2} />
            </button>
            <h1 className="absolute left-1/2 -translate-x-1/2 text-[17.5px] font-medium text-[#1E2637]">
              {isBn ? 'ডিপোজিট হিস্ট্রি' : 'Deposit history'}
            </h1>
            <span className="w-9" />
          </header>

          {/* Horizontal Method Filter Tabs (All / Nagad / bKash / USDT BONUS) */}
          <div className="shrink-0 bg-[#F7F8FF] px-3 pt-2.5 pb-2 space-y-2.5">
            <div className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => setFilterMethod('all')}
                className={`shrink-0 h-[40px] px-4 rounded-[8px] flex items-center gap-1.5 text-[13.5px] font-medium cursor-pointer transition-colors ${
                  filterMethod === 'all'
                    ? 'bg-gradient-to-r from-[#FF6D67] to-[#FF9286] text-white shadow-[0_3px_10px_rgba(249,89,89,0.22)]'
                    : 'bg-white text-[#6C7589]'
                }`}
              >
                <LayoutGrid size={16} strokeWidth={2.2} />
                <span>{isBn ? 'সব' : 'All'}</span>
              </button>

              {METHODS.map((m) => {
                const active = filterMethod === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setFilterMethod(m.id)}
                    className={`shrink-0 h-[40px] px-3.5 rounded-[8px] flex items-center gap-1.5 text-[13px] font-medium cursor-pointer transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-gradient-to-r from-[#FF6D67] to-[#FF9286] text-white shadow-[0_3px_10px_rgba(249,89,89,0.22)]'
                        : 'bg-white text-[#6C7589]'
                    }`}
                  >
                    <img
                      src={m.icon}
                      alt=""
                      draggable={false}
                      className="w-[22px] h-[22px] object-contain pointer-events-none"
                    />
                    <span>{m.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Two Filter Dropdowns: Status (All v) & Date (Choose a date v) */}
            <div className="grid grid-cols-2 gap-2.5">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setStatusMenuOpen((v) => !v)}
                  className="w-full h-[38px] px-3 rounded-[8px] bg-white flex items-center justify-between text-[13px] text-[#5E677A] cursor-pointer"
                >
                  <span>
                    {filterStatus === 'all'
                      ? isBn
                        ? 'সব'
                        : 'All'
                      : filterStatus === 'pending'
                      ? isBn
                        ? 'পেমেন্ট বাকি'
                        : 'To Be Paid'
                      : filterStatus === 'complete'
                      ? isBn
                        ? 'সম্পন্ন'
                        : 'Complete'
                      : filterStatus === 'review'
                      ? isBn
                        ? 'রিভিউতে'
                        : 'Under Review'
                      : isBn
                      ? 'ব্যর্থ'
                      : 'Failed'}
                  </span>
                  <ChevronDown size={16} className="text-[#8E96A8]" />
                </button>
                {statusMenuOpen && (
                  <div className="absolute left-0 right-0 top-[42px] z-30 rounded-[8px] bg-white shadow-[0_8px_22px_rgba(30,38,55,0.14)] overflow-hidden text-[13px]">
                    {(
                      [
                        { id: 'all', label: isBn ? 'সব' : 'All' },
                        { id: 'pending', label: isBn ? 'পেমেন্ট বাকি' : 'To Be Paid' },
                        { id: 'complete', label: isBn ? 'সম্পন্ন' : 'Complete' },
                        { id: 'review', label: isBn ? 'রিভিউতে' : 'Under Review' },
                        { id: 'failed', label: isBn ? 'ব্যর্থ' : 'Failed' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          setFilterStatus(opt.id);
                          setStatusMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2 text-left cursor-pointer ${
                          filterStatus === opt.id
                            ? 'bg-[#FFF3F2] text-[#F95959] font-medium'
                            : 'text-[#333B4A] active:bg-[#F5F6FA]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <label className="relative w-full h-[38px] px-3 rounded-[8px] bg-white flex items-center justify-between text-[13px] text-[#5E677A] cursor-pointer overflow-hidden">
                <span className="truncate">
                  {filterDate || (isBn ? 'তারিখ নির্বাচন' : 'Choose a date')}
                </span>
                <ChevronDown size={16} className="text-[#8E96A8] shrink-0" />
                <input
                  type="date"
                  value={filterDate}
                  onChange={(e) => setFilterDate(e.target.value)}
                  aria-label="Choose a date"
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
              </label>
            </div>
          </div>

          <div
            onClick={() => statusMenuOpen && setStatusMenuOpen(false)}
            className="flex-1 overflow-y-auto px-3 pt-1 pb-8 space-y-2.5"
          >
            {filteredDeposits.length === 0 ? (
              <div className="bg-white rounded-[10px] py-14 px-4 text-center shadow-[0_1px_6px_rgba(30,38,55,0.03)]">
                <div className="w-12 h-12 mx-auto rounded-full bg-[#F2F3F7] text-[#A2AAB9] flex items-center justify-center mb-2.5">
                  <FileText size={22} />
                </div>
                <p className="text-[13.5px] font-medium text-[#6C7589]">
                  {isBn
                    ? 'কোনো ডিপোজিট হিস্ট্রি পাওয়া যায়নি'
                    : 'No deposit history found'}
                </p>
                <p className="text-[12px] text-[#9BA3B4] mt-1">
                  {isBn
                    ? 'আপনি ডিপোজিট করলে সব অর্ডার এখানে দেখাবে'
                    : 'All deposit orders will appear here'}
                </p>
              </div>
            ) : (
              filteredDeposits.map(renderRecordCard)
            )}
          </div>
        </div>
      )}

      {/* Dedicated Deposit Order Detail Modal on clicking any history card */}
      {selectedRecord && (
        <div
          onClick={() => setSelectedRecord(null)}
          className="absolute inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[330px] rounded-[14px] bg-white overflow-hidden shadow-2xl"
          >
            <div className="bg-gradient-to-r from-[#F95959] to-[#FF8A7A] px-4 py-3 flex items-center justify-between text-white">
              <span className="text-[15px] font-semibold">
                {isBn ? 'ডিপোজিট বিস্তারিত' : 'Deposit details'}
              </span>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setSelectedRecord(null)}
                className="w-7 h-7 rounded-full flex items-center justify-center active:bg-white/20 cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            <div className="px-4 py-4 space-y-3 text-[13px]">
              <div className="flex flex-col items-center pb-3 border-b border-[#F2F3F7]">
                <span
                  className={`px-3 py-1 rounded-full text-[12px] font-semibold ${
                    selectedRecord.status === 'complete'
                      ? 'bg-[#E9F9F0] text-[#14B866]'
                      : selectedRecord.status === 'pending'
                      ? 'bg-[#EAF3FF] text-[#5BA2F5]'
                      : selectedRecord.status === 'review'
                      ? 'bg-[#FEF6E6] text-[#F59E0B]'
                      : 'bg-[#FFF0F0] text-[#F95959]'
                  }`}
                >
                  {selectedRecord.status === 'complete'
                    ? isBn
                      ? 'সম্পন্ন'
                      : 'Complete'
                    : selectedRecord.status === 'pending'
                    ? isBn
                      ? 'পেমেন্ট বাকি'
                      : 'To Be Paid'
                    : selectedRecord.status === 'review'
                    ? isBn
                      ? 'রিভিউতে'
                      : 'Under Review'
                    : isBn
                    ? 'অসম্পূর্ণ / ব্যর্থ'
                    : 'Incomplete / Failed'}
                </span>
                <span className="mt-2 text-[26px] font-bold text-[#F5A84E] tabular-nums">
                  ৳
                  {selectedRecord.amount.toLocaleString('en-US', {
                    minimumFractionDigits: 2,
                  })}
                </span>
              </div>

              <div className="flex justify-between items-center">
                <span className="text-[#7A8499]">
                  {isBn ? 'পেমেন্ট মাধ্যম' : 'Payment method'}
                </span>
                <span className="font-medium text-[#1E2637] uppercase">
                  {selectedRecord.method}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#7A8499]">{isBn ? 'চ্যানেল' : 'Channel'}</span>
                <span className="font-medium text-[#1E2637]">
                  {selectedRecord.channel}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-[#7A8499]">{isBn ? 'সময়' : 'Time'}</span>
                <span className="text-[#4B5565] tabular-nums">
                  {selectedRecord.createdAt}
                </span>
              </div>
              <div className="flex justify-between items-center gap-2">
                <span className="text-[#7A8499] shrink-0">
                  {isBn ? 'অর্ডার নাম্বার' : 'Order number'}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(
                        selectedRecord.orderNumber
                      );
                    } catch {
                      // ignore clipboard error
                    }
                    onToast(
                      isBn ? 'অর্ডার নাম্বার কপি হয়েছে' : 'Order number copied'
                    );
                  }}
                  className="flex items-center gap-1 text-[#1E2637] font-medium cursor-pointer active:opacity-70"
                >
                  <span className="truncate max-w-[160px] tabular-nums">
                    {selectedRecord.orderNumber}
                  </span>
                  <Copy size={13} className="text-[#9BA3B4] shrink-0" />
                </button>
              </div>
              {selectedRecord.trxId && (
                <div className="flex justify-between items-center gap-2">
                  <span className="text-[#7A8499]">TrxID</span>
                  <span className="font-medium text-[#14B866] tabular-nums">
                    {selectedRecord.trxId}
                  </span>
                </div>
              )}

              {selectedRecord.status === 'pending' ? (
                <div className="mt-2 space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedRecord;
                      setSelectedRecord(null);
                      setShowHistoryPage(false);
                      onOpenCashier(target);
                    }}
                    className="w-full h-[40px] rounded-full bg-[#086943] text-white font-semibold text-[14px] cursor-pointer active:opacity-90"
                  >
                    {isBn ? 'পেমেন্ট সম্পন্ন করুন (TrxID দিন)' : 'Pay Now / Enter TrxID'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const target = selectedRecord;
                      setSelectedRecord(null);
                      setShowHistoryPage(false);
                      onOpenSubmitReceipt(target);
                    }}
                    className="w-full h-[40px] rounded-full bg-gradient-to-r from-[#FF6E67] to-[#FF8A7A] text-white font-semibold text-[13.5px] cursor-pointer active:opacity-90"
                  >
                    {isBn ? 'রসিদ জমা দিন' : 'Submit Receipt'}
                  </button>
                </div>
              ) : selectedRecord.status === 'failed' ? (
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedRecord;
                    setSelectedRecord(null);
                    setShowHistoryPage(false);
                    onOpenSubmitReceipt(target);
                  }}
                  className="mt-2 w-full h-[42px] rounded-full bg-gradient-to-r from-[#FF6E67] to-[#FF8A7A] text-white font-semibold text-[14px] shadow-[0_4px_12px_rgba(249,89,89,0.28)] cursor-pointer active:opacity-90"
                >
                  {isBn ? 'ডিপোজিট সাবমিট / রসিদ জমা দিন' : 'Submit Receipt'}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setSelectedRecord(null)}
                  className="mt-2 w-full h-[40px] rounded-full bg-[#F2F3F7] text-[#333B4A] font-semibold text-[14px] cursor-pointer active:bg-[#E7E9F1]"
                >
                  {isBn ? 'বন্ধ করুন' : 'Close'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
