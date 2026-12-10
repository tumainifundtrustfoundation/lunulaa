import React, { useState } from 'react';
import {
  ArrowLeft,
  AlertCircle,
  CheckCircle,
  Eye,
  EyeOff,
  Lock,
  Mail,
  Phone,
  User,
} from 'lucide-react';
import Logo from './Logo';
import { DiagnosticsResult } from '../utils/firebaseDiagnostics';

export interface SignupPageViewProps {
  onClose: () => void;
  language: 'sw' | 'en';
  onSwitchToLogin: () => void;
  onSwitchToEmailLink: () => void;
  email: string;
  setEmail: (val: string) => void;
  password: string;
  setPassword: (val: string) => void;
  fullName: string;
  setFullName: (val: string) => void;
  phone: string;
  setPhone: (val: string) => void;
  authError: string | null;
  authLoading: boolean;
  otpSuccessMessage: string | null;
  unauthorizedDomainInfo: { hostname: string; projectId: string } | null;
  domainCopied: boolean;
  setDomainCopied: (val: boolean) => void;
  diagnosticsRunning: boolean;
  diagnosticsResult: DiagnosticsResult | null;
  handleRunDiagnostics: () => void;
  handleGoogleSignIn: () => void;
  handleEmailAuthSubmit: (e: React.FormEvent) => void;
  onOpenPolicy: (doc: 'privacy' | 'terms') => void;
}

/**
 * Minimal editorial vector illustration matching the Student Signup reference:
 * Student working on a laptop atop stepped slate-blue blocks against deep cobalt blue,
 * framed by a minimal white line-art clock and delicate geometric waves.
 */
