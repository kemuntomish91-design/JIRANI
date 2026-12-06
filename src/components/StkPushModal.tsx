import React from 'react';
import { CheckCircle2, Loader2, RefreshCw, Smartphone, X, XCircle } from 'lucide-react';
import { formatKES } from '../data/jiraniData';

export interface StkModalState {
  open: boolean;
  txId: string | null;
  checkoutRequestId?: string;
  mode: 'daraja' | 'sandbox-local';
  amount: number;
  phone: string;
  items: string;
  customerMessage?: string;
  resultDesc?: string;
  stage: 'awaiting' | 'processing' | 'paid' | 'failed';
  mpesaCode?: string;
}

interface StkPushModalProps {
  state: StkModalState;
  onSimulatePin: () => void;
  onCheckStatus: () => void;
  onCancel: () => void;
  onContinue: () => void;
}

export const StkPushModal: React.FC<StkPushModalProps> = ({
  state,
  onSimulatePin,
  onCheckStatus,
  onCancel,
  onContinue,
}) => {
  if (!state.open) return null;

  const progressWidth =
    state.stage === 'awaiting'
      ? '35%'
      : state.stage === 'processing'
        ? '72%'
        : '100%';

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-end sm:items-center justify-center bg-[#0B1E2D]/60 backdrop-blur-sm p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="stk-title"
    >
      <div className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-5">
        <div className="mx-auto w-10 h-1 rounded-full bg-slate-200 sm:hidden" />

        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 text-[#16A34A] flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <h3 id="stk-title" className="text-lg font-bold text-[#0B1E2D]">
                {state.mode === 'daraja' ? 'Live M-PESA STK Push' : 'M-PESA STK Push'}
              </h3>
              <p className="text-xs text-slate-500">
                +{state.phone} · <span className="font-mono tabular-nums">{formatKES(state.amount)}</span>
              </p>
            </div>
          </div>
          <button
            onClick={onCancel}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 hover:text-[#0B1E2D] transition-colors cursor-pointer"
            aria-label="Close payment modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          {state.customerMessage ? (
            <span>{state.customerMessage} </span>
          ) : (
            <span>Enter your M-PESA PIN on your phone to pay </span>
          )}
          <span className="font-mono font-semibold text-[#0B1E2D]">{formatKES(state.amount)}</span> for{' '}
          <span className="font-medium text-[#0B1E2D]">{state.items}</span>.
        </p>

        {state.checkoutRequestId && (
          <p className="text-[11px] font-mono text-slate-500 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200/70 truncate">
            Request ID: {state.checkoutRequestId}
          </p>
        )}

        <div className="space-y-3 py-3 border-y border-slate-100">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>
              {state.stage === 'awaiting' &&
                (state.mode === 'daraja'
                  ? 'Safaricom prompt sent · Listening for M-PESA confirmation'
                  : 'Request sent · Awaiting PIN')}
              {state.stage === 'processing' && 'Checking live M-PESA confirmation...'}
              {state.stage === 'paid' && 'Confirmed · Receipt generated'}
              {state.stage === 'failed' && (state.resultDesc || 'Payment cancelled or failed')}
            </span>
            <span className="font-mono tabular-nums text-[#0B1E2D]">{progressWidth}</span>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-100 overflow-hidden">
            <div
              className={`h-full transition-all duration-500 ${
                state.stage === 'failed' ? 'bg-red-600' : 'bg-[#16A34A]'
              }`}
              style={{ width: progressWidth }}
            />
          </div>
        </div>

        {(state.stage === 'processing' || (state.mode === 'daraja' && state.stage === 'awaiting')) && (
          <div className="flex items-center gap-3 text-sm text-slate-700 py-1">
            <Loader2 className="w-4 h-4 animate-spin text-[#16A34A]" />
            <span>
              {state.mode === 'daraja'
                ? 'Polling Safaricom Daraja for live payment status...'
                : 'Confirming M-PESA transaction...'}
            </span>
          </div>
        )}

        {state.stage === 'paid' && (
          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
            <CheckCircle2 className="w-5 h-5 text-[#16A34A] shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold">Payment Successful</p>
              <p className="text-xs font-mono tabular-nums">Receipt: {state.mpesaCode}</p>
            </div>
          </div>
        )}

        {state.stage === 'failed' && (
          <div className="flex items-center gap-3 p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-900">
            <XCircle className="w-5 h-5 text-red-600 shrink-0" />
            <div>
              <p className="text-sm font-semibold">Payment Not Completed</p>
              <p className="text-xs">{state.resultDesc || 'You can retry anytime from your wallet or cart.'}</p>
            </div>
          </div>
        )}

        <div className="flex items-center gap-3 pt-1">
          {state.stage === 'paid' ? (
            <button
              onClick={onContinue}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              Continue
            </button>
          ) : state.stage === 'failed' ? (
            <button
              onClick={onCancel}
              className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0B1E2D] text-white font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
            >
              Close
            </button>
          ) : (
            <>
              <button
                onClick={onCancel}
                className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0B1E2D] font-medium text-sm transition-colors whitespace-nowrap cursor-pointer"
              >
                Cancel
              </button>
              {state.mode === 'daraja' ? (
                <button
                  onClick={onCheckStatus}
                  disabled={state.stage === 'processing'}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0B1E2D] hover:bg-slate-800 disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Check Status</span>
                </button>
              ) : (
                <button
                  onClick={onSimulatePin}
                  disabled={state.stage === 'processing'}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0B1E2D] hover:bg-slate-800 disabled:opacity-60 text-white font-semibold text-sm transition-colors whitespace-nowrap cursor-pointer"
                >
                  {state.stage === 'processing' ? 'Confirming...' : "I've Entered PIN"}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
