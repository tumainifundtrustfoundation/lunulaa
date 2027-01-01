import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  AlertCircle,
  CheckCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
} from 'lucide-react';
import Logo from './Logo';
import SignupPageView from './SignupPageView';

export interface LoginPageViewProps {
  onClose: () => void;
  language: 'sw' | 'en';
  authTab: 'login' | 'signup' | 'verify' | 'forgot_password' | 'email_link';
  setAuthTab: (tab: 'login' | 'signup' | 'verify' | 'forgot_password' | 'email_link') => void;
  email: string;
  setEmail: (val: string) => void;
  password: string;
  setPassword: (val: string) => void;
  fullName: string;
  setFullName: (val: string) => void;
  phone: string;
  setPhone: (val: string) => void;
  authError: string | null;
  setAuthError: (val: string | null) => void;
  googleFallbackSuggested?: boolean;
  authLoading: boolean;
  otpSuccessMessage: string | null;
  setOtpSuccessMessage: (val: string | null) => void;
  linkSentMessage: string | null;
  setLinkSentMessage: (val: string | null) => void;
  emailConfirmRequired: boolean;
  emailConfirmValue: string;
  setEmailConfirmValue: (val: string) => void;
  emailLinkVerifying: boolean;
  emailLinkError: string | null;
  completeEmailLinkSignIn: (emailToSignIn: string) => void;
  handleGoogleSignIn: () => void;
  handleEmailAuthSubmit: (e: React.FormEvent) => void;
  handleForgotPassword: (e: React.FormEvent) => void;
  handleSendEmailLink: (e: React.FormEvent) => void;
  // OTP props
  unverifiedEmail: string;
  simulatedOtp: string;
  otpInput: string;
  setOtpInput: (val: string) => void;
  otpResending: boolean;
  handleVerifyOtp: (e: React.FormEvent) => void;
  handleAutoVerify: () => void;
  handleResendOtp: () => void;
  handleOtpResetSignOut: () => void;
  onOpenPolicy: (doc: 'privacy' | 'terms') => void;
}

/**
 * 3D-shaded botanical growth sculpture echoing the user's mockup centerpiece
 * (soft coral petals, blush tulip, sage-teal leaves, warm golden orbs).
 */
