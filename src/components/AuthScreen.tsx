import { useState } from 'react';
import { ArrowRight, Eye, EyeOff, Lock, Mail, ShieldCheck, User } from 'lucide-react';
import { BrandMark, GoogleMark } from './BrandMark';
import { EclipseHero } from './EclipseHero';
import {
  TaskTrackerAuthState,
  USER_ROLE_LABELS,
  canBootstrapFirstAdmin,
  isSuperAdmin,
} from '../core/authEngine';
import { GoogleAuthModal } from './GoogleAuthModal';
import { ForgotPasswordModal } from './ForgotPasswordModal';
import { FirstAdminModal } from './FirstAdminModal';

type AuthMode = 'signin' | 'create';

interface AuthScreenProps {
  authState: TaskTrackerAuthState;
  onSignIn: (email: string, password: string) => Promise<void>;
  onCreateAccount: (input: { email: string; fullName: string; password: string }) => Promise<void>;
  onGoogleAuth: (email: string, fullName: string) => Promise<void>;
  onResetPassword: (email: string, newPassword: string) => Promise<void>;
  onClaimFirstAdmin: (input: { email: string; fullName: string; password: string }) => Promise<void>;
  onLoadSampleRoster: () => Promise<void>;
}

export function AuthScreen({
  authState,
  onSignIn,
  onCreateAccount,
  onGoogleAuth,
  onResetPassword,
  onClaimFirstAdmin,
  onLoadSampleRoster,
}: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('signin');
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [showGoogleModal, setShowGoogleModal] = useState(false);
  const [googleError, setGoogleError] = useState<string | null>(null);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [showFirstAdminModal, setShowFirstAdminModal] = useState(false);

  const bootstrapAvailable = canBootstrapFirstAdmin(authState);

  const suggestedGoogleAccounts = Object.values(authState.allowlist).map((entry) => ({
    email: entry.emailDisplay,
    label: `${
      isSuperAdmin(authState, entry.emailNormalized)
        ? 'SUPER ADMIN'
        : USER_ROLE_LABELS[entry.role].toUpperCase()
    } · ${entry.department}`,
  }));

  const handleModeSwitch = (nextMode: AuthMode) => {
    setMode(nextMode);
    setErrorMessage(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setSubmitting(true);
    try {
      if (mode === 'signin') {
        await onSignIn(email, password);
      } else {
        await onCreateAccount({ email, fullName, password });
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleContinue = async (googleEmail: string, googleName: string) => {
    setGoogleError(null);
    try {
      await onGoogleAuth(googleEmail, googleName);
      setShowGoogleModal(false);
    } catch (err) {
      setGoogleError(err instanceof Error ? err.message : 'Google authentication failed.');
    }
  };

  return (
    <div className="animate-tab-enter flex min-h-dvh w-full flex-col bg-black text-white lg:grid lg:grid-cols-12">
      {/* Desktop Showcase Column */}
      <aside className="hidden lg:col-span-6 lg:flex lg:flex-col lg:justify-between lg:border-r lg:border-[#14161D] lg:bg-black lg:p-12 xl:p-16">
        <div className="flex items-center gap-3">
          <BrandMark size={34} animated />
          <span className="text-lg font-semibold tracking-tight text-white">Task Tracker</span>
        </div>

        <div className="my-auto flex flex-col items-center text-center">
          <EclipseHero variant="showcase" />
          <h2 className="mt-6 max-w-md text-balance text-3xl font-semibold tracking-tight text-white">
            Accountable execution for teams and milestones.
          </h2>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-[#8E95A5]">
            Role-governed access for Super Admin, Admin, Lead, and Employee. Organize teams, assign timed work, and track activity in real time.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3 border-t border-[#14161D] pt-6 text-left sm:grid-cols-4">
          <div>
            <div className="text-xs font-medium text-white">Super Admin</div>
            <div className="mt-1 text-xs text-[#6F7687]">Full system lock &amp; control</div>
          </div>
          <div>
            <div className="text-xs font-medium text-white">Admin</div>
            <div className="mt-1 text-xs text-[#6F7687]">Staffs, teams &amp; governance</div>
          </div>
          <div>
            <div className="text-xs font-medium text-white">Lead</div>
            <div className="mt-1 text-xs text-[#6F7687]">Teams, delegation &amp; timing</div>
          </div>
          <div>
            <div className="text-xs font-medium text-white">Employee</div>
            <div className="mt-1 text-xs text-[#6F7687]">Execution &amp; completions</div>
          </div>
        </div>
      </aside>

      {/* Primary Login / Create Account Column */}
      <main className="flex flex-1 w-full flex-col items-center justify-center px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:px-8 sm:py-6 lg:col-span-6">
        <div className="w-full max-w-[400px]">
          {/* Mobile Glowing Eclipse Figure */}
          <div className="lg:hidden">
            <EclipseHero variant="compact" />
          </div>

          {/* Brand Header */}
          <div className="mt-1.5 flex items-center gap-2.5 lg:hidden">
            <BrandMark size={28} animated />
            <span className="text-base font-semibold tracking-tight text-white">Task Tracker</span>
          </div>

          <div className="mt-3 sm:mt-4 lg:mt-0">
            <h1 className="text-2xl font-semibold leading-tight tracking-tight text-white sm:text-[28px]">
              {mode === 'signin' ? 'Welcome back' : 'Create account'}
            </h1>
            <p className="mt-1 text-xs leading-relaxed text-[#8E95A5] sm:mt-1.5 sm:text-sm">
              {mode === 'signin'
                ? 'Sign in to continue tracking tasks, teams, and team milestones.'
                : 'Activate your account using an email authorized by your Admin.'}
            </p>
          </div>

          {/* Sign in / Create account segmented toggle */}
          <div
            role="tablist"
            aria-label="Authentication mode"
            className="mt-4 grid grid-cols-2 rounded-xl border border-[#181B22] bg-[#0A0B0E] p-1 sm:mt-5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              onClick={() => handleModeSwitch('signin')}
              className={`h-9 whitespace-nowrap rounded-lg px-2 text-xs font-medium transition sm:h-10 sm:text-sm ${
                mode === 'signin'
                  ? 'border border-[#262B37] bg-[#14171F] text-white'
                  : 'text-[#7D8596] hover:text-white'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'create'}
              onClick={() => handleModeSwitch('create')}
              className={`h-9 whitespace-nowrap rounded-lg px-2 text-xs font-medium transition sm:h-10 sm:text-sm ${
                mode === 'create'
                  ? 'border border-[#262B37] bg-[#14171F] text-white'
                  : 'text-[#7D8596] hover:text-white'
              }`}
            >
              Create account
            </button>
          </div>

          {/* Auth Form */}
          <form onSubmit={handleSubmit} className="mt-3.5 space-y-3 sm:mt-5 sm:space-y-4">
            {mode === 'create' && (
              <div>
                <label htmlFor="auth-fullname" className="mb-1 block text-xs font-medium text-[#9CA3B2] sm:mb-1.5">
                  Full name
                </label>
                <div className="flex h-11 items-center gap-2.5 rounded-xl border border-[#1E222B] bg-[#0B0D11] px-3 transition focus-within:border-white/50 sm:h-12 sm:gap-3 sm:px-3.5">
                  <User className="h-4 w-4 shrink-0 text-[#6F7687]" />
                  <input
                    id="auth-fullname"
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Jordan Lee"
                    autoComplete="name"
                    className="min-w-0 w-full bg-transparent text-base text-white placeholder-[#5A6070] outline-none sm:text-sm"
                    required
                  />
                </div>
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="mb-1 block text-xs font-medium text-[#9CA3B2] sm:mb-1.5">
                Email address
              </label>
              <div className="flex h-11 items-center gap-2.5 rounded-xl border border-[#1E222B] bg-[#0B0D11] px-3 transition focus-within:border-white/50 sm:h-12 sm:gap-3 sm:px-3.5">
                <Mail className="h-4 w-4 shrink-0 text-[#6F7687]" />
                <input
                  id="auth-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@domain.com"
                  autoComplete="email"
                  className="min-w-0 w-full bg-transparent text-base text-white placeholder-[#5A6070] outline-none sm:text-sm"
                  required
                />
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2 sm:mb-1.5">
                <label htmlFor="auth-password" className="text-xs font-medium text-[#9CA3B2]">
                  Password
                </label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(true)}
                    className="shrink-0 whitespace-nowrap text-xs font-medium text-white transition hover:text-neutral-300 hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="flex h-11 items-center gap-2.5 rounded-xl border border-[#1E222B] bg-[#0B0D11] px-3 transition focus-within:border-white/50 sm:h-12 sm:gap-3 sm:px-3.5">
                <Lock className="h-4 w-4 shrink-0 text-[#6F7687]" />
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  className="min-w-0 w-full bg-transparent text-base text-white placeholder-[#5A6070] outline-none sm:text-sm"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6F7687] transition hover:text-white sm:h-9 sm:w-9"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {errorMessage && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs leading-relaxed text-red-200"
              >
                {errorMessage}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="mt-1 flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-black transition duration-150 hover:bg-neutral-200 active:scale-[0.985] disabled:opacity-50 sm:h-12"
            >
              <span>{submitting ? 'Please wait...' : mode === 'signin' ? 'Sign in' : 'Create account'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* OR Divider */}
          <div className="my-3.5 flex items-center gap-3 sm:my-5">
            <div className="h-px flex-1 bg-[#1A1D26]" />
            <span className="text-[11px] font-medium tracking-wider text-[#5A6070]">OR</span>
            <div className="h-px flex-1 bg-[#1A1D26]" />
          </div>

          {/* Google Button */}
          <button
            type="button"
            onClick={() => {
              setGoogleError(null);
              setShowGoogleModal(true);
            }}
            className="flex h-11 w-full items-center justify-center gap-3 rounded-full border border-[#222631] bg-[#080A0D] px-6 text-sm font-medium text-white transition duration-150 hover:border-[#343A4A] hover:bg-[#10131A] active:scale-[0.985] sm:h-12"
          >
            <GoogleMark />
            <span>Continue with Google</span>
          </button>

          {/* First-Admin Safe Setup or Allowlist Notice */}
          {bootstrapAvailable ? (
            <section
              aria-label="First Admin setup"
              className="mt-4 rounded-2xl border border-[#222631] bg-[#0B0D11] p-3.5 sm:mt-6 sm:p-4"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#252A36] bg-[#12151D] text-white">
                  <ShieldCheck className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <h2 className="text-sm font-semibold text-white">Initialize workspace</h2>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#8E95A5]">
                    No Admin exists yet. Set up the first Admin safely before inviting staff.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setShowFirstAdminModal(true)}
                      className="h-9 rounded-full bg-white px-4 text-xs font-semibold text-black transition hover:bg-neutral-200 active:scale-[0.985]"
                    >
                      Set up first Admin
                    </button>
                    <button
                      type="button"
                      onClick={onLoadSampleRoster}
                      className="h-9 rounded-full border border-[#252A36] px-4 text-xs font-medium text-[#D1D5DF] transition hover:border-[#3A4152] hover:text-white"
                    >
                      Load sample roster
                    </button>
                  </div>
                </div>
              </div>
            </section>
          ) : (
            <p className="mt-3.5 text-center text-[11px] leading-relaxed text-[#6F7687] sm:mt-6 sm:text-xs">
              Account creation is restricted to staff emails authorized by an Admin.
            </p>
          )}
        </div>
      </main>

      <GoogleAuthModal
        isOpen={showGoogleModal}
        onClose={() => setShowGoogleModal(false)}
        onContinue={handleGoogleContinue}
        suggestedEmails={suggestedGoogleAccounts}
        errorMessage={googleError}
      />

      <ForgotPasswordModal
        isOpen={showForgotModal}
        initialEmail={email}
        onClose={() => setShowForgotModal(false)}
        onResetPassword={onResetPassword}
      />

      <FirstAdminModal
        isOpen={showFirstAdminModal}
        onClose={() => setShowFirstAdminModal(false)}
        onClaimFirstAdmin={onClaimFirstAdmin}
      />
    </div>
  );
}