function StudentLaptopIllustration() {
  return (
    <svg
      viewBox="0 0 420 400"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full max-w-[360px] h-auto select-none"
      aria-hidden="true"
    >
      {/* Floating minimal white line-art accents */}
      <circle cx="70" cy="76" r="5" stroke="#FFFFFF" strokeWidth="1.6" strokeOpacity="0.85" />
      <path
        d="M66 105 C78 90 92 92 100 106 C108 120 120 120 128 102 C136 86 150 86 160 104 C170 118 186 118 196 108"
        stroke="#FFFFFF"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeOpacity="0.82"
      />
      <path
        d="M42 208 C54 206 58 214 66 226 C74 238 82 238 88 220 C94 206 102 206 112 216 C120 224 128 224 136 218"
        stroke="#FFFFFF"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeOpacity="0.78"
      />
      <circle cx="358" cy="230" r="4.5" stroke="#FFFFFF" strokeWidth="1.6" strokeOpacity="0.85" />

      {/* Minimal line-art wall clock (upper right) */}
      <g transform="translate(284, 96)">
        <circle cx="0" cy="0" r="26" stroke="#FFFFFF" strokeWidth="1.8" strokeOpacity="0.92" />
        <line x1="0" y1="0" x2="0" y2="-16" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        <line x1="0" y1="0" x2="11" y2="9" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="0" cy="0" r="2.2" fill="#FFFFFF" />
      </g>

      {/* Stepped geometric pedestal blocks */}
      {/* Left shorter spotted block */}
      <rect x="116" y="256" width="60" height="104" fill="#9BB3E0" />
      <g fill="#FFFFFF" fillOpacity="0.85">
        <circle cx="131" cy="272" r="2.8" />
        <circle cx="149" cy="268" r="2.8" />
        <circle cx="164" cy="282" r="2.8" />
        <circle cx="139" cy="291" r="2.8" />
        <circle cx="127" cy="306" r="2.8" />
        <circle cx="155" cy="303" r="2.8" />
        <circle cx="141" cy="319" r="2.8" />
        <circle cx="163" cy="324" r="2.8" />
        <circle cx="129" cy="336" r="2.8" />
        <circle cx="152" cy="341" r="2.8" />
        <circle cx="138" cy="350" r="2.5" />
      </g>

      {/* Right taller solid block */}
      <rect x="188" y="232" width="84" height="128" fill="#9BB3E0" />
      {/* Subtle shading edge on taller block */}
      <rect x="188" y="232" width="84" height="8" fill="#B5C8EC" fillOpacity="0.55" />

      {/* Ground baseline */}
      <line x1="40" y1="360" x2="380" y2="360" stroke="#FFFFFF" strokeWidth="1.8" strokeOpacity="0.88" />

      {/* Student figure sitting on the taller block */}
      {/* Flowing dark hair & high bun */}
      <circle cx="203" cy="108" r="10.5" fill="#0A0E1A" />
      <path
        d="M210 112 C194 114 185 124 176 132 C164 142 154 146 158 156 C164 166 184 164 198 154 C210 144 216 126 210 112 Z"
        fill="#0A0E1A"
      />
      {/* Head & neck */}
      <path d="M207 137 L207 152 L220 152 L220 137 Z" fill="#FFFFFF" />
      <circle cx="218" cy="127" r="16" fill="#FFFFFF" />
      {/* Hair swoop over forehead */}
      <path
        d="M203 122 C207 110 226 109 233 120 C224 118 214 122 208 132 C204 130 202 126 203 122 Z"
        fill="#0A0E1A"
      />
      {/* Minimal eye dot */}
      <circle cx="226" cy="126" r="1.6" fill="#0A0E1A" />

      {/* Laptop on knees */}
      <path
        d="M276 206 L310 206 L334 150 C335 147 332 145 329 145 L322 145 L302 198 L272 198 Z"
        fill="#5C85E6"
      />
      <path
        d="M326 146 L304 200 L272 200"
        stroke="#8BB0FA"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Back leg (tucked slightly behind) */}
      <path
        d="M242 232 L274 288 L294 278 L266 214 Z"
        fill="#E5EEFC"
        stroke="#0A0E1A"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Back shoe */}
      <path
        d="M286 282 L305 274 L322 288 C324 290 322 293 319 293 L294 294 Z"
        fill="#0A0E1A"
      />

      {/* Patterned dark top / sweater */}
      <path
        d="M196 150 C206 144 222 146 230 156 L240 204 L184 204 C184 180 188 158 196 150 Z"
        fill="#0A0E1A"
      />
      {/* Crisp white dash pattern on sweater */}
      <g stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round">
        <line x1="196" y1="164" x2="202" y2="160" />
        <line x1="212" y1="161" x2="220" y2="164" />
        <line x1="192" y1="178" x2="200" y2="181" />
        <line x1="208" y1="176" x2="215" y2="172" />
        <line x1="224" y1="177" x2="229" y2="183" />
        <line x1="195" y1="193" x2="203" y2="191" />
        <line x1="214" y1="192" x2="222" y2="195" />
      </g>

      {/* Front trousers (seated smoothly on tall block) */}
      <path
        d="M190 202 L240 202 C258 202 272 208 278 224 L268 296 L246 292 L250 232 L196 232 C188 228 186 214 190 202 Z"
        fill="#FFFFFF"
        stroke="#0A0E1A"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      {/* Front shoe */}
      <path
        d="M250 292 L268 295 L278 310 C279 312 277 315 273 314 L246 303 Z"
        fill="#0A0E1A"
      />

      {/* Front arm reaching smoothly to laptop keyboard */}
      <path
        d="M214 176 L246 198 L286 184 C293 182 300 186 301 190 C295 192 290 192 284 193 L248 212 C240 215 231 212 224 204 L204 186 Z"
        fill="#FFFFFF"
        stroke="#0A0E1A"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function SignupPageView({
  onClose,
  language,
  onSwitchToLogin,
  onSwitchToEmailLink,
  email,
  setEmail,
  password,
  setPassword,
  fullName,
  setFullName,
  phone,
  setPhone,
  authError,
  authLoading,
  otpSuccessMessage,
  unauthorizedDomainInfo,
  domainCopied,
  setDomainCopied,
  diagnosticsRunning,
  diagnosticsResult,
  handleRunDiagnostics,
  handleGoogleSignIn,
  handleEmailAuthSubmit,
  onOpenPolicy,
}: SignupPageViewProps) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <div
      id="signup-page-view"
      className="fixed inset-0 z-[150] bg-[#85A5F2] overflow-y-auto overflow-x-hidden font-sans text-slate-900 flex flex-col"
    >
      {/* ── TOP NAVIGATION STRIP (BACK TO PORTAL + BRAND) ── */}
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-8 pt-4 sm:pt-6 flex items-center justify-between gap-3 shrink-0">
        <button
          type="button"
          onClick={onClose}
          disabled={authLoading}
          aria-label={language === 'sw' ? 'Rudi Lupanulla Elimu' : 'Back to Portal'}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/95 hover:bg-white text-[#1239B5] text-xs font-bold shadow-xs border border-white/60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft size={15} className="shrink-0" />
          <span className="sm:hidden">{language === 'sw' ? 'Rudi' : 'Back'}</span>
          <span className="hidden sm:inline">
            {language === 'sw' ? 'Rudi Lupanulla Elimu' : 'Back to Portal'}
          </span>
        </button>

        <div className="flex items-center gap-2.5 min-w-0">
          <Logo size="sm" variant="inverted" />
          <span className="font-sans font-extrabold text-sm sm:text-base text-white tracking-normal whitespace-nowrap">
            Lupanulla Elimu Hub
          </span>
        </div>
      </div>

      {/* ── CENTERED SPLIT-SCREEN STUDENT SIGNUP CARD ── */}
      <div className="flex-1 flex items-center justify-center px-4 sm:px-8 py-6 sm:py-10">
        <div className="w-full max-w-[940px] bg-white rounded-[24px] shadow-[0_28px_64px_rgba(14,42,138,0.28)] overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* LEFT PANEL: COBALT ROYAL BLUE ILLUSTRATION STAGE */}
          <div className="hidden lg:flex lg:col-span-6 bg-[#1239B5] p-10 flex-col items-center justify-center relative overflow-hidden">
            <StudentLaptopIllustration />
          </div>

          {/* COMPACT MOBILE TOP ACCENT BAR */}
          <div className="lg:hidden bg-[#1239B5] px-6 py-4 flex items-center justify-between text-white">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-wider text-blue-200">
                Lupanulla Elimu Hub
              </p>
              <p className="text-sm font-bold text-white">
                {language === 'sw' ? 'Fungua Akaunti ya Mwanafunzi' : 'Create Student Account'}
              </p>
            </div>
            <div className="w-9 h-9 rounded-full bg-white/15 flex items-center justify-center">
              <User size={18} className="text-white" />
            </div>
          </div>

          {/* RIGHT PANEL: CLEAN WHITE STUDENT SIGNUP FORM */}
          <div className="lg:col-span-6 bg-white px-6 sm:px-12 py-8 sm:py-12 flex flex-col justify-center">
            <div className="w-full max-w-[340px] mx-auto">
              {/* Heading & Subtitle */}
              <div className="text-center mb-6">
                <h1 className="font-sans font-extrabold text-[28px] sm:text-[32px] text-[#1239B5] tracking-normal leading-tight">
                  Student Signup
                </h1>
                <p className="mt-1.5 text-xs text-slate-500 font-medium">
                  Hey enter your details to create your account
                </p>
              </div>

              {/* Notices & Error Handling */}
              {authError && (
                <div className="mb-4 bg-rose-50 rounded-xl p-3 border border-rose-200 text-xs text-rose-700 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle size={15} className="shrink-0 mt-0.5 text-rose-600" />
                    <p className="font-semibold leading-relaxed">{authError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRunDiagnostics}
                    disabled={diagnosticsRunning}
                    className="w-full bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white font-bold text-[11px] py-1.5 px-3 rounded-lg transition-colors cursor-pointer"
                  >
                    {diagnosticsRunning
                      ? 'Checking Firebase setup...'
                      : 'Diagnose Firebase Connection'}
                  </button>
                  {diagnosticsResult && (
                    <div className="bg-slate-900 text-slate-100 p-2.5 rounded-lg text-[11px] space-y-1">
                      <p className="font-bold text-amber-300">{diagnosticsResult.rawMessage}</p>
                      <p className="text-slate-200">{diagnosticsResult.adviceEnglish}</p>
                    </div>
                  )}
                </div>
              )}

              {otpSuccessMessage && (
                <div className="mb-4 bg-emerald-50 rounded-xl p-3 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-800 font-semibold">
                  <CheckCircle size={15} className="shrink-0 mt-0.5 text-emerald-600" />
                  <p className="leading-relaxed">{otpSuccessMessage}</p>
                </div>
              )}

              {unauthorizedDomainInfo && (
                <div className="mb-4 bg-amber-50 rounded-xl p-3 border border-amber-200 text-xs text-slate-800 space-y-2">
                  <p className="font-bold text-amber-900">
                    Authorize this domain in Firebase Console:
                  </p>
                  <div className="flex items-center gap-2">
                    <code className="flex-1 bg-white px-2 py-1 rounded border border-amber-200 text-[11px] font-mono truncate">
                      {unauthorizedDomainInfo.hostname}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(unauthorizedDomainInfo.hostname);
                        setDomainCopied(true);
                        setTimeout(() => setDomainCopied(false), 2000);
                      }}
                      className="px-2.5 py-1 rounded bg-[#1239B5] text-white font-bold text-[11px] cursor-pointer"
                    >
                      {domainCopied ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              )}

              {/* 4-Field Signup Form */}
              <form onSubmit={handleEmailAuthSubmit} className="space-y-3.5">
                {/* 1. Enter your Name */}
                <div className="relative">
                  <User
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    type="text"
                    required
                    aria-label="Enter your Name"
                    placeholder="Enter your Name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full h-11 rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-800 placeholder:text-slate-400 font-medium focus:outline-none focus:border-[#1239B5] focus:ring-2 focus:ring-[#1239B5]/15 transition-colors"
                  />
                </div>

                {/* 2. Enter your Email */}
                <div className="relative">
                  <Mail
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    type="email"
                    required
                    aria-label="Enter your Email"
                    placeholder="Enter your Email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-11 rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-800 placeholder:text-slate-400 font-medium focus:outline-none focus:border-[#1239B5] focus:ring-2 focus:ring-[#1239B5]/15 transition-colors"
                  />
                </div>

                {/* 3. Enter your Phone */}
                <div className="relative">
                  <Phone
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    type="tel"
                    aria-label="Enter your Phone"
                    placeholder="Enter your Phone"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-11 rounded-lg border border-slate-200 bg-white pl-10 pr-3.5 text-sm text-slate-800 placeholder:text-slate-400 font-medium focus:outline-none focus:border-[#1239B5] focus:ring-2 focus:ring-[#1239B5]/15 transition-colors"
                  />
                </div>

                {/* 4. Create Password */}
                <div className="relative">
                  <Lock
                    size={16}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
                  />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    aria-label="Create Password"
                    placeholder="Create Password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full h-11 rounded-lg border border-slate-200 bg-white pl-10 pr-10 text-sm text-slate-800 placeholder:text-slate-400 font-medium focus:outline-none focus:border-[#1239B5] focus:ring-2 focus:ring-[#1239B5]/15 transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#1239B5] cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>

                {/* Primary Cobalt Sign up Button */}
                <button
                  type="submit"
                  disabled={authLoading}
                  className="w-full h-11 rounded-lg bg-[#1239B5] hover:bg-[#0D2E96] disabled:opacity-60 text-white font-bold text-sm shadow-[0_6px_16px_rgba(18,57,181,0.28)] transition-colors cursor-pointer mt-1"
                >
                  {authLoading ? 'Creating account...' : 'Sign up'}
                </button>
              </form>

              {/* Or Signup with */}
              <div className="mt-6 space-y-3">
                <p className="text-center text-[11px] font-semibold text-slate-600">
                  Or Signup with
                </p>

                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={authLoading}
                    className="h-9 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22c-.15-.31-.27-.64-.35-.97z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                    </svg>
                    <span>Google</span>
                  </button>

                  <button
                    type="button"
                    onClick={onSwitchToEmailLink}
                    disabled={authLoading}
                    className="h-9 px-4 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 font-semibold text-xs flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Mail size={14} className="text-[#1239B5] shrink-0" />
                    <span>Email Link</span>
                  </button>
                </div>
              </div>

              {/* Footer Switcher: Already have an account? Sign in */}
              <div className="mt-6 text-center space-y-2">
                <p className="text-xs text-slate-500 font-medium">
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={onSwitchToLogin}
                    className="text-[#1239B5] hover:underline font-bold cursor-pointer"
                  >
                    Sign in
                  </button>
                </p>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  By signing up you agree to our{' '}
                  <button
                    type="button"
                    onClick={() => onOpenPolicy('terms')}
                    className="text-slate-600 hover:text-[#1239B5] underline cursor-pointer"
                  >
                    Terms
                  </button>{' '}
                  &amp;{' '}
                  <button
                    type="button"
                    onClick={() => onOpenPolicy('privacy')}
                    className="text-slate-600 hover:text-[#1239B5] underline cursor-pointer"
                  >
                    Privacy Policy
                  </button>
                  .
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