function BotanicalCenterpiece() {
  return (
    <svg
      viewBox="0 0 460 360"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="w-full max-w-[420px] h-auto drop-shadow-[0_24px_32px_rgba(0,22,74,0.42)] select-none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="leafTeal" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6BB5A2" />
          <stop offset="55%" stopColor="#2F6E68" />
          <stop offset="100%" stopColor="#1B3E44" />
        </linearGradient>
        <linearGradient id="leafDark" x1="0%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#5D536B" />
          <stop offset="100%" stopColor="#2A2336" />
        </linearGradient>
        <linearGradient id="coralGrad" x1="15%" y1="0%" x2="85%" y2="100%">
          <stop offset="0%" stopColor="#FFD2B8" />
          <stop offset="55%" stopColor="#F5A68C" />
          <stop offset="100%" stopColor="#D67A6E" />
        </linearGradient>
        <linearGradient id="pinkTulip" x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor="#FFD4DD" />
          <stop offset="55%" stopColor="#F39DB1" />
          <stop offset="100%" stopColor="#C46A84" />
        </linearGradient>
        <radialGradient id="goldOrb" cx="35%" cy="30%" r="70%">
          <stop offset="0%" stopColor="#FFF2B3" />
          <stop offset="55%" stopColor="#FBC356" />
          <stop offset="100%" stopColor="#D98B2B" />
        </radialGradient>
        <linearGradient id="basePebble" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#FFE1EC" />
          <stop offset="60%" stopColor="#F49DB8" />
          <stop offset="100%" stopColor="#C46489" />
        </linearGradient>
        <linearGradient id="baseStone" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#927A85" />
          <stop offset="100%" stopColor="#4A3C49" />
        </linearGradient>
      </defs>

      {/* Left & Right stone mounds */}
      <rect x="64" y="250" width="96" height="58" rx="28" fill="url(#baseStone)" />
      <rect x="304" y="252" width="94" height="56" rx="28" fill="url(#baseStone)" />

      {/* Left arching coral stems + golden orbs */}
      <path
        d="M110 264 C96 205 64 204 46 238"
        stroke="url(#coralGrad)"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M124 256 C126 196 116 172 104 166"
        stroke="url(#coralGrad)"
        strokeWidth="9"
        strokeLinecap="round"
      />
      <path
        d="M136 258 C144 212 146 184 140 164"
        stroke="url(#coralGrad)"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <circle cx="44" cy="240" r="16" fill="url(#goldOrb)" />
      <circle cx="103" cy="158" r="13" fill="url(#goldOrb)" />

      {/* Small left blossom */}
      <g transform="translate(74, 178)">
        <ellipse cx="0" cy="-12" rx="7" ry="12" fill="url(#coralGrad)" />
        <ellipse cx="12" cy="0" rx="12" ry="7" fill="url(#coralGrad)" />
        <ellipse cx="0" cy="12" rx="7" ry="12" fill="url(#coralGrad)" />
        <ellipse cx="-12" cy="0" rx="12" ry="7" fill="url(#coralGrad)" />
        <circle cx="0" cy="0" r="6" fill="url(#goldOrb)" />
      </g>

      {/* Right arching coral stem + golden orb */}
      <path
        d="M342 266 C362 206 402 204 416 240"
        stroke="url(#coralGrad)"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <circle cx="418" cy="242" r="16" fill="url(#goldOrb)" />

      {/* Tall background dark berry leaf */}
      <path
        d="M210 270 C176 196 154 134 176 102 C196 76 232 114 236 268 Z"
        fill="url(#leafDark)"
      />
      <circle cx="195" cy="122" r="4.5" fill="#FDE68A" />
      <circle cx="199" cy="136" r="4" fill="#FBC356" />
      <circle cx="192" cy="148" r="3.5" fill="#F5A68C" />

      {/* Back right large sage-teal sculptural leaf */}
      <path
        d="M250 280 C254 186 286 98 332 92 C366 88 370 144 338 220 C318 266 286 286 250 280 Z"
        fill="url(#leafTeal)"
      />

      {/* Left sweeping sage leaf */}
      <path
        d="M226 284 C194 218 142 162 110 148 C142 152 198 182 238 240 Z"
        fill="url(#leafTeal)"
      />

      {/* Tall coral ribbon leaf curving right */}
      <path
        d="M236 292 C240 218 282 146 356 122 C332 164 294 218 266 294 Z"
        fill="url(#coralGrad)"
      />

      {/* Center blush tulip flower on stem */}
      <path
        d="M224 292 C214 242 204 204 198 184"
        stroke="#275B58"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M158 164 C166 198 198 214 224 200 C244 188 248 164 238 138 C216 146 184 152 158 164 Z"
        fill="url(#pinkTulip)"
      />
      <ellipse cx="196" cy="154" rx="34" ry="15" transform="rotate(-16 196 154)" fill="#FBD5DF" />
      <ellipse cx="196" cy="156" rx="22" ry="8" transform="rotate(-16 196 156)" fill="#B55B76" />

      {/* High center-right star daisy */}
      <path
        d="M270 284 C274 224 282 172 288 134"
        stroke="#265A56"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <g transform="translate(288, 120)">
        {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
          <ellipse
            key={angle}
            cx="0"
            cy="-22"
            rx="6.5"
            ry="18"
            fill="url(#pinkTulip)"
            transform={`rotate(${angle})`}
          />
        ))}
        <circle cx="0" cy="0" r="11" fill="url(#goldOrb)" />
      </g>

      {/* Right coral 5-petal blossom */}
      <path
        d="M324 282 C340 242 356 206 364 182"
        stroke="#265A56"
        strokeWidth="7"
        strokeLinecap="round"
      />
      <g transform="translate(366, 174)">
        {[0, 72, 144, 216, 288].map((angle) => (
          <ellipse
            key={angle}
            cx="0"
            cy="-16"
            rx="8.5"
            ry="14"
            fill="url(#coralGrad)"
            transform={`rotate(${angle})`}
          />
        ))}
        <circle cx="0" cy="0" r="8" fill="url(#goldOrb)" />
      </g>

      {/* Foreground lush coral leaf curving left */}
      <path
        d="M244 300 C226 244 176 202 146 218 C126 228 144 274 218 304 Z"
        fill="url(#coralGrad)"
      />

      {/* Foreground glossy sage leaf curving right */}
      <path
        d="M246 300 C276 250 326 214 366 226 C356 266 308 294 246 300 Z"
        fill="url(#leafTeal)"
      />

      {/* Smooth rounded base cushion stones */}
      <rect x="116" y="276" width="106" height="32" rx="16" fill="url(#basePebble)" />
      <rect x="278" y="276" width="96" height="32" rx="16" fill="url(#basePebble)" />
      <ellipse cx="404" cy="300" rx="16" ry="7" fill="#F8C8D4" />
      <ellipse cx="426" cy="302" rx="9" ry="4.5" fill="#F8C8D4" />
    </svg>
  );
}

