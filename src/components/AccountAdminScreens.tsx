import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Crosshair,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  MapPin,
  Plus,
  Shield,
  ShieldCheck,
  Store,
  UserCheck,
} from 'lucide-react';
import { formatKES } from '../data/jiraniData';
import {
  BusinessProfile,
  MpesaTransaction,
  OrderRecord,
  ScreenId,
  UserLocation,
  UserProfile,
} from '../types';

const SECURITY_QUESTIONS = [
  'What is the name of the primary school you attended?',
  'In which town or estate did you spend your childhood?',
  'What was the name of your first trusted local duka or mentor?',
  'What is your favorite Kenyan coastal or upcountry destination?',
];

function getPasswordChecks(pw: string) {
  return [
    { label: 'At least 8 characters', ok: pw.length >= 8 && pw.length <= 128 },
    { label: 'One uppercase letter (A-Z)', ok: /[A-Z]/.test(pw) },
    { label: 'One lowercase letter (a-z)', ok: /[a-z]/.test(pw) },
    { label: 'One number (0-9)', ok: /[0-9]/.test(pw) },
    { label: 'One special character (!@#$...)', ok: /[^A-Za-z0-9]/.test(pw) },
  ];
}

const PasswordChecklist: React.FC<{ password: string }> = ({ password }) => {
  const checks = getPasswordChecks(password);
  return (
    <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-3 space-y-1.5">
      <p className="text-xs font-semibold text-[#0B1E2D]">Password security requirements</p>
      <div className="grid sm:grid-cols-2 gap-1">
        {checks.map((c) => (
          <div key={c.label} className="flex items-center gap-1.5 text-xs">
            <span
              className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                c.ok ? 'bg-[#16A34A] text-white' : 'bg-slate-200 text-slate-500'
              }`}
            >
              <Check className="w-2.5 h-2.5" />
            </span>
            <span className={c.ok ? 'text-[#15803D] font-medium' : 'text-slate-500'}>{c.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

interface SignupScreenProps {
  user: UserProfile | null;
  authToken: string | null;
  location: UserLocation | null;
  detectingLocation: boolean;
  onDetectLocation: () => void;
  onAuthSuccess: (token: string, user: UserProfile) => void;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
  onToast: (msg: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

export const SignupScreen: React.FC<SignupScreenProps> = ({
  user,
  authToken,
  location,
  detectingLocation,
  onDetectLocation,
  onAuthSuccess,
  onUserUpdated,
  onLogout,
  onToast,
  onNavigate,
}) => {
  const [mode, setMode] = useState<'signup' | 'login' | 'recover'>('signup');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Signup form
  const [name, setName] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [role, setRole] = useState<'user' | 'business'>('user');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [securityQuestion, setSecurityQuestion] = useState(SECURITY_QUESTIONS[0]);
  const [securityAnswer, setSecurityAnswer] = useState('');

  // Login / Recovery
  const [loginId, setLoginId] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [recoverId, setRecoverId] = useState('');
  const [recoverAnswer, setRecoverAnswer] = useState('');
  const [recoverNewPassword, setRecoverNewPassword] = useState('');

  // OTP Challenge
  const [challengeId, setChallengeId] = useState<string | null>(null);
  const [challengePurpose, setChallengePurpose] = useState<'signup' | 'login'>('signup');
  const [otpInput, setOtpInput] = useState('');
  const [previewOtp, setPreviewOtp] = useState<string | null>(null);

  // Security Dashboard controls
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');

  const handleSignupSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (password !== confirmPassword) {
      setErrorMsg('Passwords do not match.');
      return;
    }
    const detectedCounty = location?.county || (location?.name ? location.name.split(',').slice(-1)[0].trim() : 'Detected Area');
    const detectedSubcounty = location?.subcounty || (location?.name ? location.name.split(',')[0].trim() : 'Local Area');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          identifier: identifier.trim(),
          password,
          county: detectedCounty,
          subcounty: detectedSubcounty,
          role,
          securityQuestion,
          securityAnswer: securityAnswer.trim(),
        }),
      });
      const data = (await res.json()) as {
        challengeId?: string;
        previewOtp?: string;
        error?: string;
      };
      if (!res.ok || !data.challengeId) {
        setErrorMsg(data.error || 'Could not create account.');
        return;
      }
      setChallengeId(data.challengeId);
      setChallengePurpose('signup');
      setPreviewOtp(data.previewOtp || null);
      setOtpInput('');
      onToast('Verification code generated. Enter the 6-digit OTP to activate your account.');
    } catch {
      setErrorMsg('Network error contacting authentication server.');
    } finally {
      setBusy(false);
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: loginId.trim(),
          password: loginPassword,
        }),
      });
      const data = (await res.json()) as {
        requiresOtp?: boolean;
        challengeId?: string;
        previewOtp?: string;
        token?: string;
        user?: UserProfile;
        error?: string;
      };
      if (!res.ok) {
        setErrorMsg(data.error || 'Sign in failed.');
        return;
      }
      if (data.requiresOtp && data.challengeId) {
        setChallengeId(data.challengeId);
        setChallengePurpose('login');
        setPreviewOtp(data.previewOtp || null);
        setOtpInput('');
        onToast('2FA challenge issued. Enter your 6-digit verification code.');
        return;
      }
      if (data.token && data.user) {
        onAuthSuccess(data.token, data.user);
        setLoginPassword('');
      }
    } catch {
      setErrorMsg('Network error contacting authentication server.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challengeId) return;
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/verify-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId,
          otp: otpInput.trim(),
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: UserProfile;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        setErrorMsg(data.error || 'Verification failed.');
        return;
      }
      setChallengeId(null);
      setPreviewOtp(null);
      setOtpInput('');
      setPassword('');
      setConfirmPassword('');
      setLoginPassword('');
      onAuthSuccess(data.token, data.user);
    } catch {
      setErrorMsg('Network error verifying OTP.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecoverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBusy(true);
    try {
      const res = await fetch('/api/auth/recover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier: recoverId.trim(),
          securityAnswer: recoverAnswer.trim(),
          newPassword: recoverNewPassword,
        }),
      });
      const data = (await res.json()) as { recovered?: boolean; error?: string };
      if (!res.ok || !data.recovered) {
        setErrorMsg(data.error || 'Account recovery failed.');
        return;
      }
      setRecoverAnswer('');
      setRecoverNewPassword('');
      setMode('login');
      setLoginId(recoverId.trim());
      onToast('Password reset complete. Sign in with your new password.');
    } catch {
      setErrorMsg('Network error during recovery.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggle2fa = async () => {
    if (!user || !authToken) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/auth/toggle-2fa', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ enabled: !user.twoFactorEnabled }),
      });
      const data = (await res.json()) as { user?: UserProfile; error?: string };
      if (!res.ok || !data.user) {
        if (res.status === 401) {
          onLogout();
        }
        setErrorMsg(data.error || 'Could not update 2FA preference.');
        return;
      }
      onUserUpdated(data.user);
      onToast(`Two-Factor Authentication ${data.user.twoFactorEnabled ? 'enabled' : 'disabled'}`);
    } catch {
      setErrorMsg('Failed to update 2FA setting.');
    } finally {
      setBusy(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setErrorMsg(null);
    if (newPassword !== confirmNewPassword) {
      setErrorMsg('New passwords do not match.');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          currentPassword,
          newPassword,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        user?: UserProfile;
        error?: string;
      };
      if (!res.ok || !data.token || !data.user) {
        if (res.status === 401 && data.error?.includes('Session')) {
          onLogout();
        }
        setErrorMsg(data.error || 'Unable to change password.');
        return;
      }
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      onAuthSuccess(data.token, data.user);
      onToast('Password updated and previous sessions rotated.');
    } catch {
      setErrorMsg('Network error updating password.');
    } finally {
      setBusy(false);
    }
  };

  const handleRevokeAllSessions = async () => {
    if (!authToken) return;
    setBusy(true);
    try {
      await fetch('/api/auth/revoke-sessions', {
        method: 'POST',
        headers: { Authorization: `Bearer ${authToken}` },
      });
    } catch {
      // Clear local session regardless
    } finally {
      setBusy(false);
      onLogout();
      onToast('All sessions revoked. Signed out safely.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <button
          onClick={() => onNavigate('home')}
          className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0B1E2D] cursor-pointer"
          aria-label="Back to home"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div>
          <h1 className="text-2xl font-bold text-[#0B1E2D]">Account & Security Center</h1>
          <p className="text-sm text-slate-500">
            Protected sign up, 2FA verification, password management & account recovery
          </p>
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 flex items-center gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-2xl bg-white border border-slate-200 p-6 space-y-5">
          {user && authToken ? (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200">
                <div className="flex items-center gap-3 min-w-0">
                  <UserCheck className="w-6 h-6 text-[#16A34A] shrink-0" />
                  <div className="min-w-0">
                    <p className="text-base font-bold text-[#0B1E2D] truncate">{user.name}</p>
                    <p className="text-xs text-slate-600 font-mono tabular-nums truncate">
                      {user.identifier} · {user.subcounty}, {user.county} · {user.type}
                    </p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-xs font-semibold text-[#15803D]">
                  Verified Session
                </span>
              </div>

              {/* 2FA Toggle */}
              <div className="p-4 rounded-xl border border-slate-200 flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#16A34A]" />
                    <p className="text-sm font-bold text-[#0B1E2D]">Two-Factor Authentication (2FA)</p>
                  </div>
                  <p className="text-xs text-slate-600">
                    Require a 6-digit one-time verification code every time you sign in.
                  </p>
                </div>
                <button
                  onClick={handleToggle2fa}
                  disabled={busy}
                  className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                    user.twoFactorEnabled
                      ? 'bg-[#16A34A] hover:bg-[#15803D] text-white'
                      : 'bg-slate-200 hover:bg-slate-300 text-[#0B1E2D]'
                  }`}
                >
                  {user.twoFactorEnabled ? '2FA Enabled' : 'Enable 2FA'}
                </button>
              </div>

              {/* Change Password */}
              <form onSubmit={handleChangePassword} className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#0B1E2D]" />
                  <h2 className="text-sm font-bold text-[#0B1E2D]">Change Password & Rotate Tokens</h2>
                </div>
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  required
                  className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
                />
                <div className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="New strong password"
                    required
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
                  />
                  <input
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Confirm new password"
                    required
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
                  />
                </div>
                {newPassword && <PasswordChecklist password={newPassword} />}
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B1E2D] hover:bg-slate-800 text-white text-sm font-semibold cursor-pointer"
                >
                  Update Password
                </button>
              </form>

              {/* Session Actions */}
              <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-100">
                <button
                  onClick={handleRevokeAllSessions}
                  disabled={busy}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                >
                  <Shield className="w-4 h-4" />
                  <span>Revoke All Sessions & Log Out</span>
                </button>
                <button
                  onClick={onLogout}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium inline-flex items-center gap-2 cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Log Out</span>
                </button>
              </div>
            </div>
          ) : challengeId ? (
            <form onSubmit={handleVerifyOtp} className="space-y-4">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#16A34A]" />
                <h2 className="text-lg font-bold text-[#0B1E2D]">
                  {challengePurpose === 'signup' ? 'Verify Your Account (OTP)' : 'Two-Factor Sign-In Verification'}
                </h2>
              </div>
              <p className="text-sm text-slate-600">
                Enter the 6-digit verification code to issue your session token. Codes expire after 5 minutes (max 5 attempts).
              </p>
              {previewOtp && (
                <div className="rounded-xl bg-amber-50 border border-amber-200 px-4 py-3 text-xs text-amber-900">
                  Local test verification code:{' '}
                  <span className="font-mono font-bold text-sm text-[#0B1E2D]">{previewOtp}</span>
                </div>
              )}
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={otpInput}
                onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                placeholder="000000"
                required
                className="w-full min-h-[50px] px-4 rounded-xl border border-slate-200 text-center text-xl font-mono tracking-[0.45em]"
              />
              <div className="flex flex-wrap gap-3">
                <button
                  type="submit"
                  disabled={busy || otpInput.length !== 6}
                  className="flex-1 min-h-[46px] px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>{busy ? 'Verifying...' : 'Verify & Issue Session'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setChallengeId(null);
                    setPreviewOtp(null);
                    setOtpInput('');
                    setErrorMsg(null);
                  }}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-medium cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <>
              {/* Mode Tabs */}
              <div className="grid grid-cols-3 gap-2 p-1 rounded-xl bg-slate-100">
                <button
                  type="button"
                  onClick={() => {
                    setMode('signup');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[40px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    mode === 'signup' ? 'bg-white text-[#0B1E2D] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Create Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[40px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    mode === 'login' ? 'bg-white text-[#0B1E2D] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('recover');
                    setErrorMsg(null);
                  }}
                  className={`min-h-[40px] px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    mode === 'recover' ? 'bg-white text-[#0B1E2D] shadow-sm' : 'text-slate-600'
                  }`}
                >
                  Recover
                </button>
              </div>

              {mode === 'signup' && (
                <form onSubmit={handleSignupSubmit} className="space-y-4">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full Name"
                      required
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
                    />
                    <input
                      type="text"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="Phone (0712...) or Email"
                      required
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <div className="rounded-xl bg-slate-50 border border-slate-200/80 px-3.5 py-2.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <MapPin className="w-4 h-4 text-[#16A34A] shrink-0" />
                      <div className="min-w-0">
                        <p className="text-[11px] font-medium text-slate-500">Detected Location</p>
                        <p className="text-xs font-semibold text-[#0B1E2D] truncate">
                          {location ? location.name : 'Not detected yet'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={onDetectLocation}
                      disabled={detectingLocation}
                      className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-xs font-semibold text-[#0B1E2D] inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                    >
                      <Crosshair className="w-3.5 h-3.5 text-[#16A34A]" />
                      <span>{detectingLocation ? 'Detecting...' : 'Detect'}</span>
                    </button>
                  </div>

                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as 'user' | 'business')}
                    aria-label="Account role"
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
                  >
                    <option value="user">Customer · Soko, Health, Jobs & Community</option>
                    <option value="business">Business · Sell on Jirani Soko</option>
                  </select>

                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Create strong password"
                        required
                        className="w-full min-h-[44px] pl-3.5 pr-10 rounded-xl border border-slate-200 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((prev) => !prev)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm password"
                      required
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <PasswordChecklist password={password} />

                  <div className="space-y-2.5 pt-1">
                    <label className="block text-xs font-semibold text-[#0B1E2D]">
                      Account Recovery Security Question
                    </label>
                    <select
                      value={securityQuestion}
                      onChange={(e) => setSecurityQuestion(e.target.value)}
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
                    >
                      {SECURITY_QUESTIONS.map((q) => (
                        <option key={q} value={q}>
                          {q}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={securityAnswer}
                      onChange={(e) => setSecurityAnswer(e.target.value)}
                      placeholder="Your secret recovery answer"
                      required
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                  >
                    {busy ? 'Creating Protected Account...' : 'Create Account & Send 2FA Code'}
                  </button>
                </form>
              )}

              {mode === 'login' && (
                <form onSubmit={handleLoginSubmit} className="space-y-4">
                  <div className="space-y-3">
                    <input
                      type="text"
                      value={loginId}
                      onChange={(e) => setLoginId(e.target.value)}
                      placeholder="Phone number or email"
                      required
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
                    />
                    <input
                      type="password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Password"
                      required
                      className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
                    />
                  </div>
                  <p className="text-xs text-slate-500">
                    Protected with brute-force lockout (max 5 failed attempts) and 2FA OTP verification.
                  </p>
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#0B1E2D] hover:bg-slate-800 disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                  >
                    {busy ? 'Signing In...' : 'Sign In Securely'}
                  </button>
                </form>
              )}

              {mode === 'recover' && (
                <form onSubmit={handleRecoverSubmit} className="space-y-4">
                  <input
                    type="text"
                    value={recoverId}
                    onChange={(e) => setRecoverId(e.target.value)}
                    placeholder="Registered phone number or email"
                    required
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
                  />
                  <input
                    type="text"
                    value={recoverAnswer}
                    onChange={(e) => setRecoverAnswer(e.target.value)}
                    placeholder="Security recovery answer"
                    required
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
                  />
                  <input
                    type="password"
                    value={recoverNewPassword}
                    onChange={(e) => setRecoverNewPassword(e.target.value)}
                    placeholder="New strong password"
                    required
                    className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
                  />
                  {recoverNewPassword && <PasswordChecklist password={recoverNewPassword} />}
                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
                  >
                    {busy ? 'Resetting Password...' : 'Verify Answer & Reset Password'}
                  </button>
                </form>
              )}
            </>
          )}
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl bg-[#0B1E2D] text-white p-6 space-y-3">
            <Store className="w-6 h-6 text-[#4ADE80]" />
            <h2 className="text-lg font-bold">Run a Local Duka or Stall?</h2>
            <p className="text-sm text-slate-300">
              Publish products live to Jirani Soko and monitor M-PESA sales and delivery orders through the protected Business Portal.
            </p>
            <button
              onClick={() => onNavigate('admin')}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-sm font-semibold cursor-pointer"
            >
              Open Business Admin
            </button>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 p-6 space-y-3">
            <div className="flex items-center gap-2">
              <Lock className="w-5 h-5 text-[#16A34A]" />
              <h2 className="text-base font-bold text-[#0B1E2D]">Built-In Security Safeguards</h2>
            </div>
            <ul className="space-y-2 text-xs text-slate-600 leading-relaxed">
              <li>Server-side password & answer hashing using cryptographic scrypt salts.</li>
              <li>2FA 6-digit OTP verification on signup and sign-in with automatic lockout after 5 failures.</li>
              <li>Signed Bearer session tokens held strictly in memory with instant token rotation and revocation.</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

interface AdminScreenProps {
  biz: BusinessProfile | null;
  adminToken: string | null;
  orders: OrderRecord[];
  transactions: MpesaTransaction[];
  onAdminAuthSuccess: (token: string, biz: BusinessProfile) => void;
  onLogoutBiz: () => void;
  onAddProduct: (name: string, price: number, cat: 'Mboga' | 'Duka' | 'Food') => void;
  onToast: (msg: string) => void;
  onNavigate: (screen: ScreenId) => void;
}

export const AdminScreen: React.FC<AdminScreenProps> = ({
  biz,
  adminToken,
  orders,
  transactions,
  onAdminAuthSuccess,
  onLogoutBiz,
  onAddProduct,
  onToast,
  onNavigate,
}) => {
  const [adminStatus, setAdminStatus] = useState<{
    envConfigured: boolean;
    claimed: boolean;
    businessName: string | null;
  } | null>(null);
  const [bizName, setBizName] = useState('');
  const [bizPhone, setBizPhone] = useState('');
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [prodName, setProdName] = useState('');
  const [prodPrice, setProdPrice] = useState('');
  const [prodCat, setProdCat] = useState<'Mboga' | 'Duka' | 'Food'>('Duka');

  const totalSales = orders.reduce((sum, o) => sum + o.total, 0);

  useEffect(() => {
    if (biz && adminToken) return;
    let active = true;
    fetch('/api/admin/status')
      .then((res) => res.json())
      .then((data: { envConfigured: boolean; claimed: boolean; businessName: string | null }) => {
        if (!active) return;
        setAdminStatus(data);
        if (data.businessName) setBizName(data.businessName);
      })
      .catch(() => {
        // Fallback silently
      });
    return () => {
      active = false;
    };
  }, [biz, adminToken]);

  const isClaimMode = Boolean(adminStatus && !adminStatus.claimed && !adminStatus.envConfigured);

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (isClaimMode && passcode !== confirmPasscode) {
      setErrorMsg('Admin passcodes do not match.');
      return;
    }

    setBusy(true);
    try {
      const endpoint = isClaimMode ? '/api/admin/claim' : '/api/admin/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          businessName: bizName.trim() || 'Westlands Fresh Duka',
          phone: bizPhone.trim(),
          passcode,
        }),
      });
      const data = (await res.json()) as {
        token?: string;
        business?: BusinessProfile;
        error?: string;
      };
      if (!res.ok || !data.token || !data.business) {
        setErrorMsg(data.error || 'Unable to authenticate Business Admin.');
        return;
      }
      setPasscode('');
      setConfirmPasscode('');
      onAdminAuthSuccess(data.token, data.business);
    } catch {
      setErrorMsg('Network error reaching Business Admin service.');
    } finally {
      setBusy(false);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminToken) return;
    const priceNum = parseInt(prodPrice, 10);
    if (!prodName.trim() || !priceNum || priceNum <= 0) {
      onToast('Enter product name and valid price');
      return;
    }

    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await fetch('/api/admin/products', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          name: prodName.trim(),
          price: priceNum,
          cat: prodCat,
        }),
      });
      const data = (await res.json()) as {
        name?: string;
        price?: number;
        cat?: 'Mboga' | 'Duka' | 'Food';
        error?: string;
      };
      if (!res.ok || !data.name || !data.price || !data.cat) {
        if (res.status === 401) onLogoutBiz();
        setErrorMsg(data.error || 'Could not publish product.');
        return;
      }
      onAddProduct(data.name, data.price, data.cat);
      setProdName('');
      setProdPrice('');
    } catch {
      setErrorMsg('Network error publishing product.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            onClick={() => onNavigate('home')}
            className="min-h-[44px] min-w-[44px] rounded-xl bg-white border border-slate-200 flex items-center justify-center text-[#0B1E2D] cursor-pointer"
            aria-label="Back to home"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-[#0B1E2D]">Business Admin Portal</h1>
            <p className="text-sm text-slate-500">
              {biz ? `Signed in as ${biz.name}` : 'Protected merchant setup & Soko inventory portal'}
            </p>
          </div>
        </div>
        {biz && adminToken && (
          <button
            onClick={onLogoutBiz}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-slate-200 text-sm font-medium text-[#0B1E2D] hover:bg-slate-50 cursor-pointer"
          >
            Log Out
          </button>
        )}
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800 flex items-center gap-2.5"
        >
          <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {!biz || !adminToken ? (
        <form onSubmit={handleAdminSubmit} className="max-w-lg rounded-2xl bg-white border border-slate-200 p-6 space-y-4">
          <div className="space-y-1">
            <h2 className="text-lg font-bold text-[#0B1E2D]">
              {isClaimMode ? 'First-Run Business Admin Setup' : 'Merchant Sign In'}
            </h2>
            <p className="text-xs text-slate-600">
              {isClaimMode
                ? 'Configure a strong admin passcode once to claim merchant publishing access for this server.'
                : 'Enter your configured Business Admin passcode to manage Soko inventory and orders.'}
            </p>
          </div>
          <input
            type="text"
            value={bizName}
            onChange={(e) => setBizName(e.target.value)}
            placeholder="Business Name e.g. Kilimani Fresh Duka"
            required={isClaimMode}
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
          />
          <input
            type="tel"
            value={bizPhone}
            onChange={(e) => setBizPhone(e.target.value)}
            placeholder="Business M-PESA Phone (optional)"
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
          />
          <input
            type="password"
            value={passcode}
            onChange={(e) => setPasscode(e.target.value)}
            placeholder={isClaimMode ? 'Create strong admin passcode' : 'Admin passcode'}
            required
            className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
          />
          {isClaimMode && (
            <>
              <input
                type="password"
                value={confirmPasscode}
                onChange={(e) => setConfirmPasscode(e.target.value)}
                placeholder="Confirm admin passcode"
                required
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
              />
              <PasswordChecklist password={passcode} />
            </>
          )}
          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-60 text-white text-sm font-bold cursor-pointer"
          >
            {busy
              ? 'Verifying...'
              : isClaimMode
                ? 'Claim & Open Merchant Dashboard'
                : 'Sign In to Merchant Dashboard'}
          </button>
        </form>
      ) : (
        <div className="space-y-6">
          {/* KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#0B1E2D] text-white p-5 space-y-1">
              <p className="text-xs text-slate-300">Soko Sales Total</p>
              <p className="text-2xl font-extrabold font-mono tabular-nums">{formatKES(totalSales)}</p>
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-5 space-y-1">
              <p className="text-xs text-slate-500">Soko Orders</p>
              <p className="text-2xl font-extrabold font-mono tabular-nums text-[#0B1E2D]">
                {orders.length}
              </p>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6 items-start">
            <form
              onSubmit={handlePublish}
              className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-5 space-y-3.5"
            >
              <h2 className="text-base font-bold text-[#0B1E2D]">Add Product to Soko</h2>
              <input
                type="text"
                value={prodName}
                onChange={(e) => setProdName(e.target.value)}
                placeholder="Product name e.g. Fresh Milk 1L"
                required
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm"
              />
              <input
                type="number"
                min={1}
                value={prodPrice}
                onChange={(e) => setProdPrice(e.target.value)}
                placeholder="Price (KES)"
                required
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 text-sm font-mono tabular-nums"
              />
              <select
                value={prodCat}
                onChange={(e) => setProdCat(e.target.value as 'Mboga' | 'Duka' | 'Food')}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm"
              >
                <option value="Duka">Duka Essentials</option>
                <option value="Mboga">Mboga & Fresh Produce</option>
                <option value="Food">Prepared Meals</option>
              </select>
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#16A34A] hover:bg-[#15803D] disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{busy ? 'Publishing...' : 'Publish Product'}</span>
              </button>
            </form>

            <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <h2 className="text-base font-bold text-[#0B1E2D]">Recent M-PESA Feed</h2>
              {transactions.length === 0 ? (
                <p className="text-sm text-slate-500">No M-PESA payments recorded yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {transactions.map((t) => (
                    <div key={t.id} className="py-2.5 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0B1E2D] truncate">{t.items}</span>
                        <span className="font-mono tabular-nums font-bold">{formatKES(t.amount)}</span>
                      </div>
                      <p className="text-xs text-slate-500 font-mono tabular-nums">
                        +{t.phone} · {t.mpesaCode || t.status}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-4 rounded-2xl bg-white border border-slate-200 p-5 space-y-3">
              <h2 className="text-base font-bold text-[#0B1E2D]">Soko Orders Log</h2>
              {orders.length === 0 ? (
                <p className="text-sm text-slate-500">No completed Soko orders yet.</p>
              ) : (
                <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                  {orders.map((o) => (
                    <div key={o.id} className="py-2.5 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0B1E2D] font-mono tabular-nums">
                          Order {o.id}
                        </span>
                        <span className="font-mono tabular-nums font-bold">{formatKES(o.total)}</span>
                      </div>
                      <p className="text-xs text-slate-500 truncate">{o.items}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
