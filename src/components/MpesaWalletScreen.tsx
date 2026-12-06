import React, { useState } from 'react';
import { ArrowLeft, CheckCircle2, RefreshCw, ShieldCheck, Smartphone, Wallet } from 'lucide-react';
import { formatKES } from '../data/jiraniData';
import { MpesaTransaction, ScreenId } from '../types';

export interface MpesaGatewayConfig {
  liveConfigured: boolean;
  environment: 'sandbox' | 'production';
  shortcodeMasked: string | null;
  tillConfigured?: boolean;
}

export interface StkPushPayloadOptions {
  accountReference?: string;
  transactionType?: 'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline';
}

interface MpesaWalletScreenProps {
  walletBalance: number;
  transactions: MpesaTransaction[];
  mpesaConfig: MpesaGatewayConfig;
  refreshingLedger: boolean;
  onRefreshLedger: () => void;
  onTriggerStkPush: (
    amount: number,
    phone: string,
    items: string,
    options?: StkPushPayloadOptions
  ) => void;
  onNavigate: (screen: ScreenId) => void;
}

const QUICK_AMOUNTS = [100, 250, 500, 1000];

export const MpesaWalletScreen: React.FC<MpesaWalletScreenProps> = ({
  walletBalance,
  transactions,
  mpesaConfig,
  refreshingLedger,
  onRefreshLedger,
  onTriggerStkPush,
  onNavigate,
}) => {
  const [amount, setAmount] = useState('250');
  const [phone, setPhone] = useState('0712345678');
  const [transactionType, setTransactionType] = useState<
    'CustomerPayBillOnline' | 'CustomerBuyGoodsOnline'
  >('CustomerPayBillOnline');
  const [accountReference, setAccountReference] = useState('JiraniWallet');
  const [description, setDescription] = useState('Wallet Top-up');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onTriggerStkPush(
      parseInt(amount, 10) || 0,
      phone,
      description.trim() || 'M-PESA STK Payment',
      {
        accountReference: accountReference.trim() || 'Jirani',
        transactionType,
      }
    );
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('home')}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0B1E2D] cursor-pointer"
            aria-label="Back to home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-[#0B1E2D]">M-PESA STK Push & Wallet</h1>
            <p className="text-sm text-slate-500">
              {mpesaConfig.liveConfigured
                ? `Connected to Safaricom Daraja (${mpesaConfig.environment}) · Shortcode ${mpesaConfig.shortcodeMasked}`
                : 'Server-backed STK Push engine · Configure Daraja secrets for live Safaricom pushes'}
            </p>
          </div>
        </div>

        <div
          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-2 border ${
            mpesaConfig.liveConfigured
              ? 'bg-emerald-50 border-emerald-200 text-[#15803D]'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          {mpesaConfig.liveConfigured ? (
            <>
              <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
              <span>Daraja {mpesaConfig.environment} active</span>
            </>
          ) : (
            <>
              <ShieldCheck className="w-4 h-4 text-amber-700" />
              <span>Test STK mode</span>
            </>
          )}
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl bg-[#0B1E2D] text-white p-6 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-300">Jirani Wallet Balance</span>
              <Wallet className="w-5 h-5 text-[#4ADE80]" />
            </div>
            <p className="text-3xl font-extrabold font-mono tabular-nums">
              {formatKES(walletBalance)}
            </p>
            <button
              onClick={() => onNavigate('soko')}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              Shop Jirani Soko
            </button>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-2xl bg-white border border-slate-200 p-5 space-y-3.5"
          >
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-[#16A34A]" />
              <h2 className="text-base font-bold text-[#0B1E2D]">Send M-PESA STK Push</h2>
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100">
              <button
                type="button"
                onClick={() => setTransactionType('CustomerPayBillOnline')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  transactionType === 'CustomerPayBillOnline'
                    ? 'bg-white text-[#0B1E2D] shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Paybill
              </button>
              <button
                type="button"
                onClick={() => setTransactionType('CustomerBuyGoodsOnline')}
                className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  transactionType === 'CustomerBuyGoodsOnline'
                    ? 'bg-white text-[#0B1E2D] shadow-sm'
                    : 'text-slate-600'
                }`}
              >
                Buy Goods (Till)
              </button>
            </div>
            {mpesaConfig.liveConfigured &&
              !mpesaConfig.tillConfigured &&
              transactionType === 'CustomerBuyGoodsOnline' && (
                <p className="text-[11px] text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
                  Live Daraja Paybill shortcode ({mpesaConfig.shortcodeMasked}) is active. Set{' '}
                  <span className="font-mono">MPESA_TILL_NUMBER</span> in Secrets for Till pushes, or switch to Paybill.
                </p>
              )}

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">Amount (KES)</label>
              <input
                type="number"
                min={1}
                max={150000}
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="250"
                required
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
              <div className="grid grid-cols-4 gap-2 mt-2">
                {QUICK_AMOUNTS.map((val) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setAmount(String(val))}
                    className={`min-h-[36px] rounded-lg border text-xs font-mono tabular-nums font-semibold transition-colors cursor-pointer ${
                      Number(amount) === val
                        ? 'border-[#16A34A] bg-emerald-50 text-[#15803D]'
                        : 'border-slate-200 bg-slate-50 text-[#0B1E2D] hover:bg-slate-100'
                    }`}
                  >
                    {val}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">M-PESA Phone</label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0712345678"
                required
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
            </div>

            <div className="grid sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Account Reference
                </label>
                <input
                  type="text"
                  maxLength={12}
                  value={accountReference}
                  onChange={(e) => setAccountReference(e.target.value)}
                  placeholder="JiraniWallet"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 text-xs font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">
                  Description
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Wallet Top-up"
                  className="w-full min-h-[42px] px-3 rounded-xl border border-slate-200 text-xs"
                />
              </div>
            </div>

            {!mpesaConfig.liveConfigured && (
              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-xl p-3 leading-relaxed">
                To trigger real Safaricom phone prompts, add{' '}
                <span className="font-mono font-semibold">MPESA_CONSUMER_KEY</span>,{' '}
                <span className="font-mono font-semibold">MPESA_CONSUMER_SECRET</span>,{' '}
                <span className="font-mono font-semibold">MPESA_SHORTCODE</span>, and{' '}
                <span className="font-mono font-semibold">MPESA_PASSKEY</span> in Settings → Secrets.
              </p>
            )}

            <button
              type="submit"
              className="w-full min-h-[48px] px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-bold transition-colors cursor-pointer"
            >
              Send M-PESA STK Prompt
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-[#0B1E2D]">Live Transaction Ledger</h2>
              <p className="text-xs text-slate-500 font-mono tabular-nums">
                {transactions.length} server-tracked records
              </p>
            </div>
            <button
              onClick={onRefreshLedger}
              disabled={refreshingLedger}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-semibold text-[#0B1E2D] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshingLedger ? 'animate-spin' : ''}`} />
              <span>{refreshingLedger ? 'Syncing...' : 'Refresh Ledger'}</span>
            </button>
          </div>

          {transactions.length === 0 ? (
            <p className="text-sm text-slate-500 py-8 text-center">
              No transactions yet. Initiate an STK Push or pay for a Soko order to see live updates here.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {transactions.map((tx) => (
                <div key={tx.id} className="py-3.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-semibold text-[#0B1E2D] truncate">{tx.items}</p>
                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                        {tx.mode === 'daraja' ? 'Daraja' : 'Test STK'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 font-mono tabular-nums">
                      +{tx.phone} · {tx.createdAt}
                      {tx.accountReference ? ` · Ref ${tx.accountReference}` : ''}
                    </p>
                    {tx.mpesaCode && (
                      <p className="text-xs text-[#15803D] font-mono tabular-nums mt-0.5">
                        Receipt: {tx.mpesaCode}
                      </p>
                    )}
                    {tx.resultDesc && (
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{tx.resultDesc}</p>
                    )}
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-bold font-mono tabular-nums text-[#0B1E2D]">
                      {formatKES(tx.amount)}
                    </p>
                    <p
                      className={`text-xs font-semibold ${
                        tx.status === 'Paid'
                          ? 'text-[#16A34A]'
                          : tx.status === 'Failed'
                            ? 'text-red-600'
                            : 'text-amber-600'
                      }`}
                    >
                      {tx.status}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