export default function LoginPageView({
  onClose,
  language,
  authTab,
  setAuthTab,
  email,
  setEmail,
  password,
  setPassword,
  fullName,
  setFullName,
  phone,
  setPhone,
  authError,
  setAuthError,
  googleFallbackSuggested = false,
  authLoading,
  otpSuccessMessage,
  setOtpSuccessMessage,
  linkSentMessage,
  setLinkSentMessage,
  emailConfirmRequired,
  emailConfirmValue,
  setEmailConfirmValue,
  emailLinkVerifying,
  emailLinkError,
  completeEmailLinkSignIn,
  handleGoogleSignIn,
  handleEmailAuthSubmit,
  handleForgotPassword,
  handleSendEmailLink,
  unverifiedEmail,
  simulatedOtp,
  otpInput,
  setOtpInput,
  otpResending,
  handleVerifyOtp,
  handleAutoVerify,
  handleResendOtp,
  handleOtpResetSignOut,
  onOpenPolicy,
}: LoginPageViewProps) {
  const [showPassword, setShowPassword] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const isSw = language === 'sw';

  const cardTitle = emailConfirmRequired
    ? (isSw ? 'Thibitisha Barua Pepe' : 'Verify Email')
    : authTab === 'signup'
      ? (isSw ? 'Jisajili Sasa' : 'Sign Up Now')
      : authTab === 'forgot_password'
        ? (isSw ? 'Weka Upya Nenosiri' : 'Reset Password')
        : authTab === 'email_link'
          ? (isSw ? 'Ingia Bila Nenosiri' : 'Passwordless Login')
          : authTab === 'verify'
            ? (isSw ? 'Thibitisha Akaunti' : 'Verify Account')
            : (isSw ? 'Ingia Sasa' : 'Login Now');

  if (authTab === 'signup' && !emailConfirmRequired) {
    return (
      <SignupPageView
        onClose={onClose}
        language={language}
        onSwitchToLogin={() => {
          setAuthError(null);
          setOtpSuccessMessage(null);
          setAuthTab('login');
        }}
        onSwitchToEmailLink={() => {
          setAuthError(null);
          setOtpSuccessMessage(null);
          setLinkSentMessage(null);
          setAuthTab('email_link');
        }}
        email={email}
        setEmail={setEmail}
        password={password}
        setPassword={setPassword}
        fullName={fullName}
        setFullName={setFullName}
        phone={phone}
        setPhone={setPhone}
        authError={authError}
        googleFallbackSuggested={googleFallbackSuggested}
        authLoading={authLoading}
        otpSuccessMessage={otpSuccessMessage}
        handleGoogleSignIn={handleGoogleSignIn}
        handleEmailAuthSubmit={handleEmailAuthSubmit}
        onOpenPolicy={onOpenPolicy}
      />
    );
  }

  return (
    <div
      id="login-page-view"
      className="fixed inset-0 z-[150] bg-[#DCE8FF] overflow-y-auto overflow-x-hidden font-sans text-slate-900"
    >
      {/* ── BACKGROUND GEOMETRIC LAYERS (CONCENTRIC ROYAL-BLUE ARCS & FLOATING RINGS) ── */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        {/* Right-side sweeping concentric royal-blue circles (matching reference) */}
        <div className="hidden lg:block absolute -top-[18vh] -right-[24vw] w-[74vw] h-[136vh] rounded-full bg-[#8CAFF8] shadow-[-18px_0_42px_rgba(15,61,117,0.14)]" />
        <div className="hidden lg:block absolute -top-[15vh] -right-[29vw] w-[69vw] h-[130vh] rounded-full bg-[#0B52D1] shadow-[-18px_0_44px_rgba(0,30,96,0.22)]" />
        <div className="hidden lg:block absolute -top-[12vh] -right-[36vw] w-[63vw] h-[124vh] rounded-full bg-[#003CA8] shadow-[-16px_0_40px_rgba(0,20,74,0.28)]" />

        {/* Mobile bottom sweeping blue curve */}
        <div className="lg:hidden absolute -bottom-32 -right-24 w-[135vw] h-[44vh] rounded-full bg-[#8CAFF8]/60" />
        <div className="lg:hidden absolute -bottom-44 -right-20 w-[120vw] h-[38vh] rounded-full bg-[#0B52D1]/85" />

        {/* Floating translucent rings & soft circles */}
        <div className="hidden sm:block absolute -top-6 left-10 w-16 h-16 rounded-full border-[6px] border-[#6F95E6]/75" />
        <div className="hidden sm:block absolute -top-7 left-[38%] w-12 h-12 rounded-full border-[5px] border-[#6F95E6]/70" />
        <div className="hidden sm:block absolute top-[52%] left-6 w-10 h-10 rounded-full bg-[#8CAFF8]/75" />
        <div className="absolute -bottom-6 left-[12%] w-16 h-16 rounded-full border-[6px] border-[#6F95E6]/70" />
        <div className="hidden sm:block absolute bottom-16 left-[42%] w-14 h-14 rounded-full border-[6px] border-[#5B85DE]/80" />
        <div className="hidden sm:block absolute bottom-7 left-[49%] w-10 h-10 rounded-full bg-[#8CAFF8]/85" />
        <div className="hidden lg:block absolute top-16 left-[58%] w-11 h-11 rounded-full bg-[#779EEB]/55" />
        <div className="hidden lg:block absolute top-[21%] left-[63%] w-16 h-16 rounded-full border-[6px] border-white/45" />
        <div className="hidden lg:block absolute top-10 right-[14%] w-11 h-11 rounded-full bg-white/25" />
        <div className="hidden lg:block absolute top-[14%] -right-6 w-20 h-20 rounded-full border-[7px] border-white/35" />
        <div className="hidden lg:block absolute bottom-[28%] right-6 w-10 h-10 rounded-full bg-white/25" />
        <div className="hidden lg:block absolute -bottom-4 right-[16%] w-16 h-16 rounded-full border-[6px] border-white/40" />
      </div>

      {/* ── TOP NAVIGATION STRIP (BACK TO PORTAL + BRAND) ── */}
      <div className="relative z-20 max-w-7xl mx-auto px-4 sm:px-8 pt-5 sm:pt-7 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onClose}
          disabled={authLoading}
          aria-label={language === 'sw' ? 'Rudi Lupanulla Elimu' : 'Back to Portal'}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white/90 hover:bg-white text-[#0F3D75] text-xs font-bold shadow-xs border border-[#0F3D75]/10 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <ArrowLeft size={15} className="shrink-0" />
          <span className="sm:hidden">{language === 'sw' ? 'Rudi' : 'Back'}</span>
          <span className="hidden sm:inline">{language === 'sw' ? 'Rudi Lupanulla Elimu' : 'Back to Portal'}</span>
        </button>

        <div className="flex flex-col items-center gap-1.5 min-w-0">
          <Logo size="md" variant="inverted" />
          <span className="font-display font-extrabold text-sm sm:text-base text-[#0F3D75] lg:text-white tracking-tight whitespace-nowrap text-center">
            Lupanulla Elimu Hub
          </span>
        </div>
      </div>

      {/* ── MAIN TWO-COLUMN CONTENT STAGE ── */}
      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-8 py-6 sm:py-10 min-h-[calc(100vh-84px)] grid grid-cols-1 lg:grid-cols-12 items-center gap-10">
        {/* LEFT COLUMN: FLOATING CORNFLOWER-BLUE LOGIN CARD */}
        <div className="lg:col-span-5 flex justify-center lg:justify-start lg:pl-6">
          <div className="w-full max-w-[420px] bg-[#8CAFF8] rounded-[28px] px-7 sm:px-10 py-10 sm:py-14 shadow-[0_24px_50px_rgba(15,61,117,0.22)] border border-white/30">
            {/* Heading */}
            <div className="text-center mb-8">
              <h1 className="font-sans font-extrabold text-3xl sm:text-[32px] text-white tracking-normal leading-snug">
                {cardTitle}
              </h1>
            </div>

            {/* Shared Error & Success Notices */}
            {authError && (
              <div className="mb-4 bg-white rounded-xl p-3.5 border border-rose-200 text-xs text-rose-700 shadow-xs space-y-2.5">
                <div className="flex items-start gap-2">
                  <AlertCircle size={16} className="shrink-0 mt-0.5 text-rose-600" />
                  <p className="font-semibold leading-relaxed">{authError}</p>
                </div>
                {googleFallbackSuggested && (
                  <div className="flex flex-wrap gap-2 pt-0.5 pl-6">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthError(null);
                        setOtpSuccessMessage(null);
                        setLinkSentMessage(null);
                        setAuthTab('email_link');
                      }}
                      className="min-h-[38px] px-3 rounded-lg bg-[#0B52D1] hover:bg-[#0943AC] text-white font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Mail size={14} />
                      <span>{isSw ? 'Ingia kwa Email Link' : 'Use Email Link'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthError(null);
                        setAuthTab('login');
                        requestAnimationFrame(() => emailInputRef.current?.focus());
                      }}
                      className="min-h-[38px] px-3 rounded-lg bg-[#E8F0FE] hover:bg-[#D8E5FD] text-[#0B52D1] font-bold text-xs inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <span>{isSw ? 'Tumia Barua Pepe & Nenosiri' : 'Use Email & Password'}</span>
                    </button>
                  </div>
                )}
              </div>
            )}

            {otpSuccessMessage && (
              <div className="mb-4 bg-white rounded-xl p-3.5 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-800 font-semibold shadow-xs">
                <CheckCircle size={16} className="shrink-0 mt-0.5 text-emerald-600" />
                <p className="leading-relaxed">{otpSuccessMessage}</p>
              </div>
            )}

            {linkSentMessage && (
              <div className="mb-4 bg-white rounded-xl p-3.5 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-800 font-semibold shadow-xs">
                <CheckCircle size={16} className="shrink-0 mt-0.5 text-emerald-600" />
                <p className="leading-relaxed">{linkSentMessage}</p>
              </div>
            )}

            {/* ── CONDITIONAL AUTH MODES ── */}
            {emailConfirmRequired ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (emailConfirmValue.trim()) {
                    completeEmailLinkSignIn(emailConfirmValue.trim());
                  }
                }}
                className="space-y-4"
              >
                <p className="text-xs text-white/95 text-center leading-relaxed font-medium">
                  {isSw
                    ? 'Thibitisha barua pepe uliyotumia kuomba kiungo cha kuingia.'
                    : 'Confirm the email address you used to request your sign-in link.'}
                </p>
                {emailLinkError && (
                  <div className="bg-white rounded-xl p-3 text-xs text-rose-700 font-semibold">
                    {emailLinkError}
                  </div>
                )}
                <input
                  type="email"
                  required
                  placeholder={isSw ? 'Barua pepe' : 'Email address'}
                  value={emailConfirmValue}
                  onChange={(e) => setEmailConfirmValue(e.target.value)}
                  className="w-full h-12 rounded-xl bg-[#E3ECFF] focus:bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 font-medium focus:outline-none focus:ring-2 focus:ring-[#003CA8]/40 transition-colors"
                />
                <button
                  type="submit"
                  disabled={emailLinkVerifying}
                  className="w-full h-12 rounded-xl bg-[#003CA8] hover:bg-[#002E82] disabled:opacity-60 text-white font-extrabold text-sm tracking-wider uppercase shadow-md transition-colors cursor-pointer"
                >
                  {emailLinkVerifying
                    ? (isSw ? 'Inathibitisha...' : 'Verifying...')
                    : (isSw ? 'Thibitisha na Ingia' : 'Confirm & Login')}
                </button>
              </form>
            ) : authTab === 'forgot_password' ? (
              <div className="space-y-5">
                <p className="text-xs text-white/95 text-center leading-relaxed font-medium">
                  {isSw
                    ? 'Weka barua pepe yako iliyosajiliwa na tutakutumia kiungo cha kuweka upya nenosiri.'
                    : 'Enter your registered email address and we will send you a password reset link.'}
                </p>
                <form onSubmit={handleForgotPassword} className="space-y-4">
                  <input
                    type="email"
                    required
                    placeholder={isSw ? 'Barua pepe' : 'Email address'}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-12 rounded-xl bg-[#E3ECFF] focus:bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 font-medium focus:outline-none focus:ring-2 focus:ring-[#003CA8]/40 transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full h-12 rounded-xl bg-[#003CA8] hover:bg-[#002E82] disabled:opacity-60 text-white font-extrabold text-sm tracking-wider uppercase shadow-md transition-colors cursor-pointer"
                  >
                    {authLoading
                      ? (isSw ? 'Inatuma...' : 'Sending...')
                      : (isSw ? 'Tuma Kiungo cha Kuweka Upya' : 'Send Reset Link')}
                  </button>
                </form>
                <p className="text-center text-xs font-bold text-[#0F172A]">
                  {isSw ? 'Umekumbuka nenosiri?' : 'Remembered your password?'}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setOtpSuccessMessage(null);
                      setAuthTab('login');
                    }}
                    className="text-[#FDE047] hover:text-white underline underline-offset-2 font-extrabold cursor-pointer"
                  >
                    {isSw ? 'Ingia sasa' : 'Login now'}
                  </button>
                </p>
              </div>
            ) : authTab === 'email_link' ? (
              <div className="space-y-5">
                <p className="text-xs text-white/95 text-center leading-relaxed font-medium">
                  {isSw
                    ? 'Ingia au jisajili bila nenosiri—tutakutumia kiungo salama cha kuingia kwa barua pepe.'
                    : 'Sign in or register without a password—we will email you an instant secure sign-in link.'}
                </p>
                <form onSubmit={handleSendEmailLink} className="space-y-4">
                  <input
                    type="text"
                    placeholder={isSw ? 'Jina Kamili (hiari kwa akaunti mpya)' : 'Full Name (optional for new accounts)'}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full h-12 rounded-xl bg-[#E3ECFF] focus:bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 font-medium focus:outline-none focus:ring-2 focus:ring-[#003CA8]/40 transition-colors"
                  />
                  <input
                    type="email"
                    required
                    placeholder={isSw ? 'Barua pepe' : 'Email address'}
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full h-12 rounded-xl bg-[#E3ECFF] focus:bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 font-medium focus:outline-none focus:ring-2 focus:ring-[#003CA8]/40 transition-colors"
                  />
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full h-12 rounded-xl bg-[#003CA8] hover:bg-[#002E82] disabled:opacity-60 text-white font-extrabold text-sm tracking-wider uppercase shadow-md transition-colors cursor-pointer"
                  >
                    {authLoading
                      ? (isSw ? 'Inatuma Kiungo...' : 'Sending Link...')
                      : (isSw ? 'Tuma Kiungo cha Kuingia' : 'Send Sign-In Link')}
                  </button>
                </form>
                <p className="text-center text-xs font-bold text-[#0F172A]">
                  {isSw ? 'Unapendelea kuingia kwa nenosiri?' : 'Prefer password login?'}{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setAuthError(null);
                      setLinkSentMessage(null);
                      setAuthTab('login');
                    }}
                    className="text-[#FDE047] hover:text-white underline underline-offset-2 font-extrabold cursor-pointer"
                  >
                    {isSw ? 'Ingia sasa' : 'Login now'}
                  </button>
                </p>
              </div>
            ) : authTab === 'verify' ? (
              <div className="space-y-5">
                <div className="bg-white/90 rounded-xl p-3.5 text-center space-y-1">
                  <p className="text-xs font-bold text-slate-500">
                    {isSw ? 'Msimbo wa uthibitisho umetumwa kwa' : 'Verification code sent to'}
                  </p>
                  <p className="text-xs font-extrabold text-[#0F3D75] truncate">{unverifiedEmail}</p>
                </div>

                {simulatedOtp && (
                  <div className="bg-white rounded-xl p-3 text-center space-y-0.5">
                    <p className="text-xs font-bold text-slate-500">
                      {isSw ? 'Msimbo wa Uthibitisho' : 'Verification Code'}
                    </p>
                    <p className="text-xl font-mono font-black text-[#003CA8] tracking-[6px]">
                      {simulatedOtp}
                    </p>
                  </div>
                )}

                <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                  <input
                    type="text"
                    maxLength={6}
                    required
                    placeholder="000000"
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, ''))}
                    className="w-full h-13 rounded-xl bg-[#E3ECFF] focus:bg-white text-center font-mono text-2xl font-black tracking-[10px] text-slate-900 placeholder:tracking-normal placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#003CA8]/40"
                  />
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full h-12 rounded-xl bg-[#003CA8] hover:bg-[#002E82] disabled:opacity-60 text-white font-extrabold text-sm tracking-wider uppercase shadow-md transition-colors cursor-pointer"
                  >
                    {authLoading
                      ? (isSw ? 'Inathibitisha...' : 'Verifying...')
                      : (isSw ? 'Thibitisha Msimbo' : 'Verify Code')}
                  </button>
                  <button
                    type="button"
                    onClick={handleAutoVerify}
                    disabled={authLoading}
                    className="w-full h-11 rounded-xl bg-[#16803C] hover:bg-[#146C33] disabled:opacity-60 text-white font-bold text-xs tracking-wide shadow-sm flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <CheckCircle2 size={15} />
                    <span>{isSw ? 'Thibitisha Moja kwa Moja' : 'Auto-Verify & Continue'}</span>
                  </button>
                </form>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={handleResendOtp}
                    disabled={otpResending}
                    className="font-bold text-white hover:underline cursor-pointer"
                  >
                    {otpResending
                      ? (isSw ? 'Inatuma tena...' : 'Resending...')
                      : (isSw ? 'Tuma Msimbo Tena' : 'Resend Code')}
                  </button>
                  <button
                    type="button"
                    onClick={handleOtpResetSignOut}
                    className="font-bold text-[#0F172A] hover:underline cursor-pointer"
                  >
                    &larr; {isSw ? 'Anza Upya' : 'Start Over'}
                  </button>
                </div>
              </div>
            ) : (
              /* ── PRIMARY LOGIN / SIGNUP CARD (EXACT MOCKUP LAYOUT) ── */
              <div className="space-y-6">
                <form onSubmit={handleEmailAuthSubmit} className="space-y-4">
                  {authTab === 'signup' && (
                    <div>
                      <input
                        type="text"
                        required
                        aria-label={isSw ? 'Jina Kamili' : 'Full Name'}
                        placeholder={isSw ? 'Jina Kamili' : 'Full Name'}
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full h-12 rounded-xl bg-[#E3ECFF] focus:bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 font-medium focus:outline-none focus:ring-2 focus:ring-[#003CA8]/40 transition-colors"
                      />
                    </div>
                  )}

                  <div>
                    <input
                      ref={emailInputRef}
                      type="email"
                      required
                      aria-label={isSw ? 'Barua pepe au Jina la mtumiaji' : 'Email or Username'}
                      placeholder={isSw ? 'Barua pepe au Jina la mtumiaji' : 'Email or Username'}
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full h-12 rounded-xl bg-[#E3ECFF] focus:bg-white px-4 text-sm text-slate-900 placeholder:text-slate-400 font-medium focus:outline-none focus:ring-2 focus:ring-[#003CA8]/40 transition-colors"
                    />
                  </div>

                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      aria-label={isSw ? 'Nenosiri' : 'Password'}
                      placeholder={isSw ? 'Nenosiri' : 'Password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full h-12 rounded-xl bg-[#E3ECFF] focus:bg-white pl-4 pr-11 text-sm text-slate-900 placeholder:text-slate-400 font-medium focus:outline-none focus:ring-2 focus:ring-[#003CA8]/40 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={
                        showPassword
                          ? (isSw ? 'Ficha nenosiri' : 'Hide password')
                          : (isSw ? 'Onyesha nenosiri' : 'Show password')
                      }
                      className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-slate-500 hover:text-[#003CA8] cursor-pointer"
                    >
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>

                  {authTab === 'login' && (
                    <div className="flex justify-end -mt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAuthError(null);
                          setOtpSuccessMessage(null);
                          setAuthTab('forgot_password');
                        }}
                        className="text-xs font-semibold text-[#0F172A]/85 hover:text-white hover:underline cursor-pointer"
                      >
                        {isSw ? 'Umesahau nenosiri?' : 'Forgot password?'}
                      </button>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full h-12 rounded-xl bg-[#003CA8] hover:bg-[#002E82] disabled:opacity-60 text-white font-extrabold text-base tracking-wider uppercase shadow-[0_8px_20px_rgba(0,60,168,0.35)] transition-colors cursor-pointer mt-1"
                  >
                    {authLoading
                      ? (isSw ? 'Tafadhali subiri...' : 'Please wait...')
                      : authTab === 'login'
                        ? (isSw ? 'INGIA' : 'LOGIN')
                        : (isSw ? 'JISAJILI' : 'SIGN UP')}
                  </button>
                </form>

                {/* Or login with */}
                <div className="space-y-4">
                  <p className="text-center text-xs font-bold text-[#0F172A]">
                    {isSw ? 'Au ingia kwa' : 'Or login with'}
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={handleGoogleSignIn}
                      disabled={authLoading}
                      className="h-11 rounded-xl bg-[#E8F0FE] hover:bg-white text-[#0B52D1] font-bold text-xs px-3 flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22c-.15-.31-.27-.64-.35-.97z" />
                        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                      </svg>
                      <span>Google</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthError(null);
                        setOtpSuccessMessage(null);
                        setLinkSentMessage(null);
                        setAuthTab('email_link');
                      }}
                      disabled={authLoading}
                      className="h-11 rounded-xl bg-white/95 hover:bg-white text-[#0B52D1] font-bold text-xs px-3 flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Mail size={15} className="shrink-0" />
                      <span>{isSw ? 'Email Link' : 'Email Link'}</span>
                    </button>
                  </div>
                </div>

                {/* Bottom Switch Prompt (Not a member? Signup now) */}
                <div className="pt-2 text-center space-y-2.5">
                  {authTab === 'login' ? (
                    <p className="text-xs font-bold text-[#0F172A]">
                      {isSw ? 'Huna akaunti?' : 'Not a member?'}{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setAuthError(null);
                          setOtpSuccessMessage(null);
                          setAuthTab('signup');
                        }}
                        className="text-[#FDE047] hover:text-white underline underline-offset-2 font-extrabold cursor-pointer"
                      >
                        {isSw ? 'Jisajili sasa' : 'Signup now'}
                      </button>
                    </p>
                  ) : (
                    <p className="text-xs font-bold text-[#0F172A]">
                      {isSw ? 'Tayari una akaunti?' : 'Already a member?'}{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setAuthError(null);
                          setOtpSuccessMessage(null);
                          setAuthTab('login');
                        }}
                        className="text-[#FDE047] hover:text-white underline underline-offset-2 font-extrabold cursor-pointer"
                      >
                        {isSw ? 'Ingia sasa' : 'Login now'}
                      </button>
                    </p>
                  )}

                  {authTab === 'signup' && (
                    <p className="text-xs text-[#0F172A]/80 leading-relaxed">
                      {isSw ? 'Kwa kujisajili unakubali' : 'By signing up you agree to our'}{' '}
                      <button
                        type="button"
                        onClick={() => onOpenPolicy('terms')}
                        className="font-bold underline text-[#003CA8] hover:text-white cursor-pointer"
                      >
                        {isSw ? 'Masharti' : 'Terms'}
                      </button>{' '}
                      &amp;{' '}
                      <button
                        type="button"
                        onClick={() => onOpenPolicy('privacy')}
                        className="font-bold underline text-[#003CA8] hover:text-white cursor-pointer"
                      >
                        {isSw ? 'Sera ya Faragha' : 'Privacy Policy'}
                      </button>
                      .
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: 3D BOTANICAL SCULPTURE OVER CONCENTRIC ROYAL-BLUE CURVES */}
        <div className="hidden lg:flex lg:col-span-7 flex-col items-center justify-center pl-24 xl:pl-32">
          <BotanicalCenterpiece />
          <div className="mt-5 text-center space-y-1.5 max-w-xs">
            <p className="text-white font-sans font-bold text-base tracking-normal">
              {isSw
                ? 'Kituo Chako Kamili cha Rasilimali za Elimu'
                : 'Your Complete Education Resource Centre'}
            </p>
            <p className="text-white/90 text-xs leading-relaxed">
              {isSw
                ? 'Notisi za masomo, mitihani ya NECTA, matokeo, uchaguzi, na zana za marudio kote Tanzania.'
                : 'Study notes, NECTA past papers, results, selections, and revision tools across Tanzania.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
